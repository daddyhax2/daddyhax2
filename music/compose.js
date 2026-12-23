/* Auto-composer: picks chords, then writes every part around them so it always fits together.
   A note is [step, midi pitch, length in steps, velocity 0..1]. */
const KEYS = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
const SCALES = { Major: [0, 2, 4, 5, 7, 9, 11], Minor: [0, 2, 3, 5, 7, 8, 10], Dorian: [0, 2, 3, 5, 7, 9, 10], Mixolydian: [0, 2, 4, 5, 7, 9, 10], Lydian: [0, 2, 4, 6, 7, 9, 11], 'Harmonic minor': [0, 2, 3, 5, 7, 8, 11], Phrygian: [0, 1, 3, 5, 7, 8, 10] };
const rng = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const hash = s => { let h = 7; for (const c of s) h = Math.imul(h, 31) + c.charCodeAt(0) | 0; return h; };
const pick = (R, a) => a[Math.floor(R() * a.length)];
const mod = (a, n) => (a % n + n) % n;
const degMidi = (song, d) => song.key + SCALES[song.scale][mod(d, 7)] + 12 * Math.floor(d / 7);
/* nearest scale degree at or below a pitch */
const midiDeg = (song, m) => { const r = m - song.key, o = Math.floor(r / 12), pc = mod(r, 12), S = SCALES[song.scale]; let i = 6; while (i && S[i] > pc) i--; return { d: o * 7 + i, off: pc - S[i] }; };
const inScale = (song, m) => SCALES[song.scale].includes(mod(m - song.key, 12));
const chordName = (song, d) => { const a = degMidi(song, d), t = degMidi(song, d + 2) - a, f = degMidi(song, d + 4) - a; return KEYS[mod(a, 12)] + (t === 3 ? (f === 6 ? 'dim' : 'm') : f === 8 ? 'aug' : ''); };

const PROGS = {
  bright: [[0, 4, 5, 3], [0, 5, 3, 4], [0, 3, 5, 4], [3, 4, 5, 0], [0, 2, 3, 4], [5, 3, 0, 4], [0, 0, 3, 4], [3, 0, 4, 5], [0, 4, 3, 3], [5, 4, 3, 4], [0, 1, 3, 0]],
  jazzy: [[1, 4, 0, 5], [3, 2, 1, 0], [0, 5, 1, 4], [3, 4, 2, 5], [3, 5, 1, 4], [0, 3, 1, 4], [0, 2, 1, 4], [3, 3, 0, 0], [5, 1, 4, 0], [1, 2, 3, 4]],
  minor: [[0, 5, 2, 6], [0, 3, 5, 6], [5, 6, 0, 0], [0, 6, 5, 6], [0, 2, 6, 5], [0, 5, 3, 6], [0, 0, 5, 6], [3, 0, 5, 6], [5, 2, 0, 6], [0, 4, 5, 3], [0, 6, 3, 5]],
  dark: [[0, 0, 5, 1], [0, 5, 0, 4], [0, 1, 0, 6], [0, 5, 3, 4], [0, 0, 1, 0], [0, 3, 1, 0], [5, 1, 0, 0], [0, 6, 5, 4]],
  dorian: [[0, 3, 0, 3], [0, 6, 3, 0], [0, 2, 3, 3], [0, 3, 6, 0], [0, 1, 3, 0], [0, 0, 3, 3], [2, 3, 0, 0]]
};
const progPool = (song, st) => ({ Major: st.sev ? 'jazzy' : 'bright', Lydian: st.sev ? 'jazzy' : 'bright', Mixolydian: 'bright', Minor: 'minor', Dorian: 'dorian', 'Harmonic minor': 'dark', Phrygian: 'dark' })[song.scale];
const MOODS = { Auto: null, Happy: ['Major', 'Lydian', 'Mixolydian'], Chill: ['Dorian', 'Major', 'Lydian'], Sad: ['Minor'], Dark: ['Phrygian', 'Harmonic minor'] };

