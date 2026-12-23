/* Afterburn: planets, tracks, terrain, sky and scenery. Everything is generated, there are no asset files. */
'use strict';

const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const angDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const mod = (a, n) => ((a % n) + n) % n;
function rng(seed) { return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

const WALL = 30; // metres from the centre line to the canyon wall

/* ---------- Planets ---------- */
// layout: x, z, height control points. canyon: [from, to, left height, right height] as fractions of a lap.
const MAPS = [
  {
    id: 'desert', jumps: [.10, .49], name: 'Scorch Canyon', note: 'Twin suns, tall canyon walls and a long cave', seed: 77, turn: 180,
    layout: [[0, -900, 6], [420, -900, 6], [820, -840, 14], [1120, -620, 40], [1180, -260, 78], [980, 20, 92], [640, 80, 70], [420, 290, 36], [520, 580, 14], [810, 780, 22], [760, 1080, 40], [380, 1170, 30], [20, 980, 8], [-120, 640, 26], [-390, 430, 66], [-760, 480, 72], [-1080, 260, 34], [-1090, -140, 8], [-900, -430, 2], [-760, -720, 4], [-420, -890, 6]],
    canyon: [[.10, .22, 95, 80], [.27, .42, 70, 110], [.50, .66, 90, 90], [.72, .86, 100, 60]], tunnels: [[.555, .635]], arches: [.125, .195, .33, .78], pads: [.06, .245, .44, .69, .9], pillars: [[.345, -9], [.352, 12], [.36, -2], [.80, 10], [.808, -11], [.816, 3]],
    css: { deep: '#3b1a12', deep2: '#5c2c1d', cream: '#ffedd0', red: '#e8571a', sun: '#ffc23d', cyan: '#e3b4ff' },
    sun: [.5, .42, -.76], sunCol: 0xffdca8, sunI: 3.3, hemi: [0xf2e8e2, 0xe8b68a, 2.9], exp: .95,
    sky: { zen: [.10, .27, .46], mid: [.52, .66, .68], hor: [1, .70, .42], cloud: .35, stars: 0, aurora: 0, sun2: 1, planet: [-.7, .28, .2, .13], pCol: [.80, .55, .45], ring: 0 },
    fog: [.95, .70, .46], fogD: [500, 3900], floor: ['#cf9a5c', '#e4b676', '#a86f41'], ground: ['#d9a663', '#c98d4e'], rock: ['#c9703f', '#b35a38', '#dc9158', '#a34c32'], rim: 260, sea: 0, drift: ['#ffe2b0', 0]
  },
  {
    id: 'ice', jumps: [.285, .53], name: 'Glacier Rift', note: 'Steep drops under a ringed giant', seed: 31, turn: 160,
    layout: [[0, -800, 24], [480, -820, 24], [880, -620, 60], [830, -240, 118], [470, -90, 124], [410, 220, 70], [760, 430, 22], [1060, 730, 6], [790, 1060, 14], [320, 960, 52], [-60, 690, 104], [-450, 710, 120], [-810, 950, 70], [-1160, 720, 20], [-1040, 310, 8], [-650, 110, 44], [-590, -210, 82], [-880, -480, 60], [-740, -780, 30], [-380, -810, 24]],
    canyon: [[.13, .30, 85, 70], [.36, .46, 60, 100], [.52, .64, 100, 80], [.70, .84, 75, 95]], tunnels: [[.385, .44], [.735, .79]], arches: [.16, .27, .56, .62], pads: [.055, .33, .485, .67, .9], pillars: [[.225, 10], [.233, -10], [.5, 0], [.655, -12], [.663, 9]],
    css: { deep: '#0d1f45', deep2: '#1b3669', cream: '#eef6ff', red: '#d8326c', sun: '#7fe3ff', cyan: '#8dfcff' },
    sun: [-.55, .36, -.75], sunCol: 0xd4e4ff, sunI: 2.5, hemi: [0xdfeaff, 0xb4c6ea, 2.5], exp: .95,
    sky: { zen: [.015, .035, .13], mid: [.07, .20, .42], hor: [.52, .66, .86], cloud: .12, stars: 1, aurora: 1, sun2: 0, planet: [.62, .34, -.60, .30], pCol: [.86, .62, .72], ring: 1 },
    fog: [.50, .64, .84], fogD: [420, 3500], floor: ['#c3d9ec', '#f0f8fd', '#93b6d8'], ground: ['#e6f1fa', '#c5daee'], rock: ['#a4c4e4', '#7fa5d2', '#cfe4f5', '#6f93c4'], rim: 330, sea: 0, drift: ['#ffffff', 1]
  },
  {
    id: 'lava', jumps: [.07, .135], name: 'Ember Foundry', note: 'Refinery gates over a molten sea', seed: 113, turn: 170,
    layout: [[0, -700, 44], [500, -760, 44], [950, -580, 60], [1180, -140, 96], [920, 240, 74], [500, 150, 50], [170, 330, 62], [270, 680, 98], [640, 880, 122], [580, 1200, 88], [110, 1250, 50], [-260, 970, 40], [-390, 570, 66], [-760, 410, 104], [-1160, 560, 112], [-1390, 200, 70], [-1130, -160, 46], [-750, -210, 44], [-620, -510, 42], [-350, -690, 44]],
    canyon: [[.12, .20, 70, 30], [.27, .38, 80, 95], [.44, .52, 40, 80], [.60, .72, 90, 90], [.80, .87, 60, 80]], tunnels: [[.625, .69]], arches: [.30, .365], pads: [.05, .22, .405, .56, .76, .93], pillars: [[.245, -11], [.252, 8], [.54, 11], [.547, -7], [.835, 0], [.843, 14]],
    css: { deep: '#221220', deep2: '#40233a', cream: '#ffeedd', red: '#e8401a', sun: '#ffb02e', cyan: '#ffd08a' },
    sun: [.35, .30, -.89], sunCol: 0xffb27a, sunI: 2.5, hemi: [0xc9b4c4, 0xff7a3a, 2.7], exp: 1.1,
    sky: { zen: [.07, .035, .10], mid: [.36, .12, .14], hor: [.96, .40, .16], cloud: 1, stars: .4, aurora: 0, sun2: 0, planet: [-.55, .42, -.5, .17], pCol: [.55, .30, .34], ring: 0 },
    fog: [.70, .28, .14], fogD: [350, 3300], floor: ['#7d676c', '#9c7f7c', '#58474f'], ground: ['#70585f', '#836168'], rock: ['#6a5a60', '#54484f', '#7d6560', '#463c44'], rim: 0, sea: 1, drift: ['#ffa040', -1]
  }
];
const layoutCurve = m => new THREE.CatmullRomCurve3(m.layout.map(p => new THREE.Vector3(p[0], p[2], p[1])), true, 'centripetal');

/* ---------- Track ---------- */
function makeTrack(map) {
  const curve = layoutCurve(map); curve.arcLengthDivisions = 5000;
  const len = curve.getLength(), n = Math.round(len / 5), ds = len / n, F = () => new Float32Array(n);
  const x = F(), y = F(), z = F(), tx = F(), tz = F(), k = F(), h = F(), slope = F(), vmax = F();
  for (let i = 0; i < n; i++) { const p = curve.getPointAt(i / n); x[i] = p.x; y[i] = p.y; z[i] = p.z; }
  // Jump ramps: a 75 m climb of 10 m, then the ground drops away.
  for (const f of map.jumps) for (let o = 0; o <= 18; o++) y[mod(Math.round(f * n) + o - 15, n)] += 10 * (o <= 15 ? smooth(-3, 15, o) * o / 15 : 1 - (o - 15) / 3);
  for (let i = 0; i < n; i++) {
    const a = (i + n - 1) % n, b = (i + 1) % n, dx = x[b] - x[a], dz = z[b] - z[a], l = Math.hypot(dx, dz);
    tx[i] = dx / l; tz[i] = dz / l; h[i] = Math.atan2(dx, dz); slope[i] = (y[b] - y[a]) / l;
  }
  // Signed curvature, positive for a right-hand bend, smoothed.
  const raw = F();
  for (let i = 0; i < n; i++) raw[i] = -angDiff(h[(i + 1) % n], h[(i + n - 1) % n]) / (2 * ds);
  for (let i = 0; i < n; i++) { let s = 0; for (let j = -6; j <= 6; j++) s += raw[(i + j + n) % n]; k[i] = s / 13; }
  // Fastest sensible speed at each point: cornering limit, then a backward braking pass.
  for (let i = 0; i < n; i++) vmax[i] = Math.min(236, Math.sqrt(map.turn / Math.max(1e-5, Math.abs(k[i]))));
  for (let i = 2 * n; i-- > 0;) { const a = i % n, b = (i + 1) % n; vmax[a] = Math.min(vmax[a], Math.sqrt(vmax[b] ** 2 + 2 * 60 * ds)); }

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
    let best = 1e12, bi = hint;
    for (let o = -range; o <= range; o++) { const i = mod(hint + o, n), d = (px - x[i]) ** 2 + (pz - z[i]) ** 2; if (d < best) { best = d; bi = i; } }
    const dx = px - x[bi], dz = pz - z[bi], along = dx * tx[bi] + dz * tz[bi];
    out.i = bi; out.s = mod(bi * ds + along, len); out.lat = -dx * tz[bi] + dz * tx[bi];
    out.y = y[bi] + slope[bi] * along; out.h = h[bi]; out.slope = slope[bi]; out.k = k[bi];
    return out;
  }
  const pads = map.pads.map((f, i) => ({ s: f * len, lat: [10, -11, 8, -8, 0, 11][i] })), pillars = map.pillars.map(([f, lat], i) => ({ s: f * len, lat, r: 3.6 + i % 3 * .7 }));
  const inTunnel = s => { const f = s / len; for (const [a, b] of map.tunnels) if (f > a && f < b) return true; return false; };
  return { n, len, ds, x, y, z, tx, tz, k, h, slope, vmax, at, locate, pads, pillars, inTunnel };
}
let Track = null;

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


