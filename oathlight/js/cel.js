// cel.js - flat 2D pixel drawing: hard shapes, one shadow tone, one light tone, ink outline.
'use strict';
const cel = {
  spline(p, n = 7) { const o = [], k = p.length; for (let i = 0; i < k; i++) { const a = p[(i + k - 1) % k], b = p[i], c = p[(i + 1) % k], d = p[(i + 2) % k]; if (b[2]) { o.push([b[0], b[1]]); if (c[2]) continue; } for (let j = b[2] ? 1 : 0; j < n; j++) { const t = j / n, t2 = t * t, t3 = t2 * t, f = q => .5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t2 + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t3); o.push([f(0), f(1)]); } } return o; },
  ell(x, y, rx, ry, rot = 0) { const o = [], c = Math.cos(rot), s = Math.sin(rot); for (let i = 0; i < 28; i++) { const a = i / 28 * Math.PI * 2, X = Math.cos(a) * rx, Y = Math.sin(a) * (ry ?? rx); o.push([x + X * c - Y * s, y + X * s + Y * c]); } return o; },
  cap(x1, y1, x2, y2, r1, r2 = r1) { const a = Math.atan2(y2 - y1, x2 - x1), o = []; for (let i = 0; i <= 8; i++) { const q = a + Math.PI / 2 + i / 8 * Math.PI; o.push([x1 + Math.cos(q) * r1, y1 + Math.sin(q) * r1]); } for (let i = 0; i <= 8; i++) { const q = a - Math.PI / 2 + i / 8 * Math.PI; o.push([x2 + Math.cos(q) * r2, y2 + Math.sin(q) * r2]); } return o; },
};
// parts: S = smooth shape (third value 1 on a point makes a sharp corner), Q = straight-edged, O = ellipse, C = limb, D = pixel block, Z = line
const S = (p, c, o) => ({ p: cel.spline(p), c, ...o }), Q = (p, c, o) => ({ p, c, ...o }), O = (x, y, rx, ry, c, o) => ({ p: cel.ell(x, y, rx, ry, o && o.rot), c, ...o }), C = (x1, y1, x2, y2, r1, r2, c, o) => ({ p: cel.cap(x1, y1, x2, y2, r1, r2), c, ...o });
const D = (x, y, w, h, c) => ({ d: [x, y, w, h], c }), Z = (pts, c, w = 1) => ({ z: pts, c, w });
const flipX = (w, ...ps) => ps.flat().flatMap(q => [{ ...q, m: w }, q]);
function celDraw(w, h, parts, o = {}) {
  const k = o.k || 1, W = Math.ceil(w * k) + 2, H = Math.ceil(h * k) + 2, px = new Array(W * H).fill(null), ink = o.ink || INK; let mk1 = new Uint8Array(W * H);
  for (const q of parts) {
    const fx = q.m ? x => q.m - x : x => x;
    if (q.d) { const [x, y, a, b] = q.d, X = Math.round((q.m ? q.m - x - a : x) * k) + 1, Y = Math.round(y * k) + 1; for (let j = 0; j < Math.max(1, Math.round(b * k)); j++) for (let i = 0; i < Math.max(1, Math.round(a * k)); i++) if (X + i > 0 && X + i < W - 1 && Y + j > 0 && Y + j < H - 1 && (!q.in || px[(Y + j) * W + X + i])) px[(Y + j) * W + X + i] = q.c; continue; }
    if (q.z) { for (let n = 0; n < q.z.length - 1; n++) { const [a, b] = q.z[n], [c, d] = q.z[n + 1], L = Math.max(1, Math.ceil(Math.hypot(c - a, d - b) * k * 1.2)); for (let i = 0; i <= L; i++) { const X = Math.round((fx(a + (c - a) * i / L)) * k) + 1, Y = Math.round((b + (d - b) * i / L) * k) + 1, ww = Math.max(1, Math.round(q.w * k)); for (let u = 0; u < ww; u++) for (let v = 0; v < ww; v++) { const P = (Y + v) * W + X + u; if (X + u > 0 && X + u < W - 1 && Y + v > 0 && Y + v < H - 1 && (!q.in || px[P])) px[P] = q.c; } } } continue; }
    mk1.fill(0); const P = q.p; let y0 = 1e9, y1 = -1e9; for (const v of P) { y0 = Math.min(y0, v[1]); y1 = Math.max(y1, v[1]); }
    for (let j = Math.max(1, Math.floor(y0 * k)); j < Math.min(H - 1, Math.ceil(y1 * k) + 2); j++) { const y = (j - .5) / k, xs = []; for (let a = 0, b = P.length - 1; a < P.length; b = a++) if ((P[a][1] > y) !== (P[b][1] > y)) xs.push(fx((P[b][0] - P[a][0]) * (y - P[a][1]) / (P[b][1] - P[a][1]) + P[a][0])); xs.sort((a, b) => a - b); for (let n = 0; n + 1 < xs.length; n += 2) for (let i = Math.max(1, Math.ceil(xs[n] * k + .5)); i <= Math.min(W - 2, Math.floor(xs[n + 1] * k + .5)); i++) mk1[j * W + i] = 1; }
    const [b, sh, li] = Array.isArray(q.c) ? q.c : [q.c], sd = q.sh || [1, 2], sx = Math.round(sd[0] * (k < .8 ? .6 : 1)), sy = Math.max(1, Math.round(sd[1] * (k < .8 ? .6 : 1)));
    if (!q.flat) for (let j = 1; j < H - 1; j++) for (let i = 1; i < W - 1; i++) { const z = j * W + i; if (!mk1[z] && px[z] && (mk1[z - 1] || mk1[z + 1] || mk1[z - W] || mk1[z + W])) px[z] = q.edge || ink; }
    for (let j = 1; j < H - 1; j++) for (let i = 1; i < W - 1; i++) { const z = j * W + i; if (!mk1[z] || (q.in && !px[z])) continue; const u = j + sy, v = i + sx; let c = b; if (sh && (u >= H || v >= W || v < 0 || !mk1[u * W + v])) c = sh; else if (li && (!mk1[(j - 1) * W + i] || (j > 2 && !mk1[(j - 2) * W + i - 1]))) c = li; px[z] = c; }
  }
  const [c, g] = mk(W, H); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const z = j * W + i; let v = px[z]; if (!v && !o.noInk && ((i && px[z - 1]) || (i < W - 1 && px[z + 1]) || (j && px[z - W]) || (j < H - 1 && px[z + W]))) v = ink; if (v) { g.fillStyle = v; g.fillRect(i, j, 1, 1); } } return c;
}
