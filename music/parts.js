/* Pattern types: the different ways each part can play. Every song draws a verse type and a chorus type
   per part from its style's pool, avoiding ones used in the last few songs. */
const TYPES = {
  drums: { style: 'Style beat', four: 'Four on the floor', boom: 'Boom bap', brk: 'Breakbeat', half: 'Half time', latin: 'Latin 3-3-2', dembow: 'Dembow', jersey: 'Jersey club', minimal: 'Minimal', march: 'March', stomp: 'Stomp clap', tribal: 'Tribal toms' },
  bass: { lounge: 'Bouncy', lazy: 'Laid back', kick: 'Follow the kick', off: 'Offbeat', eighth: 'Driving 8ths', octave: 'Octave jump', reese: 'Long and stab', gallop: 'Gallop', whole: 'Long notes', walk: 'Walking', funk: 'Funky 16ths', latin: 'Latin 3-3-2', climb: 'Climbing', riff: 'Riff' },
  chords: { stab: 'Lounge stabs', lofi: 'Lazy hits', house: 'House stabs', pulse: 'Pulse', strum: 'Strum', power: 'Power hits', whole: 'Held', charleston: 'Charleston', skank: 'Reggae offbeats', bounce: 'Oom-pah', gate: 'Trance gate', broken: 'Rolling', swell: 'Two-step', push: 'Pushed' },
  arp: { up16: 'Climb', down: 'Fall', updown: 'Wave', box: 'Music box', pluck: 'Plucks', sparse: 'Sparkles', scatter: 'Scatter', pinch: 'Outside in', trip: 'Triplets', skips: 'Skips', flick: 'Octave flicker', poly: '3 against 4', answer: 'Answer back', trill: 'Trills', bell: 'Slow bells' },
  lead: { hook: 'Catchy hook', long: 'Long notes', riff: 'Looped riff', call: 'Call and answer', runs: 'Fast runs', bounce: 'Bouncy leaps', blues: 'Bluesy', off: 'Offbeat', stairs: 'Stairs', echo: 'Repeating stabs' }
};
const TYPE_OF = { kick: 'drums', snare: 'drums', hat: 'drums', perc: 'drums', bass: 'bass', chords: 'chords', arp: 'arp', lead: 'lead' };
/* which types suit each style; listing one twice makes it likelier */
const POOLS = {
  menu: { drums: 'style style latin minimal', bass: 'lounge walk lazy latin', chords: 'stab charleston bounce strum', arp: 'box answer sparse pinch poly', lead: 'hook call bounce stairs' },
  lofi: { drums: 'style style boom minimal half', bass: 'lazy walk whole climb lounge', chords: 'lofi broken swell charleston whole', arp: 'sparse bell answer trip', lead: 'blues long call hook' },
  trap: { drums: 'style style style half jersey', bass: 'kick kick reese whole', chords: 'whole broken push swell', arp: 'pluck trip skips scatter bell trill', lead: 'riff echo call long' },
  house: { drums: 'style style latin four tribal', bass: 'off funk octave riff latin', chords: 'house push skank gate', arp: 'up16 skips poly flick scatter', lead: 'off riff echo hook' },
  synthwave: { drums: 'style four stomp half', bass: 'eighth octave climb riff', chords: 'whole gate push swell', arp: 'up16 updown poly flick down', lead: 'long hook stairs runs' },
  chip: { drums: 'style four march brk', bass: 'octave climb eighth riff walk', chords: 'pulse bounce gate skank', arp: 'up16 trip down trill scatter flick', lead: 'runs hook bounce stairs' },
  dnb: { drums: 'style style brk brk', bass: 'reese riff whole funk', chords: 'whole push broken swell', arp: 'pluck skips trip bell answer', lead: 'long blues echo call' },
  boss: { drums: 'style march tribal stomp', bass: 'gallop riff eighth climb', chords: 'power gate push whole', arp: 'up16 trill trip down pinch', lead: 'runs stairs riff hook' },
  cozy: { drums: 'style march minimal latin', bass: 'lounge walk climb whole', chords: 'strum bounce broken swell', arp: 'updown pinch box answer trip', lead: 'hook bounce call stairs' },
  ambient: { drums: 'style minimal', bass: 'whole reese climb', chords: 'whole swell broken', arp: 'updown bell sparse poly pinch', lead: 'long call blues' }
};
const RECENT = {};
function fresh1(R, key, pool, keep = 3) { const r = RECENT[key] ||= [], u = [...new Set(pool)], ok = pool.filter(x => !r.slice(-Math.min(keep, u.length - 1)).includes(x)), x = (ok.length ? ok : pool)[Math.floor(R() * (ok.length || pool.length))]; r.push(x); if (r.length > 8) r.shift(); return x; }

