/* Words -> syllables -> sung lines. A clip is one line of lyrics placed on the song:
   { id, text, mode, bar, bars, seed, notes:[{ s, l, n, to, v, on, nu, co, tx, b }] }  (s,l in sixteenth steps, b = backing voice) */
const VOWELS = 'aa ae ah ao aw ax ay eh er ey ih iy ow oy uh uw'.split(' ');
const PH_CODE = Object.fromEntries([...'abcdefghijklmnop0123456789!#$%&()*+,-:;/'].map((c, i) => [c, 'aa ae ah ao aw ax ay eh er ey ih iy ow oy uh uw b ch d dh f g hh jh k l m n ng p r s t th v w y z zh sh'.split(' ')[i]]));
let voxDict = null;
const wordPh = w => { if (!voxDict) voxDict = new Map((self.VOICE_WORDS || '').split('\n').map(l => { const i = l.indexOf(' '); return [l.slice(0, i), l.slice(i + 1)]; })); const s = voxDict.get(w); return s && [...s].map(c => { const p = PH_CODE[c.toLowerCase()]; return { p, st: c !== c.toLowerCase() }; }); };
/* guess at words that are not in the dictionary, such as names and slang */
const LTS = [['tion', 'sh ax n'], ['sion', 'zh ax n'], ['ight', 'ay t'], ['ough', 'ao'], ['augh', 'ao'], ['eigh', 'ey'], ['tch', 'ch'], ['dge', 'jh'], ['sch', 's k'], ['igh', 'ay'], ['eer', 'ih r'], ['ear', 'ih r'], ['air', 'eh r'], ['are$', 'eh r'], ['oor', 'ao r'], ['our', 'aw r'], ['ing$', 'ih ng'], ['ch', 'ch'], ['sh', 'sh'], ['th', 'th'], ['ph', 'f'], ['wh', 'w'], ['ck', 'k'], ['ng', 'ng'], ['qu', 'k w'], ['^kn', 'n'], ['^wr', 'r'], ['gh', 'g'], ['zz', 'z'], ['ee', 'iy'], ['ea', 'iy'], ['ai', 'ey'], ['ay', 'ey'], ['oa', 'ow'], ['oo', 'uw'], ['ou', 'aw'], ['ow$', 'ow'], ['ow', 'aw'], ['oi', 'oy'], ['oy', 'oy'], ['au', 'ao'], ['aw', 'ao'], ['ew', 'uw'], ['ey$', 'iy'], ['ie$', 'iy'], ['ue', 'uw'], ['ar', 'aa r'], ['er', 'er'], ['ir', 'er'], ['ur', 'er'], ['or', 'ao r'], ['le$', 'ax l'], ['y$', 'iy'], ['^y', 'y'], ['y', 'ih'], ['a$', 'ax'], ['o$', 'ow'], ['i$', 'iy'], ['u$', 'uw'], ['a', 'ae'], ['e', 'eh'], ['i', 'ih'], ['o', 'aa'], ['u', 'ah'], ['x', 'k s'], ['c(?=[eiy])', 's'], ['c', 'k'], ['g(?=[eiy])', 'jh'], ['j', 'jh'], ['q', 'k'], ['h', 'hh'], ...[...'bdfgklmnprstvwz'].map(c => [c, c])].map(([g, p]) => [new RegExp((g[0] === '^' ? '' : '') + g.replace('^', ''), 'y'), p.split(' '), g[0] === '^']);
const LONG = { a: 'ey', e: 'iy', i: 'ay', o: 'ow', u: 'uw' };
function guessPh(w) {
  const o = []; let i = 0; while (i < w.length) { const m = w.slice(i).match(/^([aeiou])([bcdfgklmnprstvz])e(s?)$/); if (m) { o.push(LONG[m[1]], ...(m[2] === 'c' ? ['s'] : m[2] === 'g' ? ['jh'] : guessPh(m[2]).map(x => x.p)), ...(m[3] ? ['z'] : [])); break; } if (w[i] === 'e' && i === w.length - 1 && o.length > 1 && o.some(p => VOWELS.includes(p))) break; if (i && w[i] === w[i - 1] && !/[aeiou]/.test(w[i])) { i++; continue; }
    const r = LTS.find(([re, , st]) => { re.lastIndex = i; return (!st || !i) && re.test(w); }); if (r) { r[0].lastIndex = i; i += r[0].exec(w)[0].length; o.push(...r[1]); } else i++; }
  let hit = false; return o.map(p => { const v = VOWELS.includes(p) && p !== 'ax' && !hit; if (v) hit = true; return { p, st: v }; });
}
const ONES = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' '), TENS = 'twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
const sayNum = n => n < 20 ? ONES[n] : n < 100 ? TENS[(n / 10 | 0) - 2] + (n % 10 ? ' ' + ONES[n % 10] : '') : n < 1000 ? ONES[n / 100 | 0] + ' hundred' + (n % 100 ? ' ' + sayNum(n % 100) : '') : n < 1e6 ? sayNum(n / 1000 | 0) + ' thousand' + (n % 1000 ? ' ' + sayNum(n % 1000) : '') : [...String(n)].map(d => ONES[d]).join(' ');
function phonesOf(w) {
  let p = wordPh(w); if (p) return p; const cat = (a, ...x) => [...a, ...x.map(q => ({ p: q, st: false }))]; let m;
  if ((m = w.match(/^(.+)'?s$/)) && (p = wordPh(m[1]))) return cat(p, ...(/^(s|z|sh|ch|jh|zh)$/.test(p.at(-1).p) ? ['ax', 'z'] : /^(p|t|k|f|th)$/.test(p.at(-1).p) ? ['s'] : ['z']));
  if ((m = w.match(/^(.+)in'?$/)) && wordPh(m[1] + 'ing')) return [...wordPh(m[1] + 'ing').slice(0, -1), { p: 'n', st: false }];
  for (let i = w.length - 3; i >= 3; i--) { const a = wordPh(w.slice(0, i)), b = wordPh(w.slice(i)); if (a && b) return [...a, ...b.map(x => ({ ...x, st: false }))]; }
  p = guessPh(w.replace(/'/g, '')); return p.some(x => VOWELS.includes(x.p)) ? p : [...p, { p: 'ax', st: true }];
}
const ONSET = new Set('p l,p r,p y,b l,b r,b y,t r,t w,d r,d w,k l,k r,k w,k y,g l,g r,g w,f l,f r,f y,th r,sh r,s p,s t,s k,s l,s m,s n,s w,hh y,m y,n y,v y,s p r,s p l,s t r,s k r,s k w'.split(','));
function syllables(ph, word) {
  const V = ph.map((x, i) => VOWELS.includes(x.p) ? i : -1).filter(i => i >= 0), o = []; let from = 0;
  V.forEach((v, k) => { const nx = V[k + 1]; let cut = ph.length; if (nx != null) { cut = nx; while (cut > v + 1 && (nx - cut + 1 === 1 ? ph[cut - 1].p !== 'ng' : ONSET.has(ph.slice(cut - 1, nx).map(x => x.p).join(' ')))) cut--; } o.push({ on: ph.slice(from, v).map(x => x.p), nu: ph[v].p, co: ph.slice(v + 1, cut).map(x => x.p), st: ph[v].st }); from = cut; });
  if (o.length === 1) o[0].st = !/^(a|an|the|and|of|to|in|is|it|on|at|for|but|or|my|i'm|with|as|be|was|that)$/.test(word);
  // split the spelling to match: one vowel group each
  const n = o.length, g = [...word.matchAll(/[aeiouy]+/g)].map(m => [m.index, m.index + m[0].length]); if (g.length > n && /[^l]e$/.test(word)) g.pop(); const cuts = [0]; for (let k = 1; k < n; k++) { if (g.length >= n) { const a = g[k - 1][1], b = g[k][0]; cuts.push(b - a > 1 ? b - 1 : b); } else cuts.push(Math.round(word.length * k / n)); } o.forEach((s, k) => s.tx = word.slice(cuts[k], cuts[k + 1])); return o;
}
/* read one typed line, including the tricks: CAPS, stretchhhh~, st-st-stutter, (backing), ... ! ? */
function readLine(text) {
  const out = []; let back = false;
  for (let tok of text.replace(/[’‘]/g, "'").replace(/\.{2,}|…/g, ' … ').replace(/([()])/g, ' $1 ').split(/\s+/)) {
    if (tok === '(') { back = true; continue; } if (tok === ')') { back = false; continue; } if (tok === '…' || tok === '—' || tok === '-') { if (out.length) out.at(-1).rest = 3; continue; } if (!tok) continue;
    const loud = /[A-Z]{2}/.test(tok) && !/[a-z]/.test(tok), til = (tok.match(/~/g) || []).length, q = /\?/.test(tok), ex = /!/.test(tok), comma = /[,;:.]$/.test(tok); let w = tok.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9'-]/g, '').replace(/^['-]+|-+$/g, ''); if (!w) continue;
    const from = out.length, stut = w.match(/^((?:[a-z]{1,4}-)+)([a-z']+)$/); let reps = 0; if (stut && stut[1].split('-').slice(0, -1).every(x => stut[2].startsWith(x))) { reps = stut[1].split('-').length - 1; w = stut[2]; }
    for (let part of w.split('-').flatMap(x => /^\d+$/.test(x) ? sayNum(+x).split(' ') : x.replace(/\d/g, d => ' ' + ONES[d] + ' ').trim().split(/\s+/))) { if (!part) continue; let str = til; const run = part.match(/([a-z])\1{2,}/g); if (run) { str += Math.max(...run.map(x => x.length)) - 2; const two = part.replace(/([a-z])\1{2,}/g, '$1$1'), one = part.replace(/([a-z])\1{2,}/g, '$1'); part = wordPh(one) ? one : wordPh(two) ? two : one; }
      const S = syllables(phonesOf(part), part); if (reps) { const f = S[0]; for (let i = 0; i < reps; i++) out.push({ ...f, co: [], tx: f.tx.slice(0, 2), st: i === 0, quick: true, back }); reps = 0; } S.forEach((s, i) => out.push({ ...s, wi: i === 0, we: i === S.length - 1, str: s.st || S.length === 1 ? str : 0, loud, back })); }
    if (out.length > from) { const z = out.at(-1); if (comma) z.rest = 1; if (q) z.up = true; if (ex) for (let i = from; i < out.length; i++) out[i].loud = true; }
  }
  return out;
}
const VOICES = {
  nova: { n: 'Nova', d: 'Bright pop idol', bank: 'ada', shift: 1.12, bright: 1.6, breath: .04, vib: .45, glide: .3, robot: 0, reg: 66, c: '#ff7fc0' },
  june: { n: 'June', d: 'Warm and natural', bank: 'ada', shift: 1, bright: 0, breath: .1, vib: .4, glide: .45, robot: 0, reg: 62, c: '#7fc8ff' },
  rex: { n: 'Rex', d: 'Smooth low singer', bank: 'rex', shift: 1, bright: .6, breath: .06, vib: .4, glide: .4, robot: 0, reg: 52, c: '#5fd39a' },
  pip: { n: 'Pip', d: 'Tiny and squeaky', bank: 'ada', shift: 1.36, bright: .8, breath: .02, vib: .25, glide: .15, robot: 0, reg: 74, c: '#ffd34d' },
  gus: { n: 'Gus', d: 'Huge cave monster', bank: 'rex', shift: .8, bright: 1.8, breath: .16, vib: .2, glide: .5, robot: 0, reg: 43, c: '#a5d24a' },
  unit: { n: 'Unit 9', d: 'Locked-pitch robot', bank: 'rex', shift: 1.08, bright: 1.6, breath: 0, vib: 0, glide: 0, robot: 1, reg: 55, c: '#b79cff' }
};
const VMODES = { sing: ['Sing', 'A tune that fits the chords'], rap: ['Rap', 'Fast words locked to the beat'], choir: ['Choir', 'Stacked harmonies'], robot: ['Robot', 'Words on a robot chord'], chop: ['Chop', 'Slices words into a hook'], echo: ['Echo', 'Last word bounces around'], crowd: ['Crowd', 'Everyone shouts it'], whisper: ['Whisper', 'Quiet, in both ears'], talk: ['Talk', 'Says it normally'] };
const newVox = () => ({ on: true, voice: 'nova', follow: false, room: true, fill: true, mode: 'sing', seed: 1, text: '', pr: { ...VOICES.nova }, clips: [], tr: { id: 'vox', role: 'vox', name: 'Voice', color: '#ff7fc0', kind: 'synth', vol: .86, pan: 0, rev: .24, dly: .12, cut: 1, mute: false, solo: false, lock: false, p: { drv: 0 } } });
const chordAt = (song, bar) => { const sl = bar >> 2; for (const id of ['chords', 'bass', 'pad', 'arp', 'lead']) { const p = song.arr.cells[id]?.[sl] ?? -1; if (p >= 0 && song.pats[p]?.prog) return song.pats[p].prog[bar & 3]; } return 0; };
const barSec = song => 240 / song.bpm;
function clipBars(song, syl, mode) { const rate = { sing: 2.6, rap: 5.2, choir: 1.7, robot: 3, chop: 4, echo: 2.2, crowd: 2.8, whisper: 3.2, talk: 3.8 }[mode], need = (syl.length + syl.reduce((a, s) => a + (s.str || 0) + (s.rest ? .5 : 0), 0) + (mode === 'chop' ? 4 : 1)) / rate / barSec(song); return need <= 1 && mode !== 'sing' && mode !== 'choir' ? 1 : need <= 2.15 ? 2 : 4; }
/* give each syllable a length on the grid */
function rhythm(syl, G, R, mode) {
  const n = syl.length, q = n * 2 <= G * .92 ? 2 : 1, cap = { rap: 2, talk: 2, crowd: 4, whisper: 3, robot: 2 }[mode] || (mode === 'choir' ? 12 : 6), w = syl.map((s, i) => (mode === 'robot' ? 1 : s.quick ? .35 : 1 + (s.st ? .5 : 0) + (s.we ? .25 : 0) + (i === n - 1 && mode !== 'rap' ? 1.4 : 0)) + (s.str || 0) * 1.3 + (s.rest ? s.rest * .5 : 0)), W = w.reduce((a, b) => a + b, 0);
  let L = w.map((x, i) => Math.max(syl[i].quick ? 1 : q, Math.min(cap + (syl[i].str || 0) * 4 + (syl[i].rest || 0), Math.round(G * x / W / q) * q))), sum = () => L.reduce((a, b) => a + b, 0), g = 0;
  while (sum() > G && g++ < 400) { const i = L.indexOf(Math.max(...L)); L[i] = Math.max(1, L[i] - (L[i] > q ? q : 1)); if (Math.max(...L) === 1) break; }
  if (sum() > G) { const k = G / sum(); L = L.map(x => x * k); } else if (mode !== 'robot') for (let i = 0; i < n - 1; i++) if (L[i] === 2 && L[i + 1] === 2 && !syl[i].quick && R() < (mode === 'rap' ? .28 : .22)) { L[i] = syl[i].st ? 3 : 1; L[i + 1] = 4 - L[i]; i++; }
  return L;
}
function tune(song, c, idx = 0) {
  const V = song.vox, P = V.pr, syl = readLine(c.text), R = rng(c.seed), mode = c.mode; if (!syl.length) { c.notes = []; return c; } const T = c.bars * 16, S16 = 15 / song.bpm, reg = P.reg, notes = []; const base = midiDeg(song, reg).d;
  const mk = (s, st, l, n, v, x = {}) => notes.push({ s: +st.toFixed(3), l: +Math.max(.4, l).toFixed(3), n, v: +Math.min(1.25, v * (s.loud ? 1.22 : 1)).toFixed(2), on: s.on, nu: s.nu, co: s.co, tx: s.tx, wi: s.wi ? 1 : 0, ...(s.back ? { b: 1 } : {}), ...x });
  if (mode === 'talk') { let t = 0; const n = syl.length, k = Math.min(1, T * .96 / syl.reduce((a, s) => a + (s.st ? .21 : .15) / S16 * (1 + (s.str || 0)) + (s.rest || 0) * 2, 0)); syl.forEach((s, i) => { const l = (s.quick ? .09 : s.st ? .21 : .15) / S16 * (1 + (s.str || 0)) * k; const up = s.up || (syl.at(-1).up && i > n - 3); mk(s, t, l, reg - 5 + 3 * (1 - i / n) + (s.st ? 2.5 : 0) + (s.loud ? 4 : 0), s.st ? 1 : .85, { to: up ? 5 : i === n - 1 ? -4 : -.7 }); t += l + (s.rest || 0) * 1.6 * k; }); }
  else if (mode === 'chop') { // each bar plays a pattern of slices: digits pick syllables, dots are gaps
    const PT = ['0000.0.0', '0.0011.1', '00.10.22', '0123.3.3', '0.1.0011', '000011.2'], A = pick(R, PT), B = pick(R, PT); let last = 0; for (let b = 0; b < c.bars; b++) { const V4 = voicing(song, chordAt(song, c.bar + b), reg - 5, 0), off = b * 3 % syl.length; if (b % 2 && b === c.bars - 1) { const rest = syl.slice(-Math.min(6, syl.length)); let s0 = b * 16; const l = Math.max(1, Math.floor(14 / rest.length)); rest.forEach((s, i) => { mk(s, s0, l, nearChord(song, reg + (i % 2 ? 2 : 0), chordAt(song, c.bar + b)), 1); s0 += l; }); continue; }
      [...(b % 2 ? B : A)].forEach((d, i) => { if (d === '.') return; const s = syl[(+d + off) % syl.length], hi = i === 7 ? 12 : 0; mk({ ...s, co: [] }, b * 16 + i * 2, d === last ? 1.4 : 1.8, V4[(+d + (i > 3 ? 1 : 0)) % V4.length] + hi, i % 4 ? .85 : 1); if (i === 3 && R() < .5) mk({ ...s, co: [] }, b * 16 + 7, .9, V4[+d % V4.length] + 12, .75); last = d; }); } }
  else {
    let G = T - (mode === 'rap' ? 1 : 2); if (mode === 'echo') G = Math.round(T * .62); const L = rhythm(syl, G, R, mode), mo = rng(V.seed * 7 + (idx % 2) * 13 + (c.nt || 0)), steps = Array.from({ length: 16 }, () => pick(mo, [-1, 1, 1, -1, 2, -2, 0, 1, -1])), dir = mo() < .5 ? 1 : -1; let t = 0, cur = null;
    syl.forEach((s, i) => { const ch = chordAt(song, c.bar + Math.min(c.bars - 1, Math.floor(t / 16))), l = L[i], sus = l - (s.rest || 0) * .9, f = i / Math.max(1, syl.length - 1), x = {}; let n;
      if (mode === 'rap') { n = reg - 4 + (s.st ? 3 : 0) + (i % 8 > 5 ? -1 : 0) + (s.loud ? 4 : 0) + (steps[i % 16] * .4); x.to = s.up ? 4 : i === syl.length - 1 ? -4 : s.st ? -1.5 : 0; }
      else if (mode === 'crowd') { n = reg + 1 + (s.st ? 2 : 0); x.to = i === syl.length - 1 ? -3 : -1; }
      else if (mode === 'robot') { const A = voicing(song, ch, reg - 5, 0); n = s.wi || !cur ? A[(i >> 1) % 3] : cur; cur = n; }
      else if (mode === 'whisper') n = reg - 6;
      else { const fol = V.follow && leadAt(song, c.bar * 16 + t); if (fol) { n = fol; while (n > reg + 9) n -= 12; while (n < reg - 6) n += 12; }
        else { if (cur == null) cur = nearTone(base + (dir > 0 ? -1 : 2), ch); else cur += steps[i % 16] + (f < .5 ? (dir > 0 && i % 3 === 0 ? 1 : 0) : (dir > 0 && i % 3 === 0 ? -1 : 0)); if (cur > base + 6) cur -= 3; if (cur < base - 4) cur += 3; if (t % 8 === 0 || l >= 4 || i === syl.length - 1) cur = nearTone(cur, ch); if (s.up) cur = nearTone(cur + 3, ch); n = degMidi(song, cur + (s.loud ? 2 : 0)); } }
      mk(s, t, mode === 'rap' ? l * .92 : mode === 'choir' ? sus : sus * .97, n, s.st ? 1 : .86, x); t += l; });
    if (mode === 'echo') { let k = syl.length - 1; while (k && !syl[k].wi) k--; const word = notes.slice(k), w0 = word[0].s, span = Math.max(3, Math.ceil(word.reduce((a, n) => a + Math.min(n.l, 2.5), 0))); let s0 = Math.ceil((notes.at(-1).s + notes.at(-1).l) / 2) * 2; for (let e = 1; e <= 4 && s0 + span <= T + 2; e++) { let q = s0; word.forEach(n => { const l = Math.min(n.l, 2.5); notes.push({ ...n, s: q, l, n: n.n + (e % 2 ? 0 : V.pr.robot ? 0 : 12), v: +(n.v * (1 - e * .17)).toFixed(2), e }); q += l; }); s0 += span + (span % 2); } }
  }
  c.notes = notes; return c;
}
const nearChord = (song, m, ch) => degMidi(song, nearTone(midiDeg(song, Math.round(m)).d, ch));
function leadAt(song, step) { const sl = Math.floor(step / 64), p = song.arr.cells.lead?.[sl] ?? -1, q = p >= 0 ? p : 3, L = song.pats[q]?.n.lead; if (!L?.length) return null; let b = null; for (const n of L) if (n[0] <= step % 64 + .5 && (!b || n[0] > b[0] || (n[0] === b[0] && n[1] > b[1]))) b = n; return (b || L[0])[1]; }
/* lay typed lyrics over the song. "[chorus]" jumps to that section, an empty line leaves a gap, "rap: ..." sets one line's mode */
function layLyrics(song, seed) {
  const V = song.vox, total = slotCount(song) * 4, sec = song.arr.sec.map(s => s.toLowerCase()), raw = V.text.split('\n').slice(0, 60); V.seed = seed; V.clips = []; let bar = Math.max(0, sec.findIndex(s => !/intro/.test(s))) * 4, idx = 0, prevGap = false; const items = [];
  for (const l of raw) { const t = l.trim(), tag = t.match(/^\[\s*([a-z ]+?)\s*\d*\s*\]$/i), m = t.match(new RegExp('^(' + Object.keys(VMODES).join('|') + ')\\s*:\\s*(.+)$', 'i')); if (tag) items.push({ sec: tag[1].toLowerCase() }); else if (!t) { if (!prevGap && items.length) items.push({ gap: 1 }); } else { const syl = readLine(m ? m[2] : t); if (syl.length) items.push({ text: (m ? m[2] : t).slice(0, 160), mode: m ? m[1].toLowerCase() : V.mode, syl }); } prevGap = !t; }
  const words = items.filter(i => i.text); if (!words.length) return 0; let left = 0;
  const put = (it, rep) => { const bars = clipBars(song, it.syl, it.mode); bar = Math.ceil(bar / bars) * bars; if (bar + bars > total) return false; const c = { id: 'v' + seed.toString(36) + V.clips.length, text: it.text, mode: it.mode, bar, bars, seed: seed + words.indexOf(it) * 101, ...(rep ? { rep: 1 } : {}) }; V.clips.push(tune(song, c, words.indexOf(it))); bar += bars; return true; };
  const pass = rep => { for (const it of items) { if (it.gap) bar = (Math.floor(bar / 4) + 1) * 4; else if (it.sec) { const from = Math.ceil(bar / 4), f = sec.findIndex((s, i) => i >= from && s.startsWith(it.sec)); if (f >= 0) bar = f * 4; } else if (!put(it, rep)) { if (!rep) left++; return false; } } return true; };
  pass(false); if (V.fill && !left) { let g = 0; while (g++ < 12) { const b0 = bar; bar = Math.ceil(bar / 4) * 4; if (bar >= total - 4 || !pass(true) || bar === b0) break; } } return left;
}
/* what the singer needs for one clip: a list of voices with real times, pitches and settings */
function clipParts(song, c) {
  const P = song.vox.pr, S = 15 / song.bpm, sw = s => (Math.floor(s) % 2 ? song.swing * S : 0), mode = c.mode, N = c.notes, o = { bank: P.bank, shift: P.shift, breath: P.breath, vib: P.vib, glide: P.glide, bright: P.bright, robot: P.robot, whisper: 0, seed: c.seed % 9973 + 1 };
  const secs = (L, f = n => n.n) => L.map(n => ({ t: n.s * S + sw(n.s), dur: n.l * S, m: f(n), to: n.to, on: n.on, nu: n.nu, co: n.co, v: n.v })), part = (L, x = {}, f, g = 1, pan = 0, delay = 0) => ({ notes: secs(L, f), o: { ...o, ...x }, g, pan, delay }), har = k => n => { const q = midiDeg(song, Math.round(n.n)); return degMidi(song, q.d + k); };
  const main = N.filter(n => !n.b && !n.e), back = N.filter(n => n.b), out = [];
  if (mode === 'rap' || mode === 'talk') out.push(part(main, { vib: 0, glide: Math.min(P.glide, .25) }));
  else if (mode === 'whisper') out.push(part(main, { whisper: 1, seed: 5 }, undefined, .95, -.75), part(main, { whisper: 1, seed: 11 }, undefined, .95, .75, .024));
  else if (mode === 'robot') { const ch = n => voicing(song, chordAt(song, c.bar + Math.min(c.bars - 1, n.s >> 4)), Math.round(P.reg) - 7, 0); out.push(part(main, { robot: 1, vib: 0 }, undefined, .8), ...[0, 1, 2].map(i => part(main, { robot: 1, vib: 0, seed: 20 + i }, n => ch(n)[i % ch(n).length], .4, (i - 1) * .7))); }
  else if (mode === 'crowd') [[1, 0, 0], [1.12, 4, .012], [.92, -3, .02], [1.2, 7, .03], [.86, -8, .008], [1.05, 1, .038]].forEach(([k, d, dl], i) => out.push(part(main, { shift: P.shift * k, robot: 0, vib: .1, breath: P.breath + .12, seed: 40 + i }, n => n.n + d * .6, .42, (i % 2 ? 1 : -1) * i * .16, dl)));
  else { out.push(part(main, mode === 'chop' ? { glide: 0, vib: 0 } : {})); if (mode === 'choir') [[2, -.6, .014], [-3, .6, .021], [4, .85, .03], [-7, -.85, .01]].forEach(([k, pan, d], i) => out.push(part(main, { seed: 60 + i, breath: P.breath + .06, shift: P.shift * (1 + (i - 1.5) * .02) }, har(k), .5, pan, d))); }
  if (back.length) out.push(part(back, { breath: P.breath + .08, seed: 81 }, har(2), .55, -.6, .012), part(back, { breath: P.breath + .08, seed: 82 }, har(-3), .5, .6, .02));
  for (let e = 1; e <= 4; e++) { const L = N.filter(n => n.e === e); if (L.length) out.push(part(L, {}, undefined, .85, e % 2 ? -.65 : .65)); }
  const lv = ({ choir: .68, whisper: .72, crowd: .95, rap: 1.3, sing: .92 }[mode] || 1) * (P.reg < 46 ? 1.15 : 1); out.forEach(p => p.g *= lv); return out.filter(p => p.notes.length);
}
/* renders clips off the main thread and remembers the results */
const Vox = {
  bufs: new Map(), keys: new Map(), jobs: new Map(), n: 0, onDone: null, base: 'voice/',
  key: (song, c) => JSON.stringify([c.notes, c.mode, c.seed, song.bpm, song.swing, song.vox.pr, ...(c.mode === 'choir' || c.mode === 'robot' || c.notes.some(n => n.b) ? [song.key, song.scale, Array.from({ length: c.bars }, (_, i) => chordAt(song, c.bar + i))] : [])]),
  get(song, c) { const k = this.keys.get(c.id); return this.bufs.get(this.key(song, c)) || (k && this.bufs.get(k)); },
  worker() { if (this.w !== undefined) return this.w; try { this.w = new Worker(this.base + 'voice.js'); this.w.onmessage = e => { const j = this.jobs.get(e.data.id); this.jobs.delete(e.data.id); if (e.data.err) this.w = null; j && (e.data.err ? j.no(new Error('worker')) : j.ok(e.data)); }; this.w.onerror = e => { this.w = null; for (const j of this.jobs.values()) j.no(new Error('worker')); this.jobs.clear(); }; } catch (e) { this.w = null; } return this.w; },
  script: f => new Promise((ok, no) => { const s = document.createElement('script'); s.src = f; s.onload = ok; s.onerror = () => no(new Error('Could not load ' + f)); document.head.appendChild(s); }),
  async words() { if (!self.VOICE_WORDS) await (this._w ||= this.script(this.base + 'words.js')); },
  async run(parts) { if (this.worker()) try { return await new Promise((ok, no) => { const id = ++this.n; this.jobs.set(id, { ok, no }); this.w.postMessage({ id, parts }); }); } catch (e) { if (e.message !== 'worker') throw e; }
    if (typeof vMix === 'undefined') await this.script(this.base + 'voice.js'); for (const p of parts) if (!self.VOICE_DATA?.[p.o.bank]) await this.script(this.base + p.o.bank + '.js'); await new Promise(r => setTimeout(r)); return vMix(parts); },
  async render(song, onProgress) { // newest call wins
    const me = ++this.turn || (this.turn = 1), V = song.vox; if (!V?.clips.length) return true; const todo = V.clips.filter(c => c.notes.length && !this.bufs.has(this.key(song, c))); let i = 0; if (todo.length) onProgress?.(0);
    for (const c of todo) { const k = this.key(song, c); if (!this.bufs.has(k)) { const r = await this.run(clipParts(song, c)); const b = new AudioBuffer({ length: r.L.length, numberOfChannels: 2, sampleRate: 24000 }); b.copyToChannel(r.L, 0); b.copyToChannel(r.R, 1); this.bufs.set(k, { b, t0: r.t0, seg: r.seg }); if (this.bufs.size > 160) this.bufs.delete(this.bufs.keys().next().value); } this.keys.set(c.id, k); i++; if (this.turn !== me) return false; onProgress?.(i / todo.length); this.onDone?.(c); }
    V.clips.forEach(c => this.keys.set(c.id, this.key(song, c))); return true; }
};
Vox.turn = 0;