/* K S H P = kick, snare, hats, percussion: [verse options, chorus options] */
const STYLES = {
  menu: { n: 'Console menu', c: '#34beed', bpm: [90, 100], sw: .28, sc: ['Major', 'Lydian'], sev: 1, soft: 1, K: [['o.......o.......'], ['x.....o.x.....o.', 'x.......x..o....']], S: [['............o...', '....o.......o...'], ['....o.......o...', '....o..-....o...']], H: [['..x...x...x...x.'], ['..x...x...x...x.', 'o.x.o.x.o.x.o.x.']], P: [['o.-.o.-.o.-.o.-.'], ['o.-oo.-.o.-oo.-.']],
    lead: 1, reg: 70, snd: ['Soft kick', 'Rimshot', 'Soft hat', 'Shaker', 'Upright bass', 'Soft keys', 'Marimba', 'Vibraphone', 'Glass pad'], mix: { lead: { rev: .22 }, pad: { vol: .5 } }, names: ['Channel hop', 'Sunday plaza', 'Tiny avatars', 'Sky lobby'] },
  lofi: { n: 'Lo-fi', c: '#c98a5b', bpm: [72, 86], sw: .3, sc: ['Major', 'Dorian', 'Minor'], sev: 1, soft: 1, K: [['x.........x.....', 'x......o..x.....'], ['x......x..x.....', 'x..o......x..o..']], S: [['....x.......x...'], ['....x.......x...', '....x..-....x..-']], H: [['x.o.x.o.x.o.x.o.'], ['x.o.x.o-x.o.x-o.']], P: [['................', '.......-......-.'], ['..-....-..-...-.']],
    lead: .6, reg: 72, snd: ['Soft kick', 'Lo-fi snare', 'Soft hat', 'Rimshot', 'Round bass', 'Electric piano', 'Kalimba', 'Soft lead', 'Warm pad'], mix: { chords: { cut: .72 } }, crackle: .55, pump: .25, names: ['Rainy window', 'Late homework', 'Cold noodles', 'Bus home'] },
  trap: { n: 'Trap', c: '#e5484d', bpm: [134, 150], sw: 0, sc: ['Minor', 'Harmonic minor', 'Phrygian'], half: 1, K: [['x.....x.........', 'x..x............'], ['x.....x...x.....', 'x..x......x..x..', 'x......x..x.....']], S: [['........x.......'], ['........x.......', '........x.....-.']], H: [['x.x.x.x.x.x.x.x.'], ['x.x.x.x.x.x.x.x.', 'x.xxx.x.x.xxx.x.']], P: [['................'], ['..............x.', '......x.......x.']], roll: 1,
    lead: .8, reg: 73, snd: ['Hard kick', 'Clap', 'Closed hat', 'Open hat', '808 bass', 'Soft keys', 'Synth pluck', 'Trap bell', 'Choir'], mix: { bass: { vol: .92 }, chords: { vol: .6 }, perc: { vol: .5 } }, pump: .2, names: ['Red light', 'No sleep', 'Ice tax', 'Night shift'] },
  house: { n: 'House', c: '#f2b705', bpm: [120, 128], sw: .08, sc: ['Minor', 'Dorian', 'Major'], sev: 1, K: [['x...x...x...x...'], ['x...x...x...x...']], S: [['................', '....x.......x...'], ['....x.......x...']], H: [['..x...x...x...x.'], ['..x...x...x...x.', '-.x.-.x.-.x.-.xo']], P: [['o-o-o-o-o-o-o-o-'], ['o-x-o-x-o-x-o-x-']],
    lead: .8, reg: 72, snd: ['Punch kick', 'Clap', 'Open hat', 'Shaker', 'Synth bass', 'House stab', 'Synth pluck', 'Saw lead', 'Supersaw'], mix: { hat: { vol: .55 }, pad: { vol: .55 } }, pump: .75, names: ['Rooftop 4am', 'Glass floor', 'Warm lights', 'Sidewalk disco'] },
  synthwave: { n: 'Synthwave', c: '#e157c4', bpm: [96, 112], sw: 0, sc: ['Minor', 'Dorian'], K: [['x...x...x...x...', 'x.......x.......'], ['x...x...x...x...', 'x.....x.x.......']], S: [['....x.......x...'], ['....x.......x...']], H: [['x.o.x.o.x.o.x.o.'], ['x.oox.oox.oox.oo']], P: [['................'], ['................', '..............oo']],
    lead: .7, reg: 74, snd: ['Punch kick', 'Big snare', 'Closed hat', 'Tom', 'Synth bass', 'Strings', 'Synth pluck', 'Saw lead', 'Warm pad'], mix: { snare: { rev: .3 }, lead: { rev: .3, dly: .35 } }, pump: .45, names: ['Neon coast', 'Tape 1986', 'Turbo sunset', 'Midnight arcade'] },
  chip: { n: '8-bit', c: '#63c74d', bpm: [132, 156], sw: 0, sc: ['Major', 'Mixolydian', 'Minor'], K: [['x...x...x...x...'], ['x..xx...x..xx...', 'x...x.x.x...x.x.']], S: [['....x.......x...'], ['....x.......x..o', '....x..o....x.oo']], H: [['x.x.x.x.x.x.x.x.'], ['x.xxx.xxx.xxx.xx']], P: [['................'], ['................']],
    lead: 1.4, reg: 74, snd: ['Punch kick', 'Chip noise', 'Closed hat', 'Cowbell', 'Chip bass', 'Chip arp', 'Chip arp', 'Chip lead', 'Square lead'], mix: { lead: { rev: .05, dly: .2 }, chords: { rev: 0, vol: .5 }, arp: { rev: 0, vol: .6 }, pad: { vol: .3, rev: .1 }, bass: { rev: 0 } }, names: ['First level', 'Coin rush', 'Pixel sprint', 'Extra life'] },
  dnb: { n: 'Drum & bass', c: '#2bb3a3', bpm: [168, 176], sw: 0, sc: ['Minor', 'Dorian'], sev: 1, K: [['x.........x.....'], ['x.........x.....', 'x.x.......x.....']], S: [['....x.......x...'], ['....x..-.-..x..-', '....x..-.-..x...']], H: [['x.x.x.x.x.x.x.x.'], ['x.xox.x.xox.x.xo']], P: [['................'], ['o-o-o-o-o-o-o-o-']],
    lead: .5, reg: 72, snd: ['Hard kick', 'Snare', 'Closed hat', 'Shaker', 'Reese bass', 'Electric piano', 'Synth pluck', 'Soft lead', 'Glass pad'], mix: { pad: { rev: .5 } }, pump: .3, names: ['Tunnel run', 'Liquid sky', 'Overclock', 'Fast rain'] },
  boss: { n: 'Boss battle', c: '#9b4dff', bpm: [140, 160], sw: 0, sc: ['Harmonic minor', 'Phrygian', 'Minor'], K: [['x...x.x.x...x.x.'], ['x.xxx.xxx.xxx.xx', 'xxx.xxx.xxx.xxx.']], S: [['....x.......x...'], ['....x.......x...', '....x.......x.xx']], H: [['x...x...x...x...'], ['x.x.x.x.x.x.x.x.']], P: [['x.....o.....x.o.'], ['x..o..o.x..o..o.']],
    lead: 1.2, reg: 74, snd: ['Hard kick', 'Big snare', 'Closed hat', 'Tom', 'Growl bass', 'Strings', 'Synth pluck', 'Brass', 'Choir'], mix: { chords: { vol: .72 }, pad: { vol: .62 } }, names: ['Final gate', 'Second phase', 'Iron king', 'One heart left'] },
  cozy: { n: 'Cozy village', c: '#e8906b', bpm: [96, 112], sw: .15, sc: ['Major', 'Mixolydian', 'Lydian'], soft: 1, K: [['o.......o.......'], ['x.....o.x.......']], S: [['................', '....o.......o...'], ['....o.......o..-']], H: [['..-...-...-...-.'], ['..o...o...o...o.']], P: [['o.-o..-.o.-o..-.'], ['o.-oo.-.o.-oo.-.']],
    lead: 1, reg: 74, snd: ['Soft kick', 'Rimshot', 'Soft hat', 'Shaker', 'Upright bass', 'Guitar pluck', 'Harp', 'Flute', 'Strings'], mix: { pad: { vol: .45 } }, names: ['Market morning', 'Blacksmith tea', 'Mossy path', 'Home before dark'] },
  ambient: { n: 'Ambient', c: '#7d9bd1', bpm: [60, 74], sw: 0, sc: ['Major', 'Lydian', 'Dorian'], sev: 1, soft: 1, K: [['................'], ['o...............']], S: [['................'], ['................']], H: [['................'], ['......-.......-.']], P: [['................'], ['..-.......-.....']],
    lead: .35, reg: 74, snd: ['Soft kick', 'Rimshot', 'Soft hat', 'Shaker', 'Sub bass', 'Glass pad', 'Harp', 'Bell', 'Warm pad'], mix: { chords: { rev: .6 }, arp: { rev: .55, dly: .35 }, lead: { rev: .65, dly: .4 }, pad: { rev: .6 } }, names: ['Slow tide', 'Snow light', 'Far lanterns', 'Under the lake'] }
};
const ROLES = [['kick', 'Kick', '#ff7a59'], ['snare', 'Snare', '#ffb23e'], ['hat', 'Hats', '#f2dd4b'], ['perc', 'Perc', '#a8d94a'], ['crash', 'Crash', '#8fa3ad'], ['riser', 'Riser', '#8fa3ad'],
  ['bass', 'Bass', '#3fcf8e'], ['chords', 'Chords', '#37c3d6'], ['arp', 'Arp', '#5b9dff'], ['lead', 'Melody', '#ff6fae'], ['pad', 'Pad', '#b28cff']];
