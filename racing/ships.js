/* Afterburn: hard-surface ship builder, the four flyable designs, capital ships, exhaust, trails and particles. */
'use strict';

/* ---------- Builder: collects geometry into material buckets ---------- */
class Kit {
  constructor(seed = 1) { this.b = {}; this.R = rng(seed); this.jets = []; this.M = new THREE.Matrix4(); }
  tri(mat, a, b, c) { (this.b[mat] ||= []).push(...a, ...b, ...c); }
  quad(mat, a, b, c, d) { this.tri(mat, a, b, c); this.tri(mat, a, c, d); }
  geo(mat, g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) { const n = g.index ? g.toNonIndexed() : g; n.applyMatrix4(this.M.makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z)); const p = n.attributes.position.array, o = this.b[mat] ||= []; for (let i = 0; i < p.length; i++) o.push(p[i]); return this; }
  box(mat, w, h, d, x, y, z, rx, ry, rz) { return this.geo(mat, new THREE.BoxGeometry(w, h, d), x, y, z, rx, ry, rz); }
  // Everything added inside fn is repeated on the other side.
  mirror(fn) { const len = {}; for (const k in this.b) len[k] = this.b[k].length; const j0 = this.jets.length; fn(); for (const k in this.b) { const s = len[k] || 0, a = this.b[k], e = a.length; for (let i = s; i < e; i += 9) a.push(-a[i], a[i + 1], a[i + 2], -a[i + 6], a[i + 7], a[i + 8], -a[i + 3], a[i + 4], a[i + 5]); } for (const j of this.jets.slice(j0)) this.jets.push({ ...j, x: -j.x }); return this; }
  // A raised armour plate over quad a b c d, pushed out by h.
  plate(mat, a, b, c, d, inset, h) {
    const V = (p, q, s) => [p[0] + (q[0] - p[0]) * s, p[1] + (q[1] - p[1]) * s, p[2] + (q[2] - p[2]) * s], ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2]; let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz); if (l < 1e-6) return; nx /= l; ny /= l; nz /= l;
    const cx = (a[0] + b[0] + c[0] + d[0]) / 4, cy = (a[1] + b[1] + c[1] + d[1]) / 4, cz = (a[2] + b[2] + c[2] + d[2]) / 4, m = [cx, cy, cz], lo = [a, b, c, d].map(p => V(p, m, inset)), hi = [a, b, c, d].map(p => { const q = V(p, m, inset + .05); return [q[0] + nx * h, q[1] + ny * h, q[2] + nz * h]; });
    this.quad(mat, ...hi); for (let i = 0; i < 4; i++) this.quad(mat, lo[i], lo[(i + 1) % 4], hi[(i + 1) % 4], hi[i]);
  }
  // Hull from cross sections. st: [z, halfWidth, halfHeight, yOffset, xOffset]; prof: right half outline, top to bottom, -1..1.
  hull(mat, st, prof, o = {}) {
    const full = o.open ? prof : [...prof, ...prof.slice(1, -1).reverse().map(([x, y]) => [-x, y])], n = full.length, P = st.map(([z, w, h, y = 0, x = 0]) => full.map(([a, b]) => [x + a * w, y + b * h, z])), R = this.R, amt = o.plates ?? .7, th = o.th ?? .05, unit = o.unit ?? 1.3;
    for (let i = 0; i < P.length - 1; i++) for (let j = 0; j < n; j++) {
      const k = (j + 1) % n, a = P[i][j], b = P[i + 1][j], c = P[i + 1][k], d = P[i][k]; this.quad(mat, a, d, c, b);
      const lu = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), lv = Math.hypot(d[0] - a[0], d[1] - a[1], d[2] - a[2]), U = clamp(Math.round(lu / unit * (.7 + R() * .7)), 1, 9), Vn = clamp(Math.round(lv / unit), 1, 5), at = (u, v) => [0, 1, 2].map(q => lerp(lerp(a[q], b[q], u), lerp(d[q], c[q], u), v));
      for (let u = 0; u < U; u++) for (let v = 0; v < Vn; v++) { const r = R(); if (r > amt) continue; this.plate(r < amt * (o.accent ?? .12) ? (o.alt || 'dark') : mat, at(u / U, v / Vn), at(u / U, (v + 1) / Vn), at((u + 1) / U, (v + 1) / Vn), at((u + 1) / U, v / Vn), .03 + R() * .05, th * (.5 + R() * 1.3)); }
    }
    for (const [i, f] of [[0, 1], [P.length - 1, 0]]) { const m = [st[i][4] || 0, st[i][3] || 0, st[i][0]]; for (let j = 0; j < n; j++) { const k = (j + 1) % n; f ? this.tri(o.cap || mat, m, P[i][k], P[i][j]) : this.tri(o.cap || mat, m, P[i][j], P[i][k]); } } return this;
  }
  // Blade or wing between two sections: root and tip = [x, y, zLeading, zTrailing, thickness].
  wing(mat, root, tip, o = {}) { const N = o.seg || 4, S = i => { const t = i / N, b = o.bow ? Math.sin(t * Math.PI) * o.bow : 0, q = root.map((v, k) => lerp(v, tip[k], t)), z1 = q[2] + (o.sweep || 0) * t * t, z0 = q[3] + (o.sweep || 0) * t * t, m = lerp(z0, z1, .62), nx = -(tip[1] - root[1]), ny = tip[0] - root[0], l = Math.hypot(nx, ny), a = nx / l * q[4] / 2, c = ny / l * q[4] / 2; return [[q[0], q[1] + b, z1], [q[0] + a, q[1] + c + b, m], [q[0] + a * .5, q[1] + c * .5 + b, z0], [q[0] - a * .5, q[1] - c * .5 + b, z0], [q[0] - a, q[1] - c + b, m]]; };
    const rows = Array.from({ length: N + 1 }, (_, i) => S(i)); for (let i = 0; i < N; i++) for (let j = 0; j < 5; j++) { const k = (j + 1) % 5, a = rows[i][j], b = rows[i + 1][j], c = rows[i + 1][k], d = rows[i][k]; this.quad(j === 2 ? (o.edge || mat) : mat, a, b, c, d); if (j !== 2 && this.R() < (o.plates ?? .6)) this.plate(this.R() < .15 ? 'dark' : mat, a, b, c, d, .06, o.th ?? .035); }
    for (let j = 1; j < 4; j++) { const a = rows[N]; this.tri(mat, a[0], a[j], a[j + 1]); } return this; }
  tube(mat, r0, r1, l, x, y, z, seg = 24, open = false) { return this.geo(mat, new THREE.CylinderGeometry(r1, r0, l, seg, 1, open), x, y, z, Math.PI / 2); }
  engine(x, y, z, r, o = {}) {
    this.tube(o.mat || 'hull', r * .98, r * 1.05, r * 1.5, x, y, z + r * .9); this.tube('dark', r * 1.1, r * 1.1, r * .28, x, y, z + r * 1.3); this.tube('trim', r * 1.06, r * 1.06, r * .1, x, y, z + r * .55); this.tube('dark', r * .86, r * 1, r * .7, x, y, z, 24, true); this.tube('dark', r * .55, r * .82, r * .72, x, y, z + .02, 24, true);
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; this.geo('dark', new THREE.BoxGeometry(r * .34, r * .07, r * .9).translate(0, r * .93, 0), x, y, z - r * .22, 0, 0, a); }
    this.geo('jet', new THREE.CircleGeometry(r * .74, 24), x, y, z + r * .15, 0, Math.PI); this.geo('dark', new THREE.ConeGeometry(r * .24, r * .6, 12), x, y, z + r * .0, -Math.PI / 2); this.jets.push({ x, y, z: z - r * .2, r }); return this;
  }
  greeble(mat, x0, x1, y, z0, z1, n, s) { for (let i = 0; i < n; i++) { const w = s * (.3 + this.R()), d = s * (.4 + this.R() * 1.6), h = s * (.15 + this.R() * .5); this.box(this.R() < .25 ? 'dark' : mat, w, h, d, lerp(x0, x1, this.R()), y + h * .3, lerp(z0, z1, this.R())); } return this; }
  build(uv = 5, crease = .62) { // creased normals + box-projected UVs
    const out = {}; for (const m in this.b) {
      const p = new Float32Array(this.b[m]), n = p.length / 3, nor = new Float32Array(p.length), uvs = new Float32Array(n * 2), fn = new Float32Array(p.length), map = new Map(), key = i => `${Math.round(p[i * 3] * 300)},${Math.round(p[i * 3 + 1] * 300)},${Math.round(p[i * 3 + 2] * 300)}`, ks = new Array(n);
      for (let i = 0; i < n; i += 3) { const a = i * 3, ux = p[a + 3] - p[a], uy = p[a + 4] - p[a + 1], uz = p[a + 5] - p[a + 2], vx = p[a + 6] - p[a], vy = p[a + 7] - p[a + 1], vz = p[a + 8] - p[a + 2]; let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; const l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l; for (let j = 0; j < 3; j++) { fn.set([x, y, z], (i + j) * 3); const k = ks[i + j] = key(i + j); let e = map.get(k); if (!e) map.set(k, e = []); e.push(i + j); }
        const ax = Math.abs(x), ay = Math.abs(y), az = Math.abs(z); for (let j = 0; j < 3; j++) { const q = (i + j) * 3; uvs.set(ay >= ax && ay >= az ? [p[q] / uv, p[q + 2] / uv] : ax >= az ? [p[q + 2] / uv, p[q + 1] / uv] : [p[q] / uv, p[q + 1] / uv], (i + j) * 2); } }
      for (let i = 0; i < n; i++) { let x = 0, y = 0, z = 0; const a = fn[i * 3], b = fn[i * 3 + 1], c = fn[i * 3 + 2]; for (const k of map.get(ks[i])) { const q = k * 3; if (a * fn[q] + b * fn[q + 1] + c * fn[q + 2] > crease) { x += fn[q]; y += fn[q + 1]; z += fn[q + 2]; } } const l = Math.hypot(x, y, z) || 1; nor.set([x / l, y / l, z / l], i * 3); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2)); out[m] = g;
    } return { geo: out, jets: this.jets };
  }
}