/* kick, snare, hats, percussion for the borrowed beats: a few versions of each */
const BEATS = {
  four: { K: ['x...x...x...x...', 'x...x...x...x.o.'], S: ['....x.......x...'], H: ['..x...x...x...x.', 'o.x.o.x.o.x.o.xo'], P: ['o.o.o.o.o.o.o.o.', '...o..o....o..o.'] },
  boom: { K: ['x..x......x.....', 'x......x.xx.....', 'x.x....x..x.....'], S: ['....x.......x...', '....x..-....x..-'], H: ['x.x.x.xxx.x.x.x.', 'x.o.x.o.x.oox.o.'], P: ['..............o.'] },
  brk: { K: ['x.x.......xx....', 'x.x...x...x.....', 'x.........xx..x.'], S: ['....x..-.-..x..-', '....x..-.-..x.-.', '....x.-..-..-.x.'], H: ['x.x.x.x.x.x.x.x.', 'x.x.xxx.x.x.x.xo'], P: ['................', 'o...o...o...o...'] },
  half: { K: ['x.........o.....', 'x..x.......x....'], S: ['........x.......', '........x.....-.'], H: ['x.o.x.o.x.o.x.o.', 'x..o..x..o..x.o.'], P: ['......o.......o.'] },
  latin: { K: ['x.....x.x.....x.', 'x..x..x.x..x..x.'], S: ['...o..o....o..o.', '....o..o....o...'], H: ['o.x.o.x.o.x.o.x.'], P: ['x..x..x...x.x...', 'x..x...x..x.x...'] },
  dembow: { K: ['x...x...x...x...'], S: ['...x..x....x..x.'], H: ['..o...o...o...o.', 'o.o.o.o.o.o.o.o.'], P: ['................', '..............o.'] },
  jersey: { K: ['x...x...x..x..x.'], S: ['....x.......x...'], H: ['..x...x...x...x.', 'x.x.x.x.x.x.x.x.'], P: ['......o..o....o.'] },
  minimal: { K: ['x...............', 'x.........o.....'], S: ['............o...', '........o.......'], H: ['..-...-...-...-.', '......-.......-.'], P: ['................', '...-......-.....'] },
  march: { K: ['x.......x.......', 'x...x...x...x.x.'], S: ['x.--x.--x.--xxxx', 'o.ooo.ooo.oox.x.'], H: ['................', '....x.......x...'], P: ['x.......x.......'] },
  stomp: { K: ['x.x.....x.x.....', 'x.x...x.x.x.....'], S: ['....x.......x...'], H: ['................', '..o...o...o...o.'], P: ['....o.......o...'] },
  tribal: { K: ['x...x...x...x...', 'x.....x.x.....x.'], S: ['................', '............x...'], H: ['..o...o...o...o.'], P: ['x.oo.x.ox.oo.xo.', 'x..x.xo.x..x.xoo'] }
};

