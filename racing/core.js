/* Afterburn: maths helpers, noise, generated textures and the post-processing pipeline. */
'use strict';
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, mod = (a, n) => ((a % n) + n) % n;
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const angDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
function rng(seed) { return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const SUN = new THREE.Vector3(.52, .46, -.72).normalize(), glv = v => `vec3(${v.x.toFixed(4)},${v.y.toFixed(4)},${v.z.toFixed(4)})`;

/* 2D gradient noise, -1..1 */
const Noise = (() => {
  const r = rng(4242), P = new Uint8Array(512), gx = new Float32Array(256), gz = new Float32Array(256), p = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; } for (let i = 0; i < 512; i++) P[i] = p[i & 255]; for (let i = 0; i < 256; i++) { gx[i] = Math.cos(i / 256 * Math.PI * 2); gz[i] = Math.sin(i / 256 * Math.PI * 2); }
  // per > 0 makes the noise tile every `per` cells
  function n(x, z, per = 0) {
    const i = Math.floor(x), j = Math.floor(z), f = x - i, g = z - j, u = f * f * f * (f * (f * 6 - 15) + 10), v = g * g * g * (g * (g * 6 - 15) + 10);
    let i0 = i, i1 = i + 1, j0 = j, j1 = j + 1; if (per) { i0 = mod(i0, per); i1 = mod(i1, per); j0 = mod(j0, per); j1 = mod(j1, per); }
    const a = P[P[i0 & 255] + (j0 & 255)], b = P[P[i1 & 255] + (j0 & 255)], c = P[P[i0 & 255] + (j1 & 255)], d = P[P[i1 & 255] + (j1 & 255)];
    const A = gx[a] * f + gz[a] * g, B = gx[b] * (f - 1) + gz[b] * g, C = gx[c] * f + gz[c] * (g - 1), D = gx[d] * (f - 1) + gz[d] * (g - 1); return (A + (B - A) * u + (C + (D - C) * u - A - (B - A) * u) * v) * 1.45;
  }
  const fbm = (x, z, o = 4) => { let a = .5, s = 0; for (let i = 0; i < o; i++) { s += a * n(x, z); x = x * 2.03 + 11.3; z = z * 2.03 + 7.7; a *= .5; } return s; };
  const ridge = (x, z, o = 5) => { let a = .5, s = 0, w = 1; for (let i = 0; i < o; i++) { let v = 1 - Math.abs(n(x, z)); v *= v * w; w = clamp(v * 1.6, 0, 1); s += v * a; x = x * 2.07 + 5.1; z = z * 2.07 + 3.3; a *= .5; } return s; };
  return { n, fbm, ridge, hash: (i, j) => P[P[i & 255] + (j & 255)] / 255 };
})();

/* ---------- Textures ---------- */
function dataTex(S, data, srgb) { const t = new THREE.DataTexture(data, S, S, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; }
function normalFrom(h, S, k) { const d = new Uint8Array(S * S * 4); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const a = h[y * S + (x + 1) % S] - h[y * S + (x + S - 1) % S], b = h[((y + 1) % S) * S + x] - h[((y + S - 1) % S) * S + x], nx = -a * k, ny = -b * k, l = 1 / Math.hypot(nx, ny, 1), i = (y * S + x) * 4; d[i] = (nx * l * .5 + .5) * 255; d[i + 1] = (ny * l * .5 + .5) * 255; d[i + 2] = (l * .5 + .5) * 255; d[i + 3] = 255; } return d; }