/* ---------- Designs (nose is +z, metres) ---------- */
const HEX = [[0, 1], [.52, .86], [1, .12], [.78, -.55], [.3, -1], [0, -1]], SLAB = [[0, 1], [.72, 1], [1, .62], [1, -.5], [.74, -1], [0, -1]], ROUND = [[0, 1], [.38, .93], [.72, .7], [.95, .32], [1, -.1], [.82, -.58], [.45, -.9], [0, -1]], KEEL = [[0, 1], [.4, .9], [1, .2], [.55, -.35], [.16, -1], [0, -1]];
const DESIGNS = {
  seraph() { // ceramic interceptor: long blade nose, scythe wings, halo drive
    const k = new Kit(11); k.hull('hull', [[11.6, .05, .05, -.1], [9.4, .34, .3, -.06], [6.4, .78, .58, .02], [3, 1.12, .92, .12], [0, 1.3, 1.1, .2], [-3.2, 1.46, 1.05, .16], [-6, 1.05, .8, .12], [-7.4, .6, .5, .1]], HEX, { plates: .62, th: .045, accent: .1 });
    k.hull('glass', [[6.2, .12, .1, .62], [5, .4, .4, .74], [3.2, .56, .58, .9], [1.4, .5, .5, 1.06], [.2, .2, .2, 1.24]], ROUND, { plates: 0 }); k.box('trim', .1, .12, 6.2, 0, 1.36, -2.6); k.hull('dark', [[8.6, .1, .1, -.42], [4, .5, .3, -.72], [-3, .7, .36, -.86], [-6.6, .3, .2, -.5]], SLAB, { plates: .8, th: .04, alt: 'hull', accent: .3 });
    k.mirror(() => {
      k.wing('hull', [1.1, .1, 2.6, -4.6, .5], [7.6, -.9, 3.6, 1.2, .1], { seg: 6, sweep: 3.2, bow: .5, plates: .7, edge: 'glow' }).wing('trim', [1.25, .3, -1.4, -4.9, .2], [4.2, .9, -5.6, -7.2, .05], { seg: 3, plates: .3 }).wing('hull', [.9, .6, -3.6, -7, .3], [2.3, 3.9, -8.6, -10, .06], { seg: 5, sweep: -1, plates: .5, edge: 'trim' }).wing('dark', [.7, -.5, 0, -4.4, .24], [1.9, -2.3, -3.6, -6, .05], { seg: 3, plates: .4 });
      k.hull('hull', [[1.8, .2, .2, -.05, 1.9], [.6, .52, .5, 0, 1.95], [-3.4, .66, .6, .04, 2], [-6.4, .58, .54, .04, 2]], ROUND, { plates: .5, th: .04 }); k.tube('dark', .4, .34, .5, 1.92, -.02, 1.5); k.engine(2, .04, -7.4, .6); k.box('glow', .05, .06, 3, 2.62, .1, -2.4); k.box('trim', .6, .1, .24, 1.5, .5, -1);
    });
    k.geo('trim', new THREE.TorusGeometry(2.5, .07, 8, 64), 0, .5, -8.6); k.geo('glow', new THREE.TorusGeometry(2.34, .035, 6, 64), 0, .5, -8.6); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + .39; k.geo('trim', new THREE.ConeGeometry(.12, .9, 4).translate(0, 2.95, 0), 0, .5, -8.6, 0, 0, a); } k.engine(0, .1, -8, .5); return k.build(4.2);
  },
  warden() { // slab-sided strike frame, off-centre bridge
    const k = new Kit(23); k.hull('hull', [[9.4, .7, .34, -.2], [8.6, 1.1, .56, -.16], [5, 1.5, .84, 0], [4.6, 1.8, 1.05, 0], [-1, 2, 1.2, .1], [-1.4, 1.6, 1, .1], [-6, 1.7, 1.1, .1], [-7.4, 1.3, .9, .1]], SLAB, { plates: .85, th: .1, unit: 1.5, accent: .2 });
    k.hull('hull', [[2.4, .5, .3, 1.35, .55], [1.6, .74, .55, 1.5, .55], [-2.6, .78, .62, 1.55, .55], [-3.4, .5, .4, 1.45, .55]], SLAB, { plates: .5, th: .06 }); k.box('glass', 1.1, .22, .5, .55, 1.72, 1.7, -.45); for (let i = 0; i < 4; i++) k.box('glow', .04, .07, .34, 1.35, 1.6, .6 - i * .7);
    k.greeble('hull', -1.3, -.2, 1.2, -5, 2, 22, .5).greeble('dark', -1.3, 1.3, -1.35, -5, 4, 24, .55); k.tube('dark', .09, .09, 5, -1.1, 1.5, 3.6, 8); k.tube('dark', .09, .09, 5, -.8, 1.5, 3.6, 8); k.box('hull', .9, .5, 1.6, -.95, 1.5, .4); k.box('dark', .03, 2.4, .03, .3, 3, -2.8); k.box('dark', .03, 1.6, .03, .9, 2.8, -3);
    k.mirror(() => {
      k.hull('hull', [[6.2, .3, .5, -.2, 3.5], [5, .62, .95, -.15, 3.5], [.5, .8, 1.2, -.1, 3.5], [-.2, .62, 1, -.1, 3.5], [-5.6, .78, 1.15, -.1, 3.5], [-6.6, .6, .95, -.1, 3.5]], SLAB, { plates: .85, th: .09, unit: 1.3, accent: .2 });
      for (const z of [3, -.8, -4]) k.box('dark', 1.6, .5, 1.1, 2.3, 0, z); k.box('trim', .1, .5, 4, 4.32, .2, 2.4); k.box('glow', .05, .08, 2.2, 4.34, -.45, 2.6); k.wing('hull', [3.9, .6, -.6, -5.6, .4], [6.9, 2, -4.6, -7, .18], { seg: 2, plates: .8, th: .06 }).wing('dark', [3.9, -.7, 1.6, -3, .34], [6.2, -1.9, -1, -3.8, .14], { seg: 2, plates: .7, th: .05 });
      k.tube('dark', .3, .36, 1.4, 3.5, -.1, 6.2, 8); k.engine(3.5, .32, -7.6, .62, { mat: 'dark' }); k.engine(3.5, -.72, -7.4, .4, { mat: 'dark' }); k.engine(.72, .1, -8.4, .62, { mat: 'dark' });
    }); return k.build(4.6, .8);
  },
  sovereign() { // gilded lancer: swollen shoulders, hooked fins, ribbed spine
    const k = new Kit(37); k.hull('hull', [[10.4, .12, .2, -.5], [8.6, .5, .5, -.36], [6, 1, .9, -.1], [3.2, 1.7, 1.35, .15], [.4, 2.1, 1.6, .3], [-2.6, 1.9, 1.5, .3], [-5.4, 1.4, 1.2, .3], [-7.2, 1, .9, .3]], ROUND, { plates: .55, th: .06, unit: 1.2, alt: 'trim', accent: .25 });
    for (let i = 0; i < 9; i++) { const z = 3.4 - i * 1.15, w = 1.72 + Math.sin((i + 1) / 10 * Math.PI) * .5; k.geo('trim', new THREE.TorusGeometry(1, .06, 6, 30, Math.PI).scale(w, w * .84, 1), 0, .32, z); } k.hull('glass', [[5.6, .16, .1, .74], [4.4, .44, .34, 1], [2.8, .5, .4, 1.4], [1.8, .2, .2, 1.7]], ROUND, { plates: 0 });
    k.wing('trim', [0, 1.7, -.6, -4.6, .22], [.001, 4.4, -6, -7.4, .05], { seg: 5, sweep: -.6, plates: .3 });
    k.mirror(() => {
      k.wing('hull', [1.7, .6, 2.4, -3.4, .8], [5, .9, 1.6, -2.6, .5], { seg: 3, bow: .5, plates: .7, th: .06 }).wing('hull', [4.9, .95, 1.7, -2.7, .55], [6.2, -3.4, 6.2, 4.4, .07], { seg: 7, sweep: 1.2, plates: .5, edge: 'glow' }).wing('trim', [4.7, 1, .6, -3.2, .3], [6.4, 3, -5.4, -6.4, .05], { seg: 4, plates: .3 });
      k.hull('trim', [[3, .15, .15, .92, 4.9], [2, .5, .46, .92, 4.9], [-2.4, .62, .56, .92, 4.9], [-4.6, .5, .46, .92, 4.9]], ROUND, { plates: .5, th: .05, alt: 'hull', accent: .3 }); k.engine(4.9, .92, -5.6, .52); k.engine(.86, .3, -8.3, .72); k.box('glow', .06, .08, 2.6, 2.06, .1, -.8); k.wing('dark', [1.2, -.7, 2, -3, .4], [2.4, -2.6, -.6, -3.4, .08], { seg: 3 });
    }); return k.build(5.4, .55);
  },
  harrow() { // salvager's racer: open truss, mismatched armour, sail vanes
    const k = new Kit(51); k.hull('hull', [[7.6, .5, .4, .2], [6.6, .95, .74, .25], [3.4, 1.15, .95, .3], [2.6, .8, .7, .3]], SLAB, { plates: .8, th: .1, unit: 1, accent: .3 }); k.box('glass', 1.3, .4, 1.1, 0, .92, 5.5, .42); k.tube('dark', .3, .3, 9, 0, .3, -1.6, 12);
    for (const [x, y] of [[.55, .85], [-.55, .85], [.55, -.25], [-.55, -.25]]) k.box('dark', .12, .12, 9, x, y, -1.6); for (let i = 0; i < 8; i++) { const z = 2 - i * 1.1; k.box('dark', 1.2, .1, .1, 0, .85, z); k.box('dark', 1.2, .1, .1, 0, -.25, z); k.box('dark', .1, 1.1, .1, .55, .3, z); k.box('dark', .1, 1.1, .1, -.55, .3, z); k.box('dark', .08, 1.5, .08, .55, .3, z - .55, .78); k.box('dark', .08, 1.5, .08, -.55, .3, z - .55, -.78); }
    k.tube('trim', .62, .62, 2.1, .2, 1.5, -.8, 18); k.tube('hull', .5, .5, 1.7, -.7, 1.3, -3.4, 18); k.hull('hull', [[-4.4, 1, .9, .3], [-5.4, 1.35, 1.2, .3], [-7.6, 1.3, 1.1, .3], [-8.2, 1, .8, .3]], SLAB, { plates: .85, th: .1, unit: .9, accent: .3 }); k.greeble('dark', -1, 1, 1.4, -7.6, -5.2, 18, .45);
    k.mirror(() => { k.box('dark', 3, .22, .4, 2, .3, .4, 0, 0, .06); k.box('dark', 2.6, .16, .3, 2, .3, -2.4, 0, .3); k.hull('hull', [[3.4, .4, .5, .4, 3.6], [2.4, .62, .72, .4, 3.6], [-2.4, .66, .76, .4, 3.6], [-3.4, .5, .6, .4, 3.6]], ROUND, { plates: .75, th: .08, accent: .25 }); k.engine(3.6, .4, -4.5, .62); k.wing('trim', [3.9, 1, 1.8, -1.8, .08], [6.4, 4.4, -1, -3.4, .05], { seg: 5, plates: .9, th: .03 }); k.wing('dark', [3.9, -.2, 1.6, -1.6, .08], [6, -2.7, -.8, -2.8, .05], { seg: 4, plates: .9, th: .03 }); k.box('glow', .05, .07, 1.6, 4.28, .5, .2); });
    k.engine(0, .3, -9.2, .82, { mat: 'dark' }); k.box('dark', .04, 2.8, .04, .5, 2.6, 2.8); return k.build(4, .75);
  }
};
const SHIPS = [
  { id: 'warden', name: 'Warden', note: 'Armoured strike frame. Tough and steady.', cost: 0, hull: '#7f8a95', trim: '#e0662a', metal: .55, rough: 1, jet: [3.2, 1.35, .42], vmax: 238, acc: 62, turn: 1, cool: 1.05, shield: 1.35, bars: [6, 6, 6, 10] },
  { id: 'harrow', name: 'Harrow', note: 'Salvaged truss racer. Quick off the line.', cost: 1500, hull: '#8a5136', trim: '#b9ad98', metal: .5, rough: 1.15, jet: [.35, 2.2, 1.9], vmax: 234, acc: 80, turn: 1.12, cool: 1, shield: .9, bars: [5, 10, 9, 5] },
  { id: 'seraph', name: 'Seraph', note: 'White ceramic interceptor. Turns on a thought.', cost: 3200, hull: '#e6e6e2', trim: '#c79a4a', metal: .12, rough: .62, jet: [.55, 1.35, 3.4], vmax: 250, acc: 70, turn: 1.2, cool: 1.1, shield: .8, bars: [8, 8, 10, 4] },
  { id: 'sovereign', name: 'Sovereign', note: 'Gilded lancer. Nothing is faster flat out.', cost: 5500, hull: '#b8863c', trim: '#e9c878', metal: .95, rough: .62, jet: [3.4, 1.9, .7], vmax: 266, acc: 64, turn: 1.02, cool: 1.2, shield: 1.1, bars: [10, 7, 7, 8] }
];
const RIVALS = [['Skarn Ool', 'sovereign', '#6d2020', '#c9a35a'], ['Vex Tamber', 'seraph', '#22262c', '#c9423a'], ['Bolo Quist', 'warden', '#39566f', '#f0c040'], ['Zhee Marr', 'harrow', '#5f6d3c', '#d8cba8'], ['Orrin Pike', 'warden', '#b9b4a6', '#2a6a78'], ['Nim Dazzo', 'seraph', '#7e8fa8', '#e8e4da'], ['Grub Hallow', 'harrow', '#3e3a3a', '#d06a2a']];

