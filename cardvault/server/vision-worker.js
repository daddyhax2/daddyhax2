// Finds the card in a photo, lines it up with the official picture, and measures it.
// Working size is 630 x 880, so 10 pixels = 1 mm on a standard 63 x 88 mm card.
import { parentPort } from 'node:worker_threads';
import { createRequire } from 'node:module';
import sharp from 'sharp';
const W = 630, H = 880;
let cvReady; const load = () => (cvReady ??= (async () => { const m = createRequire(import.meta.url)('@techstark/opencv-js'); return m instanceof Promise ? m : m.Mat ? m : new Promise((r) => { m.onRuntimeInitialized = () => r(m); }); })());

// OpenCV memory isn't garbage collected, so every Mat made inside is freed at the end.
async function scope(fn) { const cv = await load(), bin = [], keep = (m) => (bin.push(m), m); try { return await fn(cv, keep); } finally { for (const m of bin) { try { m.delete(); } catch { /* already freed */ } } } }
async function toMat(cv, keep, image, max = 1400) {
  const { data, info } = await sharp(image, { limitInputPixels: 6e7 }).rotate().resize({ width: max, height: max, fit: 'inside', withoutEnlargement: true }).flatten({ background: '#fff' }).toColourspace('srgb').removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const m = keep(new cv.Mat(info.height, info.width, cv.CV_8UC3)); m.data.set(data); return m;
}
const gray = (cv, keep, m) => { const g = keep(new cv.Mat()); cv.cvtColor(m, g, cv.COLOR_RGB2GRAY); return g; };
const png = (m) => sharp(Buffer.from(m.data), { raw: { width: m.cols, height: m.rows, channels: 3 } });

// Four straight sides around the card. Sides are fitted, because the corners are round.
function findQuad(cv, keep, img) {
  const g = gray(cv, keep, img), area = img.rows * img.cols; let best = null;
  cv.GaussianBlur(g, g, new cv.Size(5, 5), 0);
  const kernel = keep(cv.Mat.ones(5, 5, cv.CV_8U));
  for (const [lo, hi] of [[30, 90], [60, 160], [15, 45]]) {
    const e = keep(new cv.Mat()), hier = keep(new cv.Mat()), list = keep(new cv.MatVector());
    cv.Canny(g, e, lo, hi); cv.morphologyEx(e, e, cv.MORPH_CLOSE, kernel);
    cv.findContours(e, list, hier, cv.RETR_EXTERNAL, cv.CHAIN_APPROX_NONE);
    for (let i = 0; i < list.size(); i++) {
      const c = keep(list.get(i)), hull = keep(new cv.Mat()); cv.convexHull(c, hull);
      const a = cv.contourArea(hull); if (a < area * 0.15 || a > area * 0.985 || a < (best?.a ?? 0)) continue;
      const poly = keep(new cv.Mat()); cv.approxPolyDP(hull, poly, 0.03 * cv.arcLength(hull, true), true);
      if (poly.rows !== 4) continue;
      const v = [0, 1, 2, 3].map((k) => [poly.data32S[k * 2], poly.data32S[k * 2 + 1]]);
      const pts = Array.from({ length: c.rows }, (_, k) => [c.data32S[k * 2], c.data32S[k * 2 + 1]]);
      const lines = v.map((p, k) => fitSide(p, v[(k + 1) % 4], pts)); if (lines.some((l) => !l)) continue;
      const q = lines.map((l, k) => cross(lines[(k + 3) % 4], l)); if (q.some((p) => !p)) continue;
      const len = (x, y) => Math.hypot(x[0] - y[0], x[1] - y[1]), s = [len(q[0], q[1]) + len(q[2], q[3]), len(q[1], q[2]) + len(q[3], q[0])];
      const ratio = Math.min(...s) / Math.max(...s); if (ratio < 0.6 || ratio > 0.84) continue;
      best = { a, q };
    }
    if (best) break;
  }
  if (!best) return null;
  // order: top-left, top-right, bottom-right, bottom-left, with the short side on top
  let q = best.q; const cx = q.reduce((s, p) => s + p[0], 0) / 4, cy = q.reduce((s, p) => s + p[1], 0) / 4;
  q = q.sort((a, b) => Math.atan2(a[1] - cy, a[0] - cx) - Math.atan2(b[1] - cy, b[0] - cx));
  if (Math.hypot(q[0][0] - q[1][0], q[0][1] - q[1][1]) > Math.hypot(q[1][0] - q[2][0], q[1][1] - q[2][1])) q = [q[3], q[0], q[1], q[2]];
  return q;
}
function fitSide(a, b, pts) { // least-squares line through the middle 70% of a side
  const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, near = [];
  for (const p of pts) { const t = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L / L, d = Math.abs((p[0] - a[0]) * dy - (p[1] - a[1]) * dx) / L; if (t > 0.15 && t < 0.85 && d < L * 0.02) near.push(p); }
  if (near.length < 20) return null;
  const mx = near.reduce((s, p) => s + p[0], 0) / near.length, my = near.reduce((s, p) => s + p[1], 0) / near.length;
  let xx = 0, xy = 0, yy = 0; for (const p of near) { xx += (p[0] - mx) ** 2; xy += (p[0] - mx) * (p[1] - my); yy += (p[1] - my) ** 2; }
  const t = 0.5 * Math.atan2(2 * xy, xx - yy); return { x: mx, y: my, dx: Math.cos(t), dy: Math.sin(t) };
}
function cross(l, m) { const d = l.dx * m.dy - l.dy * m.dx; if (Math.abs(d) < 1e-3) return null; const t = ((m.x - l.x) * m.dy - (m.y - l.y) * m.dx) / d; return [l.x + t * l.dx, l.y + t * l.dy]; }

