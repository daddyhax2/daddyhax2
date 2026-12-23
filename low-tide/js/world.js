/* Draws the Blender-built aquarium: baked rooms, mirrored water, animated cast, the hand monitor and post effects. */
{
const T = THREE, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), lerp = (a, b, k) => a + (b - a) * k, rnd = (a, b) => a + Math.random() * (b - a), damp = (dt, r) => 1 - Math.exp(-dt * r);
const W = window.World = { cast: {}, rooms: {}, uT: { value: 0 } }, INFO = window.MAP_INFO;
const GAIN = 2.7, FACE = { pinch: 1.38, dottie: 1.76, fathom: 2.06, inkwell: 1.28 }, CLOSE = { pinch: 1.5, dottie: 1.35, fathom: 1.02, inkwell: 1.1 }, HEAD = { pinch: 'body', dottie: 'head', fathom: 'head', inkwell: 'head' };
const bytes = s => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a.buffer; };

W.load = async function (canvas, tell) {
  const r = W.r = new T.WebGLRenderer({ canvas, powerPreference: 'high-performance' }); r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.5;
  const scene = W.scene = new T.Scene(); scene.background = new T.Color(0x02080b); scene.fog = new T.FogExp2(0x03141a, .03);
  const cam = W.cam = new T.PerspectiveCamera(60, 1, .05, 70); cam.rotation.order = 'YXZ'; scene.add(cam);
  const env = new T.Scene(); env.background = new T.Color(0x07181b); [[0xffc890, 0, 6, 1, 2.6], [0x38c8c0, -7, 1, -4, 3], [0xff6a48, 7, 2, 2, 1.6]].forEach(([c, x, y, z, s]) => { const m = new T.Mesh(new T.SphereGeometry(s, 12, 8), new T.MeshBasicMaterial({ color: c })); m.position.set(x, y, z); env.add(m); }); scene.environment = new T.PMREMGenerator(r).fromScene(env, .05).texture; scene.environmentIntensity = .35;
  const L = new T.GLTFLoader(), get = async n => { const g = await L.parseAsync(bytes(window.ASSETS[n]), ''); window.ASSETS[n] = null; return g; };
  const names = ['map', 'pinch', 'dottie', 'fathom', 'inkwell']; let done = 0;
  for (const n of names) {
    const g = await get(n); if (n === 'map') setupMap(g.scene); else setupCast(n, g);
    done++; tell(done / names.length); await new Promise(q => setTimeout(q, 0));
  }
  setupProps(); setupPost(); W.resize(); addEventListener('resize', W.resize);
};

/* ---------- rooms ---------- */
const liquid = (a, b, k) => new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { t: W.uT, a: { value: new T.Color(a) }, b: { value: new T.Color(b) }, k: { value: k } }, vertexShader: 'varying vec3 p;varying float d;void main(){p=(modelMatrix*vec4(position,1.)).xyz;vec4 m=viewMatrix*vec4(p,1.);d=-m.z;gl_Position=projectionMatrix*m;}',
  fragmentShader: `varying vec3 p;varying float d;uniform float t,k;uniform vec3 a,b;void main(){vec3 q=p*1.7+vec3(0.,-t*.18,0.);float n=0.;for(int i=0;i<4;i++){q+=.55*sin(q.zxy*1.7+t*.35+float(i)*1.9);n+=1./(1.+22.*abs(sin(q.x+q.z)*cos(q.y)));}n*=.25;
    float sh=smoothstep(.35,.8,sin(p.x*.5+p.z*.42-t*.22)*sin(p.y*1.1+sin(t*.3+p.z)));vec3 c=mix(a,b,clamp(n*2.2,0.,1.))*(1.-sh*.65);c=mix(c,vec3(.003,.018,.024),1.-exp(-d*d*.0022));gl_FragColor=vec4(c*k,1.);}` });
