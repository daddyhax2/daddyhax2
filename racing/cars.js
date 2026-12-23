/* Redline Cove: procedural car models, particles, skid marks. */
'use strict';

const CARS = [
  { id: 'kestrel', name: 'Kestrel', note: 'Does everything well', color: '#e8452c', stripe: '#fff3dc', vmax: 88, acc: 21, turn: 1.0, bars: [8, 7, 7] },
  { id: 'marlin', name: 'Marlin', note: 'Fastest on the straights', color: '#14808a', stripe: '#ffc53d', vmax: 92, acc: 18.5, turn: .93, bars: [10, 5, 5] },
  { id: 'gecko', name: 'Gecko', note: 'Grips and launches hard', color: '#f5b417', stripe: '#17323a', vmax: 85, acc: 24, turn: 1.1, bars: [6, 10, 10] }
];
const RIVALS = [
  ['Mako', '#2d5fa8', '#fff3dc'], ['Juno', '#f2efe6', '#e8452c'], ['Rook', '#23272e', '#ffc53d'], ['Pepper', '#c22f5c', '#fff3dc'],
  ['Dune', '#d98a3d', '#17323a'], ['Vesper', '#6a4090', '#ffc53d'], ['Otto', '#4d8a45', '#fff3dc']
];

// Skin a list of [z, halfWidth, yBottom, yTop] stations with rounded-box cross sections.
function loft(st, seg = 20, pw = 4) {
  const pos = [], idx = [];
  for (const [z, w, y0, y1] of st) for (let i = 0; i < seg; i++) {
    const a = i / seg * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), e = 2 / pw;
    pos.push(w * Math.sign(c) * Math.abs(c) ** e, (y0 + y1) / 2 + (y1 - y0) / 2 * Math.sign(s) * Math.abs(s) ** e, z);
  }
  for (let r = 0; r < st.length - 1; r++) for (let i = 0; i < seg; i++) { const a = r * seg + i, b = r * seg + (i + 1) % seg; idx.push(a, a + seg, b, b, a + seg, b + seg); }
  for (const r of [0, st.length - 1]) { const c = pos.length / 3; pos.push(0, (st[r][2] + st[r][3]) / 2, st[r][0]); for (let i = 0; i < seg; i++) { const a = r * seg + i, b = r * seg + (i + 1) % seg; r ? idx.push(c, b, a) : idx.push(c, a, b); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const BODY = [[2.32, .70, .30, .47], [2.2, .86, .22, .56], [1.85, .97, .19, .66], [1.35, 1.0, .18, .77], [.7, .97, .18, .84], [0, .95, .18, .89], [-.8, .98, .18, .93], [-1.4, 1.04, .19, .98], [-1.95, 1.0, .24, .98], [-2.22, .92, .34, .93], [-2.3, .84, .42, .86]];
let shared = null;
function carParts() {
  if (shared) return shared;
  const top = z => { for (let i = 0; i < BODY.length - 1; i++) if (z <= BODY[i][0] && z >= BODY[i + 1][0]) { const t = (BODY[i][0] - z) / (BODY[i][0] - BODY[i + 1][0]); return lerp(BODY[i][3], BODY[i + 1][3], t); } return .5; };
  const stripe = side => { const p = [], ix = []; const zs = []; for (let z = 2.25; z >= -2.2; z -= .15) zs.push(z); zs.forEach(z => p.push(side * .1, top(z) + .012, z, side * .34, top(z) + .008, z)); for (let i = 0; i < zs.length - 1; i++) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); return g; };
  const spokes = []; for (let i = 0; i < 5; i++) spokes.push([box(.05, .25, .075, 0, .13, 0).rotateX(i / 5 * Math.PI * 2), '#dfe3e4']);
  const wheel = merge([[cyl(.37, .37, .3, 20).rotateZ(Math.PI / 2), '#16171a'], [cyl(.27, .27, .31, 16).rotateZ(Math.PI / 2), '#33363b'], ...[-.15, .15].flatMap(x => spokes.map(([g, c]) => [g.clone().translate(x, 0, 0), c])), [cyl(.06, .06, .37, 8).rotateZ(Math.PI / 2), '#e8452c']]);
  const arches = []; for (const z of [1.4, -1.4]) for (const x of [-1, 1]) arches.push([cyl(.45, .45, .3, 18).rotateZ(Math.PI / 2).translate(x * .885, .38, z), '#0f1013']);
  const dark = merge([...arches, [box(1.7, .07, .5, 0, .2, 2.12), '#17181b'], [box(1.5, .2, .3, 0, .33, -2.2), '#17181b'], [box(.08, .1, 3, -1.0, .2, 0), '#17181b'], [box(.08, .1, 3, 1.0, .2, 0), '#17181b'], [box(.07, .3, .22, -.62, 1.08, -1.98), '#17181b'], [box(.07, .3, .22, .62, 1.08, -1.98), '#17181b'], [cyl(.08, .09, .2, 10).rotateX(Math.PI / 2).translate(-.42, .36, -2.36), '#8b8f93'], [cyl(.08, .09, .2, 10).rotateX(Math.PI / 2).translate(.42, .36, -2.36), '#8b8f93'], [box(.7, .12, .04, 0, .4, 2.31), '#0c0d0f']]);
  shared = {
    body: loft(BODY), wheel, dark, stripes: [stripe(-1), stripe(1)],
    glass: loft([[1.02, .60, .74, .80], [.32, .75, .74, 1.2], [-.25, .74, .74, 1.29], [-.9, .70, .74, 1.24], [-1.75, .55, .8, .97]]),
    roof: loft([[.12, .56, 1.15, 1.25], [-.25, .62, 1.18, 1.315], [-.85, .60, 1.14, 1.275], [-1.1, .52, 1.08, 1.19]]),
    wing: merge([[box(1.86, .05, .4, 0, 1.25, -2.03).rotateX(0), '#ffffff'], [box(.05, .2, .46, -.93, 1.2, -2.03), '#ffffff'], [box(.05, .2, .46, .93, 1.2, -2.03), '#ffffff']]),
    mirror: merge([[box(.24, .14, .16, -1.02, .98, .55), '#ffffff'], [box(.24, .14, .16, 1.02, .98, .55), '#ffffff']]),
    head: merge([[box(.42, .1, .2, -.56, .56, 2.1).rotateY(0), '#ffffff'], [box(.42, .1, .2, .56, .56, 2.1), '#ffffff']]),
    tail: merge([[box(.62, .09, .06, -.48, .74, -2.29), '#ffffff'], [box(.62, .09, .06, .48, .74, -2.29), '#ffffff']]),
    darkMat: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .6, metalness: .2 }),
    glassMat: new THREE.MeshStandardMaterial({ color: 0x0d1a20, roughness: .06, metalness: .6 }),
    headMat: new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff0c4, emissiveIntensity: 1.4 })
  };
  return shared;
}
function makeCar(color, stripe, env) {
  const P = carParts(), root = new THREE.Group(), tilt = new THREE.Group(); root.rotation.order = 'YXZ'; root.add(tilt);
  P.glassMat.envMap = env;
  const paint = new THREE.MeshPhysicalMaterial({ color, roughness: .32, metalness: .25, clearcoat: 1, clearcoatRoughness: .08, envMap: env, envMapIntensity: 1.1 });
  const trim = new THREE.MeshStandardMaterial({ color: stripe, roughness: .4, envMap: env, envMapIntensity: .8, side: THREE.DoubleSide });
  const tailMat = new THREE.MeshStandardMaterial({ color: 0x7a0d0d, emissive: 0xff2010, emissiveIntensity: .7 });
  const add = (g, m, sh) => { const o = new THREE.Mesh(g, m); o.castShadow = !!sh; tilt.add(o); return o; };
  add(P.body, paint, true); add(P.glass, P.glassMat, true); add(P.roof, paint); add(P.wing, trim, true); add(P.mirror, paint);
  P.stripes.forEach(s => { s.computeVertexNormals(); add(s, trim); }); add(P.dark, P.darkMat); add(P.head, P.headMat); add(P.tail, tailMat);
  const wheels = [];
  for (const [x, z] of [[-.93, 1.4], [.93, 1.4], [-.93, -1.4], [.93, -1.4]]) { const pivot = new THREE.Group(), w = new THREE.Mesh(P.wheel, P.darkMat); pivot.position.set(x, .37, z); w.castShadow = true; pivot.add(w); root.add(pivot); wheels.push({ pivot, w }); }
  const flames = [-.42, .42].map(x => { const f = new THREE.Mesh(new THREE.ConeGeometry(.13, 1, 8).rotateX(-Math.PI / 2).translate(0, 0, -.5), new THREE.MeshBasicMaterial({ color: 0x9fe8ff, transparent: true, opacity: .9, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); f.position.set(x, .36, -2.42); f.visible = false; tilt.add(f); return f; });
  return { root, tilt, wheels, flames, paint, trim, tailMat };
}

/* ---------- Particles ---------- */
class Particles {
  constructor(scene, n = 420) {
    this.n = n; this.i = 0; this.p = Array.from({ length: n }, () => ({ life: 0 }));
    const g = this.g = new THREE.BufferGeometry(), a = (k, s) => { const b = new THREE.BufferAttribute(new Float32Array(n * s), s); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, b); return b.array; };
    this.pos = a('position', 3); this.col = a('tint', 4); this.size = a('size', 1);
    this.mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { h: { value: 800 } },
      vertexShader: 'attribute vec4 tint; attribute float size; uniform float h; varying vec4 c; void main(){ c = tint; vec4 m = modelViewMatrix*vec4(position,1.); gl_Position = projectionMatrix*m; gl_PointSize = min(size*h/max(-m.z,.1), 400.); }',
      fragmentShader: 'varying vec4 c; void main(){ float d = length(gl_PointCoord-.5)*2.; float a = c.a*smoothstep(1.,.25,d); if(a<.01) discard; gl_FragColor = vec4(c.rgb,a); }' });
    const m = new THREE.Points(g, this.mat); m.frustumCulled = false; m.renderOrder = 5; scene.add(m); this.c = new THREE.Color();
  }
  emit(x, y, z, vx, vy, vz, o) { const q = this.p[this.i = (this.i + 1) % this.n]; this.c.set(o.color).convertLinearToSRGB(); Object.assign(q, { x, y, z, vx, vy, vz, life: o.life, max: o.life, s0: o.s0, s1: o.s1, a: o.a, g: o.g || 0, r: this.c.r, gr: this.c.g, b: this.c.b }); }
  clear() { for (const q of this.p) q.life = 0; }
  update(dt) {
    for (let i = 0; i < this.n; i++) {
      const q = this.p[i]; if (q.life <= 0) { this.size[i] = 0; this.col[i * 4 + 3] = 0; continue; }
      q.life -= dt; q.vy -= q.g * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; const t = clamp(1 - q.life / q.max, 0, 1);
      this.pos.set([q.x, q.y, q.z], i * 3); this.col.set([q.r, q.gr, q.b, q.a * (1 - t)], i * 4); this.size[i] = lerp(q.s0, q.s1, t);
    }
    for (const k in this.g.attributes) this.g.attributes[k].needsUpdate = true;
  }
}