// The card, flattened to W x H. found=false means no outline was seen and the whole photo is used.
function flatten(cv, keep, img) {
  const q = findQuad(cv, keep, img), out = keep(new cv.Mat());
  const src = keep(cv.matFromArray(4, 1, cv.CV_32FC2, (q ?? [[0, 0], [img.cols, 0], [img.cols, img.rows], [0, img.rows]]).flat()));
  const dst = keep(cv.matFromArray(4, 1, cv.CV_32FC2, [0, 0, W, 0, W, H, 0, H]));
  cv.warpPerspective(img, out, keep(cv.getPerspectiveTransform(src, dst)), new cv.Size(W, H), cv.INTER_AREA);
  return { mat: out, found: !!q };
}
// Match details between two pictures and warp `img` exactly onto `ref`.
function align(cv, keep, img, ref) {
  const orb = keep(new cv.ORB(2500)), none = keep(new cv.Mat()), k1 = keep(new cv.KeyPointVector()), k2 = keep(new cv.KeyPointVector()), d1 = keep(new cv.Mat()), d2 = keep(new cv.Mat());
  orb.detectAndCompute(gray(cv, keep, img), none, k1, d1); orb.detectAndCompute(gray(cv, keep, ref), none, k2, d2);
  if (d1.rows < 30 || d2.rows < 30) return null;
  const pairs = keep(new cv.DMatchVectorVector()); keep(new cv.BFMatcher(cv.NORM_HAMMING)).knnMatch(d1, d2, pairs, 2);
  const a = [], b = [];
  for (let i = 0; i < pairs.size(); i++) { const p = pairs.get(i); if (p.size() < 2) continue; const m = p.get(0); if (m.distance < 0.78 * p.get(1).distance) { const u = k1.get(m.queryIdx).pt, v = k2.get(m.trainIdx).pt; a.push(u.x, u.y); b.push(v.x, v.y); } }
  if (a.length < 40) return null;
  const mask = keep(new cv.Mat()), h = keep(cv.findHomography(keep(cv.matFromArray(a.length / 2, 1, cv.CV_32FC2, a)), keep(cv.matFromArray(b.length / 2, 1, cv.CV_32FC2, b)), cv.RANSAC, 3, mask));
  const inliers = mask.data.reduce((s, x) => s + x, 0); if (h.empty() || inliers < 18) return null;
  const out = keep(new cv.Mat()); cv.warpPerspective(img, out, h, new cv.Size(W, H), cv.INTER_AREA, cv.BORDER_REPLICATE);
  return { mat: out, inliers };
}
const refMat = async (cv, keep, ref) => { const r = await toMat(cv, keep, ref), out = keep(new cv.Mat()); cv.resize(r, out, new cv.Size(W, H), 0, 0, cv.INTER_AREA); return out; };
const median = (a) => { const s = Float64Array.from(a).sort(); return s.length ? s[s.length >> 1] : 0; };
const lum = (d, i) => 0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2];
const chroma = (d, i) => Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]);
const at = (x, y) => (y * W + x) * 3;