let HULLTEX = null; const geoCache = {};
const flameMat = c => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { c: { value: c }, t: { value: 0 }, p: { value: 0 } },
  vertexShader: 'varying vec2 v; varying float f; void main(){ v = uv; vec3 n = normalize(normalMatrix*normal); vec4 m = modelViewMatrix*vec4(position,1.); f = abs(dot(n, normalize(-m.xyz))); gl_Position = projectionMatrix*m; }',
  fragmentShader: 'varying vec2 v; varying float f; uniform vec3 c; uniform float t,p; float h(float x){ return fract(sin(x*91.7)*4375.5); } void main(){ float y = 1.-v.y; float sh = .72+.28*sin(y*26.-t*50.); float a = pow(1.-y,1.7)*pow(f,1.6)*sh; vec3 k = mix(c, vec3(1.6,1.7,1.9)*max(c.r,max(c.g,c.b))*.6, pow(1.-y,5.)*f); gl_FragColor = vec4(k*a*(.35+p*1.5), 1.); }' });
function makeShip(o, env) {
  HULLTEX ||= hullTextures(); const src = geoCache[o.id] ||= DESIGNS[o.id](), root = new THREE.Group(), body = new THREE.Group(); root.rotation.order = 'YXZ'; root.add(body); const N = new THREE.Vector2(.9, .9), tex = { map: HULLTEX.map, normalMap: HULLTEX.nor, normalScale: N, roughnessMap: HULLTEX.orm, metalnessMap: HULLTEX.orm, envMap: env };
  const P = (c, m, r, x) => new THREE.MeshPhysicalMaterial({ color: c, metalness: m, roughness: r, side: THREE.DoubleSide, ...tex, ...x }), jet = new THREE.Vector3(...o.jet), J = new THREE.Color().setRGB(...o.jet);
  const mats = { hull: P(o.hull, o.metal * 1.2, o.rough, { clearcoat: o.metal < .3 ? .7 : .15, clearcoatRoughness: .2, envMapIntensity: 1.15 }), trim: P(o.trim, .95, .62, { envMapIntensity: 1.3 }), dark: P('#33373d', .9, .95), glass: new THREE.MeshPhysicalMaterial({ color: 0x06090d, metalness: .4, roughness: .04, clearcoat: 1, envMap: env, envMapIntensity: 1.7, side: THREE.DoubleSide }), glow: new THREE.MeshBasicMaterial({ color: J.clone().multiplyScalar(1.1) }), jet: new THREE.MeshBasicMaterial({ color: J.clone().multiplyScalar(1.6) }) };
  for (const m in src.geo) { const g = new THREE.Mesh(src.geo[m], mats[m]); g.castShadow = m === 'hull' || m === 'trim' || m === 'dark'; g.receiveShadow = true; body.add(g); }
  const fm = flameMat(jet), cone = geoCache.cone ||= new THREE.CylinderGeometry(.92, .06, 1, 20, 8, true).rotateX(Math.PI / 2).translate(0, 0, -.5), gl = new THREE.SpriteMaterial({ map: glowTex, color: J, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false }), flames = [];
  for (const j of src.jets) { const f = new THREE.Mesh(cone, fm); f.position.set(j.x, j.y, j.z); body.add(f); const s = new THREE.Sprite(gl); s.position.set(j.x, j.y, j.z - j.r * .5); body.add(s); flames.push({ f, s, r: j.r }); }
  const nav = []; for (const [x, c] of [[-1, 0xff2a18], [1, 0x28ff70]]) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: c, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); s.position.set(x * 5.5, .4, -2); s.scale.setScalar(1.1); body.add(s); nav.push(s); }
  return { o, root, body, mats, flames, fm, gl, nav, jets: src.jets, jet, own: [...Object.values(mats), fm, gl, ...nav.map(n => n.material)] };
}
function animateShip(m, c, t, dt, burn) {
  const th = c.over > 0 ? .08 : (c.throttle ?? 1) * .75 + clamp(c.v / 260, 0, 1) * .25; m.pw = lerp(m.pw ?? th, th + (burn ? 1 : 0), Math.min(1, dt * 7)); m.fm.uniforms.t.value = t; m.fm.uniforms.p.value = m.pw; const fl = .94 + Math.random() * .12;
  for (const { f, s, r } of m.flames) { f.scale.set(r * (1 + m.pw * .12), r * (1 + m.pw * .12), r * (1.6 + m.pw * 6.5) * fl); s.scale.setScalar(r * (2.4 + m.pw * 3.4) * fl); } m.gl.opacity = clamp(.12 + m.pw * .3, 0, .8); const b = (t * .9 + c.i * .37) % 1 < .12 ? 1 : .08; m.nav.forEach(n => { n.material.opacity = b; });
}

