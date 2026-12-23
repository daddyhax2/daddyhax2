/* Redline Cove: track, terrain, sea, sky and scenery. Everything is generated, there are no asset files. */
'use strict';

const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const angDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const mod = (a, n) => ((a % n) + n) % n;
function rng(seed) { return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

const SUN = new THREE.Vector3(0.42, 0.40, -0.81).normalize();
const ROAD = 11, KERB = 12.3, WALL = 16.1, RAIL = 17.2;

/* ---------- Track ---------- */
// Control points: x, z, height. Move these to redesign the circuit.
const LAYOUT = [
  [-50, -345, 5], [200, -330, 6], [390, -260, 9], [440, -110, 15], [350, 0, 23], [210, 15, 27],
  [150, 115, 31], [240, 215, 33], [395, 250, 27], [425, 375, 19], [285, 440, 13], [80, 400, 9], [-40, 280, 12],
  [-90, 130, 19], [-205, 60, 23], [-330, 110, 18], [-450, 60, 12], [-495, -90, 8], [-440, -260, 5], [-300, -330, 5]
];
const Track = (() => {
  const curve = new THREE.CatmullRomCurve3(LAYOUT.map(p => new THREE.Vector3(p[0], p[2], p[1])), true, 'centripetal');
  curve.arcLengthDivisions = 4000;
  const len = curve.getLength(), n = Math.round(len / 2.5), ds = len / n;
  const F = () => new Float32Array(n);
  const x = F(), y = F(), z = F(), tx = F(), tz = F(), k = F(), h = F(), slope = F(), vmax = F();
  for (let i = 0; i < n; i++) { const p = curve.getPointAt(i / n); x[i] = p.x; y[i] = p.y; z[i] = p.z; }
  for (let i = 0; i < n; i++) {
    const a = (i + n - 1) % n, b = (i + 1) % n, dx = x[b] - x[a], dz = z[b] - z[a], l = Math.hypot(dx, dz);
    tx[i] = dx / l; tz[i] = dz / l; h[i] = Math.atan2(dx, dz); slope[i] = (y[b] - y[a]) / l;
  }
  // Signed curvature, positive for a right-hand bend, smoothed.
  const raw = F();
  for (let i = 0; i < n; i++) raw[i] = -angDiff(h[(i + 1) % n], h[(i + n - 1) % n]) / (2 * ds);
  for (let i = 0; i < n; i++) { let s = 0; for (let j = -5; j <= 5; j++) s += raw[(i + j + n) % n]; k[i] = s / 11; }
  // Fastest sensible speed at each point: cornering limit, then a backward braking pass.
  for (let i = 0; i < n; i++) vmax[i] = Math.min(90, Math.sqrt(52 / Math.max(1e-4, Math.abs(k[i]))));
  for (let i = 2 * n; i-- > 0;) { const a = i % n, b = (i + 1) % n; vmax[a] = Math.min(vmax[a], Math.sqrt(vmax[b] ** 2 + 2 * 26 * ds)); }

  // World position of (distance along track, metres right of centre).
  function at(s, lat, out) {
    const f = mod(s, len) / ds, i = Math.floor(f) % n, j = (i + 1) % n, t = f - Math.floor(f);
    const ux = lerp(tx[i], tx[j], t), uz = lerp(tz[i], tz[j], t);
    out.x = lerp(x[i], x[j], t) - uz * lat; out.z = lerp(z[i], z[j], t) + ux * lat; out.y = lerp(y[i], y[j], t);
    out.h = Math.atan2(ux, uz); out.slope = lerp(slope[i], slope[j], t); out.k = lerp(k[i], k[j], t); out.i = i;
    return out;
  }
  // Nearest point on the track, searching around a known index.
  function locate(px, pz, hint, range, out) {
    let best = 1e9, bi = hint;
    for (let o = -range; o <= range; o++) { const i = mod(hint + o, n), d = (px - x[i]) ** 2 + (pz - z[i]) ** 2; if (d < best) { best = d; bi = i; } }
    const dx = px - x[bi], dz = pz - z[bi], along = dx * tx[bi] + dz * tz[bi];
    out.i = bi; out.s = mod(bi * ds + along, len); out.lat = -dx * tz[bi] + dz * tx[bi];
    out.y = y[bi] + slope[bi] * along; out.h = h[bi]; out.slope = slope[bi]; out.k = k[bi];
    return out;
  }
  const pads = [0.085, 0.3, 0.545, 0.70, 0.9].map((f, i) => ({ s: f * len, lat: [4, -4, 4, -3, 0][i] }));
  return { n, len, ds, x, y, z, tx, tz, k, h, slope, vmax, at, locate, pads };
})();

/* ---------- Geometry helpers ---------- */
// Merge [geometry, colour] parts into a single vertex-coloured geometry.
function merge(parts) {
  const pos = [], nor = [], col = [], c = new THREE.Color();
  for (const [g0, color] of parts) {
    const g = g0.index ? g0.toNonIndexed() : g0; g.computeVertexNormals(); c.set(color);
    pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array);
    for (let i = 0; i < g.attributes.position.count; i++) col.push(c.r, c.g, c.b);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}
const box = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
const cyl = (a, b, h, seg, x = 0, y = 0, z = 0) => new THREE.CylinderGeometry(a, b, h, seg).translate(x, y, z);

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

const SKY_GLSL = `
  uniform vec3 sun;
  float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
    return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
  float fbm(vec2 p){ float a = .5, s = 0.; for(int i=0;i<5;i++){ s += a*vnoise(p); p = p*2.03+17.; a *= .5; } return s; }
  vec3 skyBase(vec3 d){
    float y = max(d.y, 0.);
    vec3 c = mix(vec3(1.0,.66,.36), vec3(.42,.70,.72), smoothstep(0., .22, y));
    c = mix(c, vec3(.045,.23,.40), smoothstep(.12, .85, y));
    float s = max(dot(d, sun), 0.);
    return c + vec3(1.,.55,.22) * (pow(s, 6.)*.22 + pow(s, 60.)*.5);
  }`;
const FOG = new THREE.Color().setRGB(0.93, 0.66, 0.42);

/* ---------- World ---------- */
function buildWorld(scene, renderer) {
  const R = rng(77), T = Track, W = { tick: [] };

  /* Lights */
  scene.fog = new THREE.Fog(FOG, 260, 1900);
  scene.add(new THREE.HemisphereLight(0xbfe3ee, 0xe0a070, 1.75));
  const sun = new THREE.DirectionalLight(0xffdfae, 3.4);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -75, right: 75, top: 75, bottom: -75, near: 10, far: 420 });
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.06;
  scene.add(sun, sun.target); W.sun = sun;

  /* Sky */
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { sun: { value: SUN }, time: { value: 0 } },
    vertexShader: 'varying vec3 vd; void main(){ vd = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: `varying vec3 vd; uniform float time; ${SKY_GLSL}
      void main(){ vec3 d = normalize(vd); vec3 c = skyBase(d);
        if(d.y > .015){ vec2 p = d.xz/(d.y+.16)*1.5 + time*.006; float n = fbm(p + fbm(p*1.7)*.6);
          float m = smoothstep(.52,.78,n) * smoothstep(.015,.16,d.y);
          float lit = fbm(p + sun.xz*.25); c = mix(c, mix(vec3(1.,.90,.76), vec3(.93,.50,.38), smoothstep(.35,.72,lit)), m*.85); }
        float s = dot(d, sun); c += vec3(2.6,1.9,1.1) * smoothstep(.9991,.9996,s);
        gl_FragColor = vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(2600, 40, 24), skyMat); sky.frustumCulled = false; sky.renderOrder = -1;
  { // Reflections for the car paint come from the same sky.
    const s = new THREE.Scene(); s.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), skyMat));
    const g = new THREE.Mesh(new THREE.CircleGeometry(49, 24), new THREE.MeshBasicMaterial({ color: 0x5b4a40 })); g.rotation.x = -Math.PI / 2; g.position.y = -2; s.add(g);
    const pm = new THREE.PMREMGenerator(renderer); W.env = pm.fromScene(s, 0.02).texture; pm.dispose();
  }
  scene.add(sky);
  W.tick.push((t, cam) => { sky.position.copy(cam.position); skyMat.uniforms.time.value = t; });

  /* Terrain: hills blended down to the road, falling into the sea at the edges */
  const perm = Array.from({ length: 4096 }, () => R());
  const nz = (x, z) => { const i = Math.floor(x), j = Math.floor(z), f = x - i, g = z - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), H = (a, b) => perm[(((a * 73856093) ^ (b * 19349663)) >>> 0) % 4096]; return lerp(lerp(H(i, j), H(i + 1, j), u), lerp(H(i, j + 1), H(i + 1, j + 1), u), v); };
  const SIZE = 1720, G = 230, cell = SIZE / G, HT = new Float32Array((G + 1) ** 2), DT = new Float32Array((G + 1) ** 2);
  const tg = new THREE.PlaneGeometry(SIZE, SIZE, G, G).rotateX(-Math.PI / 2), tp = tg.attributes.position;
  for (let i = 0; i < tp.count; i++) {
    const x = tp.getX(i), z = tp.getZ(i); let best = 1e9, bi = 0;
    for (let j = 0; j < T.n; j += 4) { const d = (x - T.x[j]) ** 2 + (z - T.z[j]) ** 2; if (d < best) { best = d; bi = j; } }
    const d = Math.sqrt(best), m = Math.hypot(x / 690, (z - 40) / (z < 40 ? 462 : 590)) + (nz(x / 90, z / 90) - .5) * .22;
    let hill = 6 + 46 * nz(x / 170 + 9, z / 170) + 16 * nz(x / 55, z / 55 + 4);
    const step = 13; hill = lerp(hill, Math.floor(hill / step) * step + step * smooth(.25, .75, hill / step % 1), .75); // terraced mesas
    hill = lerp(hill, -26, smooth(.80, 1.04, m));
    const y = lerp(T.y[bi] - 2.4, hill, smooth(27, 115, d));
    HT[i] = y; DT[i] = d; tp.setY(i, y);
  }
  const grid = (A, x, z) => { const u = clamp((x + SIZE / 2) / cell, 0, G - .001), v = clamp((z + SIZE / 2) / cell, 0, G - .001), i = Math.floor(u), j = Math.floor(v), a = j * (G + 1) + i; return lerp(lerp(A[a], A[a + 1], u - i), lerp(A[a + G + 1], A[a + G + 2], u - i), v - j); };
  const height = (x, z) => grid(HT, x, z), dist = (x, z) => grid(DT, x, z);
  {
    const g = tg.toNonIndexed(), p = g.attributes.position, col = new Float32Array(p.count * 3), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), q = new THREE.Color();
    const sand = new THREE.Color('#e9c384'), scrub = new THREE.Color('#7f9446'), dry = new THREE.Color('#c3a04e'), rock = new THREE.Color('#c0593a'), rock2 = new THREE.Color('#8f3d30');
    for (let i = 0; i < p.count; i += 3) {
      a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2);
      const y = (a.y + b.y + c.y) / 3, x = a.x, z = a.z, ny = b.clone().sub(a).cross(c.clone().sub(a)).normalize().y;
      q.copy(scrub).lerp(dry, smooth(.3, .7, nz(x / 60, z / 60)));
      q.lerp(sand, 1 - smooth(2.5, 7, y));
      const band = Math.sin(y * .75) > .15 ? rock : rock2; q.lerp(band, smooth(.90, .74, ny));
      q.multiplyScalar(.93 + R() * .14);
      for (let j = 0; j < 3; j++) q.toArray(col, (i + j) * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true })); m.receiveShadow = true; scene.add(m);
  }

  /* Sea */
  const seaMat = new THREE.ShaderMaterial({
    transparent: true, uniforms: { sun: { value: SUN }, time: { value: 0 }, fogC: { value: FOG } },
    vertexShader: 'varying vec3 wp; void main(){ vec4 w = modelMatrix*vec4(position,1.); wp = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }',
    fragmentShader: `varying vec3 wp; uniform float time; uniform vec3 fogC; ${SKY_GLSL}
      float H(vec2 p){ return vnoise(p*.09+time*.35)*1.6 + vnoise(p*.27-time*.5)*.6 + vnoise(p*.8+time*.8)*.22; }
      void main(){ vec3 v = cameraPosition-wp; float dist = length(v); v /= dist; float e = .5+dist*.004;
        float h = H(wp.xz); float amp = 1./(1.+dist*.004);
        vec3 n = normalize(vec3((h-H(wp.xz+vec2(e,0)))/e*amp, 1., (h-H(wp.xz+vec2(0,e)))/e*amp));
        float f = .04+.96*pow(1.-max(dot(n,v),0.),5.);
        vec3 r = reflect(-v,n); r.y = abs(r.y);
        vec3 c = mix(mix(vec3(.01,.22,.27), vec3(.02,.42,.42), h*.4), skyBase(r), f*.8);
        c += vec3(1.,.72,.4)*pow(max(dot(r,sun),0.),220.)*2.2;
        c = mix(c, skyBase(vec3(-v.x,.0,-v.z)/length(v.xz)), smoothstep(500.,2300.,dist));
        gl_FragColor = vec4(c, .93);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const sea = new THREE.Mesh(new THREE.CircleGeometry(2500, 64).rotateX(-Math.PI / 2), seaMat); scene.add(sea);
  W.tick.push((t, cam) => { sea.position.set(cam.position.x, 0, cam.position.z); seaMat.uniforms.time.value = t; });

  /* Road ribbons */
  function ribbon(latA, yA, latB, yB, mat, opt = {}) {
    const from = opt.from || 0, count = opt.count || T.n, pos = [], uv = [], col = [], idx = [], p = {}, c = new THREE.Color();
    for (let i = 0; i <= count; i++) {
      const s = (from + i) * T.ds;
      for (let e = 0; e < 2; e++) {
        T.at(s, e ? latB : latA, p); pos.push(p.x, p.y + (e ? yB : yA), p.z); uv.push(e, s / (opt.rep || 20));
        if (opt.color) { c.set(opt.color(from + i)); col.push(c.r, c.g, c.b); }
      }
      if (i < count) { const a = i * 2; opt.flip ? idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3) : idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    if (opt.color) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx); g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); m.receiveShadow = true; scene.add(m); return m;
  }
  const asphalt = canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#626068'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i++) { const v = 75 + R() * 55; g.fillStyle = `rgba(${v},${v},${v + 5},.5)`; g.fillRect(R() * w, R() * h, 1 + R() * 2, 1 + R() * 3); }
    g.fillStyle = 'rgba(28,26,32,.22)'; for (const x of [.22, .36, .62, .76]) g.fillRect(x * w, 0, w * .055, h);
    g.fillStyle = '#fff3dc'; g.fillRect(w * .02, 0, 8, h); g.fillRect(w * .98 - 8, 0, 8, h); g.fillRect(w / 2 - 3, 0, 6, h * .45);
  });
  asphalt.wrapT = THREE.RepeatWrapping;
  const plain = (o = {}) => new THREE.MeshStandardMaterial({ roughness: .95, side: THREE.DoubleSide, ...o });
  ribbon(-ROAD, .02, ROAD, .02, new THREE.MeshStandardMaterial({ map: asphalt, roughness: .82, side: THREE.DoubleSide }));
  const nearBend = i => { for (let o = -14; o <= 14; o += 7) if (Math.abs(T.k[mod(i + o, T.n)]) > 1 / 210) return true; return false; };
  const kerbCol = i => nearBend(i) ? (Math.floor(i / 2) % 2 ? '#e8452c' : '#fff3dc') : '#c9a56c';
  for (const s of [-1, 1]) {
    ribbon(s * ROAD, .025, s * KERB, .06, plain({ vertexColors: true }), { color: kerbCol });
    ribbon(s * KERB, .03, s * 18.5, -.05, plain({ color: '#d9b278' }));
    ribbon(s * 18.5, -.05, s * 34, -7, plain({ color: '#b98a50' }));
    ribbon(s * RAIL, .3, s * RAIL, 1.0, plain({ vertexColors: true, roughness: .5 }), { color: i => Math.floor(i / 6) % 2 ? '#fff3dc' : '#d8dcd6' });
  }

  /* Start line */
  const checker = canvasTex(256, 32, (g, w, h) => { for (let i = 0; i < 16; i++) for (let j = 0; j < 2; j++) { g.fillStyle = (i + j) % 2 ? '#17212b' : '#fff8ea'; g.fillRect(i * 16, j * 16, 16, 16); } });
  const flat = (tex, w, l, s, lat, y, extra) => { const p = T.at(s, lat, {}), m = new THREE.Mesh(new THREE.PlaneGeometry(w, l).rotateX(-Math.PI / 2).rotateY(Math.PI), new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: .8, polygonOffset: true, polygonOffsetFactor: -2, ...extra })); m.position.set(p.x, p.y + y, p.z); m.rotation.order = 'YXZ'; m.rotation.y = p.h; m.rotation.x = -Math.atan(p.slope); m.receiveShadow = true; scene.add(m); return m; };
  flat(checker, ROAD * 2, 3, 0, 0, .05);
  const slot = canvasTex(64, 128, (g, w, h) => { g.strokeStyle = '#fff3dc'; g.lineWidth = 8; g.beginPath(); g.moveTo(6, 60); g.lineTo(6, 6); g.lineTo(w - 6, 6); g.lineTo(w - 6, 60); g.stroke(); });
  for (let i = 0; i < 8; i++) flat(slot, 3.2, 6.4, -12 - i * 9 + .6, i % 2 ? 4 : -4, .045);

  /* Boost pads */
  const padTex = canvasTex(128, 256, (g, w, h) => { g.fillStyle = 'rgba(255,90,40,.55)'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffd75a'; for (let y = -64; y < h; y += 64) { g.beginPath(); g.moveTo(10, y + 60); g.lineTo(w / 2, y + 22); g.lineTo(w - 10, y + 60); g.lineTo(w - 10, y + 36); g.lineTo(w / 2, y - 2); g.lineTo(10, y + 36); g.fill(); } });
  padTex.wrapT = THREE.RepeatWrapping;
  for (const p of T.pads) flat(padTex, 5, 12, p.s, p.lat, .06, { emissive: 0xff9a30, emissiveMap: padTex, emissiveIntensity: .9 });
  W.tick.push(t => { padTex.offset.y = -t * 1.3 % 1; });

  /* Instancing */
  const std = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9, side: THREE.DoubleSide, flatShading: true });
  const D = new THREE.Object3D();
  function scatter(geo, items, shadow = true, mat = std) {
    const m = new THREE.InstancedMesh(geo, mat, items.length);
    items.forEach((o, i) => { D.position.set(o.x, o.y, o.z); D.rotation.set(o.rx || 0, o.r || 0, o.rz || 0, 'YXZ'); D.scale.setScalar(o.sc || 1); if (o.sy) D.scale.y *= o.sy; D.updateMatrix(); m.setMatrixAt(i, D.matrix); if (o.c) m.setColorAt(i, new THREE.Color(o.c)); });
    m.castShadow = shadow; m.receiveShadow = true; m.frustumCulled = false; scene.add(m); return m;
  }
  // Keep tall things off the road wherever another part of the circuit passes close by.
  const clear = (x, z, min) => { for (let j = 0; j < T.n; j += 2) if ((x - T.x[j]) ** 2 + (z - T.z[j]) ** 2 < min * min) return false; return true; };

  // Palms
  const palm = v => {
    const parts = [], H = 9, bend = 1.8 * v; let px = 0;
    for (let i = 0; i < 6; i++) { const nx = bend * ((i + 1) / 6) ** 2, g = cyl(.24 - i * .018, .32 - i * .02, H / 6 + .1, 7); g.rotateZ(-Math.atan2(nx - px, H / 6)); g.translate((px + nx) / 2, (i + .5) * H / 6, 0); parts.push([g, i % 2 ? '#8a6142' : '#9c7250']); px = nx; }
    for (let f = 0; f < 11; f++) {
      const pos = [], L = 4.3 + (f % 3) * .5, up = f % 2 ? .75 : .25, seg = 5, pt = i => { const t = i / seg; return [t * L * .92, up * 2.2 * t - 3.4 * t * t, .62 * Math.sin(Math.PI * Math.min(1, .12 + t * .88))]; };
      for (let i = 0; i < seg; i++) { const [a, b, c] = pt(i), [d, e, g] = pt(i + 1); for (const s of [-1, 1]) pos.push(a, b, 0, d, e, 0, a, b - c * .45, s * c, d, e, 0, d, e - g * .45, s * g, a, b - c * .45, s * c); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.rotateY(f / 11 * Math.PI * 2 + f * .3); g.translate(bend, H, 0); parts.push([g, f % 2 ? '#4f7d35' : '#69983d']);
    }
    parts.push([new THREE.IcosahedronGeometry(.42, 0).translate(bend, H - .2, 0), '#7a4d2c']);
    return merge(parts);
  };
  const palms = [[], []], p = {};
  for (let i = 0; i < T.n; i += 9) for (const s of [-1, 1]) { if (R() < .45) continue; const lat = s * (21 + R() * 7); T.at(i * T.ds, lat, p); if (clear(p.x, p.z, 19.5)) palms[R() < .5 ? 0 : 1].push({ x: p.x, y: p.y - 1.2 - (Math.abs(lat) - 18.5) * .42, z: p.z, r: R() * 7, sc: .8 + R() * .5 }); }
  const rocks = [], bushes = [];
  for (let i = 0; i < 5200; i++) {
    const x = (R() - .5) * 1450, z = (R() - .5) * 1350, y = height(x, z), d = dist(x, z); if (d < 31 || y < 1.6) continue;
    const sl = Math.abs(height(x + 4, z) - y) + Math.abs(height(x, z + 4) - y), q = R();
    if (sl < 1.6 && q < .22 && palms[0].length + palms[1].length < 620) palms[R() < .5 ? 0 : 1].push({ x, y: y - .3, z, r: R() * 7, sc: .8 + R() * .6 });
    else if (q > .80) rocks.push({ x, y: y - .5, z, r: R() * 7, rx: R(), sc: 1 + R() ** 3 * 7, sy: .7 + R() * .6 });
    else if (sl < 2.5 && q < .6) bushes.push({ x, y: y + .2, z, r: R() * 7, sc: .8 + R() * 1.7, sy: .7 });
  }
  scatter(palm(1), palms[0]); scatter(palm(.35), palms[1]);
  const lump = (r, d, amp) => { const g = new THREE.IcosahedronGeometry(r, d), a = g.attributes.position; for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i), z = a.getZ(i), f = 1 + (nz(x * 1.7 / r + 20, y * 1.7 / r + z * 1.3 / r + 20) - .5) * amp; a.setXYZ(i, x * f, y * f, z * f); } return g; };
  scatter(merge([[lump(1, 1, .9), '#b5573b']]), rocks); scatter(merge([[lump(1, 1, .7), '#6f8a3c']]), bushes, false);

  // Lamp posts
  const lamps = [];
  for (let s = 20; s < T.len; s += 46) { const side = Math.floor(s / 46) % 2 ? 1 : -1; T.at(s, side * 18.1, p); if (clear(p.x, p.z, 17)) lamps.push({ x: p.x, y: p.y - .2, z: p.z, r: p.h + (side > 0 ? 0 : Math.PI) }); }
  scatter(merge([[cyl(.09, .15, 8, 6, 0, 4, 0), '#0f4a54'], [box(3.2, .12, .12, 1.5, 8, 0), '#0f4a54'], [box(1, .14, .4, 2.8, 7.9, 0), '#ffe7a8']]), lamps);

  // Corner chevrons, on the outside of tight bends
  const chevTex = canvasTex(128, 64, (g, w, h) => { g.fillStyle = '#e8452c'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff3dc'; for (const x of [14, 70]) { g.beginPath(); g.moveTo(x, 6); g.lineTo(x + 18, 6); g.lineTo(x + 44, 32); g.lineTo(x + 18, 58); g.lineTo(x, 58); g.lineTo(x + 26, 32); g.fill(); } });
  const chevR = [], chevL = [];
  for (let i = 0; i < T.n; i += 6) if (Math.abs(T.k[i]) > 1 / 125) { const right = T.k[i] > 0; T.at(i * T.ds, right ? -17.4 : 17.4, p); (right ? chevR : chevL).push({ x: p.x, y: p.y + 1.9, z: p.z, r: p.h + (right ? -1 : 1) * Math.PI / 2 }); }
  const chevMat = new THREE.MeshStandardMaterial({ map: chevTex, roughness: .6, side: THREE.DoubleSide });
  const cg = new THREE.PlaneGeometry(4.6, 1.7), cg2 = cg.clone(); { const u = cg2.attributes.uv; for (let i = 0; i < u.count; i++) u.setX(i, 1 - u.getX(i)); }
  scatter(cg, chevR, false, chevMat); scatter(cg2, chevL, false, chevMat);

  /* Start gantry */
  const placed = (obj, s, lat, dy = 0, turn = 0) => { T.at(s, lat, p); obj.position.set(p.x, p.y + dy, p.z); obj.rotation.y = p.h + turn; obj.traverse(o => { o.castShadow = true; }); scene.add(obj); return obj; };
  const FONT = '"Barlow Condensed", "Arial Narrow", Impact, sans-serif';
  const banner = (a, bg, ink) => canvasTex(1024, 128, (g, w, h) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) if ((i + j) % 2) { g.fillStyle = ink; g.fillRect(i * 32, j * 32, 32, 32); g.fillRect(w - 32 - i * 32, j * 32, 32, 32); } g.fillStyle = ink; g.font = `italic 800 104px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(a, w / 2, h / 2 + 6, 600); });
  W.gantry = () => {
    const g = new THREE.Group(); g.add(new THREE.Mesh(merge([[box(1.2, 10, 1.2, -18, 4.4, 0), '#0f4a54'], [box(1.2, 10, 1.2, 18, 4.4, 0), '#0f4a54'], [box(37, .5, 1.4, 0, 9.4, 0), '#0f4a54'], [box(37, .5, 1.4, 0, 5.9, 0), '#0f4a54']]), std));
    const m = new THREE.MeshStandardMaterial({ map: banner('Redline Cove', '#e8452c', '#fff3dc'), roughness: .7 });
    for (const s of [0, 1]) { const b = new THREE.Mesh(new THREE.PlaneGeometry(35, 3.1), m); b.position.set(0, 7.65, s ? .72 : -.72); b.rotation.y = s ? 0 : Math.PI; g.add(b); }
    placed(g, 0, 0);
  };

  /* Grandstands and crowd */
  const stand = [], crowd = [], shirts = ['#e8452c', '#ffc53d', '#fff3dc', '#1aa39a', '#2d6fb0', '#f08a5d', '#7a3b69'];
  for (let i = 0; i < 6; i++) stand.push([box(1.8, 6.9 + i * .9, 56, i * 1.8, (i * .9 - 5.1) / 2, 0), i % 2 ? '#e7d6b5' : '#d6c19a']);
  stand.push([box(13, .3, 58, 5, 10.8, 0).rotateZ(.05), '#e8452c'], [box(.3, 11, 58, 10.6, 5.4, 0), '#0f4a54'], ...[-27, 0, 27].map(z => [box(.3, 10.5, .3, 9, 5.4, z), '#0f4a54']));
  for (const s of [-95, -30, 35]) {
    const g = new THREE.Group(); g.add(new THREE.Mesh(merge(stand), std)); placed(g, s, 21, -.3, Math.PI);
    g.updateMatrixWorld(); const v = new THREE.Vector3();
    for (let r = 0; r < 6; r++) for (let j = 0; j < 44; j++) if (R() < .84) { v.set(r * 1.8, 1.35 + r * .9, -26.5 + j * 1.22 + R() * .3); g.localToWorld(v); crowd.push({ x: v.x, y: v.y, z: v.z, c: shirts[Math.floor(R() * 7)], ph: R() * 6 }); }
  }
  const crowdM = scatter(merge([[box(.55, .8, .5), '#ffffff'], [box(.32, .34, .32, 0, .6, 0), '#c98f68']]), crowd, false);
  W.tick.push((t, cam) => { if (Math.hypot(cam.position.x - T.x[0], cam.position.z - T.z[0]) > 260) return; for (let i = 0; i < crowd.length; i++) { const o = crowd[i]; D.position.set(o.x, o.y + Math.max(0, Math.sin(t * 6 + o.ph)) * .35, o.z); D.rotation.set(0, 0, 0); D.scale.setScalar(1); D.updateMatrix(); crowdM.setMatrixAt(i, D.matrix); } crowdM.instanceMatrix.needsUpdate = true; });

  /* Billboards */
  W.billboards = () => {
    [['Sunny Gull Soda', '#ffc53d', '#17323a'], ['Tidewater Tyres', '#0f4a54', '#fff3dc'], ['Papaya Fuel', '#e8452c', '#fff3dc'], ['Driftwood Radio', '#fff3dc', '#e8452c'], ['Big Coral Burgers', '#1aa39a', '#fff3dc'], ['Loop Lap Watches', '#17323a', '#ffc53d']].forEach(([t, bg, ink], i) => {
      const s = [.13, .27, .42, .56, .77, .945][i] * T.len, side = i % 2 ? 1 : -1; T.at(s, side * 25, p); if (!clear(p.x, p.z, 22)) return;
      const tex = canvasTex(1024, 384, (g, w, h) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = ink; g.fillRect(0, h - 40, w, 14); g.font = `italic 800 190px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, w / 2, h / 2 - 8, w - 90); });
      const g = new THREE.Group(); g.add(new THREE.Mesh(merge([[box(15.6, 6.2, .4, 0, 7, -.25), '#17323a'], [box(.5, 9, .5, -5, 1.5, -.4), '#17323a'], [box(.5, 9, .5, 5, 1.5, -.4), '#17323a']]), std));
      const b = new THREE.Mesh(new THREE.PlaneGeometry(15, 5.6), new THREE.MeshStandardMaterial({ map: tex, roughness: .8 })); b.position.set(0, 7, 0); g.add(b);
      placed(g, s, side * 25, -1, Math.PI - side * .5);
    });
  };

  /* Rock arches over the road */
  for (const f of [.205, .625]) {
    const g = new THREE.TorusGeometry(25, 6.2, 10, 26, Math.PI), a = g.attributes.position;
    for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i), z = a.getZ(i), r = Math.hypot(x, y) || 1, k = 1 + (nz(x * .16 + 40, y * .16 + z * .2 + 40) - .35) * .34; a.setXYZ(i, x * Math.max(k, .97), y * Math.max(k, .97) * .82 - 3, z * (1.2 + nz(x * .1 + 9, y * .1 + 9) * .9)); }
    const o = new THREE.Mesh(merge([[g, '#b9573a']]), std); placed(o, f * T.len, 0, 0); o.receiveShadow = true;
  }

  /* Lighthouse, boats and balloons */
  {
    const lx = 610, lz = -330, g = new THREE.Group();
    g.add(new THREE.Mesh(merge([[lump(26, 1, .5).scale(1, .45, 1), '#a94f37'], ...[0, 1, 2, 3, 4].map(i => [cyl(4.4 - i * .5, 4.9 - i * .5, 7, 14, 0, 13 + i * 7, 0), i % 2 ? '#e8452c' : '#fff3dc']), [cyl(3.6, 3.6, .6, 14, 0, 45, 0), '#17323a'], [cyl(1.8, 1.8, 3.4, 10, 0, 47, 0), '#ffe7a8'], [new THREE.ConeGeometry(2.7, 2.6, 10).translate(0, 50, 0), '#e8452c']]), std));
    g.position.set(lx, 0, lz); scene.add(g);
    const boatG = merge([[box(1.6, 1, 6, 0, .4, 0), '#fff3dc'], [cyl(.08, .08, 10, 5, 0, 5.5, 0), '#8a6142'], [new THREE.ConeGeometry(2.7, 8.6, 3).scale(.08, 1, 1).translate(0, 5.8, -.4), '#fff8ea']]);
    const boats = Array.from({ length: 9 }, (_, i) => ({ x: -620 + i * 150 + R() * 60, y: 0, z: -520 - R() * 330, r: R() * 7, sc: 1.6 + R() * 1.6 })); scatter(boatG, boats, false);
    [['#e8452c', '#ffc53d', 130, 120, 110], ['#1aa39a', '#fff3dc', -260, 150, -120], ['#ffc53d', '#7a3b69', 330, 175, 130], ['#fff3dc', '#e8452c', 60, 165, -520]].forEach(([a, b, x, y, z], i) => {
      const parts = []; for (let j = 0; j < 12; j++) parts.push([new THREE.SphereGeometry(11, 3, 12, j / 12 * Math.PI * 2, Math.PI / 6).scale(1, 1.15, 1), j % 2 ? a : b]);
      parts.push([box(3, 2.4, 3, 0, -19, 0), '#8a6142'], ...[[-1, -1], [1, 1], [-1, 1], [1, -1]].map(q => [cyl(.07, .07, 8, 4, q[0] * 1.4, -14, q[1] * 1.4), '#8a6142']));
      const m = new THREE.Mesh(merge(parts), std); scene.add(m); W.tick.push(t => { m.position.set(x + Math.sin(t * .05 + i) * 20, y + Math.sin(t * .3 + i * 2) * 4, z); m.rotation.y = t * .05; });
    });
  }
  W.height = height;
  return W;
}