async function rectify(image) {
  return scope(async (cv, keep) => { const f = flatten(cv, keep, await toMat(cv, keep, image, 1800)); return { found: f.found, image: f.found ? await png(f.mat).jpeg({ quality: 95 }).toBuffer() : null }; });
}

// How wide the plain border is on each side; null when a side has no clean border.
export function centering(d) {
  const side = (px) => { // px(depth, along) -> data index
    const n = px.along, widths = [];
    for (let a = Math.round(n * 0.2); a < n * 0.8; a += 4) {
      const base = [0, 1, 2].map((c) => median([10, 11, 12, 13, 14].map((k) => d[px(k, a) + c]))); let run = 0, hit = null;
      for (let k = 15; k < 90; k++) { const i = px(k, a), diff = Math.abs(d[i] - base[0]) + Math.abs(d[i + 1] - base[1]) + Math.abs(d[i + 2] - base[2]); run = diff > 70 ? run + 1 : 0; if (run === 4) { hit = k - 3; break; } }
      if (hit) widths.push(hit);
    }
    const m = median(widths), agree = widths.filter((w) => Math.abs(w - m) <= 3).length;
    return agree > n * 0.6 / 4 * 0.5 ? m : null;
  };
  const make = (f, along) => Object.assign(f, { along });
  const l = side(make((k, a) => at(k, a), H)), r = side(make((k, a) => at(W - 1 - k, a), H)), t = side(make((k, a) => at(a, k), W)), b = side(make((k, a) => at(a, H - 1 - k), W));
  const split = (x, y) => (x && y ? Math.round((100 * Math.max(x, y)) / (x + y)) : null);
  return { leftRight: split(l, r), topBottom: split(t, b) };
}