/* each writes one bar. c = { r root, f fifth, nx next root, b bar, sec, R, deg(k) scale step above root, add(step, pitch, length, velocity) } */
const BASS = {
  lounge(c) { c.add(0, c.r, 5); c.add(7, c.r, 2, .7); c.add(10, c.f, 3, .8); if (c.R() < .45) c.add(14, c.nx > c.r ? c.nx - 1 : c.nx + 1, 2, .65); },
  lazy(c) { c.add(0, c.r, 7); c.add(10, c.r, 4, .8); if (c.R() < .5) c.add(14, pick(c.R, [c.f, c.r + 12, c.nx]), 2, .6); },
  kick(c) { const h = c.kick.length ? c.kick : [0]; h.forEach((s, i) => c.add(s, i === h.length - 1 && c.b % 2 && c.R() < .4 ? c.r + 12 : c.r, Math.max(.5, Math.min(8, (h[i + 1] ?? 16) - s) - .3))); },
  off(c) { [2, 6, 10, 14].forEach((s, i) => c.add(s, i === 3 && c.R() < .5 ? c.r + 12 : c.r, 1.7)); },
  eighth(c) { for (let s = 0; s < 16; s += 2) c.add(s, s === 14 && c.b % 2 ? c.f : c.r, 1.7, s % 4 ? .75 : .92); },
  octave(c) { for (let s = 0; s < 16; s += 2) c.add(s, s % 4 ? c.r + 12 : (s === 12 ? c.f : c.r), 1.6, .85); },
  reese(c) { c.add(0, c.r, 9); c.add(10, c.b % 2 ? c.f : c.r, 5, .85); },
  gallop(c) { [0, 2, 3, 4, 6, 7, 8, 10, 11, 12, 14, 15].forEach(s => c.add(s, s >= 12 && c.b === 3 ? c.deg(s === 12 ? 2 : 1) : c.r, .9, s % 4 ? .75 : .95)); },
  whole(c) { c.add(0, c.r, 15.5); },
  walk(c) { [c.r, c.deg(2), c.f, c.nx > c.r ? c.nx - 1 : c.nx + 1].forEach((n, i) => c.add(i * 4, n, 3.6, i ? .78 : .92)); },
  funk(c) { const v = c.pat % 3; [[0, 3, 6, 10, 11, 14], [0, 2, 7, 10, 13], [0, 3, 4, 8, 11, 14]][v].forEach((s, i) => c.add(s, i % 3 === 2 ? c.r + 12 : i % 4 === 3 ? c.f : c.r, s ? 1 : 2, s ? .72 : .95)); },
  latin(c) { [[0, c.r, 3], [3, c.f, 3], [6, c.r + 12, 2], [8, c.r, 3], [11, c.f, 3], [14, c.nx, 2]].forEach(([s, n, l]) => c.add(s, n, l - .3, s % 8 ? .75 : .92)); },
  climb(c) { [0, 2, 4, 7, 4, 2, 4, 2].forEach((k, i) => c.add(i * 2, c.deg(k), 1.8, i % 4 ? .7 : .9)); },
  riff(c) { const st = [[0, 3, 6, 8, 12], [0, 2, 6, 10, 12], [0, 4, 7, 10, 14]][c.pat % 3], dg = [[0, 0, 2, 0, 4], [0, 6, 0, 4, 2], [0, 2, 0, -1, 0]][(c.pat >> 2) % 3]; st.forEach((s, i) => c.add(s, c.deg(dg[i]), Math.min(3, (st[i + 1] ?? 16) - s) - .3, i ? .78 : .95)); }
};
/* c = { V chord notes low to high, r low root, b, sec, v variant, add, hit(step, length, velocity) } */
const CHORD = {
  stab(c) { c.hit(0, 5); c.hit(6, 2, .55); c.hit(10, 3, .6); if (c.sec === 4) c.hit(14, 1.5, .5); },
  lofi(c) { c.hit(0, 9); c.hit(c.v % 2 ? 10 : 11, c.v % 2 ? 5 : 4, .55); },
  house(c) { [[0, 3, 6, 10, 13], [2, 5, 8, 11, 14], [0, 3, 7, 10, 12]][c.v % 3].forEach((s, i) => c.hit(s, 1.6, i % 2 ? .62 : .8)); },
  pulse(c) { for (let s = 0; s < 16; s += 4) { c.add(s + 2, c.V[1], 1.5, .6); c.add(s + 2, c.V[2], 1.5, .55); } },
  strum(c) { [[0, 5, .8], [6, 2, .5], [8, 3, .65], [11, 2, .5], [14, 2, .5]].forEach(([s, l, v]) => c.V.forEach((n, i) => c.add(s + i * .12, n, l, v))); },
  power(c) { c.hit(0, 7, .85); c.hit(8, c.sec > 2 ? 3 : 7, .8); if (c.sec > 2) c.hit(12, 3, .8); },
  whole(c) { c.hit(0, 15.5, .68); },
  charleston(c) { c.hit(0, 5, .78); c.hit(6, 3, .62); if (c.b % 2) c.hit(12, 2, .5); },
  skank(c) { [2, 6, 10, 14].forEach(s => c.hit(s, 1, .68)); if (c.v % 2) c.hit(15, .8, .4); },
  bounce(c) { [0, 8].forEach((s, i) => c.add(s, c.V[i ? 2 : 0] - 12, 2, .7)); [4, 12].forEach(s => c.V.slice(1).forEach(n => c.add(s, n, 1.6, .6))); if (c.v % 2) c.V.slice(1).forEach(n => c.add(14, n, 1.2, .45)); },
  gate(c) { [...['x.xx.xx.x.xx.xx.', 'xx.xx.xxxx.xx.x.', 'x..x..x.x..x.xx.'][c.v % 3]].forEach((q, s) => q === 'x' && c.hit(s, .7, s % 4 ? .55 : .75)); },
  broken(c) { const o = [0, 1, 2, c.V.length - 1, 2, 1]; for (let s = 0; s < 16; s += 2) c.add(s, c.V[o[(s / 2) % 6]], 5, s % 8 ? .55 : .72); },
  swell(c) { c.hit(0, 7.5, .68); const W = [...c.V.slice(1), c.V[0] + 12]; W.forEach(n => c.add(8, n, 7.5, .6)); },
  push(c) { c.hit(0, 3, .75); c.hit(3, 4, .62); c.hit(7, 5, .7); c.hit(14, 2, .72); }
};
/* c = { L ladder of chord notes across two octaves, V, b, sec, v variant, w variant, R, add } */
const ARPS = {
  up16(c) { for (let s = 0; s < 16; s++) c.add(s, c.L[s % c.L.length], .8, s % 4 ? .55 : .8); },
  down(c) { for (let s = 0; s < 16; s++) c.add(s, c.L[c.L.length - 1 - s % c.L.length], .8, s % 4 ? .52 : .8); },
  updown(c) { const W = [...c.L, ...c.L.slice(1, -1).reverse()]; for (let s = 0; s < 16; s += 2) c.add(s, W[(s / 2) % W.length], 1.8, s % 8 ? .58 : .78); },
  box(c) { [0, 3, 6, 8, 11, 14].forEach((s, i) => c.add(s, c.L[(i * 2 + c.b) % c.L.length] + (c.v % 2 ? 12 : 0), 1.6, .62)); },
  pluck(c) { [0, 3, 6, 8, 11, 14].slice(0, c.sec > 2 ? 6 : 4).forEach((s, i) => c.add(s, c.L[(i * 3 + c.v) % c.L.length], 1.5, i % 2 ? .55 : .75)); },
  sparse(c) { [6, 10, 13].forEach(s => { if (c.R() < .7) c.add(s, pick(c.R, c.L) + 12, 2, .5); }); },
  scatter(c) { const q = rng(c.v * 31 + (c.b % 2) * 7); for (let s = 0; s < 16; s++) if (q() < .72) c.add(s, c.L[q() * c.L.length | 0] + (q() < .15 ? 12 : 0), .8, .5 + q() * .3); },
  pinch(c) { const n = c.L.length, o = []; for (let i = 0; i < Math.ceil(n / 2); i++) { o.push(i); if (n - 1 - i !== i) o.push(n - 1 - i); } for (let s = 0; s < 16; s += c.sec > 2 ? 1 : 2) c.add(s, c.L[o[(c.sec > 2 ? s : s / 2) % o.length]], 1, s % 4 ? .52 : .76); },
  trip(c) { for (let i = 0; i < 12; i++) c.add(i * 4 / 3, c.L[(c.v % 2 ? 11 - i : i) % c.L.length], 1.1, i % 3 ? .52 : .78); },
  skips(c) { const k = [5, 7, 9][c.v % 3], ro = c.w % 4; let j = 0; for (let s = 0; s < 16; s++) if ((s + ro) * k % 16 < k) c.add(s, c.L[j++ * (c.w % 2 ? 2 : 1) % c.L.length], 1.2, s % 4 ? .58 : .78); },
  flick(c) { for (let s = 0; s < 16; s++) c.add(s, c.V[(s >> 2) % c.V.length] + (s % 2 ? 12 : 0), .7, s % 4 ? .5 : .75); },
  poly(c) { const W = c.v % 2 ? c.L.slice(1, 4) : [c.L[0], c.L[2], c.L[4 % c.L.length], c.L[2], c.L[1]]; for (let s = 0; s < 16; s++) c.add(s, W[(c.b * 16 + s) % W.length], .8, (c.b * 16 + s) % W.length ? .5 : .8); },
  answer(c) { if (c.b % 2 === 0 && c.sec < 3) return; [8, 9, 10, 12, 14].forEach((s, i) => c.add(s, c.L[c.v % 2 ? c.L.length - 1 - i % c.L.length : i % c.L.length] + 12, 1.2, .72 - i * .05)); },
  trill(c) { const n = c.L[(c.b + c.v) % c.L.length] + 12; for (let i = 0; i < 8; i++) c.add(c.b % 2 ? 8 + i : i, i % 2 ? c.up(n) : n, .8, .45 + i * .04); if (c.sec > 2) [c.b % 2 ? 0 : 8, c.b % 2 ? 4 : 12].forEach((s, i) => c.add(s, c.L[i * 2], 2, .6)); },
  bell(c) { [0, 6, 10].forEach((s, i) => c.add(s, c.L[(i * 2 + c.b + c.v) % c.L.length] + 12, 5, .6 - i * .06)); }
};
/* whole four-bar tunes. o has song, pat, R, mo (motif). k(bar) = chord degree; tone(d, r) snaps to the chord */
const LEADS = {
  hook: (h, vary) => melody(h.song, h.pat, h.mo, h.c, h.R, vary),
  long: (h) => melody(h.song, h.pat, { ...h.mo, A: h.v % 2 ? [[0, 12], [12, 4]] : [[0, 8], [8, 8]], B: h.v % 3 ? [[0, 14]] : [[2, 6], [8, 8]] }, h.c, h.R, 0),
  riff(h) { const rh = h.mo.A.length > 3 ? h.mo.A : [[0, 3], [3, 3], [6, 2], [10, 2], [12, 3]], o = []; for (let b = 0; b < 4; b++) { let d = h.tone(h.cd, h.pat.prog[b]); rh.forEach(([s, l], i) => { if (i) d += h.mo.steps[i]; if (b === 3 && i === rh.length - 1) d = h.tone(d, h.pat.prog[b]); o.push(h.n(b, s, d, l)); }); } return o; },
  call(h) { const o = []; for (let b = 0; b < 4; b++) { let d = h.tone(h.cd + (b % 2 ? 3 : 0), h.pat.prog[b]); if (b % 2) [[6, 2], [8, 2], [10, 5]].forEach(([s, l], i) => { d -= i; o.push(h.n(b, s, i === 2 ? h.tone(d, h.pat.prog[b]) : d, l)); }); else h.mo.A.filter(x => x[0] < 11).forEach(([s, l], i) => { if (i) d += h.mo.steps[i + b]; o.push(h.n(b, s, d, l)); }); } return o; },
  runs(h) { const o = []; for (let b = 0; b < 4; b++) { const up = (b + h.v) % 2 ? 1 : -1; let d = h.tone(h.cd - up * 3, h.pat.prog[b]); const n = b === 3 ? 4 : 8, st = h.sec > 2 ? 1 : 2; for (let i = 0; i < n; i++) o.push(h.n(b, i * st, d + (h.v % 3 === 2 ? (i % 2 ? 2 : 0) + (i >> 1) * up : i * up), st)); o.push(h.n(b, n * st, h.tone(d + n * up, h.pat.prog[b]), Math.max(2, 14 - n * st))); } return o.filter(x => x[0] < 64); },
  bounce(h) { const S = [[0, 3, 6, 8, 11, 14], [0, 2, 6, 8, 10, 14], [0, 4, 6, 10, 12]][h.v % 3], K = [[0, 4, 2, 7, 4, 2], [0, 7, 4, 2, 4, 0], [4, 0, 7, 4, 2]][h.v % 3], o = []; for (let b = 0; b < 4; b++) { const r = h.tone(h.cd - 2, h.pat.prog[b]); S.forEach((s, i) => { if (b === 3 && s > 8) return; o.push(h.n(b, s, h.tone(r + K[i], h.pat.prog[b]), 1.6)); }); } return o; },
  blues(h) { const P = ['Major', 'Lydian', 'Mixolydian'].includes(h.song.scale) ? [0, 1, 2, 4, 5] : [0, 2, 3, 4, 6], m = melody(h.song, h.pat, h.mo, h.c, h.R, 1); return m.map(([s, n, l, v]) => { let d = midiDeg(h.song, n).d; while (!P.includes(mod(d, 7))) d--; return [s, degMidi(h.song, d), l, v]; }); },
  off: (h) => melody(h.song, h.pat, { ...h.mo, A: [[2, 2], [6, 2], [10, 2], [14, 2]].slice(0, 3 + h.v % 2), B: h.v % 3 ? [[2, 3], [7, 3], [10, 4]] : [[3, 3], [6, 2], [11, 4]] }, h.c, h.R, 0),
  stairs(h) { const cell = [[0, 1, 2], [0, 2, 1], [2, 1, 0], [0, 1, 4]][h.v % 4], o = []; for (let b = 0; b < 4; b++) for (let q = 0; q < (b === 3 ? 1 : 2); q++) { const r = h.tone(h.cd - 1, h.pat.prog[b]) + q * h.mo.up; cell.forEach((k, i) => o.push(h.n(b, q * 8 + i * 2, r + k, i === 2 ? 3.6 : 1.8))); } o.push(h.n(3, 8, h.tone(h.cd, h.pat.prog[3]), 7)); return o; },
  echo(h) { const o = []; for (let b = 0; b < 4; b++) { const d = h.tone(h.cd + (b % 2 ? h.mo.up * 2 : 0), h.pat.prog[b]); (h.v % 2 ? [0, 3, 6, 9, 12] : [0, 2, 4, 8, 10, 12]).forEach((s, i) => o.push([b * 16 + s, degMidi(h.song, h.v % 3 === 1 && i === 4 ? h.tone(d + 2, h.pat.prog[b]) : d), 1.4, [.95, .62, .42, .85, .55, .38][i]])); } return o; }
};
/* extra sounds a style may swap in, so the same genre is not always the same instruments */
const ALT = {
  menu: { bass: ['Round bass', 'Slap bass'], chords: ['Electric piano', 'Accordion', 'Organ'], arp: ['Kalimba', 'Glockenspiel', 'Steel drum'], lead: ['Whistle', 'Flute', 'Toy piano', 'Marimba'], pad: ['Air pad', 'Choir'] },
  lofi: { bass: ['Upright bass', 'Sub bass'], chords: ['Piano', 'Soft keys', 'Vibraphone'], arp: ['Music box', 'Guitar pluck', 'Koto'], lead: ['Whistle', 'Vibraphone', 'Pan flute', 'Clarinet'], pad: ['Dream pad', 'Strings', 'Air pad'] },
  trap: { bass: ['Sub bass', 'FM bass'], chords: ['Dark pad', 'Piano', 'Strings', 'Organ'], arp: ['Music box', 'Koto', 'Harpsichord', 'Bell'], lead: ['Pan flute', 'Theremin', 'Koto', 'Bell', 'Square lead'], pad: ['Dark pad', 'Strings'] },
  house: { bass: ['Acid bass', 'FM bass', 'Round bass', 'Slap bass'], chords: ['Organ', 'Piano', 'Supersaw', 'Clav'], arp: ['Chip arp', 'Marimba', 'Steel drum', 'Bell'], lead: ['Hoover', 'Soft lead', 'Whistle', 'Synth pluck'], pad: ['Warm pad', 'Choir', 'Air pad'] },
  synthwave: { bass: ['Reese bass', 'FM bass', 'Acid bass'], chords: ['Supersaw', 'Brass', 'Dream pad'], arp: ['Bell', 'Chip arp', 'Guitar pluck'], lead: ['Square lead', 'Theremin', 'Brass', 'Hoover'], pad: ['Strings', 'Choir', 'Dream pad'] },
  chip: { bass: ['Synth bass', 'FM bass'], chords: ['Square lead', 'Organ', 'Clav'], arp: ['Synth pluck', 'Toy piano', 'Laser'], lead: ['Square lead', 'Laser', 'Whistle'], pad: ['Chip pad', 'Glass pad'] },
  dnb: { bass: ['Growl bass', 'FM bass', 'Sub bass'], chords: ['Glass pad', 'Piano', 'Dream pad'], arp: ['Bell', 'Kalimba', 'Koto', 'Harp'], lead: ['Flute', 'Saw lead', 'Theremin'], pad: ['Warm pad', 'Choir', 'Dark pad'] },
  boss: { bass: ['Reese bass', 'Acid bass', 'Synth bass'], chords: ['Brass', 'Supersaw', 'Organ', 'Harpsichord'], arp: ['Harpsichord', 'Chip arp', 'Bell'], lead: ['Saw lead', 'Hoover', 'Theremin', 'Strings'], pad: ['Dark pad', 'Strings'] },
  cozy: { bass: ['Round bass', 'Sub bass'], chords: ['Banjo', 'Accordion', 'Piano', 'Harp'], arp: ['Music box', 'Kalimba', 'Glockenspiel', 'Banjo'], lead: ['Pan flute', 'Clarinet', 'Whistle', 'Accordion'], pad: ['Choir', 'Air pad'] },
  ambient: { bass: ['Round bass'], chords: ['Air pad', 'Dream pad', 'Strings'], arp: ['Kalimba', 'Glockenspiel', 'Music box', 'Koto'], lead: ['Flute', 'Theremin', 'Vibraphone', 'Pan flute'], pad: ['Choir', 'Dream pad', 'Dark pad'] }
};
