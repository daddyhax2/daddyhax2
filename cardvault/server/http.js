// Outbound requests: identify ourselves, time out, and never hammer a host.
const GAP_MS = { 'api.tcgdex.net': 20, 'api.scryfall.com': 110, 'db.ygoprodeck.com': 120, 'tcgcsv.com': 110, 'www.sportscardspro.com': 1050 };
const nextSlot = new Map();

export class SourceError extends Error {
  constructor(message, status) { super(message); this.status = status; }
}

async function waitTurn(host) {
  const gap = GAP_MS[host] ?? 50;
  const now = Date.now();
  const at = Math.max(now, nextSlot.get(host) ?? 0);
  nextSlot.set(host, at + gap);
  if (at > now) await new Promise((r) => setTimeout(r, at - now));
}

export async function getJSON(url, { headers = {}, timeout = 20000, retries = 1, ...rest } = {}) {
  const { host } = new URL(url);
  for (let attempt = 0; ; attempt++) {
    await waitTurn(host);
    let res;
    try {
      res = await fetch(url, {
        ...rest,
        headers: { 'User-Agent': 'CardVault/0.1.0', Accept: 'application/json', ...headers },
        signal: AbortSignal.timeout(timeout),
      });
    } catch (err) {
      if (attempt < retries) continue;
      throw new SourceError(`${host} could not be reached (${err.cause?.code ?? err.name})`);
    }
    if (res.ok) return res.json();
    if (attempt < retries && (res.status === 429 || res.status >= 500)) {
      await new Promise((r) => setTimeout(r, 1000 * (attempt + 1)));
      continue;
    }
    throw new SourceError(`${host} answered ${res.status}`, res.status);
  }
}
