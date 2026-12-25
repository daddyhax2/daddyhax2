// Photo -> the card. 1) find the card and flatten it, 2) read the name and number with on-device
// OCR and snap them to real card names, 3) compare the photo with each candidate's art to find
// the printing. The user always confirms the match.
import { createWorker } from 'tesseract.js';
import sharp from 'sharp';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { db } from './db.js';
import { bare, describe, gameName, SPORTS, syncedCats } from './catalog.js';
import { nameIndex, match } from './names.js';
import { cardImage } from './images.js';
import { vision } from './vision.js';
const langPath = join(createRequire(import.meta.url).resolve('@tesseract.js-data/eng/package.json'), '..', '4.0.0_best_int');

// [left, top, right, bottom] as fractions of the card
const NAME_STRIPS = [[0.04, 0.025, 0.86, 0.105], [0.14, 0.03, 0.8, 0.085], [0.08, 0.86, 0.92, 0.935]];
const NUMBER_STRIPS = [[0.02, 0.925, 0.5, 0.99], [0.5, 0.915, 0.99, 0.99], [0.5, 0.7, 0.97, 0.765]];
let worker = null, queue = Promise.resolve();
const getWorker = () => (worker ??= createWorker('eng', 1, { langPath, gzip: true, cacheMethod: 'none' }).catch((e) => { worker = null; throw e; }));

export function parse(text) {
  const fixed = text.replace(/[|\\]/g, '/').replace(/(?<=\d)[oO]|[oO](?=\d)/g, '0');
  return { number: fixed.match(/([A-Z]{0,2}\d{1,3})\s*\/\s*([A-Z]{0,2}\d{2,3})(?!\d)/)?.slice(1, 3).join('/') ?? null, code: fixed.match(/\b[A-Z0-9]{2,5}-[A-Z]{0,2}\d{3}\b/)?.[0] ?? fixed.match(/\b(?:XY|SM|BW|DP|HGSS|SWSH)\d{2,3}\b/)?.[0] ?? null };
}
export function rank(cards, { number, code, names }, art = new Map()) {
  return cards.map((c) => {
    const name = Math.max(0, ...names.filter((n) => c.base.toLowerCase().includes(n.name.toLowerCase())).map((n) => n.score));
    const exact = (number && c.nkey === bare(number)) || (code && c.nkey === bare(code));
    return { card: c, score: name * 0.3 + (exact ? 0.3 : 0) + Math.max(0, art.get(c.pid) ?? 0) * 0.6 };
  }).sort((a, b) => b.score - a.score);
}
// A tiny, brightness-normalized version of the card; two photos of the same art correlate near 1.
async function fingerprint(image) {
  const v = Float64Array.from(await sharp(image).removeAlpha().toColourspace('srgb').resize(20, 28, { fit: 'fill' }).blur(0.6).raw().toBuffer());
  for (let c = 0; c < 3; c++) {
    let mean = 0, sd = 0; const n = v.length / 3;
    for (let i = c; i < v.length; i += 3) mean += v[i] / n;
    for (let i = c; i < v.length; i += 3) sd += (v[i] - mean) ** 2 / n;
    for (let i = c; i < v.length; i += 3) v[i] = (v[i] - mean) / (Math.sqrt(sd) || 1);
  }
  return v;
}
const alike = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s / a.length; };

async function read(base) {
  const { width: W, height: H } = await sharp(base).metadata(), w = await getWorker();
  const strip = async ([l, t, r, b]) => {
    const box = { left: Math.floor(W * l), top: Math.floor(H * t), width: Math.floor(W * (r - l)), height: Math.floor(H * (b - t)) };
    return (await w.recognize(await sharp(base).extract(box).grayscale().resize({ width: 1500 }).normalize().sharpen().png().toBuffer())).data.text;
  };
  await w.setParameters({ tessedit_pageseg_mode: '6' });
  const names = [], numbers = [];
  for (const s of NAME_STRIPS) names.push(await strip(s));
  await w.setParameters({ tessedit_pageseg_mode: '11' }); // sparse text: catches short names on busy title bars
  for (const s of NAME_STRIPS.slice(0, 2)) names.push(await strip(s));
  await w.setParameters({ tessedit_pageseg_mode: '6' });
  for (const s of NUMBER_STRIPS) numbers.push(await strip(s));
  return { lines: names.join('\n').split('\n').filter((l) => /\p{L}{3}/u.test(l)), ...parse(`${numbers.join('\n')}\n${names[2]}`) };
}
export async function scan(image, cat = null) {
  const cats = (cat == null ? syncedCats() : [cat]).filter((c) => c !== SPORTS);
  const flat = await vision('rectify', image);
  const base = await sharp(flat.image ?? image, { limitInputPixels: 6e7 }).rotate().resize({ width: 1200 }).toBuffer();
  const job = queue.then(() => read(base)); // one OCR worker, one photo at a time
  queue = job.catch(() => {});
  const [{ lines, number, code }, print] = await Promise.all([job, fingerprint(base)]);
  const all = cats.flatMap((c) => match(nameIndex(c), lines).map((n) => ({ ...n, cat: c }))).sort((a, b) => b.score - a.score);
  const names = all.filter((n) => n.score >= (all[0]?.score ?? 0) - 0.2).slice(0, 8);
  const found = new Map(), put = (rows) => { for (const r of rows) found.set(r.pid, r); };
  for (const n of names) put(db.prepare("SELECT * FROM products WHERE cat=? AND number <> '' AND base LIKE ? ESCAPE '\\' LIMIT 250").all(n.cat, `%${n.name.replace(/[\\%_]/g, '\\$&')}%`));
  for (const k of [number, code]) if (k) for (const c of cats) put(db.prepare('SELECT * FROM products WHERE cat=? AND nkey=? LIMIT 40').all(c, bare(k)));
  // Likeliest names first, and only as many pictures as is reasonable to fetch.
  const cards = rank([...found.values()], { number, code, names }).slice(0, 260).map((m) => m.card), art = new Map(), todo = [...cards];
  await Promise.all(Array.from({ length: 16 }, async () => {
    for (let c; (c = todo.shift());) { const img = c.image && await cardImage(c.image); if (img) art.set(c.pid, alike(print, await fingerprint(img).catch(() => new Float64Array(print.length)))); }
  }));
  const top = rank(cards, { number, code, names }, art).slice(0, 36);
  return { read: { name: top[0]?.card.base ?? null, game: top[0] ? gameName(top[0].card.cat) : null, sure: (art.get(top[0]?.card.pid) ?? 0) > 0.6 }, cards: top.map((m) => describe(m.card)) };
}
