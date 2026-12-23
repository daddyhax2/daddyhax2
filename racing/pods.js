/* Afterburn: procedural racing pods (two towed turbines, an energy binder and a cockpit) and particles. */
'use strict';

// r, len: engine radius and length. gap: engine spacing. shape: 0 round, 1 tapered, 2 flared. fins: per engine.
const PODS = [
  { id: 'vulture', name: 'Vulture', note: 'Balanced, runs cool', color: '#e8571a', stripe: '#ffe9c4', r: 1.2, len: 7.2, gap: 2.9, shape: 0, fins: 3, vmax: 232, acc: 58, turn: 1, cool: 1.15, bars: [8, 7, 7] },
  { id: 'longtooth', name: 'Longtooth', note: 'Huge engines, huge top speed', color: '#5b3fa8', stripe: '#ffc23d', r: 1.36, len: 10, gap: 3.3, shape: 1, fins: 2, vmax: 243, acc: 50, turn: .92, cool: .95, bars: [10, 5, 5] },
  { id: 'gnat', name: 'Gnat', note: 'Tiny, twitchy and quick away', color: '#14968c', stripe: '#fff0d8', r: .98, len: 5.2, gap: 2.4, shape: 2, fins: 4, vmax: 225, acc: 68, turn: 1.11, cool: 1, bars: [6, 10, 10] }
];
const RIVALS = [
  { name: 'Skarn Ool', color: '#b3202c', stripe: '#f4e2c0', r: 1.4, len: 9, gap: 3.3, shape: 0, fins: 2 }, { name: 'Vex Tamber', color: '#e9e2d2', stripe: '#2d6fb0', r: 1, len: 8.4, gap: 2.7, shape: 1, fins: 3 },
  { name: 'Bolo Quist', color: '#2d6fb0', stripe: '#ffc23d', r: 1.3, len: 6, gap: 3, shape: 2, fins: 2 }, { name: 'Zhee Marr', color: '#d9a21b', stripe: '#33211c', r: 1.05, len: 7, gap: 2.6, shape: 0, fins: 4 },
  { name: 'Orrin Pike', color: '#39434f', stripe: '#ff5a2c', r: 1.25, len: 7.8, gap: 3, shape: 1, fins: 2 }, { name: 'Nim Dazzo', color: '#c2447e', stripe: '#fff0d8', r: .9, len: 5.6, gap: 2.4, shape: 2, fins: 3 },
  { name: 'Grub Hallow', color: '#5f8a34', stripe: '#f4e2c0', r: 1.5, len: 6.4, gap: 3.4, shape: 0, fins: 3 }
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

const SHELLS = [ // [radius, position along the engine, 1 = intake]
  [[.86, 1], [1.02, .985], [1.1, .93], [1.12, .8], [1.06, .55], [.95, .3], [.78, .12], [.64, .03]],
  [[.9, 1], [1.06, .985], [1.12, .92], [1.0, .74], [.84, .5], [.72, .28], [.64, .1], [.6, .03]],
  [[.94, 1], [1.14, .98], [1.2, .9], [.96, .72], [.86, .5], [.96, .25], [.9, .1], [.7, .03]]
];
const DARK = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5, metalness: .55, side: THREE.DoubleSide }), HOT = () => new THREE.MeshBasicMaterial({ color: 0xffa040, transparent: true, opacity: .9, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide });
function makePod(o, env) {
  DARK.envMap = env; const { r, len, gap } = o, root = new THREE.Group(), body = new THREE.Group(); root.rotation.order = 'YXZ'; root.add(body);
  const paint = new THREE.MeshPhysicalMaterial({ color: o.color, roughness: .42, metalness: .45, clearcoat: .6, clearcoatRoughness: .25, envMap: env, side: THREE.DoubleSide }), trim = new THREE.MeshStandardMaterial({ color: o.stripe, roughness: .5, metalness: .3, envMap: env, side: THREE.DoubleSide });
  const own = [paint, trim], mesh = (g, m, to, cast) => { const k = new THREE.Mesh(g, m); k.castShadow = !!cast; to.add(k); return k; };
  const zAt = t => (t - .5) * len, rAt = t => { const s = SHELLS[o.shape]; for (let i = 0; i < s.length - 1; i++) if (t <= s[i][1] && t >= s[i + 1][1]) return r * lerp(s[i][0], s[i + 1][0], (s[i][1] - t) / (s[i][1] - s[i + 1][1])); return r; };
  const shell = new THREE.LatheGeometry(SHELLS[o.shape].map(([a, t]) => new THREE.Vector2(a * r, zAt(t))).reverse(), 26).rotateX(Math.PI / 2);
  const band = (t, w) => new THREE.CylinderGeometry(rAt(t) * 1.02, rAt(t - w) * 1.02, w * len, 26, 1, true).rotateX(Math.PI / 2).translate(0, 0, zAt(t - w / 2));
  const Z = (g, a) => g.rotateZ(a), det = [[new THREE.TorusGeometry(r * .95, r * .09, 8, 26).translate(0, 0, zAt(1)), '#c9ccd0'], [new THREE.CylinderGeometry(r * .84, r * .84, len * .16, 20, 1, true).rotateX(Math.PI / 2).translate(0, 0, zAt(.92)), '#17171b'], [new THREE.CircleGeometry(r * .84, 20).translate(0, 0, zAt(.85)), '#0c0c10'], [new THREE.CylinderGeometry(r * .58, r * .74, len * .12, 18, 1, true).rotateX(-Math.PI / 2).translate(0, 0, zAt(.0)), '#4a4448'], [new THREE.TorusGeometry(r * .66, r * .07, 6, 20).translate(0, 0, zAt(-.05)), '#8b8488']];
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + .3; det.push([Z(new THREE.CylinderGeometry(r * .07, r * .07, len * .5, 6).rotateX(Math.PI / 2).translate(r * 1.02, 0, zAt(.42)), a), i % 2 ? '#8d8a88' : '#5b5254']); }
  for (let i = 0; i < 4; i++) det.push([Z(box(r * .3, r * .34, len * .1, r * .98, 0, zAt(.62)), i * Math.PI / 2 + .8), '#5a565c']);
  const finG = side => merge(Array.from({ length: o.fins }, (_, i) => { const a = (side > 0 ? 0 : Math.PI) + (i - (o.fins - 1) / 2) * .75, s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(r * 1.0, -len * .16); s.lineTo(r * 1.0, -len * .25); s.lineTo(0, -len * .24); return [Z(new THREE.ExtrudeGeometry(s, { depth: .07, bevelEnabled: false }).rotateX(Math.PI / 2).translate(r * .75, 0, zAt(.3)), a), '#ffffff']; }));
  const detG = merge(det), bladeG = merge([...Array.from({ length: 11 }, (_, i) => [Z(box(r * .62, .03, .34, r * .46, 0, 0).rotateX(.6), i / 11 * Math.PI * 2), '#a9adb2']), [new THREE.ConeGeometry(r * .26, r * .5, 12).rotateX(Math.PI / 2).translate(0, 0, r * .16), '#d8d2c8']]);
  const flapG = box(r * .85, .08, len * .15, 0, r * 1.13, -len * .075), engines = [];
  for (const side of [-1, 1]) {
    const g = new THREE.Group(), e = { g, side, flaps: [], x: side * gap, z: 4 }; body.add(g); mesh(shell, paint, g, true); mesh(band(.76, .07), trim, g); mesh(band(.22, .05), trim, g); mesh(detG, DARK, g, true); mesh(finG(side), trim, g, true);
    e.blades = mesh(bladeG, DARK, g); e.blades.position.z = zAt(.9);
    for (let i = 0; i < 3; i++) { const a = new THREE.Group(); a.rotation.z = i * Math.PI * 2 / 3; const f = mesh(flapG.clone().translate(0, -r * 1.13, 0), trim, a); f.position.set(0, r * 1.13, zAt(.72)); g.add(a); e.flaps.push(f); }
    e.core = mesh(new THREE.CircleGeometry(r * .62, 18).rotateY(Math.PI).translate(0, 0, zAt(-.03)), new THREE.MeshBasicMaterial({ color: 0xffc070, fog: false }), g);
    e.f1 = mesh(new THREE.ConeGeometry(r * .66, 1, 14, 1, true).rotateX(-Math.PI / 2).translate(0, 0, -.5), HOT(), g); e.f2 = mesh(new THREE.ConeGeometry(r * .36, 1, 10, 1, true).rotateX(-Math.PI / 2).translate(0, 0, -.5), HOT(), g); e.f1.position.z = e.f2.position.z = zAt(-.05); e.f2.material.color.set(0xfff0c8); own.push(e.core.material, e.f1.material, e.f2.material); engines.push(e);
  }
  /* Cockpit, towed behind on two cables */
  const cab = new THREE.Group(); body.add(cab); cab.position.set(0, 0, -6);
  mesh(loft([[2.3, .22, .12, .36], [1.7, .6, -.12, .56], [.8, .92, -.34, .74], [-.3, 1.0, -.4, .8], [-1.3, .84, -.3, .86], [-2.0, .5, -.06, .72]], 18, 3), paint, cab, true);
  mesh(merge([[box(1.1, .1, 1.5, 0, .8, -.2), '#151419'], [box(.95, .8, .22, 0, 1.12, -1.0), '#4a2d22'], [box(.62, .5, .42, 0, 1.0, -.62), '#8a6a44'], [new THREE.SphereGeometry(.3, 12, 9).translate(0, 1.48, -.6), '#efe4cc'], [box(.44, .13, .2, 0, 1.5, -.36), '#1c1a20'], [cyl(.36, .5, .7, 12).rotateX(Math.PI / 2).translate(0, .3, -2.2), '#4a4448'], [box(.1, .1, 2.2, -1.02, .1, -.2), '#8d8a88'], [box(.1, .1, 2.2, 1.02, .1, -.2), '#8d8a88'], [cyl(.03, .04, 1.4, 5, .5, 1.3, -1.6), '#8d8a88']]), DARK, cab, true);
  mesh(merge([[box(1.5, .07, .9, -1.4, .25, -1.3).rotateZ(-.16), '#ffffff'], [box(1.5, .07, .9, 1.4, .25, -1.3).rotateZ(.16), '#ffffff'], [box(.07, .8, .8, 0, 1.05, -1.75), '#ffffff']]), trim, cab, true);
  const wind = mesh(new THREE.CylinderGeometry(.62, .78, .62, 14, 1, true, -1.1, 2.2).translate(0, 1.02, -.15), new THREE.MeshStandardMaterial({ color: 0xaadfff, transparent: true, opacity: .4, roughness: .05, side: THREE.DoubleSide }), cab); own.push(wind.material);
  const tailM = new THREE.MeshBasicMaterial({ color: 0xffb860, fog: false }); own.push(tailM); mesh(new THREE.CircleGeometry(.36, 14).rotateY(Math.PI).translate(0, .3, -2.56), tailM, cab);
  const cables = []; for (const e of engines) for (const y of [-.1, .22]) { const c = mesh(cyl(.055, .055, 1, 6).rotateX(Math.PI / 2).translate(0, 0, .5), DARK2, body); c.userData = { e, y }; cables.push(c); }
  /* Energy binder between the engines */
  const BN = 12, bp = new Float32Array(BN * 6), bg = new THREE.BufferGeometry(), bi = []; bg.setAttribute('position', new THREE.BufferAttribute(bp, 3)); for (let i = 0; i < BN - 1; i++) { const a = i * 2; bi.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } bg.setIndex(bi);
  const beam = mesh(bg, new THREE.MeshBasicMaterial({ color: 0xd58cff, transparent: true, opacity: .95, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }), body), beam2 = mesh(bg, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .5, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }), body); beam.frustumCulled = beam2.frustumCulled = false; own.push(beam.material, beam2.material);
  return { o, root, body, engines, cab, cables, beam: { g: bg, p: bp, n: BN, m: beam }, paint, trim, len, r, zAt, own, sway: 0, swayV: 0 };
}
const DARK2 = new THREE.MeshStandardMaterial({ color: 0x2a2528, roughness: .6, metalness: .4 });
const zAxis = new THREE.Vector3(0, 0, 1), tA = new THREE.Vector3(), tB = new THREE.Vector3();
// c: racer state. heat 0..1 tints the exhaust, burn is boosting.
function animatePod(m, c, t, dt, burn) {
  const v = clamp(c.v / 230, 0, 1.2), i = c.i * 1.7;
  // The cockpit swings behind the engines like a trailer.
  const want = clamp(-c.slip * .035 + c.steer * v * 1.7, -2.4, 2.4); m.swayV += ((want - m.sway) * 46 - m.swayV * 7) * dt; m.sway += m.swayV * dt;
  m.cab.position.set(m.sway, .25 + Math.sin(t * 2.6 + i) * .14, -6); m.cab.rotation.set(Math.sin(t * 2.1 + i) * .03, Math.atan2(-m.sway, 7) * -1, m.swayV * .02 - c.steer * .12);
  for (const e of m.engines) {
    const j = v * .05; e.g.position.set(e.x + (Math.random() - .5) * j, .45 + Math.sin(t * 3.1 + e.side * 1.3 + i) * .13 - e.side * c.steer * .35 + (Math.random() - .5) * j, e.z + c.steer * -e.side * .35);
    e.g.rotation.set(Math.sin(t * 2.3 + e.side + i) * .02 + (c.brake ? .05 : 0), -c.steer * .12, 0); e.blades.rotation.z += dt * (6 + v * 40) * e.side;
    const open = c.brake || c.drift === -e.side ? 1 : 0; for (const f of e.flaps) f.rotation.x += ((open ? .85 : 0) - f.rotation.x) * Math.min(1, dt * 12);
    const p = c.over > 0 ? .12 : (c.throttle ?? 1) * (.55 + v * .6) + (burn ? 1.4 : 0), L = Math.max(.05, p * (2.8 + Math.random() * 1.1)) * m.r; e.f1.scale.set(1, 1, L); e.f2.scale.set(1, 1, L * .62);
    e.f1.material.color.set(burn ? (c.heat > .75 ? 0xff5030 : 0x59b8ff) : 0xff7a24); e.f1.material.opacity = .35 + p * .3; e.core.material.color.set(c.over > 0 ? 0x5a2015 : burn ? 0xd8f2ff : 0xffb860);
  }
  for (const k of m.cables) { const { e, y } = k.userData; tA.set(m.sway + e.side * .3, .35 + m.cab.position.y - .25, -4.1); tB.set(e.g.position.x - e.side * m.r * .35, e.g.position.y + y * 2, e.g.position.z + m.zAt(.16)); k.position.copy(tA); tB.sub(tA); const l = tB.length(); k.quaternion.setFromUnitVectors(zAxis, tB.divideScalar(l)); k.scale.set(1, 1, l); }
  const B = m.beam, a = m.engines[0].g.position, b = m.engines[1].g.position, bz = m.zAt(.66); for (let q = 0; q < B.n; q++) { const f = q / (B.n - 1), edge = Math.sin(f * Math.PI), x = lerp(a.x + m.r, b.x - m.r, f), y = lerp(a.y, b.y, f) + (Math.random() - .5) * .75 * edge, w = .07 + Math.random() * .13; B.p.set([x, y - w, a.z + bz + (Math.random() - .5) * .5 * edge, x, y + w, a.z + bz], q * 6); } B.g.attributes.position.needsUpdate = true; B.m.material.opacity = c.over > 0 ? Math.random() * .5 : .95;
}

/* ---------- Particles ---------- */
class Particles {
  constructor(scene, n = 1100) {
    this.n = n; this.i = 0; this.p = Array.from({ length: n }, () => ({ life: 0 }));
    const g = this.g = new THREE.BufferGeometry(), a = (k, s) => { const b = new THREE.BufferAttribute(new Float32Array(n * s), s); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, b); return b.array; };
    this.pos = a('position', 3); this.col = a('tint', 4); this.size = a('size', 1);
    this.mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { h: { value: 800 } },
      vertexShader: 'attribute vec4 tint; attribute float size; uniform float h; varying vec4 c; void main(){ c = tint; vec4 m = modelViewMatrix*vec4(position,1.); gl_Position = projectionMatrix*m; gl_PointSize = min(size*h/max(-m.z,.1), 600.); }',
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