function setupMap(s) {
  const LQ = { GLOW_water: liquid(0x0a4a50, 0x3fc4bc, .95), GLOW_jelly: liquid(0x24148a, 0x8f70ff, .95) };
  s.traverse(o => { if (!o.isMesh) return; const m = o.material; let n = o; while (n && !/^R_/.test(n.name)) n = n.parent; const id = n.name.replace(/^R_/, '').replace(/_glow.*/, ''), R = W.rooms[id] ||= { baked: [], glow: [], k: 1 };
    if (m.map) { m.map.anisotropy = 8; o.material = new T.MeshBasicMaterial({ map: m.map, side: T.DoubleSide }); R.baked.push(o.material); }
    else { const key = Object.keys(LQ).find(k => m.name.startsWith(k)); if (key) o.material = LQ[key]; else { const c = m.emissive.clone().multiplyScalar(Math.min(2.2, m.emissiveIntensity * .55)); o.material = new T.MeshBasicMaterial({ color: c }); o.material.c0 = c.clone(); R.glow.push(o.material); } } });
  W.scene.add(s); W.map = s;
}
function setupCast(n, g) {
  const o = g.scene, mix = new T.AnimationMixer(o), act = {}; o.traverse(q => { if (q.isMesh) { q.frustumCulled = false; if (q.material.emissiveIntensity > 1) { q.material = new T.MeshBasicMaterial({ color: q.material.emissive.clone().multiplyScalar(q.material.name.includes('face') ? 1.1 : 2.6) }); } else { q.material.envMapIntensity = 1; q.material.side = T.DoubleSide; } } });
  g.animations.forEach(c => { const a = act[c.name.split('_')[0]] = mix.clipAction(c); if (c.name.startsWith('scare')) { a.setLoop(T.LoopOnce); a.clampWhenFinished = true; } });
  let head; o.traverse(q => { if (q.isBone && q.name === HEAD[n]) head = q; });
  W.cast[n] = { o, mix, act, head, now: null }; o.visible = false; W.scene.add(o);
}
W.anim = (n, a, fade = .25) => { const c = W.cast[n]; if (c.now === a) return; const A = c.act[a]; if (!A) return; if (c.now) c.act[c.now].fadeOut(fade); A.reset().fadeIn(fade).play(); c.now = a; };