// Ground: rg = rock normal, ba = sand/snow normal. Second texture: four noise fields for colour breakup.
function groundTextures() {
  const S = 512, rock = new Float32Array(S * S), sand = new Float32Array(S * S), mix = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = x / S, v = y / S, i = y * S + x; let r = 0, a = .5, f = 5; for (let o = 0; o < 5; o++) { r += a * (1 - Math.abs(Noise.n(u * f + o * 3, v * f, f)) * 1.7); f *= 2; a *= .55; } rock[i] = r;
    const w = Noise.n(u * 4, v * 4, 4) * .5 + Noise.n(u * 9, v * 9 + 4, 9) * .2; sand[i] = Math.pow(.5 + .5 * Math.sin((v * 22 + w * 2.2) * Math.PI * 2), 1.5) * .5 + Noise.n(u * 90, v * 90, 90) * .12;
    let c = 0; a = .6; f = 4; for (let o = 0; o < 5; o++) { c += a * Noise.n(u * f + 9, v * f + 2, f); f *= 2; a *= .55; } const crack = Math.pow(clamp(1 - Math.abs(Noise.n(u * 6 + Noise.n(u * 12, v * 12, 12) * .25, v * 6, 6)) * 3.4, 0, 1), 5);
    mix[i * 4] = clamp(c * .5 + .5, 0, 1) * 255; mix[i * 4 + 1] = clamp(r * .75, 0, 1) * 255; mix[i * 4 + 2] = crack * 255; mix[i * 4 + 3] = clamp(Noise.n(u * 60, v * 60, 60) * .6 + .5, 0, 1) * 255;
  }
  const a = normalFrom(rock, S, 6), b = normalFrom(sand, S, 5); for (let i = 0; i < a.length; i += 4) { a[i + 2] = b[i]; a[i + 3] = b[i + 1]; } return { nor: dataTex(S, a), mix: dataTex(S, mix) };
}

// Hull plating: recursive panels, grooves, rivets, vents and hatches; edge wear and grime follow the relief.
function hullTextures(seed = 5) {
  const S = 1024, R = rng(seed), h = new Float32Array(S * S).fill(.6), tone = new Float32Array(S * S).fill(1), gloss = new Float32Array(S * S).fill(.5);
  const rect = (x, y, w, H, fn) => { for (let j = Math.max(0, y); j < Math.min(S, y + H); j++) for (let i = Math.max(0, x); i < Math.min(S, x + w); i++) fn(j * S + i, i - x, j - y); };
  (function split(x, y, w, H, d) {
    if (d > 0 && (w > 70 || H > 70) && (d > 4 || R() < .82)) { if (w > H * (.7 + R() * .6)) { const c = Math.round(w * (.28 + R() * .44) / 8) * 8; split(x, y, c, H, d - 1); split(x + c, y, w - c, H, d - 1); } else { const c = Math.round(H * (.28 + R() * .44) / 8) * 8; split(x, y, w, c, d - 1); split(x, y + c, w, H - c, d - 1); } return; }
    const lv = .55 + R() * .12, t = .80 + R() * .26, g = .3 + R() * .4, odd = R(); rect(x, y, w, H, (k, i, j) => { const e = Math.min(i, j, w - 1 - i, H - 1 - j); h[k] = e < 2 ? .18 : e < 5 ? lv - .05 : lv; tone[k] = e < 2 ? .42 : t; gloss[k] = e < 2 ? .9 : g; });
    if (odd < .16 && w > 40 && H > 30) for (let j = 10; j < H - 12; j += 9) rect(x + 10, y + j, w - 20, 5, k => { h[k] = .2; tone[k] = .3; gloss[k] = .85; });
    else if (odd < .30 && w > 48 && H > 48) { const q = 12 + Math.floor(R() * 8); rect(x + q, y + q, w - 2 * q, H - 2 * q, (k, i, j) => { const e = Math.min(i, j, w - 2 * q - 1 - i, H - 2 * q - 1 - j); h[k] = e < 2 ? .3 : lv + .16; tone[k] = e < 2 ? .5 : t * .9; }); }
    if (w > 34 && H > 34) { const st = R() < .5 ? 16 : 26; for (let i = 9; i < w - 6; i += st) for (const j of [8, H - 10]) rect(x + i, y + j, 3, 3, k => { h[k] = lv + .12; tone[k] = t * .8; }); }
  })(0, 0, S, S, 9);
  const col = new Uint8Array(S * S * 4), orm = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const k = y * S + x, u = x / S, v = y / S, n = Noise.n(u * 8, v * 8, 8) * .5 + Noise.n(u * 26, v * 26, 26) * .3 + Noise.n(u * 90, v * 90, 90) * .2, streak = Noise.n(u * 28, v * 4, 28) * .5 + .5;
    const edge = clamp((h[k] - h[y * S + (x + 3) % S]) * 2.2, 0, 1) * smooth(-.1, .35, n), dirt = smooth(.05, .5, n) * .15 + streak * streak * .06, t = clamp(tone[k] * (1 - dirt) + edge * .5, 0, 1.15) / 1.15 * 255;
    col[k * 4] = t; col[k * 4 + 1] = t * .995; col[k * 4 + 2] = t * .985; col[k * 4 + 3] = 255; orm[k * 4] = 255; orm[k * 4 + 1] = clamp(gloss[k] * .55 + .22 + dirt * 1.1 - edge * .25, .12, 1) * 255; orm[k * 4 + 2] = clamp(.72 + edge, 0, 1) * 255; orm[k * 4 + 3] = 255;
  }
  return { map: dataTex(S, col, true), nor: dataTex(S, normalFrom(h, S, 3.2)), orm: dataTex(S, orm) };
}
const glowTex = (() => { const S = 128, d = new Uint8Array(S * S * 4); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const r = Math.hypot(x - 63.5, y - 63.5) / 63.5, a = Math.pow(clamp(1 - r, 0, 1), 2.6), i = (y * S + x) * 4; d[i] = d[i + 1] = d[i + 2] = a * 255; d[i + 3] = 255; } const t = dataTex(S, d); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t; })();