const ROLE_MIX = { kick: { vol: .86 }, snare: { vol: .72, rev: .08 }, hat: { vol: .58, pan: .12 }, perc: { vol: .52, pan: -.22, rev: .08 }, crash: { vol: .5, rev: .2 }, riser: { vol: .5, rev: .2 },
  bass: { vol: .82 }, chords: { vol: .68, rev: .18, pan: -.08 }, arp: { vol: .74, rev: .2, dly: .22, pan: .28 }, lead: { vol: .8, rev: .2, dly: .18 }, pad: { vol: .56, rev: .35 } };
const SECTIONS = ['Verse', 'Verse 2', 'Build', 'Chorus', 'Chorus 2', 'Bridge'];
const ALL = 'kick snare hat perc crash riser bass chords arp lead pad';
const FORMS = {
  Loop: [['Verse', 0, ALL + ' -arp'], ['Verse', 1, ALL], ['Chorus', 3, ALL], ['Chorus', 4, ALL]],
  Short: [['Intro', 0, 'chords pad hat perc'], ['Verse', 0, ALL + ' -arp -crash'], ['Build', 2, ALL + ' -lead'], ['Chorus', 3, ALL], ['Chorus', 4, ALL], ['Outro', 0, 'chords pad arp']],
  Full: [['Intro', 0, 'chords pad'], ['Intro', 0, 'chords pad hat perc bass arp'], ['Verse', 0, ALL + ' -arp -crash -pad'], ['Verse', 1, ALL + ' -crash'], ['Build', 2, ALL + ' -lead'], ['Chorus', 3, ALL], ['Chorus', 4, ALL], ['Bridge', 5, 'chords pad lead perc hat'], ['Build', 2, ALL], ['Chorus', 3, ALL], ['Chorus', 4, ALL], ['Outro', 0, 'chords pad arp hat']],
  Long: [['Intro', 0, 'chords pad'], ['Intro', 0, 'chords pad hat perc bass'], ['Verse', 0, ALL + ' -arp -crash -pad'], ['Verse', 1, ALL + ' -crash'], ['Build', 2, ALL + ' -lead'], ['Chorus', 3, ALL], ['Chorus', 4, ALL], ['Verse', 0, ALL + ' -crash'], ['Verse', 1, ALL], ['Build', 2, ALL], ['Chorus', 3, ALL], ['Bridge', 5, 'chords pad lead perc'], ['Bridge', 5, 'chords pad lead perc hat bass arp'], ['Build', 2, ALL], ['Chorus', 3, ALL], ['Chorus', 4, ALL], ['Outro', 1, 'chords pad arp hat bass'], ['Outro', 0, 'chords pad']]
};