/* ---------- things that move: door, water, lights, monitor, particles ---------- */
const tex = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; };
function setupProps() {
  const { scene, cam } = W;
  const dt = tex(512, 768, (x, w, h) => { x.fillStyle = '#7d2f20'; x.fillRect(0, 0, w, h); x.fillStyle = '#a08f62'; for (let i = -10; i < 12; i++) { x.beginPath(); x.moveTo(i * 90, h); x.lineTo(i * 90 + 45, h); x.lineTo(i * 90 + 145, h - 100); x.lineTo(i * 90 + 100, h - 100); x.fill(); } for (let i = 0; i < 900; i++) { x.globalAlpha = rnd(.05, .35); x.fillStyle = ['#2b130c', '#4a1d12', '#a5533b', '#120a07'][i % 4]; x.beginPath(); x.ellipse(rnd(0, w), rnd(0, h), rnd(2, 20), rnd(2, 34), 0, 0, 7); x.fill(); } x.globalAlpha = 1; x.strokeStyle = '#2a120b'; x.lineWidth = 12; for (const y of [150, 390, 620]) { x.beginPath(); x.moveTo(0, y); x.lineTo(w, y); x.stroke(); } for (let y = 40; y < h; y += 60) for (const q of [26, w - 26]) { x.fillStyle = '#c09a5a'; x.beginPath(); x.arc(q, y, 8, 0, 7); x.fill(); } x.fillStyle = '#0a0504'; for (let i = 0; i < 4; i++) { x.save(); x.translate(330 + i * 16, 250); x.rotate(.25); x.fillRect(0, 0, 5, 190); x.restore(); } });
  const door = W.door = new T.Mesh(new T.BoxGeometry(.12, 2.34, 1.56), new T.MeshStandardMaterial({ map: dt, bumpMap: dt, bumpScale: 3, roughness: .5, metalness: .3 })); door.position.set(-3.12, 3.6, 0); scene.add(door); const wheel = new T.Group(), bm = new T.MeshStandardMaterial({ color: 0xa9763a, metalness: .8, roughness: .35 }); wheel.add(new T.Mesh(new T.TorusGeometry(.24, .032, 10, 32), bm)); for (let i = 0; i < 3; i++) { const b = new T.Mesh(new T.CylinderGeometry(.018, .018, .48, 8), bm); b.rotation.z = i * 1.047; wheel.add(b); } wheel.position.set(.12, .1, 0); wheel.rotation.y = Math.PI / 2; door.add(wheel); W.wheel = wheel; W.doorV = 0;
  // one flat sheet of water across every room, mirrored
  const g = new T.BufferGeometry(), v = []; for (const id in INFO.plan) { const [x0, x1, y0, y1] = INFO.plan[id], e = .16; for (const [x, y] of [[x0 - e, y0 - e], [x1 + e, y0 - e], [x1 + e, y1 + e], [x0 - e, y0 - e], [x1 + e, y1 + e], [x0 - e, y1 + e]]) v.push(x, y, 0); } g.setAttribute('position', new T.Float32BufferAttribute(v, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(v.map((_, i) => i % 3 === 2 ? 1 : 0), 3));
  const wat = W.water = new T.Reflector(g, { textureWidth: 768, textureHeight: 432, clipBias: .003, multisample: 0, shader: { name: 'tide', uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, t: { value: 0 }, deep: { value: 0 }, k: { value: 1 } },
    vertexShader: 'uniform mat4 textureMatrix;varying vec4 u;varying vec3 w,e;void main(){u=textureMatrix*vec4(position,1.);w=(modelMatrix*vec4(position,1.)).xyz;e=cameraPosition-w;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}',
    fragmentShader: `uniform sampler2D tDiffuse;uniform vec3 color;uniform float t,deep,k;varying vec4 u;varying vec3 w,e;
      void main(){vec2 p=w.xz*2.6;vec2 n=vec2(sin(p.x*1.7+t*1.1+sin(p.y*1.3+t*.7)*1.6),cos(p.y*2.1-t*.9+sin(p.x*1.9-t*.5)*1.5));n+=.5*vec2(sin(p.y*4.3+t*1.9),cos(p.x*5.1-t*1.6));
        float dist=length(e);vec4 q=u;q.xy+=n*(.008+.016*deep)*q.w;vec3 r=texture2DProj(tDiffuse,q).rgb;
        float f=pow(1.-clamp(e.y/dist,0.,1.),2.4);float puddle=mix(smoothstep(-.35,.5,sin(w.x*1.1+sin(w.z*.8)*2.)+sin(w.z*1.3+w.x*.4)),1.,smoothstep(.02,.12,deep));
        vec3 c=mix(vec3(.004,.028,.03),r,.35+.6*f);c+=r*r*.35+vec3(.02,.05,.05)*smoothstep(1.25,1.5,n.x+n.y)*.4*deep;
        gl_FragColor=vec4(c*k,puddle*mix(.3+.5*f,.94,smoothstep(.0,.35,deep)));}` } });
  wat.rotation.x = -Math.PI / 2; wat.material.transparent = true; wat.material.depthWrite = false; scene.add(wat);
  W.lights = [0, 1, 2].map(() => { const l = new T.PointLight(0xffffff, 0, 16, 1.6); scene.add(l); return l; }); scene.add(W.hemi = new T.HemisphereLight(0x5fa0a0, 0x1a1008, .45)); W.scareL = new T.PointLight(0xfff0dd, 0, 6, 1.5); scene.add(W.scareL); W.lure = new T.PointLight(0xff9440, 0, 7, 1.7); scene.add(W.lure);
  // the hand monitor
  const mon = W.mon = new T.Group(), sm = new T.MeshStandardMaterial({ color: 0x1b2526, roughness: .55, metalness: .3 }), cm = new T.MeshStandardMaterial({ color: 0xa8402b, roughness: .5, metalness: .2 }), box = (w, h, d, m, x, y, z) => { const q = new T.Mesh(new T.BoxGeometry(w, h, d), m); q.position.set(x, y, z); mon.add(q); return q; };
  box(1.12, .7, .07, sm, 0, 0, -.045); box(1.12, .055, .1, cm, 0, .345, -.03); box(1.12, .055, .1, cm, 0, -.345, -.03); for (const s of [-1, 1]) { box(.06, .74, .1, cm, s * .56, 0, -.03); const h = new T.Mesh(new T.TorusGeometry(.13, .025, 10, 20, Math.PI), bm); h.position.set(s * .59, 0, -.03); h.rotation.z = -s * Math.PI / 2; mon.add(h); for (const y of [-.34, .34]) { const b = new T.Mesh(new T.CylinderGeometry(.018, .018, .03, 6).rotateX(Math.PI / 2), bm); b.position.set(s * .53, y, .03); mon.add(b); } }
  W.monM = new T.ShaderMaterial({ uniforms: { t: W.uT, k: { value: 0 } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;uniform float t,k;float h(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);}void main(){float n=h(floor(u*vec2(260.,170.))+floor(t*30.));float b=smoothstep(.5,.5-.5*k,abs(u.y-.5));gl_FragColor=vec4(vec3(.25,.75,.62)*(n*.9+.15)*b*k+vec3(.004,.012,.012),1.);}' }); const sc = new T.Mesh(new T.PlaneGeometry(1.04, .62), W.monM); sc.position.z = .001; mon.add(sc); cam.add(mon); mon.visible = false;
  // steam, drips, dust
  const dot = tex(64, 64, x => { const q = x.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, '#fff'); q.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = q; x.fillRect(0, 0, 64, 64); });
  const mk = (n, c, size, op) => { const q = new T.BufferGeometry(); q.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 3).fill(-50), 3)); const p = new T.Points(q, new T.PointsMaterial({ color: c, size, transparent: true, opacity: op, depthWrite: false, map: dot, blending: T.AdditiveBlending })); p.frustumCulled = false; p.life = new Float32Array(n); p.vel = new Float32Array(n * 3); p.i = p.acc = 0; scene.add(p); return p; };
  W.steam = mk(160, 0xd6efe8, .6, .17); W.drip = mk(90, 0xa8f0e6, .035, .8); const d = new T.BufferGeometry(), dv = []; for (let i = 0; i < 1500; i++) dv.push(rnd(-28, 5), rnd(.2, 3.6), rnd(-24, 12)); d.setAttribute('position', new T.Float32BufferAttribute(dv, 3)); W.dust = new T.Points(d, new T.PointsMaterial({ color: 0xcfe0c8, size: .018, transparent: true, opacity: .4, depthWrite: false, map: dot })); scene.add(W.dust);
  // window cracks
  W.crack = new T.Mesh(new T.PlaneGeometry(4.2, 1.6), new T.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, map: tex(1024, 390, (x, w, h) => { x.translate(w * .46, h * .5); x.strokeStyle = '#d8fff4'; for (let i = 0; i < 17; i++) { let a = i / 17 * 6.283, px = 0, py = 0; x.beginPath(); x.moveTo(0, 0); x.lineWidth = rnd(1, 4); for (let s = 0; s < 16; s++) { a += rnd(-.28, .28); px += Math.cos(a) * 34; py += Math.sin(a) * 34; x.lineTo(px, py); } x.stroke(); } for (let q = 1; q < 6; q++) { x.lineWidth = 1.3; x.beginPath(); for (let i = 0; i <= 17; i++) { const a = i / 17 * 6.283, e = q * 44 + rnd(-12, 12); x[i ? 'lineTo' : 'moveTo'](Math.cos(a) * e, Math.sin(a) * e); } x.stroke(); } }) })); W.crack.position.set(0, 1.75, -2.6); scene.add(W.crack);
}
function setupPost() {
  const c = W.comp = new T.EffectComposer(W.r, new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: 4 })); c.addPass(new T.RenderPass(W.scene, W.cam)); c.addPass(W.bloom = new T.UnrealBloomPass(new T.Vector2(4, 4), .26, .5, .95)); c.addPass(new T.OutputPass());
  W.fx = new T.ShaderPass({ uniforms: { tDiffuse: { value: null }, t: { value: 0 }, feed: { value: 0 }, stat: { value: 0 }, dread: { value: 0 }, flash: { value: 0 }, dark: { value: 0 }, under: { value: 0 }, asp: { value: 1 } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: `varying vec2 u;uniform sampler2D tDiffuse;uniform float t,feed,stat,dread,flash,dark,under,asp;
    float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
    void main(){vec2 c=u-.5;float r2=dot(c,c);vec2 p=.5+c*(1.+feed*(r2*.22-.035));p+=under*.007*vec2(sin(u.y*18.+t*2.),cos(u.x*15.+t*1.6));
      float row=floor(u.y*90.);float tear=step(1.-stat*.7,h(vec2(row,floor(t*22.))));p.x+=feed*(tear*(h(vec2(row,floor(t*30.)))-.5)*.16*stat+sin(u.y*500.+t*9.)*.0006);
      float k=.0012+dread*.007+feed*.0022+stat*.006;vec3 o=vec3(texture2D(tDiffuse,p+c*k*2.).r,texture2D(tDiffuse,p).g,texture2D(tDiffuse,p-c*k*2.).b);
      float l=dot(o,vec3(.3,.6,.1));o=mix(o,mix(vec3(l),o,.62)*vec3(.86,1.05,.95)*1.12+vec3(.004,.016,.013),feed);o=mix(o,o*vec3(.3,.85,.9)+vec3(0.,.045,.055),under);
      o*=1.-feed*(.15+.13*sin(u.y*820.));o+=feed*.05*smoothstep(.06,0.,abs(fract(u.y+t*.09)-.5));
      float n=h(floor(u*vec2(asp*300.,300.))+floor(t*32.));o=mix(o,vec3(n*.62,n*.72,n*.68),clamp(stat,0.,1.)*feed);
      o+=(h(u*vec2(asp,1.)*700.+fract(t)*7.)-.5)*(.04+dread*.05+feed*.045);o*=1.-r2*(1.2+dread*1.1+feed*.5);
      vec2 e=smoothstep(vec2(.5),vec2(.488),abs(c));o*=mix(1.,e.x*e.y,feed);o=mix(o,vec3(1.,.97,.9),flash);o*=1.-dark;gl_FragColor=vec4(o,1.);}` }); c.addPass(W.fx); W.scale = 1;
}
W.resize = () => { const w = innerWidth, h = innerHeight, p = Math.min(devicePixelRatio || 1, 1.5) * W.scale; W.r.setPixelRatio(p); W.r.setSize(w, h, false); W.comp.setPixelRatio(p); W.comp.setSize(w, h); W.cam.aspect = w / h; W.fx.uniforms.asp.value = w / h; };

