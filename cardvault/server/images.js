// Card art, fetched once and kept: the card databases ask apps not to hotlink.
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { DATA_DIR } from './db.js';
const HOSTS = new Set(['assets.tcgdex.net', 'cards.scryfall.io', 'images.ygoprodeck.com', 'tcgplayer-cdn.tcgplayer.com']);

export const allowed = (u) => { try { const x = new URL(u); return x.protocol === 'https:' && HOSTS.has(x.host); } catch { return false; } };
export const thumb = (u) => u.replace('_in_1000x1000', '_200w').replace('/high.webp', '/low.webp').replace('.io/large/', '.io/small/').replace('/images/cards/', '/images/cards_small/');
export async function cardImage(u) {
  if (!allowed(u)) return null;
  const file = join(DATA_DIR, 'img', createHash('sha1').update(u).digest('hex'));
  const hit = await readFile(file).catch(() => null);
  if (hit) return hit;
  const r = await fetch(u, { headers: { 'User-Agent': 'CardVault/0.1.0' }, redirect: 'error', signal: AbortSignal.timeout(15000) }).catch(() => null);
  if (!r?.ok || !/^image\/(png|jpe?g|webp)/.test(r.headers.get('content-type') ?? '')) return null;
  const data = Buffer.from(await r.arrayBuffer());
  await writeFile(file, data);
  return data;
}