// A curved, tapering horn in the XY plane: radius R from the origin, angles a0..a1, thickness r0..r1.
function horn(R, a0, a1, r0, r1, seg = 12, sides = 7) {
  const pos = [], idx = [];
  for (let i = 0; i <= seg; i++) { const t = i / seg, a = lerp(a0, a1, t), r = lerp(r0, r1, t); for (let j = 0; j < sides; j++) { const b = j / sides * Math.PI * 2, q = R + Math.cos(b) * r; pos.push(Math.cos(a) * q, Math.sin(a) * q, Math.sin(b) * r); } }
  for (let i = 0; i < seg; i++) for (let j = 0; j < sides; j++) { const a = i * sides + j, b = i * sides + (j + 1) % sides; idx.push(a, b, a + sides, b, b + sides, a + sides); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); return g;
}

const NOISE_GLSL = `
  float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
    return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
  float fbm(vec2 p){ float a = .5, s = 0.; for(int i=0;i<5;i++){ s += a*vnoise(p); p = p*2.03+17.; a *= .5; } return s; }`;

/* ---------- Building a planet ---------- */
function buildWorld(map, renderer) {
  const scene = new THREE.Group(), T = Track = makeTrack(map), R = rng(map.seed), W = { group: scene, track: T, map, tick: [] };
  const ice = map.id === 'ice', lava = map.id === 'lava', desert = map.id === 'desert';
  const SUN = W.sunDir = new THREE.Vector3(...map.sun).normalize(), FOG = new THREE.Color().setRGB(...map.fog);
  W.fog = new THREE.Fog(FOG, ...map.fogD);
  const hemi = W.hemi = new THREE.HemisphereLight(...map.hemi.slice(0, 3)); scene.add(hemi);
  const sun = W.sun = new THREE.DirectionalLight(map.sunCol, map.sunI); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -120, right: 120, top: 120, bottom: -120, near: 10, far: 700 }); sun.shadow.bias = -.0005; sun.shadow.normalBias = .12; scene.add(sun, sun.target);

  /* Sky */
  const V = a => ({ value: new THREE.Vector3(...a) }), S = map.sky;
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { time: { value: 0 }, sun: { value: SUN }, zen: V(S.zen), mid: V(S.mid), hor: V(S.hor), sunC: { value: new THREE.Color(map.sunCol) }, pl: { value: new THREE.Vector4(...new THREE.Vector3(...S.planet).normalize().toArray(), S.planet[3]) }, pCol: V(S.pCol), cloud: { value: S.cloud }, stars: { value: S.stars }, aurora: { value: S.aurora }, sun2: { value: S.sun2 }, ring: { value: S.ring } },
    vertexShader: 'varying vec3 vd; void main(){ vd = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: `varying vec3 vd; uniform float time,cloud,stars,aurora,sun2,ring; uniform vec3 sun,zen,mid,hor,sunC,pCol; uniform vec4 pl; ${NOISE_GLSL}
      void main(){ vec3 d = normalize(vd); float y = max(d.y,0.);
        vec3 c = mix(hor, mid, smoothstep(0.,.24,y)); c = mix(c, zen, smoothstep(.14,.8,y));
        if(stars>0.){ vec2 q = vec2(atan(d.x,d.z)*70., d.y*90.); vec2 id = floor(q); float h = hash(id); float r = length(fract(q)-.5-(vec2(hash(id+7.),hash(id+3.))-.5)*.6); c += stars*step(.90,h)*smoothstep(.10,.0,r)*smoothstep(.10,.5,y)*(.6+h*3.-2.4); }
        if(aurora>0.){ vec2 p = d.xz/(d.y+.25); float n = fbm(vec2(p.x*1.1+time*.02, p.y*.5)); float b = pow(max(0.,1.-abs(n-.5)*9.),2.); c += aurora*b*smoothstep(.10,.35,y)*smoothstep(1.,.45,y)*mix(vec3(.05,.75,.55), vec3(.45,.15,.75), smoothstep(.25,.6,y))*(.55+.45*vnoise(p*9.+time*.15)); }
        vec3 pd = pl.xyz; float R0 = pl.w; float pz = dot(d,pd);
        if(pz>0.){ vec3 u = normalize(cross(vec3(0,1,0),pd)), v = cross(pd,u); vec2 q = vec2(dot(d,u),dot(d,v))/pz/R0; float r = length(q);
          vec2 w = mat2(.93,.37,-.37,.93)*q; float haze = smoothstep(.0,.30,y);
          if(r<1.){ vec3 n = vec3(q, sqrt(1.-r*r)); vec3 l = normalize(vec3(-.7,.45,.55)); float bands = fbm(vec2(w.x*.7+4., w.y*5.+fbm(w*2.)*1.2)); vec3 pc = pCol*(.55+.75*bands)*max(dot(n,l),0.)*1.25; c = mix(c, pc+c*.35, smoothstep(1.,.975,r)*(.35+.65*haze)); }
          if(ring>0.){ float rr = length(vec2(w.x, w.y*4.2)); float m = smoothstep(1.35,1.4,rr)*smoothstep(2.3,2.2,rr)*(.35+.65*vnoise(vec2(rr*26.,1.))); if(r<1. && w.y>0.) m = 0.; c = mix(c, vec3(.95,.86,.82), m*.75*haze); } }
        if(d.y>.01){ vec2 p = d.xz/(d.y+.14)*1.3+time*.008; float n = fbm(p+fbm(p*1.7)*.7); float m = smoothstep(.70-.28*cloud,.92-.2*cloud,n)*smoothstep(.01,.14,d.y)*min(1.,cloud*2.); c = mix(c, mix(hor*1.05, mid*.55, smoothstep(.35,.7,fbm(p+sun.xz*.3))), m*.8); }
        float s = dot(d,sun); c += sunC*(pow(max(s,0.),8.)*.25+pow(max(s,0.),90.)*.5) + sunC*3.*smoothstep(.9987,.9992,s);
        if(sun2>0.){ float t = dot(d, normalize(sun+vec3(-.16,.055,-.03))); c += vec3(1.,.55,.3)*(pow(max(t,0.),200.)*.35+2.4*smoothstep(.99955,.9998,t)); }
        gl_FragColor = vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(7000, 48, 24), skyMat); sky.frustumCulled = false; sky.renderOrder = -1; scene.add(sky);
  { // Metal reflections come from the same sky.
    const s = new THREE.Scene(); s.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), skyMat));
    const g = new THREE.Mesh(new THREE.CircleGeometry(49, 24), new THREE.MeshBasicMaterial({ color: map.floor[0] })); g.rotation.x = -Math.PI / 2; g.position.y = -2; s.add(g);
    const pm = new THREE.PMREMGenerator(renderer); W.env = pm.fromScene(s, .02).texture; pm.dispose();
  }
  W.tick.push((t, cam) => { sky.position.copy(cam.position); skyMat.uniforms.time.value = t; });

  /* Noise and canyon wall heights */
  const perm = Array.from({ length: 4096 }, () => R());
  const nz = (x, z) => { const i = Math.floor(x), j = Math.floor(z), f = x - i, g = z - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), H = (a, b) => perm[(((a * 73856093) ^ (b * 19349663)) >>> 0) % 4096]; return lerp(lerp(H(i, j), H(i + 1, j), u), lerp(H(i, j + 1), H(i + 1, j + 1), u), v); };
  const wallH = [0, 1].map(side => { // 0 = left, 1 = right
    const a = new Float32Array(T.n);
    for (let i = 0; i < T.n; i++) { const f = i / T.n; let h = 6 + 14 * nz(i * T.ds / 130, side * 9 + 2); for (const c of map.canyon) { const t = smooth(c[0] - .012, c[0] + .012, f) * (1 - smooth(c[1] - .012, c[1] + .012, f)); h = lerp(h, c[2 + side] * (.75 + .5 * nz(i * T.ds / 90, side * 9 + 5)), t); } const st = Math.min(f, 1 - f) * T.len; a[i] = lerp(2.5, h, smooth(430, 620, st)); }
    return a;
  });

  /* Terrain */
  const SIZE = 4400, G = 270, cell = SIZE / G, HT = new Float32Array((G + 1) ** 2), DT = new Float32Array((G + 1) ** 2);
  const tg = new THREE.PlaneGeometry(SIZE, SIZE, G, G).rotateX(-Math.PI / 2), tp = tg.attributes.position;
  for (let i = 0; i < tp.count; i++) {
    const x = tp.getX(i), z = tp.getZ(i); let best = 1e12, bi = 0;
    for (let j = 0; j < T.n; j += 4) { const d = (x - T.x[j]) ** 2 + (z - T.z[j]) ** 2; if (d < best) { best = d; bi = j; } }
    const d = Math.sqrt(best), side = -(x - T.x[bi]) * T.tz[bi] + (z - T.z[bi]) * T.tx[bi] > 0 ? 1 : 0, m = Math.hypot(x, z - 130) / 2050;
    let hill = 14 + 120 * nz(x / 330 + 9, z / 330) + 30 * nz(x / 95, z / 95 + 4);
    const st = lava ? 26 : 38; if (!ice) hill = lerp(hill, Math.floor(hill / st) * st + st * smooth(.3, .7, hill / st % 1), .85); else hill += 90 * Math.abs(nz(x / 120, z / 120) - .5);
    if (lava) hill = lerp(hill, -60, smooth(.40, .56, nz(x / 260 + 40, z / 260) + smooth(.72, .95, m)));
    hill += map.rim * smooth(.74, 1, m) * (.5 + nz(x / 140, z / 140));
    const y = lerp(T.y[bi] + wallH[side][bi] * smooth(42, 78, d) - 8, hill, smooth(105, 270, d));
    HT[i] = y; DT[i] = d; tp.setY(i, y);
  }
  const at = (A, x, z) => { const u = clamp((x + SIZE / 2) / cell, 0, G - .001), v = clamp((z + SIZE / 2) / cell, 0, G - .001), i = Math.floor(u), j = Math.floor(v), a = j * (G + 1) + i; return lerp(lerp(A[a], A[a + 1], u - i), lerp(A[a + G + 1], A[a + G + 2], u - i), v - j); };
  const height = (x, z) => at(HT, x, z), dist = (x, z) => at(DT, x, z);
  const C = a => a.map(c => new THREE.Color(c)), gc = C(map.ground), rc = C(map.rock), fc = C(map.floor), q = new THREE.Color(), va = new THREE.Vector3(), vb = new THREE.Vector3(), vc = new THREE.Vector3();
  const strata = (y, w) => rc[Math.abs(Math.floor((y + w * 7) / (ice ? 9 : 6.5))) % 4];
  // Flat-shaded mesh coloured per face: sand or snow on top, layered rock on the steep parts.
  function facet(geo) {
    const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position, col = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i += 3) {
      va.fromBufferAttribute(p, i); vb.fromBufferAttribute(p, i + 1); vc.fromBufferAttribute(p, i + 2); const y = (va.y + vb.y + vc.y) / 3, w = nz(va.x / 60, va.z / 60);
      vb.sub(va); vc.sub(va); const ny = Math.abs(vb.cross(vc).normalize().y);
      q.copy(gc[0]).lerp(gc[1], smooth(.3, .7, w)).lerp(strata(y, w), 1 - smooth(.66, .84, ny)); if (lava && y < 14) q.lerp(new THREE.Color('#ff5a18'), (1 - smooth(0, 14, y)) * .7);
      q.multiplyScalar(.92 + R() * .15); for (let j = 0; j < 3; j++) q.toArray(col, (i + j) * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals(); return g;
  }
  const rockMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: ice ? .55 : 1, flatShading: true, side: THREE.DoubleSide });
  const add = (g, m = rockMat, cast = false) => { const o = new THREE.Mesh(g, m); o.receiveShadow = true; o.castShadow = cast; scene.add(o); return o; };
  add(facet(tg));

  /* Course: floor, then stepped walls each side */
  const p = {};
  function sweep(from, to, step, cols, fn) { // fn(s, column) -> [lateral, height]
    const rows = Math.max(1, Math.round((to - from) / step)), pos = [], idx = [], uv = [];
    for (let i = 0; i <= rows; i++) { const s = from + (to - from) * i / rows; for (let c = 0; c < cols; c++) { const [lat, y, abs, off] = fn(s, c, i === rows && to - from > T.len - 1 ? from : s); T.at(s + (off || 0), lat, p); pos.push(p.x, abs ? height(p.x, p.z) + y : p.y + y, p.z); uv.push(c / (cols - 1), s / 90); } }
    for (let i = 0; i < rows; i++) for (let c = 0; c < cols - 1; c++) { const a = i * cols + c; (i + c) % 2 ? idx.push(a, a + 1, a + cols, a + 1, a + cols + 1, a + cols) : idx.push(a, a + 1, a + cols + 1, a, a + cols + 1, a + cols); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
  }
  const floorTex = canvasTex(1024, 1024, (g, w, h) => {
    g.fillStyle = map.floor[0]; g.fillRect(0, 0, w, h);
    const e = g.createLinearGradient(0, 0, w, 0); e.addColorStop(0, map.floor[2]); e.addColorStop(.16, 'rgba(0,0,0,0)'); e.addColorStop(.84, 'rgba(0,0,0,0)'); e.addColorStop(1, map.floor[2]); g.fillStyle = e; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 520; i++) { const l = 60 + R() * 420, y = R() * h; g.globalAlpha = .05 + R() * .16; g.fillStyle = map.floor[R() < .5 ? 1 : 2]; const x = R() * w, b = 2 + R() * 14; g.fillRect(x, y, b, l); g.fillRect(x, y - h, b, l); }
    for (let i = 0; i < 2600; i++) { g.globalAlpha = .12 + R() * .3; g.fillStyle = map.floor[R() < .45 ? 1 : 2]; g.fillRect(R() * w, R() * h, 2 + R() * 5, 2 + R() * 9); }
    g.globalAlpha = .34; g.fillStyle = map.floor[2]; for (const x of [.33, .41, .56, .64]) g.fillRect(w * x, 0, w * .028, h); g.globalAlpha = 1;
  });
  floorTex.wrapT = THREE.RepeatWrapping;
  add(sweep(0, T.len, T.ds, 5, (s, c) => [[-35, -18, 0, 18, 35][c], [1.4, .1, 0, .1, 1.4][c]]), new THREE.MeshStandardMaterial({ map: floorTex, roughness: ice ? .32 : .95, metalness: 0, side: THREE.DoubleSide }));
  const PROF = [[31.5, -.02], [32.6, .10], [34, .24], [36.5, .42], [42, .47], [43.2, .63], [45.5, .82], [51.5, .87], [53.5, .97], [58, 1], [80, 1]];
  for (const side of [0, 1]) add(facet(sweep(0, T.len, 9, 12, (s, c, sn) => {
    const sg = side ? 1 : -1; if (c === 11) return [sg * 112, -6, true]; const H = wallH[side][Math.floor(sn / T.ds) % T.n], [l, u] = PROF[c], j = c ? nz(sn / 24 + c * 5, side * 31 + c * 3) : 0;
    return [sg * (l + j * (c > 8 ? 3 : 5) + (c ? Math.min(0, H - 30) * -.12 : 0)), H * u * (.82 + .36 * nz(sn / 32, Math.floor(c / 3) * 7 + side * 40)) + (c ? .3 : -1), false, c && c < 11 ? (nz(sn / 9 + c * 13, side * 17 + c * 3.7) - .5) * 9 : 0];
  })), rockMat, true);

  /* Caves */
  for (const [a, b] of map.tunnels) {
    add(facet(sweep(a * T.len, b * T.len, 9, 15, (s, c) => { const th = c / 14 * Math.PI, r = 35 * (1 + .38 * nz(s / 20, c * .8 + 3)); return [-Math.cos(th) * r, Math.sin(th) * r * .95 - 1]; })), rockMat, true);
    for (const f of [a, b]) placed(new THREE.Mesh(facet(lumpArch(41, 9)), rockMat), f * T.len, 0);
  }

  /* Instancing and placement */
  const std = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85, side: THREE.DoubleSide, flatShading: true }), D = new THREE.Object3D();
  const glow = (c, i = 2.2) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: i });
  function scatter(geo, items, shadow = true, mat = std) {
    if (!items.length) return; const m = new THREE.InstancedMesh(geo, mat, items.length);
    items.forEach((o, i) => { D.position.set(o.x, o.y, o.z); D.rotation.set(o.rx || 0, o.r || 0, o.rz || 0, 'YXZ'); D.scale.setScalar(o.sc || 1); if (o.sy) D.scale.y *= o.sy; D.updateMatrix(); m.setMatrixAt(i, D.matrix); if (o.c) m.setColorAt(i, new THREE.Color(o.c)); });
    m.castShadow = shadow; m.receiveShadow = true; m.frustumCulled = false; scene.add(m); return m;
  }
  function placed(obj, s, lat, dy = 0, turn = 0) { T.at(s, lat, p); obj.position.set(p.x, p.y + dy, p.z); obj.rotation.y = p.h + turn; obj.traverse(o => { o.castShadow = o.receiveShadow = true; }); scene.add(obj); return obj; }
  function lump(r, d, amp) { const g = new THREE.IcosahedronGeometry(r, d), a = g.attributes.position; for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i), z = a.getZ(i), f = 1 + (nz(x * 1.7 / r + 20, y * 1.7 / r + z * 1.3 / r + 20) - .5) * amp; a.setXYZ(i, x * f, y * f, z * f); } return g; }
  function lumpArch(R0, tube) { const g = new THREE.TorusGeometry(R0, tube, 9, 24, Math.PI), a = g.attributes.position; for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i), z = a.getZ(i), k = 1 + nz(x * .09 + 40, y * .09 + z * .12 + 40) * .22; a.setXYZ(i, x * k, y * k * .92 - 3, z * (1.1 + nz(x * .06 + 9, y * .06 + 9) * 1.1)); } return g; }
  for (const f of map.arches) placed(new THREE.Mesh(facet(lumpArch(44, 9)), rockMat), f * T.len, 0);

  // Pillars standing on the course itself. Pilots have to weave between them.
  const pillarG = r => { const pts = lava ? [[1.15, -2], [1.1, 4], [.92, 6], [.92, 30], [1.12, 31], [1.12, 34], [.8, 35], [.8, 48]] : ice ? [[1.3, -2], [1.05, 5], [.9, 16], [.62, 30], [.35, 42], [.02, 52]] : [[1.35, -2], [1.05, 4], [.8, 14], [.78, 24], [1.5, 33], [2.3, 37], [2.2, 42], [1.1, 45], [.02, 46]]; const g = new THREE.LatheGeometry(pts.map(([a, y]) => new THREE.Vector2(a * r, y)), 11).toNonIndexed(), a = g.attributes.position; if (!lava) for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i), z = a.getZ(i), k = .86 + .28 * nz(Math.round(x * 2) * .37 + 30, y * .15 + Math.round(z * 2) * .29 + 30); a.setXYZ(i, x * k, y, z * k); } return g; };
  for (const o of T.pillars) { placed(new THREE.Mesh(facet(pillarG(o.r)), rockMat), o.s, o.lat); const ring = new THREE.Mesh(new THREE.TorusGeometry(o.r * 1.16, .28, 6, 22).rotateX(Math.PI / 2), glow(map.css.red, 3)); placed(ring, o.s, o.lat, 7); }

  /* Start straight: pads, checker line, gantry, stands and town */
  const flat = (tex, w, l, s, lat, y, extra) => { const q = T.at(s, lat, {}), m = new THREE.Mesh(new THREE.PlaneGeometry(w, l).rotateX(-Math.PI / 2).rotateY(Math.PI), new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: .8, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, ...extra })); m.position.set(q.x, q.y + y, q.z); m.rotation.order = 'YXZ'; m.rotation.y = q.h; m.rotation.x = -Math.atan(q.slope); m.receiveShadow = true; scene.add(m); return m; };
  const checker = canvasTex(512, 64, (g) => { for (let i = 0; i < 16; i++) for (let j = 0; j < 2; j++) { g.fillStyle = (i + j) % 2 ? '#1b1416' : '#fff3e0'; g.fillRect(i * 32, j * 32, 32, 32); } }); flat(checker, 56, 7, 0, 0, .25);
  const padTex = canvasTex(128, 256, (g, w, h) => { g.fillStyle = 'rgba(255,110,40,.45)'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffe08a'; for (let y = -64; y < h; y += 64) { g.beginPath(); g.moveTo(8, y + 60); g.lineTo(w / 2, y + 22); g.lineTo(w - 8, y + 60); g.lineTo(w - 8, y + 34); g.lineTo(w / 2, y - 4); g.lineTo(8, y + 34); g.fill(); } }); padTex.wrapT = THREE.RepeatWrapping;
  const hazard = canvasTex(512, 64, (g, w, h) => { g.fillStyle = map.css.sun; g.fillRect(0, 0, w, h); g.fillStyle = '#1b1416'; for (let x = -64; x < w; x += 64) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + 32, h); g.lineTo(x + 64, 0); g.lineTo(x + 32, 0); g.fill(); } });
  for (const f of map.jumps) for (const o of [-48, -14]) flat(hazard, 50, 5, f * T.len + o, 0, .45, { emissive: 0xffffff, emissiveMap: hazard, emissiveIntensity: .35 });
  for (const o of T.pads) flat(padTex, 13, 38, o.s, o.lat, .3, { emissive: 0xffa040, emissiveMap: padTex, emissiveIntensity: 1.5 }); W.tick.push(t => { padTex.offset.y = -t * 1.6 % 1; });

  const metal = lava ? '#4b3a40' : ice ? '#5b74a4' : '#8b5a3c', trim = map.css.red, FONT = '"Barlow Condensed", "Arial Narrow", Impact, sans-serif';
  W.sign = () => { // drawn once the display font is in
    const tex = canvasTex(1024, 128, (g, w, h) => { g.fillStyle = trim; g.fillRect(0, 0, w, h); g.fillStyle = map.css.cream; for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) if ((i + j) % 2) { g.fillRect(i * 32, j * 32, 32, 32); g.fillRect(w - 32 - i * 32, j * 32, 32, 32); } g.font = `italic 800 104px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(map.name, w / 2, h / 2 + 6, 600); });
    const g = new THREE.Group(), legs = []; for (const s of [-1, 1]) legs.push([horn(46, s > 0 ? -.1 : Math.PI + .1, s > 0 ? 1.0 : Math.PI - 1.0, 2.6, 1.3, 10, 6), metal], [cyl(3.4, 4.2, 5, 8, s * 46, 0, 0), metal]);
    legs.push([box(62, 1.2, 2.4, 0, 37.6, 0), metal], [box(62, 1.2, 2.4, 0, 28.4, 0), metal]); g.add(new THREE.Mesh(merge(legs), std));
    for (const s of [0, 1]) { const b = new THREE.Mesh(new THREE.PlaneGeometry(62, 8), new THREE.MeshStandardMaterial({ map: tex, roughness: .7, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: .25 })); b.position.set(0, 33, s ? 1.1 : -1.1); b.rotation.y = s ? 0 : Math.PI; g.add(b); } placed(g, 0, 0);
  };
  const stand = [], crowd = [], shirts = [map.css.red, map.css.sun, map.css.cream, '#1aa39a', '#2d6fb0', '#a9713f', '#7a3b69'], tone = C(map.rock);
  for (let i = 0; i < 9; i++) stand.push([box(3.6, 16 + i * 2, 120, i * 3.6, (i * 2 - 14) / 2, 0), i % 2 ? tone[2] : tone[0]]);
  for (let i = 0; i < 5; i++) stand.push([horn(38, 2.9, 1.75, 1.3, .5, 8, 5).translate(37, 9, -56 + i * 28), metal]);
  stand.push([box(24, .6, 122, 21, 45.6, 0).rotateZ(-.04), trim]); const standG = merge(stand);
  for (const [s, side] of [[-300, 1], [-170, 1], [90, 1], [220, 1], [-235, -1], [155, -1]]) {
    const g = new THREE.Group(); g.add(new THREE.Mesh(standG, std)); placed(g, s, side * 40, 0, side > 0 ? Math.PI : 0); g.updateMatrixWorld();
    for (let r = 0; r < 9; r++) for (let j = 0; j < 56; j++) if (R() < .8) { vb.set(r * 3.6, 2.9 + r * 2, -57 + j * 2.04 + R() * .5); g.localToWorld(vb); crowd.push({ x: vb.x, y: vb.y, z: vb.z, sc: 1.7 + R() * .5, c: shirts[Math.floor(R() * 7)] }); }
  }
  const crowdT = { value: 0 }, crowdMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
  crowdMat.onBeforeCompile = sh => { sh.uniforms.ct = crowdT; sh.vertexShader = 'uniform float ct;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed.y += max(0., sin(ct*6. + instanceMatrix[3].x*3.7 + instanceMatrix[3].z*5.1))*.35;'); };
  scatter(merge([[box(.55, .9, .5), '#ffffff'], [box(.32, .34, .32, 0, .65, 0), '#c98f68']]), crowd, false, crowdMat); W.tick.push(t => { crowdT.value = t; });

  // Town of domes and towers behind the stands
  const domeG = merge([[new THREE.SphereGeometry(1, 14, 7, 0, Math.PI * 2, 0, Math.PI / 2), ice ? '#b9d2ee' : lava ? '#6a4a4e' : '#e8c595'], [cyl(1.04, 1.1, .7, 14, 0, -.2, 0), metal], [box(.3, .42, .2, 0, .22, 1), '#ffdf9a'], [cyl(.03, .05, .9, 5, 0, 1.3, 0), metal]]), towerG = merge([[cyl(.5, .8, 5, 9, 0, 2, 0), ice ? '#9dbbe0' : lava ? '#5b4147' : '#d9b07c'], [cyl(1, .7, .8, 9, 0, 4.7, 0), metal], [cyl(.86, .86, .22, 9, 0, 5.05, 0), '#ffdf9a'], [new THREE.SphereGeometry(.85, 9, 4, 0, 7, 0, Math.PI / 2).translate(0, 5.2, 0), trim]]);
  const domes = [], towers = [], rocks = [], tall = [];
  for (let i = 0; i < 70; i++) { const s = (R() - .5) * 1000, lat = (R() < .5 ? -1 : 1) * (105 + R() * 170); T.at(s, lat, p); if (dist(p.x, p.z) < 95) continue; (R() < .72 ? domes : towers).push({ x: p.x, y: height(p.x, p.z) - 1, z: p.z, r: p.h + (lat > 0 ? Math.PI / 2 * 3 : Math.PI / 2) + R() - .5, sc: 7 + R() * 14 }); }
  towers.forEach(o => { o.sc *= .75; }); scatter(domeG, domes); scatter(towerG, towers);

  // Wild scenery
  for (let i = 0; i < 6000; i++) { const x = (R() - .5) * 3600, z = (R() - .5) * 3600, d = dist(x, z), y = height(x, z); if (d < 118 || lava && y < 6) continue; const k = R(); if (k < .13) rocks.push({ x, y: y - 1, z, r: R() * 7, rx: R(), sc: 3 + R() ** 3 * 22, sy: .7 + R() * .6 }); else if (k > .945) tall.push({ x, y: y - 3, z, r: R() * 7, sc: .8 + R() * 1.3, rx: (R() - .5) * .12 }); }
  for (let s = 0; s < T.len; s += 26) for (const sd of [-1, 1]) if (R() < .5 && Math.min(s, T.len - s) > 460) { T.at(s, sd * (29.5 + R() * 5), p); rocks.push({ x: p.x, y: p.y - .4, z: p.z, r: R() * 7, rx: R(), sc: 1 + R() * 2.4, sy: .8 }); }
  scatter(merge([[lump(1, 1, .9), rc[0]]]), rocks); scatter(facet(pillarG(6)), tall, true, rockMat);
  if (ice) { // glowing crystals
    const sh = []; for (let s = 500; s < T.len - 500; s += 42) { const sd = R() < .5 ? -1 : 1; T.at(s, sd * (32 + R() * 3), p); for (let j = 0; j < 3; j++) sh.push({ x: p.x + R() * 4, y: p.y + 1, z: p.z + R() * 4, r: R() * 7, rx: (R() - .5) * .9, rz: (R() - .5) * .7, sc: 1.6 + R() * 3.4 }); }
    scatter(new THREE.ConeGeometry(.5, 3.4, 5).translate(0, 1.2, 0), sh, false, new THREE.MeshStandardMaterial({ color: 0x9be8ff, emissive: 0x27b4ff, emissiveIntensity: .9, roughness: .15, flatShading: true }));
  }
  if (desert) for (const f of [.462, .895]) for (let i = 0; i < 9; i++) { // skeleton of something enormous, arched over the course
    const z = 34 * Math.sin((i + 1) / 10 * Math.PI) + 8, g = new THREE.Group(); g.add(new THREE.Mesh(merge([[horn(31 + z * .22, -.15, 1.32, 2.2, .7), '#f0dfc0'], [horn(31 + z * .22, Math.PI + .15, Math.PI - 1.32, 2.2, .7), '#e6d2ae']]), std)); placed(g, f * T.len + (i - 4) * 27, 0);
  }
  const flames = [];
  if (lava) { // refinery gates, pipes and flare stacks
    for (const f of [.09, .235, .415, .575, .745, .9]) { const parts = []; for (const s of [-1, 1]) parts.push([box(6, 60, 6, s * 38, 24, 0), metal], [box(8, 5, 8, s * 38, 44, 0), '#7a4a3c'], [cyl(2.2, 2.2, 76, 9, s * 45, 32, 4), '#6b4b45']); for (const [y, r] of [[36, 1.8], [40.5, 2.4], [45, 1.3]]) parts.push([new THREE.CylinderGeometry(r, r, 78, 9).rotateZ(Math.PI / 2).translate(0, y, (y - 40) * .4), y > 40 && y < 41 ? '#8d4a32' : '#5d454c']); for (let i = -3; i < 4; i++) parts.push([box(1, 12, 5, i * 11, 40, 0), metal]); const g = new THREE.Group(); g.add(new THREE.Mesh(merge(parts), std)); for (let i = -3; i < 4; i++) { const l = new THREE.Mesh(box(3, .5, 1.4, i * 10, 33.6, 0), glow('#ffb457', 3)); g.add(l); } placed(g, f * T.len, 0); for (const s of [-1, 1]) { T.at(f * T.len, s * 45, p); flames.push([p.x, p.y + 71, p.z, 1]); } }
    for (const o of tall.slice(0, 34)) flames.push([o.x, o.y + 47 * o.sc, o.z, o.sc]);
    const fm = new THREE.MeshBasicMaterial({ color: 0xff8a2a, transparent: true, opacity: .85, blending: THREE.AdditiveBlending, depthWrite: false }), fg = new THREE.ConeGeometry(3, 17, 7, 1, true).translate(0, 8, 0), im = new THREE.InstancedMesh(fg, fm, flames.length); im.frustumCulled = false; scene.add(im);
    W.tick.push(t => { flames.forEach(([x, y, z, s], i) => { D.position.set(x, y, z); D.rotation.set(Math.sin(t * 5 + i) * .1, t * 3 + i, .18); D.scale.set(s, s * (.8 + .35 * Math.sin(t * 13 + i * 2) * Math.sin(t * 7.3 + i)), s); D.updateMatrix(); im.setMatrixAt(i, D.matrix); }); im.instanceMatrix.needsUpdate = true; });
    const seaMat = new THREE.ShaderMaterial({ uniforms: { time: { value: 0 }, fogC: { value: FOG }, fd: { value: new THREE.Vector2(...map.fogD) } }, vertexShader: 'varying vec3 wp; void main(){ vec4 w = modelMatrix*vec4(position,1.); wp = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }', fragmentShader: `varying vec3 wp; uniform float time; uniform vec3 fogC; uniform vec2 fd; ${NOISE_GLSL} void main(){ vec2 p = wp.xz*mix(.012,.07,step(8.,wp.y)); float n = fbm(p+fbm(p*1.6+time*.03)*1.4+time*.012); float v = pow(1.-abs(n-.5)*2.,7.); vec3 c = mix(vec3(.10,.025,.02), vec3(1.5,.36,.04), smoothstep(.12,.7,v)); c += vec3(1.2,.8,.25)*pow(v,14.); c = mix(c, fogC, smoothstep(fd.x,fd.y,length(cameraPosition-wp))); gl_FragColor = vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }` });
    seaMat.side = THREE.DoubleSide; for (const sg of [-1, 1]) add(sweep(0, T.len, T.ds * 2, 2, (s, c, sn) => [sg * (c ? 33.5 : 26.4 + 2.6 * nz(sn / 14, sg * 5 + 9)), c ? 1.5 : .8]), seaMat); // molten channels down both sides
    const sea = new THREE.Mesh(new THREE.CircleGeometry(6500, 48).rotateX(-Math.PI / 2), seaMat); scene.add(sea); W.tick.push(t => { seaMat.uniforms.time.value = t; });
  } else { const g = new THREE.Mesh(new THREE.CircleGeometry(6500, 40).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: map.ground[1], roughness: 1 })); g.position.y = 4; scene.add(g); }

  /* Course lights: beacons down both sides, chevrons round the outside of bends, lamps in the caves */
  const post = [], lampL = [], lampC = [];
  for (let s = 0; s < T.len; s += 62) for (const sd of [-1, 1]) { T.at(s, sd * 29.6, p); post.push({ x: p.x, y: p.y, z: p.z }); (sd < 0 ? lampL : lampC).push({ x: p.x, y: p.y + 4.2, z: p.z }); }
  scatter(merge([[cyl(.22, .4, 4, 6, 0, 2, 0), metal]]), post, false); scatter(new THREE.OctahedronGeometry(.75), lampL, false, glow(map.css.sun, 2.6)); scatter(new THREE.OctahedronGeometry(.75), lampC, false, glow(map.css.red, 2.6));
  const chevTex = canvasTex(128, 64, (g, w, h) => { g.fillStyle = trim; g.fillRect(0, 0, w, h); g.fillStyle = map.css.cream; for (const x of [14, 70]) { g.beginPath(); g.moveTo(x, 6); g.lineTo(x + 18, 6); g.lineTo(x + 44, 32); g.lineTo(x + 18, 58); g.lineTo(x, 58); g.lineTo(x + 26, 32); g.fill(); } });
  const chR = [], chL = []; for (let i = 0; i < T.n; i += 9) if (Math.abs(T.k[i]) > 1 / 330) { const right = T.k[i] > 0; T.at(i * T.ds, right ? -29.5 : 29.5, p); (right ? chR : chL).push({ x: p.x, y: p.y + 8, z: p.z, r: p.h + (right ? -1 : 1) * Math.PI / 2 }); }
  const chevMat = new THREE.MeshStandardMaterial({ map: chevTex, emissive: 0xffffff, emissiveMap: chevTex, emissiveIntensity: .55, side: THREE.DoubleSide }), cg = new THREE.PlaneGeometry(12, 4.6), cg2 = cg.clone(); { const u = cg2.attributes.uv; for (let i = 0; i < u.count; i++) u.setX(i, 1 - u.getX(i)); }
  scatter(cg, chR, false, chevMat); scatter(cg2, chL, false, chevMat);
  for (const [a, b] of map.tunnels) { const l = []; for (let s = a * T.len + 20; s < b * T.len; s += 38) for (const sd of [-1, 1]) { T.at(s, sd * 31, p); l.push({ x: p.x, y: p.y + 13, z: p.z, sc: 1.5 }); } scatter(new THREE.OctahedronGeometry(1.1), l, false, glow(ice ? '#54dcff' : '#ffa23c', 4)); }

  /* Freighters drifting overhead */
  const ship = merge([[box(26, 9, 92, 0, 0, 0), '#8f8a88'], [box(40, 5, 40, 0, -3, -18), '#6f6a6c'], [box(14, 8, 20, 0, 8, -26), '#a59f9b'], [box(7, 7, 30, -23, 0, -30), '#5c585c'], [box(7, 7, 30, 23, 0, -30), '#5c585c'], [box(18, 5, 30, 0, 0, 58), '#7d7877'], [box(5, 5, 1, -23, 0, -45.6), '#ffd9a0'], [box(5, 5, 1, 23, 0, -45.6), '#ffd9a0']]);
  for (let i = 0; i < 3; i++) { const m = new THREE.Mesh(ship, std); scene.add(m); const a = R() * 7, r = 500 + i * 420, y = 330 + i * 90, w = .012 + i * .004; W.tick.push(t => { const b = a + t * w; m.position.set(Math.cos(b) * r, y, 100 + Math.sin(b) * r); m.rotation.y = -b; }); }

  /* Air: sand, snow or embers around the camera */
  { const n = 420, B = 150, pos = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) pos[i] = R() * B; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, c: { value: new THREE.Vector3() }, col: { value: new THREE.Color(map.drift[0]).convertLinearToSRGB() } }, vertexShader: `uniform float t; uniform vec3 c; varying float a; void main(){ vec3 p = position; p.y -= t*${(map.drift[1] * 9).toFixed(1)}; p.x += t*5. + sin(t+position.z)*2.; p = mod(p-c, ${B}.)-${B / 2}. + c; vec4 v = viewMatrix*vec4(p,1.); gl_Position = projectionMatrix*v; gl_PointSize = clamp(260./-v.z, 1., 7.); a = smoothstep(${B / 2}., 20., -v.z)*smoothstep(1.,8.,-v.z); }`, fragmentShader: `uniform vec3 col; varying float a; void main(){ float d = length(gl_PointCoord-.5)*2.; gl_FragColor = vec4(col, a*smoothstep(1.,.2,d)*.75); }` });
    const o = new THREE.Points(g, m); o.frustumCulled = false; scene.add(o); W.tick.push((t, cam) => { m.uniforms.t.value = t; m.uniforms.c.value.copy(cam.position); }); }
  return W;
}