async function condition(photo, ref) {
  return scope(async (cv, keep) => {
    const raw = await toMat(cv, keep, photo, 1800), flat = flatten(cv, keep, raw), r = await refMat(cv, keep, ref);
    const fit = align(cv, keep, flat.mat, r);
    if (!fit) return { ok: false, why: 'The photo doesn’t line up with this card. Lay it flat, fill the frame, and check it’s the right card.' };
    const sharpness = keep(new cv.Mat()), mean = keep(new cv.Mat()), sd = keep(new cv.Mat());
    cv.Laplacian(gray(cv, keep, flat.mat), sharpness, cv.CV_64F); cv.meanStdDev(sharpness, mean, sd);
    const p = fit.mat.data, q = r.data;
    // Undo shadows and color cast: compare broad brightness with the official picture, area by area.
    const wide = (m) => { const f = keep(new cv.Mat()), o = keep(new cv.Mat()); m.convertTo(f, cv.CV_32FC3); cv.GaussianBlur(f, o, new cv.Size(181, 181), 0); return o.data32F; };
    const wp = wide(fit.mat), wq = wide(r), px = new Float32Array(p.length);
    // Brightness is corrected locally, color only gently and overall: a local color fix would tint white wear back to the border color.
    const tint = [0, 1, 2].map((c) => { const v = []; for (let i = 0; i < p.length; i += 3 * 97) v.push((wq[i + c] + 12) / (wp[i + c] + 12) / ((lum(wq, i) + 12) / (lum(wp, i) + 12))); return Math.min(1.15, Math.max(0.85, median(v))); });
    for (let i = 0; i < p.length; i += 3) { const g = Math.min(2.5, Math.max(0.4, (lum(wq, i) + 12) / (lum(wp, i) + 12))); for (let c = 0; c < 3; c++) px[i + c] = Math.min(255, p[i + c] * g * tint[c]); }
    // Whitening: a pixel right at the rim that is paler and grayer than it should be, while the card just inside is not.
    let judge = 0, rim = 0; const worn = new Uint8Array(W * H), R = 30;
    const inset = (x, y) => { // distance in from the card's rounded outline
      const dx = Math.min(x, W - 1 - x), dy = Math.min(y, H - 1 - y); return dx < R && dy < R ? R - Math.hypot(R - dx, R - dy) : Math.min(dx, dy); };
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const k = inset(x, y); if (k < 3 || k > 14) continue; const i = at(x, y); rim++;
      const lr = lum(q, i); if (lr > 205 && chroma(q, i) < 40) continue; judge++; // white can't show whitening
      const nx = Math.min(W - 26, Math.max(25, x)), ny = Math.min(H - 26, Math.max(25, y)), j = at(nx, ny);
      const c0 = chroma(q, i), c1 = chroma(px, i), dl = lum(px, i) - lr;
      const pale = (dl > 34 && c1 < Math.max(30, c0 * 0.6)) || (c0 > 75 && c1 < c0 * 0.42 && dl > -25); // brighter, or color gone
      if (pale && lum(px, j) - lum(q, j) < 34) worn[y * W + x] = 1;
    }
    const share = (x0, y0, x1, y1) => { let n = 0, w = 0; for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const k = inset(x, y); if (k < 3 || k > 14) continue; n++; w += worn[y * W + x]; } return n ? w / n : 0; };
    const can = judge > rim * 0.5, C = 60;
    const corners = { 'top left': [0, 0, C, C], 'top right': [W - C, 0, W, C], 'bottom left': [0, H - C, C, H], 'bottom right': [W - C, H - C, W, H] };
    const edges = { top: [C, 0, W - C, 15], bottom: [C, H - 15, W - C, H], left: [0, C, 15, H - C], right: [W - 15, C, W, H - C] };
    const rate = (set, a, b) => Object.entries(set).map(([name, z]) => { const s = share(...z); return { name, worn: Math.round(s * 100), level: s > b ? 2 : s > a ? 1 : 0, box: [z[0] / W, z[1] / H, (z[2] - z[0]) / W, (z[3] - z[1]) / H] }; });
    const cornerList = can ? rate(corners, 0.07, 0.25) : null, edgeList = can ? rate(edges, 0.04, 0.15) : null;

    // Marks: spots brighter or darker than anything printed within 0.4 mm. Could be damage or glare.
    const a = keep(new cv.Mat(H, W, cv.CV_8UC1)), b = gray(cv, keep, r), hiM = keep(new cv.Mat()), loM = keep(new cv.Mat()), near = keep(cv.Mat.ones(9, 9, cv.CV_8U));
    for (let i = 0; i < W * H; i++) a.data[i] = lum(px, i * 3);
    cv.GaussianBlur(a, a, new cv.Size(5, 5), 0); cv.dilate(b, hiM, near); cv.erode(b, loM, near);
    const v = new Float32Array(W * H); for (let i = 0; i < v.length; i++) v[i] = Math.max(a.data[i] - hiM.data[i], loM.data[i] - a.data[i], 0);
    const cut = 24, noise = v.reduce((n, x) => n + (x > cut), 0) / v.length;
    const bin = keep(new cv.Mat(H, W, cv.CV_8UC1)); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) bin.data[y * W + x] = inset(x, y) > 20 && v[y * W + x] > cut ? 255 : 0;
    cv.morphologyEx(bin, bin, cv.MORPH_CLOSE, keep(cv.Mat.ones(9, 9, cv.CV_8U)));
    const lab = keep(new cv.Mat()), st = keep(new cv.Mat()), ce = keep(new cv.Mat()), n = cv.connectedComponentsWithStats(bin, lab, st, ce), marks = [];
    for (let i = 1; i < n; i++) { const [x, y, w, h, s] = [0, 1, 2, 3, 4].map((k) => st.intAt(i, k)); if (s >= 60) marks.push({ size: s, long: Math.max(w, h) >= 60 && s / (w * h) < 0.45 || Math.max(w, h) / Math.min(w, h) > 5, box: [x / W, y / H, w / W, h / H] }); }
    marks.sort((x, y) => y.size - x.size);
    const noisy = marks.length > 25 || noise > 0.06, seen = noisy ? [] : marks.slice(0, 6);

    // Full-art cards have no border to measure: only trust a side pair the official picture agrees on.
    const c = { leftRight: null, topBottom: null };
    if (flat.found) { const mine = centering(flat.mat.data), real = centering(r.data); for (const k of ['leftRight', 'topBottom']) if (real[k] && real[k] <= 60) c[k] = mine[k]; }
    const wear = [...(cornerList ?? []), ...(edgeList ?? [])].reduce((s, z) => s + z.level, 0) + seen.filter((m) => m.long && m.size > 150).length * 4;
    const suggestion = !can && noisy ? null : wear === 0 ? 'Near Mint' : wear <= 3 ? 'Lightly Played' : wear <= 8 ? 'Moderately Played' : 'Heavily Played';
    return { ok: true, suggestion, centering: c, corners: cornerList, edges: edgeList, marks: seen, surfaceClear: !noisy, blurry: sd.data64F[0] < 6, outline: flat.found, image: `data:image/jpeg;base64,${(await png(fit.mat).jpeg({ quality: 86 }).toBuffer()).toString('base64')}` };
  });
}