/* other shapes for a full song, picked at random */
const FULL_ALT = [
  [['Hook', 3, 'chords lead perc pad'], ['Intro', 0, 'chords hat bass'], ['Verse', 0, ALL + ' -arp -crash -pad'], ['Verse', 1, ALL + ' -crash -lead'], ['Build', 2, ALL], ['Chorus', 3, ALL], ['Chorus', 4, ALL], ['Verse', 1, 'kick snare bass lead arp'], ['Bridge', 5, 'chords pad lead'], ['Chorus', 3, ALL + ' -kick -bass'], ['Chorus', 4, ALL], ['Outro', 5, 'pad lead chords']],
  [['Intro', 0, 'kick hat perc'], ['Intro', 0, 'kick hat perc bass snare'], ['Verse', 0, ALL + ' -lead -crash'], ['Verse', 1, ALL + ' -crash -arp'], ['Chorus', 3, ALL], ['Chorus', 4, ALL + ' -pad'], ['Break', 5, 'arp pad bass'], ['Build', 2, ALL + ' -bass'], ['Chorus', 4, ALL], ['Chorus', 3, ALL], ['Outro', 0, 'kick hat perc bass'], ['Outro', 0, 'pad arp']],
  [['Intro', 5, 'pad lead'], ['Verse', 0, 'bass kick lead hat'], ['Verse', 1, ALL + ' -crash -chords'], ['Chorus', 3, ALL + ' -pad'], ['Verse', 0, ALL + ' -crash'], ['Build', 2, ALL], ['Chorus', 3, ALL], ['Chorus', 4, ALL], ['Bridge', 5, 'chords pad arp perc'], ['Verse', 1, 'arp lead bass hat perc'], ['Chorus', 4, ALL], ['Outro', 5, 'chords pad']]
];
/* chord tones placed inside one octave above `lo`, so neighbouring chords move smoothly */
function voicing(song, d, lo, sev) {
  return [0, 2, 4, ...(sev ? [6] : [])].map(k => { const m = degMidi(song, d + k); return lo + mod(m - lo, 12); }).sort((a, b) => a - b);
}
const rootAt = (song, d, lo) => lo + mod(degMidi(song, d) - lo, 12);
const grid = (str, bar, vmul = 1) => [...str].flatMap((c, i) => c === '.' ? [] : [[bar * 16 + i, 60, 1, ({ x: .95, o: .62, '-': .32 })[c] * vmul]]);