/* ---------- Exhaust ribbons ---------- */
class Trail {
  constructor(scene, color, jets, n = 34) {
    const js = [...jets].sort((a, b) => b.r - a.r).slice(0, 2); this.js = js; this.n = n; this.h = js.map(() => []); const V = js.length * n * 2, g = this.g = new THREE.BufferGeometry(), at = (k, s) => { const a = new THREE.BufferAttribute(new Float32Array(V * s), s); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a.array; }; this.p = at('position', 3); this.a = at('al', 1); const ix = []; for (let k = 0; k < js.length; k++) for (let i = 0; i < n - 1; i++) { const a = (k * n + i) * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } g.setIndex(ix);
    this.mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { c: { value: color } }, vertexShader: 'attribute float al; varying float a; void main(){ a = al; gl_Position = projectionMatrix*viewMatrix*vec4(position,1.); }', fragmentShader: 'varying float a; uniform vec3 c; void main(){ gl_FragColor = vec4(c*a*a*.42,1.); }' }); this.m = new THREE.Mesh(g, this.mat); this.m.frustumCulled = false; scene.add(this.m); this.t = 0;
  }
  clear() { this.h.forEach(h => { h.length = 0; }); }
  update(ship, cam, dt, pw) {
    const v = Trail.v, d = Trail.d, e = Trail.e; this.t += dt; const add = this.t > .018; if (add) this.t = 0;
    this.js.forEach((j, k) => { const h = this.h[k]; v.set(j.x, j.y, j.z - j.r).applyMatrix4(ship.body.matrixWorld); if (add || !h.length) { h.unshift([v.x, v.y, v.z, pw]); if (h.length > this.n) h.pop(); } else { h[0][0] = v.x; h[0][1] = v.y; h[0][2] = v.z; }
      for (let i = 0; i < this.n; i++) { const a = h[Math.min(i, h.length - 1)], b = h[Math.min(i + 1, h.length - 1)], c = h[Math.max(0, Math.min(i - 1, h.length - 1))]; d.set(c[0] - b[0], c[1] - b[1], c[2] - b[2]); e.set(cam.position.x - a[0], cam.position.y - a[1], cam.position.z - a[2]).cross(d).normalize(); const f = 1 - i / (this.n - 1), w = j.r * (.35 + .5 * f), o = (k * this.n + i) * 2; this.p.set([a[0] - e.x * w, a[1] - e.y * w, a[2] - e.z * w, a[0] + e.x * w, a[1] + e.y * w, a[2] + e.z * w], o * 3); this.a[o] = this.a[o + 1] = i >= h.length ? 0 : f * a[3]; } });
    this.g.attributes.position.needsUpdate = this.g.attributes.al.needsUpdate = true;
  }
  dispose() { this.m.parent?.remove(this.m); this.g.dispose(); this.mat.dispose(); }
}
Trail.v = new THREE.Vector3(); Trail.d = new THREE.Vector3(); Trail.e = new THREE.Vector3();