function parts(P, dt, n, spawn, grav = 0, floor = -5) { const a = P.geometry.attributes.position, N = a.count; P.acc += n * dt; while (P.acc >= 1) { P.acc--; const s = spawn(), i = P.i = (P.i + 1) % N; a.setXYZ(i, s[0], s[1], s[2]); P.vel.set([s[3], s[4], s[5]], i * 3); P.life[i] = s[6]; } for (let i = 0; i < N; i++) if (P.life[i] > 0) { P.life[i] -= dt; P.vel[i * 3 + 1] -= grav * dt; const y = a.getY(i) + P.vel[i * 3 + 1] * dt; if (P.life[i] <= 0 || y < floor) { P.life[i] = 0; a.setY(i, -50); } else a.setXYZ(i, a.getX(i) + P.vel[i * 3] * dt, y, a.getZ(i) + P.vel[i * 3 + 2] * dt); } a.needsUpdate = true; }

/* ---------- pose the whole world from the game state, then draw ---------- */
const V = new T.Vector3(), P0 = new T.Vector3(), LK = new T.Vector3();
const spotOf = (n, room) => { const s = INFO.rooms[room].spots; return s[(room === 'c2' ? { dottie: 0, pinch: 1, fathom: 2, inkwell: 3 } : { pinch: 1, dottie: 2, fathom: 0, inkwell: 0 })[n] % s.length]; };
W.update = (S, dt, t) => {
  W.uT.value = t; const { cam } = W, feed = S.view !== 'office', u = W.fx.uniforms, C = INFO.rooms[S.view];
  const sh = S.shake * (S.gentle ? .3 : 1);
  if (S.view === 'cast') { const c = W.cast[S.show], s = INFO.rooms.c2.spots[1]; cam.position.set(s[0] + 3.5, 2.15, s[2] + .2); cam.lookAt(s[0], 1.9, s[2] - .55); cam.fov = 48; }
  else if (feed) { P0.fromArray(C.pos); LK.fromArray(C.look).sub(P0); const a = Math.sin(t * .22 + S.view.charCodeAt(1)) * .13; V.set(LK.x * Math.cos(a) - LK.z * Math.sin(a), LK.y, LK.x * Math.sin(a) + LK.z * Math.cos(a)); cam.position.copy(P0); cam.lookAt(V.add(P0)); cam.fov = C.fov * .82 - (S.title ? 4 - Math.sin(t * .1) * 3 : 0); }
  else { cam.position.set(Math.sin(t * .4) * .015 + rnd(-1, 1) * sh * .06, 1.56 + Math.sin(t * .85) * .013 + rnd(-1, 1) * sh * .05, 1.7); cam.rotation.set(S.pitch + rnd(-1, 1) * sh * .02, -S.yaw + rnd(-1, 1) * sh * .02, Math.sin(t * .4) * .005 + rnd(-1, 1) * sh * .035); cam.fov = 64 - (S.jump ? 5 * clamp(S.jump.t * 5) : 0); }
  cam.updateProjectionMatrix();
  // room brightness: faulty bulbs, the desk lamp switch, the strobe, dawn
  W.lampK = lerp(W.lampK ?? 1, S.lamp ? 1 : 0, damp(dt, S.lamp ? 14 : 22));
  for (const id in W.rooms) { const R = W.rooms[id]; R.next = (R.next ?? rnd(2, 14)) - dt; if (R.next < 0) { R.fl = rnd(.15, .7); R.next = rnd(5, 26) / (1 + S.dread * 2); } R.fl = Math.max(0, (R.fl || 0) - dt); let k = R.fl > 0 && Math.random() < .5 ? .35 : 1; if (id === S.blackout) k *= .12; if (S.jump) k *= Math.random() < .4 ? .3 : 1; let c = [1, 1, 1]; if (id === 'office') { const q = W.lampK * k; c = [lerp(.07, 1, q), lerp(.17, 1, q), lerp(.2, 1, q)]; k = 1; } if (id === S.strobeRoom) k += S.strobe * 4; k += S.dawn * 1.2; if (id === 'tank') k *= 1.9; R.k = k; R.baked.forEach(m => m.color.setRGB(c[0] * k * GAIN, c[1] * k * GAIN, c[2] * k * GAIN)); const gk = id === 'office' ? lerp(.02, 1, W.lampK) : k; R.glow.forEach(m => m.color.copy(m.c0).multiplyScalar(gk)); }
  const here = S.view === 'cast' ? 'c2' : S.view, src = INFO.lights.filter(l => l.room === here || (here === 'office' && l.room === 'c9' && l.p[0] > -8)); W.lights.forEach((l, i) => { const q = src[i]; if (!q) { l.intensity = 0; return; } l.position.fromArray(q.p); l.position.y -= .15; l.color.set(q.c); l.intensity = q.w * .16 * (here === 'office' && q.room === 'office' ? W.lampK : (W.rooms[here]?.k || 1)) * (S.view === 'cast' ? 1.6 : 1); }); W.hemi.intensity = .5 + S.strobe * 5 + S.dawn;
  W.scene.fog.density = here === 'office' ? .035 : .024;
  // door drops and bounces
  const dy = S.door ? 1.17 : 3.62; if (S.door) { W.doorV -= 24 * dt; W.door.position.y += W.doorV * dt; if (W.door.position.y < dy) { if (W.doorV < -2) S.shake = Math.max(S.shake, .4); W.door.position.y = dy; W.doorV *= -.16; } } else { W.doorV = 0; W.door.position.y = lerp(W.door.position.y, dy, damp(dt, 6)); } W.door.position.x = -3.12 + (S.pound > 0 ? Math.random() * .05 : 0); W.wheel.rotation.z = W.door.position.y * 4;
  // water
  const y = .012 + S.water * 1.5, wu = W.water.material.uniforms; W.water.position.y = y; wu.t.value = t; wu.deep.value = S.water; wu.k.value = here === 'office' ? lerp(.45, 1, W.lampK) : 1;
  // cast
  W.lure.intensity = 0; W.scareL.intensity = 0;
  for (const n in W.cast) {
    const c = W.cast[n], a = S.cast[n], o = c.o; o.visible = false; o.scale.setScalar(1); let anim = 'idle', sp = 1;
    if (S.jump?.who === n) {
      const J = S.jump, k = clamp(J.t / .2), wob = Math.sin(J.t * 52) * .03; o.visible = true; anim = 'scare'; V.set(0, 0, -1).applyQuaternion(cam.quaternion); V.y = 0; V.normalize(); const d = lerp(3.2, CLOSE[n] * (S.gentle ? 1.6 : 1), 1 - (1 - k) ** 3) - .12 * clamp(J.t - .3) ; o.position.copy(cam.position).addScaledVector(V, d); o.position.y = cam.position.y - FACE[n] + wob + (1 - k) * -.5; o.rotation.set(0, Math.atan2(-V.x, -V.z) + wob, wob); W.scareL.position.copy(cam.position).addScaledVector(V, .15); W.scareL.position.y += .35; W.scareL.intensity = (Math.random() < .25 ? .4 : 1.2) * (S.gentle ? .5 : 1); if (c.now !== 'scare') W.anim(n, 'scare', .02);
    } else if (S.view === 'cast') { if (n === S.show) { const s = INFO.rooms.c2.spots[1]; o.visible = true; o.position.fromArray(s); o.rotation.set(0, Math.PI / 2 + S.spin, 0); anim = S.showAnim; if (anim === 'scare' && c.now === 'scare' && !c.act.scare.isRunning()) c.act.scare.reset().play(); } }
    else if (a.on) {
      if (a.at === 'door') { o.visible = true; o.position.set(-3.95 - (S.door ? .25 : 0), 0, .1); o.rotation.set(0, Math.PI / 2 - .1, 0); anim = 'lean'; }
      else if (a.at === 'window') { const q = 1 - (1 - clamp(a.in)) ** 2; o.visible = true; o.position.set(lerp(3.5, .25, q) + Math.sin(t * .5) * .1, -.12 + Math.sin(t * .8) * .06, lerp(-11, -3.55, q)); o.rotation.set(.04, lerp(-.6, 0, q), Math.sin(t * .6) * .05); o.scale.setScalar(1.12); anim = a.in > .8 ? 'lean' : 'walk'; }
      else if (a.at === 'pipe') { const q = clamp(a.in); o.visible = true; o.position.set(0, lerp(3.05, .72, q * q * (3 - 2 * q)) + (S.steam ? rnd(-.03, .03) : 0), -.35); const w = lerp(.42, .95, q); o.scale.set(w, 1, w); o.rotation.set(0, Math.sin(t * .5) * .3, 0); anim = 'lean'; sp = S.steam ? 3 : 1; }
      else if (INFO.rooms[a.at]) { const s = spotOf(n, a.at), c0 = INFO.rooms[a.at].pos; o.visible = true; o.position.fromArray(s); let yaw = Math.atan2(c0[0] - s[0], c0[2] - s[2]); if (a.at === 'c2') yaw = Math.PI / 2 + (a.stare ? yaw - Math.PI / 2 : 0); if (a.walk > 0) { const q = 1.1 - a.walk; yaw += 1.1; o.position.x += Math.sin(yaw) * q * 1.3; o.position.z += Math.cos(yaw) * q * 1.3; anim = 'walk'; } else if (a.at === 'c9' || a.at === 'c4') anim = 'lean'; o.rotation.set(0, yaw, 0); if (S.view === a.at && Math.random() < .012) c.jit = .16; }
    }
    if (o.visible) { W.anim(n, anim, S.jump ? .02 : .3); c.jit = Math.max(0, (c.jit || 0) - dt); c.mix.update(dt * sp * (c.jit > 0 ? 7 : 1) * (S.jump ? 1.05 : 1)); if (c.jit > 0 && c.head) c.head.rotation.z += rnd(-.16, .16);
      if (n === 'dottie') { V.set(0, 2.2, .75).multiplyScalar(o.scale.x).applyQuaternion(o.quaternion).add(o.position); W.lure.position.copy(V); W.lure.intensity = 3.4 + Math.sin(t * 5) * .5; } }
  }
  W.crack.material.opacity = clamp(S.crack);
  // monitor swing
  const f = S.flip, e = f * f * (3 - 2 * f); W.mon.visible = !feed && f > 0; if (W.mon.visible) { W.mon.position.set(0, lerp(-1.05, 0, e), lerp(-.75, -.52, e)); W.mon.rotation.set(lerp(-1.15, 0, e), 0, lerp(.12, 0, e)); W.monM.uniforms.k.value = clamp((f - .45) * 2); }
  parts(W.steam, dt, S.steam ? 120 : 0, () => [rnd(-.25, .25), 2.95, -.3 + rnd(-.25, .25), rnd(-.8, .8), rnd(-2.6, -1.1), rnd(-.8, .8), rnd(.4, .9)]); parts(W.drip, dt, 14 + S.crack * 90, () => S.crack > .1 && Math.random() < .8 ? [rnd(-.8, .6), rnd(1.3, 2.3), -2.45, rnd(-.4, .4), rnd(0, .8), rnd(.6, 2.2), 1] : [rnd(-2.8, 2.8), 2.95, rnd(-2.3, .8), 0, 0, 0, .9], 9, y);
  W.dust.position.set(Math.sin(t * .1) * .4, Math.sin(t * .17) * .2, Math.cos(t * .12) * .4);
  u.t.value = t % 100; u.feed.value = feed && S.view !== 'cast' && !S.title ? 1 : S.title ? .35 : 0; u.stat.value = S.stat; u.dread.value = lerp(u.dread.value, S.jump ? 1 : S.dread, .08); u.flash.value = S.gentle ? 0 : S.flash; u.dark.value = S.dark; u.under.value = lerp(u.under.value, feed ? 0 : clamp((y - cam.position.y + .16) * 8), .2);
  W.comp.render(dt);
};
}