/* ---------- Air: every fogged material gets haze that thins with height and glows toward the sun ---------- */
THREE.ShaderChunk.fog_pars_vertex = '#ifdef USE_FOG\n varying vec3 vFogW;\n#endif';
THREE.ShaderChunk.fog_vertex = '#ifdef USE_FOG\n vFogW = (vec4(mvPosition.xyz, 0.) * viewMatrix).xyz;\n#endif';
THREE.ShaderChunk.fog_pars_fragment = `#ifdef USE_FOG
  uniform vec3 fogColor; uniform float fogDensity; varying vec3 vFogW;
  vec4 haze(vec3 w, float camY){ float d = length(w); vec3 r = w/max(d,.001); float k = .0022; float a = max(camY,0.)*k, b = clamp(r.y*d*k, -8., 30.); float od = exp(-a)*(abs(b)<.001 ? 1. : (1.-exp(-b))/b);
    float f = 1.-exp(-d*fogDensity*od); float s = pow(max(dot(r, ${glv(SUN)}),0.), 6.); return vec4(fogColor*(1.+s*.85*vec3(1.,.8,.55)), clamp(f,0.,1.)); }
#endif`;
THREE.ShaderChunk.fog_fragment = '#ifdef USE_FOG\n { vec4 hz = haze(vFogW, cameraPosition.y); gl_FragColor.rgb = mix(gl_FragColor.rgb, hz.rgb, hz.a); }\n#endif';

