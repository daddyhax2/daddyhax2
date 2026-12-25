// Real past prices. TCGCSV publishes one compressed file per day (about 4 MB, every game,
// back to 2024-02-08). Files are kept in data/archive so each day is downloaded once.
import { execFile } from 'node:child_process';
import { chmod, rename, stat, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { DATA_DIR } from './db.js';
const SEVEN = createRequire(import.meta.url)('7zip-bin').path7za;
export const FIRST_DAY = '2024-02-08';
export const shift = (day, n) => new Date(Date.parse(`${day}T00:00Z`) + n * 864e5).toISOString().slice(0, 10);
const missing = new Map();
let executable = null;

async function download(day) {
  const file = join(DATA_DIR, 'archive', `${day}.7z`);
  if (await stat(file).catch(() => null)) return file;
  if (Date.now() - (missing.get(day) ?? 0) < 30 * 60000) return null;
  const r = await fetch(`https://tcgcsv.com/archive/tcgplayer/prices-${day}.ppmd.7z`, { headers: { 'User-Agent': 'CardVault/0.2.0' }, signal: AbortSignal.timeout(90000) });
  if (r.status === 404) { missing.set(day, Date.now()); return null; }
  if (!r.ok) throw new Error(`Price archive answered ${r.status}`);
  const part = `${file}.${Math.random().toString(36).slice(2)}`; // never leave a half-written file behind
  await writeFile(part, Buffer.from(await r.arrayBuffer()));
  await rename(part, file);
  return file;
}
export async function latestDay() {
  const today = new Date().toISOString().slice(0, 10);
  for (let i = 0; i < 6; i++) if (await download(shift(today, -i))) return shift(today, -i);
  throw new Error('No recent price file is available');
}
// targets: '3' for a whole game, '3/604' for one set. Null if that day was never published.
export async function readDay(day, targets) {
  const file = await download(day);
  if (!file) return null;
  executable ??= process.platform === 'win32' ? Promise.resolve() : chmod(SEVEN, 0o755).catch(() => {});
  await executable;
  const list = join(DATA_DIR, 'archive', `list-${day}-${Math.random().toString(36).slice(2)}.txt`);
  await writeFile(list, targets.map((t) => `${day}/${t}/${t.includes('/') ? 'prices' : '*'}`).join('\n'));
  const out = await new Promise((ok, no) => execFile(SEVEN, ['e', '-so', '-bd', file, `@${list}`], { maxBuffer: 2 ** 28 }, (e, stdout) => (e && !stdout ? no(new Error(`Could not unpack prices for ${day}`)) : ok(stdout))));
  import('node:fs/promises').then((f) => f.rm(list, { force: true }));
  return parse(out);
}
export function parse(text) { // the files come out back to back
  const rows = [];
  for (const chunk of text.split(/(?=\{"success")/)) if (chunk.trim()) for (const r of JSON.parse(chunk).results ?? []) if (r.marketPrice != null) rows.push({ pid: r.productId, sub: r.subTypeName, price: r.marketPrice, low: r.lowPrice });
  return rows;
}
// Dense lately, sparser further back.
export function schedule(latest) {
  const days = [];
  for (let i = 0; i <= 31; i++) days.push(shift(latest, -i));
  for (let i = 34; i <= 92; i += 3) days.push(shift(latest, -i));
  for (let i = 99; i <= 183; i += 7) days.push(shift(latest, -i));
  for (let i = 213; shift(latest, -i) > FIRST_DAY; i += 30) days.push(shift(latest, -i));
  return days;
}