const HALF = { lo: [[8], [6, 2], [4, 4], [-4, 4], [-2, 6]], mid: [[3, 3, 2], [4, 2, 2], [2, 2, 4], [-2, 2, 4], [6, 2], [3, 1, 4], [4, 4]], hi: [[2, 2, 2, 2], [3, 3, 2], [1, 1, 2, 4], [2, 1, 1, 2, 2], [-1, 1, 2, 2, 2]] };
function motif(R, dens) {
  const half = () => pick(R, HALF[R() < dens - .75 ? 'hi' : R() < dens * .85 ? 'mid' : 'lo']);
  const bar = () => { let s = 0; const o = []; for (const h of [half(), half()]) for (const l of h) { if (l > 0) o.push([s, l]); s += Math.abs(l); } return o; };
  const A = bar(), B = bar(), steps = Array.from({ length: 16 }, () => pick(R, [-1, 1, 1, -1, 2, -2, 0, 1, -1, 3, -3]));
  return { A, B, steps, up: R() < .5 ? 1 : -1 };
}
const nearTone = (d, r) => { let best = d, bd = 99; for (let k = d - 3; k <= d + 3; k++) if ([0, 2, 4].includes(mod(k - r, 7)) && Math.abs(k - d) < bd) { bd = Math.abs(k - d); best = k; } return best; };
function melody(song, pat, mo, center, R, vary) {
  const out = [], cd = midiDeg(song, center).d; let cur = cd;
  const snap = nearTone;
  for (let b = 0; b < 4; b++) {
    const r = pat.prog[b]; let rh = b % 2 ? mo.B : mo.A;
    if (b === 3) rh = [...mo.B.filter(x => x[0] < 8), [8, 7]];
    if (b % 2 === 0) cur = snap(cd + (b === 2 ? mo.up * 2 : 0), r);
    rh.forEach(([s, l], i) => {
      if (i || b % 2) cur += mo.steps[(i + (b % 2) * 6) % 16];
      if (vary && R() < .22) cur += pick(R, [-1, 1, 2]);
      if (cur > cd + 6) cur -= 4; if (cur < cd - 5) cur += 4;
      if (s % 8 === 0 || l >= 4) cur = snap(cur, r);
      out.push([b * 16 + s, degMidi(song, cur), Math.max(1, l * .92), s % 4 === 0 ? .92 : .74 + R() * .1]);
    });
  }
  return out;
}
const GEN = {
  drum(o, i, k) { const { st, R, sec, choice, en } = o, ch = sec >= 3 && sec <= 4, bt = BEATS[o.type], pool = bt ? bt[k] : st[k][ch ? 1 : 0], g = pool[choice[ch ? 1 : 0] % pool.length]; let out = [];
    for (let b = 0; b < 4; b++) out.push(...grid(g, b, bt && st.soft ? .68 : 1));
    if (sec === 5) out = k === 'K' ? out.filter(n => n[0] % 16 === 0) : k === 'S' ? [] : out;
    if (en < .3 && !ch) out = out.filter(n => n[3] > .5 || R() < .5);
    return out; },
  kick(o) { let x = GEN.drum(o, 0, 'K'); if (o.sec === 2) x = o.soft ? x.filter(n => n[0] < 48) : [0, 4, 8, 12, 16, 20, 24, 28, 32, 36, 40, 44].map(s => [s, 60, 1, .9]); if (o.en > .75 && o.sec > 2 && o.sec < 5 && !x.some(n => n[0] === 62) && !o.soft) x.push([62, 60, 1, .7]); return x; },
  snare(o) { let x = GEN.drum(o, 0, 'S');
    if (o.sec === 2 && !o.soft) { x = []; for (let s = 0; s < 64; s += s < 32 ? 4 : s < 48 ? 2 : 1) x.push([s, 60, 1, .3 + s / 64 * .6]); }
    else if (x.length && o.sec !== 5 && (o.sec % 2 || o.R() < .5)) { const f = pick(o.R, [[60, 62], [61, 62, 63], [59, 61, 63], [58, 60, 62, 63]]); x = x.filter(n => n[0] < 57 || n[0] === 60); f.forEach((s, i) => { if (!x.some(n => n[0] === s)) x.push([s, 60, 1, (o.soft ? .35 : .55) + i * .08]); }); } return x; },
  hat(o) { const x = GEN.drum(o, 0, 'H'); if (!o.st.roll || o.type !== 'style') return x; // trap rolls: 32nds and triplets
    const at = [[6, 14, 28, 46, 60], [10, 30, 44, 62], [14, 22, 46, 54, 62]][o.choice[1] % 3].filter(() => o.R() < .5 + o.en * .5);
    return x.filter(n => !at.some(a => n[0] >= a && n[0] < a + 2)).concat(at.flatMap(a => { const n = pick(o.R, [4, 3, 6]); return Array.from({ length: n }, (_, i) => [a + i * 2 / n, 60, .5, .45 + i / n * .45]); })); },
  perc(o) { const x = GEN.drum(o, 0, 'P'); if (o.sec === 4 && o.st.snd[3] === 'Tom') [56, 58, 60, 61, 62].forEach(s => x.push([s, 60, 1, .7])); return x; },
  crash(o) { return o.sec === 3 || o.sec === 4 ? (o.soft ? (o.sec === 3 ? [[0, 60, 4, .35]] : []) : [[0, 60, 4, .85]]) : []; },
  riser(o) { return o.sec === 2 ? [[32, 60, 32, o.soft ? .3 : .8]] : []; },
  bass(o) { const { song, R, pat, sec, choice } = o, out = [], lo = 31, kick = (pat.n[o.kickId] || []).map(n => n[0]);
    for (let b = 0; b < 4; b++) { const r = rootAt(song, pat.prog[b], lo), B = b * 16, rd = midiDeg(song, r).d;
      BASS[sec === 5 && !['walk', 'drone'].includes(o.type) ? 'whole' : o.type]({ r, f: rootAt(song, pat.prog[b] + 4, r), nx: rootAt(song, pat.prog[(b + 1) % 4], lo), b, sec, R, pat: choice[0], kick: kick.filter(s => s >= B && s < B + 16).map(s => s - B), home: rootAt(song, 0, lo), deg: k => degMidi(song, rd + k), add: (s, n, l, v = .9) => out.push([B + s, n, l, v]) }); }
    return out; },
  chords(o) { const { song, st, pat, sec, choice } = o, out = [];
    for (let b = 0; b < 4; b++) { const V = o.type === 'power' ? voicing(song, pat.prog[b], 50, 0) : voicing(song, pat.prog[b], 53, st.sev), add = (s, n, l, v) => out.push([b * 16 + s, n, l, v]);
      CHORD[sec === 5 && o.type !== 'broken' ? 'whole' : o.type]({ V, b, sec, v: choice[0], add, hit: (s, l, v = .75) => V.forEach((n, i) => add(s, n, l, v - i * .03)) }); }
    return out; },
  arp(o) { const { song, st, R, pat, sec, choice } = o, out = [];
    for (let b = 0; b < 4; b++) { const V = voicing(song, pat.prog[b], 60, st.sev); ARPS[sec === 5 && ['up16', 'down', 'flick', 'trill', 'chip32', 'gallop'].includes(o.type) ? 'updown' : o.type]({ V, L: [...V, V[0] + 12, V[1] + 12], b, sec, v: choice[1], w: choice[0], R, up: n => degMidi(song, midiDeg(song, n).d + 1), add: (s, n, l, v) => out.push([b * 16 + s, n, l, v]) }); }
    return out; },
  pad(o) { const { song, pat, st } = o, out = []; for (let b = 0; b < 4; b++) voicing(song, pat.prog[b], 57, st.sev).forEach(n => out.push([b * 16, n, 15.8, .62])); return out; },
  lead(o) { const { song, pat, st, R, sec, mo, en, choice } = o, ch = sec === 3 || sec === 4, m = sec === 5 ? mo.b : ch ? mo.c : mo.v, c = st.reg + (ch ? 5 : sec === 5 ? -2 : 0), cd = midiDeg(song, c).d;
    const h = { song, pat, R, mo: m, c, cd, sec, v: choice[ch ? 1 : 0], tone: nearTone, n: (b, s, d, l) => [b * 16 + s, degMidi(song, d), Math.max(1, l * .92), s % 4 === 0 ? .92 : .76] };
    let x = LEADS[sec === 5 ? (o.type === 'long' ? 'call' : 'long') : o.type](h, sec === 1 || sec === 2 || sec === 4).filter(n => n[0] < (sec === 2 ? 32 : 64)); x.forEach(n => { while (n[1] > 90) n[1] -= 12; while (n[1] < 55) n[1] += 12; });
    if (sec === 4 && en > .5) x.push(...x.filter(n => n[0] % 8 === 0).map(([s, n, l, v]) => [s, degMidi(song, midiDeg(song, n).d - 2), l, v * .6])); return x; }
};
/* write one part into every pattern of the song */
/* pass type to force one; otherwise new types are drawn, one for verses and one for choruses */
function drawTypes(song, T, R, type) {
  const fam = TYPE_OF[T.role]; if (!fam) return; const used = song.meta.used ||= {}, key = fam === 'drums' ? 'drums' : T.id;
  if (type) return used[key] = [type, type]; const pool = POOLS[song.meta.style][fam].split(' '), c = fresh1(R, fam, pool); used[key] = [R() < .45 ? c : fresh1(R, fam, pool, 1), c];
}
function genRole(song, T, seed) {
  if (!GEN[T.role]) return; const fam = TYPE_OF[T.role], ty = fam && (song.meta.used?.[fam === 'drums' ? 'drums' : T.id] || drawTypes(song, T, rng(seed + 9)) || song.meta.used[fam === 'drums' ? 'drums' : T.id]); const st = STYLES[song.meta.style], R = rng(seed + hash(T.role)), choice = [R() * 60 | 0, R() * 60 | 0], en = song.meta.energy, dens = st.lead * (.65 + en * .7);
  const mo = { v: motif(R, dens * .85), c: motif(R, dens * 1.15), b: motif(R, dens * .5) }, kickId = song.tracks.find(t => t.role === 'kick')?.id;
  song.pats.forEach((pat, i) => { const sec = pat.sec ?? 0; if (pat.sec == null) return; pat.n[T.id] = GEN[T.role]({ song, st, R, pat, sec, choice, soft: st.soft, en, mo, kickId, type: ty && ty[sec === 3 || sec === 4 ? 1 : 0] }).filter(n => n[0] < PAT); });
}
function genProgs(song, seed) {
  const st = STYLES[song.meta.style], R = rng(seed), P = PROGS[progPool(song, st)], a = pick(R, P); let c = pick(R, P), g = 0; while (c === a && g++ < 9) c = pick(R, P); const br = pick(R, P);
  song.pats.forEach(p => { if (p.sec != null) p.prog = [...(p.sec < 3 ? a : p.sec < 5 ? c : br)]; });
}
function arrange(song, form, R = Math.random) {
  const F = form === 'Full' ? pick(R, [FORMS.Full, ...FULL_ALT]) : FORMS[form], st = STYLES[song.meta.style]; song.arr.sec = F.map(f => f[0]);
  song.tracks.forEach(T => { song.arr.cells[T.id] = F.map(([, pi, roles]) => { const r = roles.split(' '), on = r.includes(T.role) && !r.includes('-' + T.role); return on && song.pats[pi]?.n[T.id]?.length ? pi : -1; }); });
}
function applySounds(song, T, name) { T.sound = name; T.p = soundOf(name); }
/* a whole new song. keep = current song when some parts are locked */
function compose({ style, mood = 'Auto', energy, form = 'Full', seed = Math.random() * 1e9 | 0, bpm, key, scale, keep }) {
  ensureStyle(style); energy ??= STYLES[style].energy ?? .6; const st = STYLES[style], R = rng(seed), locked = keep ? keep.tracks.filter(t => t.lock) : [], hold = locked.length > 0;
  const song = { v: 1, name: pick(R, st.names), meta: { style, mood, energy, form, seed }, bpm: bpm || (hold ? keep.bpm : Math.round(st.bpm[0] + R() * (st.bpm[1] - st.bpm[0]))), swing: st.sw,
    key: key ?? (hold ? keep.key : R() * 12 | 0), scale: scale || (hold ? keep.scale : pick(R, MOODS[mood] || st.sc)), master: { vol: .82, filter: 0, pump: st.pump || 0, crackle: st.crackle || 0, retro: st.retro || 0 }, tracks: [], pats: [], arr: { sec: [], cells: {} } };
  song.tracks = ROLES.map(([role, name, color], i) => { const old = locked.find(t => t.role === role); if (old) return structuredClone(old);
    const s = role === 'crash' ? 'Crash' : role === 'riser' ? 'Riser' : st.snd[i > 5 ? i - 2 : i], alt = ALT[style][role], T = { id: role, role, name, color, kind: i < 6 ? 'drum' : 'synth', vol: .7, pan: 0, rev: 0, dly: 0, cut: 1, mute: false, solo: false, lock: false, ...ROLE_MIX[role], ...st.mix?.[role] }; applySounds(song, T, st.kit?.[role] ? fresh1(R, 'kit' + role, st.kit[role].length > 1 ? [st.kit[role][0], ...st.kit[role]] : st.kit[role], 1) : alt ? fresh1(R, 'snd' + role, [s, s, ...alt]) : role === 'perc' ? fresh1(R, 'sndperc', [s, s, 'Tambourine', 'Bongo', 'Woodblock', ...(st.soft ? [] : ['Zap', 'Cowbell'])]) : role === 'snare' && R() < .35 ? pick(R, st.soft ? ['Snap', 'Woodblock', 'Rimshot'] : ['Clap', 'Snare', 'Trash snare', 'Big snare']) : s); return T; });
  locked.filter(t => !ROLES.some(r => r[0] === t.id)).forEach(t => song.tracks.push(structuredClone(t)));
  song.pats = SECTIONS.map((name, sec) => ({ name, sec, prog: [0, 0, 0, 0], n: {} }));
  if (hold) song.pats.forEach((p, i) => { const q = keep.pats[i]; if (q?.prog) p.prog = [...q.prog]; }); else genProgs(song, seed + 1);
  const dR = rng(seed + 5); drawTypes(song, song.tracks[0], dR); if (hold) for (const t of locked) { const k = TYPE_OF[t.role] === 'drums' ? 'drums' : t.id; if (keep.meta.used?.[k]) song.meta.used[k] = keep.meta.used[k]; }
  song.tracks.forEach(T => { if (!T.lock && TYPE_OF[T.role] && TYPE_OF[T.role] !== 'drums') drawTypes(song, T, dR); if (T.lock) song.pats.forEach((p, i) => p.n[T.id] = structuredClone(keep.pats[i]?.n[T.id] || [])); else genRole(song, T, seed + 2); });
  arrange(song, form, dR); return song;
}
/* move everything to a new key or scale without losing edits */
function changeKey(song, k) { let d = mod(k - song.key, 12); if (d > 6) d -= 12; song.key = k; song.tracks.forEach(T => { if (T.kind === 'synth') song.pats.forEach(p => (p.n[T.id] || []).forEach(n => n[1] += d)); }); song.vox?.clips.forEach(c => c.notes.forEach(n => n.n += d)); }
function changeScale(song, sc) { const to = { ...song, scale: sc }; song.tracks.forEach(T => { if (T.kind === 'synth') song.pats.forEach(p => (p.n[T.id] || []).forEach(n => { const q = midiDeg(song, n[1]); n[1] = degMidi(to, q.d) + (q.off && inScale(to, degMidi(to, q.d) + 1) ? 0 : q.off); })); }); song.vox?.clips.forEach(c => { if (/sing|choir|echo|chop|robot/.test(c.mode)) c.notes.forEach(n => { if (Number.isInteger(n.n)) n.n = degMidi(to, midiDeg(song, n.n).d); }); }); song.scale = sc; }
/* swap one bar's chord and slide the parts in that bar along with it */
function changeChord(song, pat, bar, d) {
  let df = mod(d - pat.prog[bar], 7); if (df > 3) df -= 7; pat.prog[bar] = d;
  song.tracks.forEach(T => { if (T.kind !== 'synth') return; (pat.n[T.id] || []).forEach(n => { if (Math.floor(n[0] / 16) !== bar) return; const q = midiDeg(song, n[1]);
    if (T.role !== 'lead') n[1] = degMidi(song, q.d + df) + q.off; else if (n[0] % 8 === 0 || n[2] > 3.5) { for (const k of [0, 1, -1, 2, -2]) if ([0, 2, 4].includes(mod(q.d + k - d, 7))) { n[1] = degMidi(song, q.d + k); break; } } }); });
}
/* read a typed vibe: "dark trap 140 bpm in F# minor" */
function readVibe(txt) {
  const gm = readGame(txt), s = ' ' + txt.toLowerCase() + ' ', o = {}, W = { style: { menu: 'wii menu console mii shop lounge elevator', lofi: 'lofi lo-fi study homework rain rainy coffee', trap: 'trap rap drill hip-hop hiphop 808 rage', house: 'house edm dance club disco party techno', synthwave: 'synthwave retro 80s neon drive outrun arcade', chip: '8-bit 8bit chiptune pixel mario platformer nes gameboy', dnb: 'dnb drum&bass jungle breakbeat racing race', boss: 'boss battle fight war epic combat enemy', cozy: 'cozy village town farm medieval tavern kingdom shopkeeper', ambient: 'ambient sleep space ocean snow meditation underwater forest' }, mood: { Happy: 'happy fun bright upbeat cheerful', Chill: 'chill relaxed calm smooth', Sad: 'sad emotional lonely crying', Dark: 'dark evil scary creepy spooky' }, energy: { .95: 'hype hard intense crazy insane energetic', .2: 'soft slow gentle quiet minimal sleepy' } };
  for (const f in W) for (const k in W[f]) if (W[f][k].split(' ').some(w => s.includes(' ' + w))) o[f] ??= f === 'energy' ? +k : k;
  if (gm) o.style = gm;
  const b = s.match(/(\d{2,3})\s*bpm/) || s.match(/ (\d{2,3}) /); if (b && +b[1] >= 50 && +b[1] <= 200) o.bpm = +b[1];
  const k = s.match(/ ([a-g])(#|b|♯|♭| sharp| flat)? (major|minor|maj|min) /); if (k) { let i = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 }[k[1]]; if (k[2]) i += /#|♯|sharp/.test(k[2]) ? 1 : -1; o.key = mod(i, 12); o.scale = k[3].startsWith('maj') ? 'Major' : 'Minor'; }
  return o;
}