/* ---------- Particles ---------- */
class Particles {
  constructor(scene, n = 900) {
    this.n = n; this.i = 0; this.p = Array.from({ length: n }, () => ({ life: 0 })); const g = this.g = new THREE.BufferGeometry(), a = (k, s) => { const b = new THREE.BufferAttribute(new Float32Array(n * s), s); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, b); return b.array; }; this.pos = a('position', 3); this.col = a('tint', 4); this.size = a('size', 2);
    this.mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { h: { value: 800 }, nz: { value: null } }, vertexShader: 'attribute vec4 tint; attribute vec2 size; uniform float h; varying vec4 c; varying float add, r; void main(){ c = tint; add = size.y; r = fract(position.x*.37)*6.; vec4 m = modelViewMatrix*vec4(position,1.); gl_Position = projectionMatrix*m; gl_PointSize = min(size.x*h/max(-m.z,.1), 700.); }', fragmentShader: 'varying vec4 c; varying float add, r; uniform sampler2D nz; void main(){ vec2 q = gl_PointCoord-.5; float d = length(q)*2.; float n = texture2D(nz, mat2(cos(r),sin(r),-sin(r),cos(r))*q*.35+r).r; float a = c.a*smoothstep(1.,.1,d+(1.-add)*(n-.5)*1.3); if(a<.004) discard; gl_FragColor = vec4(c.rgb*a, a*(1.-add)); }' });
    const m = new THREE.Points(g, this.mat); m.frustumCulled = false; m.renderOrder = 5; scene.add(m); this.c = new THREE.Color();
  }
  emit(x, y, z, vx, vy, vz, o) { const q = this.p[this.i = (this.i + 1) % this.n]; if (o.rgb) this.c.copy(o.rgb); else this.c.set(o.color); const k = o.hdr || 1; Object.assign(q, { x, y, z, vx, vy, vz, life: o.life, max: o.life, s0: o.s0, s1: o.s1, a: o.a, g: o.g || 0, add: o.hdr ? 1 : 0, r: this.c.r * k, gr: this.c.g * k, b: this.c.b * k }); }
  clear() { for (const q of this.p) q.life = 0; }
  update(dt) { for (let i = 0; i < this.n; i++) { const q = this.p[i]; if (q.life <= 0) { this.size[i * 2] = 0; this.col[i * 4 + 3] = 0; continue; } q.life -= dt; q.vy -= q.g * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; const t = clamp(1 - q.life / q.max, 0, 1), k = i * 3, j = i * 4; this.pos[k] = q.x; this.pos[k + 1] = q.y; this.pos[k + 2] = q.z; this.col[j] = q.r; this.col[j + 1] = q.gr; this.col[j + 2] = q.b; this.col[j + 3] = q.a * (1 - t) * Math.min(1, t * 9 + .2); this.size[i * 2] = lerp(q.s0, q.s1, t); this.size[i * 2 + 1] = q.add; } for (const k in this.g.attributes) this.g.attributes[k].needsUpdate = true; }
}