// Foil flashes when you tilt it; plain ink doesn't. So compare two photos taken at different
// tilts and see WHERE the light moved: the picture (holo) or everything around it (reverse holo).
async function foil(photos, ref) {
  return scope(async (cv, keep) => {
    const r = await refMat(cv, keep, ref), flat = [];
    for (const f of photos) {
      const img = flatten(cv, keep, await toMat(cv, keep, f, 1800)).mat, fit = align(cv, keep, img, r);
      if (!fit) return { ok: false, why: 'One of the photos doesn’t line up with this card. Keep the whole card in frame both times.' };
      const m = keep(new cv.Mat()), lo = keep(new cv.Mat()), out = keep(new cv.Mat());
      fit.mat.convertTo(m, cv.CV_32FC3); cv.GaussianBlur(m, m, new cv.Size(7, 7), 0); cv.GaussianBlur(m, lo, new cv.Size(201, 201), 0);
      cv.subtract(m, lo, out); flat.push(out); // room light is smooth, foil flash is not
    }
    const [a, b] = flat.map((m) => m.data32F);
    const zone = (x0, y0, x1, y1) => { const v = []; for (let y = Math.round(y0 * H); y < y1 * H; y += 2) for (let x = Math.round(x0 * W); x < x1 * W; x += 2) { const i = at(x, y); v.push(Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2]))); } v.sort((x, y) => x - y); return v.slice(v.length * 0.5, v.length * 0.95).reduce((s, x) => s + x, 0) / (v.length * 0.45); };
    const art = zone(0.12, 0.14, 0.88, 0.48), body = zone(0.08, 0.56, 0.92, 0.9), hi = Math.max(art, body), lo = Math.min(art, body);
    const finish = hi < 9 ? 'Normal' : art > body * 1.6 ? 'Holofoil' : body > art * 1.4 ? 'Reverse Holofoil' : null;
    return { ok: true, finish, art: Math.round(art * 10) / 10, body: Math.round(body * 10) / 10, sure: finish === 'Normal' ? hi < 6 : hi > 14 && hi > lo * 2 };
  });
}
const ops = { rectify, condition, foil };
parentPort?.on('message', async ({ id, op, args }) => { try { parentPort.postMessage({ id, ok: true, value: await ops[op](...args) }); } catch (e) { parentPort.postMessage({ id, ok: false, value: e.message ?? String(e) }); } });
