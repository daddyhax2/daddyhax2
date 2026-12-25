// Photo -> the card. 1) read the name and number strips with on-device OCR, 2) snap the
// text to real card names, 3) compare the photo with each candidate's art to find the printing.
// The user always confirms the match.
import { createWorker } from 'tesseract.js';
import sharp from 'sharp';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { search } from './sources/index.js';
import { nameIndex, match } from './names.js';
import { cardImage, thumb } from './images.js';
const langPath = join(createRequire(import.meta.url).resolve('@tesseract.js-data/eng/package.json'), '..', '4.0.0_best_int');
const LIVE = ['pokemon', 'magic', 'yugioh'];

// [left, top, right, bottom] as fractions of the card
const NAME_STRIPS = [[0.04, 0.025, 0.86, 0.105], [0.14, 0.03, 0.8, 0.085], [0.08, 0.86, 0.92, 0.935]];
const NUMBER_STRIPS = [[0.02, 0.925, 0.5, 0.99], [0.5, 0.915, 0.99, 0.99], [0.5, 0.7, 0.97, 0.765]];

let worker = null, queue = Promise.resolve();
const getWorker = () => (worker ??= createWorker('eng', 1, { langPath, gzip: true, cacheMethod: 'none' }).catch((e) => { worker = null; throw e; }));

export function parse(text) {
  const fixed = text.replace(/[|\\]/g, '/').replace(/(?<=\d)[oO]|[oO](?=\d)/g, '0');
  return { number: fixed.match(/([A-Z]{0,2}\d{1,3})\s*\/\s*([A-Z]{0,2}\d{2,3})(?!\d)/)?.slice(1, 3).join('/') ?? null,
    code: fixed.match(/\b[A-Z0-9]{2,5}-[A-Z]{0,2}\d{3}\b/)?.[0] ?? null };
}
const bare = (n) => String(n ?? '').toUpperCase().split('/').map((p) => p.replace(/^0+(?=\d)/, '')).join('/');
export function rank(cards, { number, code, names }, art = new Map()) {
  return [...new Map(cards.map((c) => [c.id, c])).values()].map((card) => {
    const name = Math.max(0, ...names.filter((n) => card.name.toLowerCase().includes(n.name.toLowerCase())).map((n) => n.score));
    const exact = (number && bare(card.number) === bare(number)) || (code && card.number.toUpperCase() === code);
    return { card, score: name * 0.3 + (exact ? 0.3 : 0) + Math.max(0, art.get(card.id) ?? 0) * 0.6 };
  }).sort((a, b) => b.score - a.score).slice(0, 48);
}

// A tiny, brightness-normalized version of the card; two scans of the same art correlate near 1.
async function fingerprint(image) {
  const px = await sharp(image).removeAlpha().toColourspace('srgb').resize(20, 28, { fit: 'fill' }).blur(0.6).raw().toBuffer();
  const v = Float64Array.from(px);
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
    const png = await sharp(base).extract(box).grayscale().resize({ width: 1500 }).normalize().sharpen().png().toBuffer();
    return (await w.recognize(png)).data.text;
  };
  await w.setParameters({ tessedit_pageseg_mode: '6' });
  const names = [], numbers = [];
  for (const s of NAME_STRIPS) names.push(await strip(s));
  for (const s of NUMBER_STRIPS) numbers.push(await strip(s));
  return { lines: names.join('\n').split('\n').filter((l) => /\p{L}{3}/u.test(l)), ...parse(`${numbers.join('\n')}\n${names[2]}`) };
}

export async function scan(image, game) {
  const base = await sharp(image, { limitInputPixels: 5e7 }).rotate().resize({ width: 1200 }).toBuffer();
  const job = queue.then(() => read(base)); // one OCR worker, one photo at a time
  queue = job.catch(() => {});
  const [{ lines, number, code }, print] = await Promise.all([job, fingerprint(base)]);
  const problems = new Set(), note = (e) => { problems.add(e.message); return []; };

  const games = game === 'all' ? LIVE : [game];
  const guesses = (await Promise.all(games.map(async (g) => {
    try { const index = await nameIndex(g); return index ? match(index, lines).map((n) => ({ ...n, game: g })) : lines.slice(0, 1).map((name) => ({ name, score: 0.5, game: g })); } catch (e) { return note(e); }
  }))).flat().sort((a, b) => b.score - a.score);
  const names = guesses.filter((n) => n.score >= (guesses[0]?.score ?? 0) - 0.2).slice(0, 5)
    // Searches match partial names, so "Charizard" already finds "Charizard ex".
    .filter((n, _, all) => !all.some((o) => o !== n && o.game === n.game && n.name.toLowerCase().includes(o.name.toLowerCase())));

  const finds = names.map((n) => search(n.name, n.game).then((r) => r.cards).catch(note));
  if (number && games.includes('pokemon')) finds.push(search(number, 'pokemon').then((r) => r.cards).catch(note));
  if (code && game.startsWith('tcgcsv:')) finds.push(search(code, game).then((r) => r.cards).catch(note));
  const cards = (await Promise.all(finds)).flat();

  const art = new Map();
  await Promise.all([...new Set(cards.filter((c) => c.image).map((c) => thumb(c.image)))].slice(0, 300).map(async (u) => {
    const img = await cardImage(u); if (!img) return;
    const score = alike(print, await fingerprint(img).catch(() => print.map(() => 0)));
    for (const c of cards) if (c.image && thumb(c.image) === u) art.set(c.id, score);
  }));
  const matches = rank(cards, { number, code, names }, art);
  return { read: { name: matches[0]?.card.name ?? null, number: number ?? code, sure: (art.get(matches[0]?.card.id) ?? 0) > 0.6 }, matches, problems: [...problems] };
}