/* ---------- Skid marks ---------- */
class Skids {
  constructor(scene, n = 900) {
    this.n = n; this.i = 0; this.last = [null, null];
    this.g = new THREE.BufferGeometry(); this.a = new THREE.BufferAttribute(new Float32Array(n * 18), 3); this.a.setUsage(THREE.DynamicDrawUsage); this.g.setAttribute('position', this.a);
    const m = new THREE.Mesh(this.g, new THREE.MeshBasicMaterial({ color: 0x141216, transparent: true, opacity: .42, side: THREE.DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 })); m.frustumCulled = false; m.renderOrder = 1; scene.add(m);
  }
  add(w, x, y, z, rx, rz) {
    const L = this.last[w], q = [x - rx * .13, y, z - rz * .13, x + rx * .13, y, z + rz * .13];
    if (L && Math.hypot(L[0] - q[0], L[2] - q[2]) < .5) return;
    if (L && Math.hypot(L[0] - q[0], L[2] - q[2]) < 6) { this.a.array.set([...L, q[0], q[1], q[2], L[3], L[4], L[5], q[3], q[4], q[5], q[0], q[1], q[2]], this.i * 18); this.i = (this.i + 1) % this.n; this.a.needsUpdate = true; }
    this.last[w] = q;
  }
  lift() { this.last[0] = this.last[1] = null; }
  clear() { this.a.array.fill(0); this.a.needsUpdate = true; this.lift(); }
}