/* ---------- Post: HDR scene, bloom, speed blur, filmic grade ---------- */
class Post {
  constructor(r) {
    this.r = r; this.scene = new THREE.Scene(); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.q.frustumCulled = false; this.scene.add(this.q);
    const mat = (fs, u) => new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: u, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy,0.,1.); }', fragmentShader: 'varying vec2 v; ' + fs });
    this.down = mat(`uniform sampler2D t; uniform vec2 px; uniform float first; vec3 s(vec2 o){ vec3 c = min(texture2D(t, v+o*px).rgb, vec3(40.)); return c; }
      void main(){ vec3 c = s(vec2(0))*.25 + (s(vec2(-1,-1))+s(vec2(1,-1))+s(vec2(-1,1))+s(vec2(1,1)))*.125 + (s(vec2(-2,0))+s(vec2(2,0))+s(vec2(0,-2))+s(vec2(0,2)))*.0625; if(first>.5){ float l = max(c.r,max(c.g,c.b)); c *= max(l-1.05,0.)/max(l,.001); } gl_FragColor = vec4(c,1.); }`, { t: { value: null }, px: { value: new THREE.Vector2() }, first: { value: 0 } });
    this.up = mat(`uniform sampler2D t, b; uniform vec2 px; void main(){ vec3 c = vec3(0.); for(int i=-1;i<2;i++) for(int j=-1;j<2;j++){ float w = (2.-abs(float(i)))*(2.-abs(float(j)))/16.; c += texture2D(t, v+vec2(i,j)*px).rgb*w; } gl_FragColor = vec4(c*.9+texture2D(b,v).rgb, 1.); }`, { t: { value: null }, b: { value: null }, px: { value: new THREE.Vector2() } });
    this.out = mat(`uniform sampler2D t, b; uniform float blur, expo, time, hurt, asp; uniform vec3 tint;
      vec3 aces(vec3 x){ x *= .72; return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
      void main(){ vec2 d = v-.5; float r = length(d*vec2(asp,1.)*.9); vec3 c = vec3(0.); float k = blur*smoothstep(.16,.75,r);
        if(k>.001){ float w=0.; float j = fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453); for(int i=0;i<9;i++){ float f = (float(i)+j)/9.; c += texture2D(t, .5+d*(1.-k*f)).rgb; w+=1.; } c/=w; }
        else c = texture2D(t,v).rgb;
        c += texture2D(b,v).rgb*.20; c *= expo*tint; c *= 1.-.42*smoothstep(.35,1.05,r); c = aces(c); float g = dot(c,vec3(.2126,.7152,.0722)); c = mix(vec3(g),c,1.08); c = mix(c, vec3(.75,.08,.04), hurt*smoothstep(.3,.9,r)*.6);
        c += (fract(sin(dot(gl_FragCoord.xy+time*61.,vec2(41.3,289.1)))*45758.5)-.5)*.018;
        c = mix(c*12.92, 1.055*pow(max(c,vec3(0.)),vec3(1./2.4))-.055, step(.0031308,c)); gl_FragColor = vec4(c,1.); }`, { t: { value: null }, b: { value: null }, blur: { value: 0 }, expo: { value: 1 }, time: { value: 0 }, hurt: { value: 0 }, asp: { value: 1 }, tint: { value: new THREE.Vector3(1, 1, 1) } });
  }
  size(w, h) {
    this.main?.dispose(); this.mips?.forEach(m => m.forEach(x => x.dispose())); const o = { type: THREE.HalfFloatType, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter };
    this.main = new THREE.WebGLRenderTarget(w, h, { ...o, samples: 4, depthBuffer: true }); this.mips = []; for (let i = 0; i < 6; i++) { w = Math.max(2, w >> 1); h = Math.max(2, h >> 1); this.mips.push([0, 1].map(() => new THREE.WebGLRenderTarget(w, h, { ...o, depthBuffer: false }))); } this.out.uniforms.asp.value = w / h;
  }
  pass(m, to) { this.q.material = m; this.r.setRenderTarget(to); this.r.render(this.scene, this.cam); }
  render(scene, cam) {
    const r = this.r; r.setRenderTarget(this.main); r.render(scene, cam); const sh = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false; let src = this.main;
    for (let i = 0; i < 6; i++) { const u = this.down.uniforms; u.t.value = src.texture; u.px.value.set(1 / src.width, 1 / src.height); u.first.value = i ? 0 : 1; this.pass(this.down, this.mips[i][0]); src = this.mips[i][0]; }
    let up = this.mips[5][0]; for (let i = 4; i >= 0; i--) { const u = this.up.uniforms; u.t.value = up.texture; u.b.value = this.mips[i][0].texture; u.px.value.set(1 / up.width, 1 / up.height); this.pass(this.up, this.mips[i][1]); up = this.mips[i][1]; }
    this.out.uniforms.t.value = this.main.texture; this.out.uniforms.b.value = up.texture; this.pass(this.out, null); r.shadowMap.autoUpdate = sh;
  }
}
