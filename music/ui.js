{
const $ = s => document.querySelector(s), el = (t, c, h) => { const e = document.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e; };
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';'), clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const PC = ['#5b9dff', '#37c3d6', '#ffb23e', '#ff6fae', '#ff7a59', '#b28cff', '#a8d94a', '#f2dd4b', '#3fcf8e', '#e88fe0'], patCol = i => PC[i % PC.length];
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const DICE = '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="4" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="8" cy="8" r="1.8" fill="currentColor"/><circle cx="16" cy="8" r="1.8" fill="currentColor"/><circle cx="12" cy="12" r="1.8" fill="currentColor"/><circle cx="8" cy="16" r="1.8" fill="currentColor"/><circle cx="16" cy="16" r="1.8" fill="currentColor"/></svg>';
let song, cur = 3, sel = 'lead', bar = 0, follow = true, mode = 'song', style = 'menu', tab = 'rack', tool = 'draw';
let ctx, rig, playing = false, slot = 0, step = 0, nextT = 0, vis = [], rec = false, now = { slot: 0, step: 0 };
const T = id => song.tracks.find(t => t.id === id), notes = (id, p = cur) => song.pats[p].n[id] ||= [];
const toast = m => { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(t._t); t._t = setTimeout(() => t.classList.remove('on'), 2600); };

/* ---------- undo and autosave ---------- */
let undo = [], redo = [], saveT;
const snap = () => { const s = JSON.stringify(song); if (undo.at(-1) !== s) undo.push(s); if (undo.length > 80) undo.shift(); redo = []; };
const save = () => { clearTimeout(saveT); saveT = setTimeout(() => { try { localStorage.setItem('songengine1', JSON.stringify(song)); } catch (e) { /* storage may be off */ } }, 500); };
const travel = (a, b) => { if (!a.length) return toast('Nothing left to ' + (a === undo ? 'undo' : 'redo')); b.push(JSON.stringify(song)); song = JSON.parse(a.pop()); fresh(); };
function fresh() { if (cur >= song.pats.length) cur = 0; if (!T(sel)) sel = song.tracks[0].id; if (slot >= slotCount(song)) slot = 0; style = song.meta.style; fixVox(song); if (rig) rig.sync(song); all(); VU.soon(); }
const touch = () => { if (rig) rig.sync(song); VU.soon(); save(); };

/* ---------- audio transport ---------- */
function boot() {
  if (!ctx) { ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'balanced' }); rig = new Rig(ctx, song);
    try { const w = new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),30)']))); w.onmessage = sched; } catch (e) { setInterval(sched, 30); } }
  if (ctx.state !== 'running') ctx.resume();
}
function sched() {
  if (!playing) return; if (nextT < ctx.currentTime - .3) nextT = ctx.currentTime + .05;
  while (nextT < ctx.currentTime + .16) {
    const S = 60 / song.bpm / 4; if (slot >= slotCount(song)) slot = 0;
    vis.push({ t: nextT, slot, step }); playStep(rig, song, slot, step, nextT, mode === 'pat' ? cur : null, (t, at) => vis.push({ t: at, id: t.id }));
    nextT += S; if (++step >= PAT) { step = 0; if (mode === 'song') slot = (slot + 1) % slotCount(song); }
  }
}
function play(on = !playing) {
  boot(); playing = on; document.body.classList.toggle('playing', on); vis = [];
  if (on) { step = 0; nextT = ctx.currentTime + .08; rig.crackle(true); } else { rig.crackle(false); rig.sum.gain.setTargetAtTime(0, ctx.currentTime, .03); const old = rig; rig = null; setTimeout(() => old.an.disconnect(), 250); rig = new Rig(ctx, song); clearNow(); }
}
const seek = (s, st = 0) => { slot = s; step = st; rig?.voxStop(); if (playing) { nextT = Math.max(nextT, ctx.currentTime + .03); } now = { slot: s, step: st }; head(); };
const setMode = m => { mode = m; document.querySelectorAll('#mode button').forEach(b => b.classList.toggle('on', b.dataset.m === m)); };

/* ---------- playing by hand, and recording ---------- */
const held = new Map();
function press(m, v = .85) { boot(); const t = T(sel); if (held.has(m)) return; const at = ctx.currentTime, off = rig.note(t, at, m, t.kind === 'drum' ? .5 : null, v); let N = null;
  if (rec && playing) { const p = mode === 'song' ? song.arr.cells[t.id][now.slot] : cur; if (p >= 0) { snap(); N = [now.step, t.kind === 'drum' ? 60 : m, 1, v]; notes(t.id, p).push(N); } }
  held.set(m, { off, N, at }); document.querySelectorAll(`#kb [data-n="${m}"]`).forEach(e => e.classList.add('dn')); }
function lift(m) { const h = held.get(m); if (!h) return; held.delete(m); h.off(ctx.currentTime); document.querySelectorAll(`#kb [data-n="${m}"]`).forEach(e => e.classList.remove('dn'));
  if (h.N) { h.N[2] = clamp(Math.round((ctx.currentTime - h.at) / (60 / song.bpm / 4)), 1, PAT - h.N[0]); save(); drawEdit(); drawList(); } }

/* how each part plays: a pattern type per part, picked by hand or by the composer */
const tKey = t => TYPE_OF[t.role] === 'drums' ? 'drums' : t.id;
function typeOpts(t) { const F = TYPES[TYPE_OF[t.role]], k = tKey(t), pin = song.meta.pin?.[k], u = song.meta.used?.[k]; return `<option value="">${pin || !u ? 'Surprise me' : 'Auto: ' + (u[0] === u[1] ? F[u[0]] : F[u[0]] + ' / ' + F[u[1]])}</option>` + Object.entries(F).map(([k, n]) => `<option value="${k}"${pin === k ? ' selected' : ''}>${n}</option>`).join(''); }
const sndOpts = t => (t.kind === 'synth' ? Object.entries(PRESETS).map(([g, o]) => `<optgroup label="${g}">${Object.keys(o).map(n => `<option${n === t.sound ? ' selected' : ''}>${n}</option>`).join('')}</optgroup>`) : Object.keys(DRUMS).map(n => `<option${n === t.sound ? ' selected' : ''}>${n}</option>`)).join('');
function setType(t, ty) { const k = tKey(t), pin = song.meta.pin ||= {}; if (t.lock) { toast('That part is set to keep'); return all(); } snap(); if (ty) pin[k] = ty; else delete pin[k]; const n = undo.length; reroll(k === 'drums' ? song.tracks.filter(x => TYPE_OF[x.role] === 'drums') : [t], true); undo.length = Math.min(undo.length, n); }
const PARTS = [['lead', 'Melody'], ['chords', 'Chords'], ['bass', 'Bass'], ['arp', 'Arp'], ['pad', 'Pad'], ['drums', 'Drums']];
function drawParts() { $('#rrow').innerHTML = PARTS.map(([r, n]) => { const t = song.tracks.find(x => r === 'drums' ? TYPE_OF[x.role] === 'drums' : x.role === r); return t ? `<div class="pt" style="--c:${t.color}"><button data-r="${r}" title="Write a new ${n.toLowerCase()} part">${n}${DICE}</button><select data-ty="${t.id}" aria-label="How the ${n.toLowerCase()} plays">${typeOpts(t)}</select>${r === 'drums' ? '<button data-r="kit">New kit</button>' : `<select data-sn="${t.id}" aria-label="${n} sound">${sndOpts(t)}</select>`}</div>` : ''; }).join('') + `<button data-r="sounds" class="pt ns">All new sounds${DICE}</button>`; }
$('#rrow').onchange = e => { const { ty, sn } = e.target.dataset; if (ty) setType(T(ty), e.target.value); else if (sn) { const t = T(sn); snap(); applySounds(song, t, e.target.value); touch(); drawEdit(); if (!playing) hear(t, t.role === 'bass' ? 40 : 67); } };
$('#rollTy').onchange = e => setType(T(sel), e.target.value);

const hear = (t, m, l = .3, v = .8) => { boot(); rig.note(t, ctx.currentTime, m, l, v); };

/* ---------- knobs and faders ---------- */
function ctl(o) { // {cls,label,min,max,get,set,def,fmt,c}
  const k = el('div', o.cls || 'kn', '<i></i>' + (o.cls === 'fd' ? '<u></u>' : `<span>${o.label}</span>`)), sp = k.querySelector('span'), fmt = o.fmt || (v => Math.round((v - o.min) / (o.max - o.min) * 100) + '%');
  k.tabIndex = 0; k.setAttribute('role', 'slider'); k.setAttribute('aria-label', o.aria || o.label); k.title = (o.aria || o.label) + ': drag up or down, double-click to reset'; if (o.c) k.style.setProperty('--c', o.c);
  const show = () => { const v = o.get(); k.style.setProperty('--v', (v - o.min) / (o.max - o.min)); k.setAttribute('aria-valuenow', +v.toFixed(3)); k.setAttribute('aria-valuetext', fmt(v)); };
  const put = v => { v = clamp(v, o.min, o.max); if (o.int) v = Math.round(v); o.set(v); show(); if (sp && k.classList.contains('drag')) sp.textContent = fmt(v); touch(); };
  let y0, v0; k.onpointerdown = e => { if (e.button) return; snap(); k.setPointerCapture(e.pointerId); y0 = e.clientY; v0 = o.get(); k.classList.add('drag'); if (sp) sp.textContent = fmt(v0); };
  k.onpointermove = e => { if (y0 != null) put(v0 + (y0 - e.clientY) / (o.cls === 'fd' ? 130 : 160) * (e.shiftKey ? .2 : 1) * (o.max - o.min)); };
  k.onpointerup = k.onpointercancel = () => { y0 = null; k.classList.remove('drag'); if (sp) sp.textContent = o.label; o.done && o.done(); };
  k.ondblclick = () => { snap(); put(o.def); o.done && o.done(); };
  k.onkeydown = e => { const d = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); snap(); put(o.get() + d * (o.int ? 1 : (o.max - o.min) / 25)); o.done && o.done(); } };
  show(); return k;
}
const pct = (label, ob, key, def, c, extra) => ctl({ label, min: 0, max: 1, get: () => ob[key], set: v => ob[key] = v, def, c, ...extra });
const panK = (t, x) => ctl({ label: 'Pan', aria: t.name + ' pan', min: -1, max: 1, def: 0, c: t.color, get: () => t.pan, set: v => t.pan = Math.abs(v) < .04 ? 0 : v, fmt: v => v ? Math.abs(Math.round(v * 100)) + (v < 0 ? ' L' : ' R') : 'Centre', ...x });

/* ---------- small note previews ---------- */
function sketch(c, list, x, y, w, h, drum) {
  if (!list.length) return; let lo = 200, hi = 0; for (const n of list) { lo = Math.min(lo, n[1]); hi = Math.max(hi, n[1]); } const r = Math.max(8, hi - lo);
  for (const n of list) c.fillRect(x + n[0] / PAT * w, drum ? y + h * (1 - n[3]) * .6 : y + (hi - n[1] + (r - hi + lo) / 2) / r * (h - 2.5), Math.max(1.3, (drum ? .45 : n[2] * .85) / PAT * w), drum ? h - h * (1 - n[3]) * .6 : 2.5);
}
function fit(cv, w, h) { const d = Math.min(2, devicePixelRatio || 1); cv.width = Math.round(w * d); cv.height = Math.round(h * d); cv.style.width = w + 'px'; cv.style.height = h + 'px'; const c = cv.getContext('2d'); c.setTransform(d, 0, 0, d, 0, 0); return c; }

/* ---------- playlist ---------- */
const RH = 26; let CW = 90, born = 0;
function drawList() {
  const n = slotCount(song), box = $('#plScroll').clientWidth; CW = Math.max(68, Math.floor(box / n)); const W = CW * n, H = RH * (song.tracks.length + 1), c = fit($('#plC'), W, H), age = performance.now() - born;
  c.font = '600 14px "Barlow Semi Condensed",sans-serif'; c.textBaseline = 'middle';
  for (let s = 0; s < n; s++) { c.fillStyle = s % 2 ? '#2b3135' : '#30373b'; c.fillRect(s * CW, 0, CW, RH); c.fillStyle = '#1f2426'; if (s % 2) c.fillRect(s * CW, RH, CW, H); c.fillStyle = '#eef2f1'; c.fillText(song.arr.sec[s], s * CW + 8, RH / 2 + 1, CW - 26); c.fillStyle = '#7f8b8e'; c.fillText(s * 4 + 1, s * CW + CW - 20, RH / 2 + 1); }
  song.tracks.forEach((t, i) => { const y = RH * (i + 1); c.fillStyle = '#ffffff0c'; c.fillRect(0, y + RH - 1, W, 1);
    for (let s = 0; s < n; s++) { const p = song.arr.cells[t.id]?.[s] ?? -1; if (p < 0 || !song.pats[p]) continue;
      let k = 1; if (age < 900 && !calm) { const q = clamp((age - s * 32 - i * 14) / 260, 0, 1); k = q === 1 ? 1 : 1 - (1 - q) ** 3; if (!q) continue; }
      c.save(); c.globalAlpha = k * (t.mute ? .3 : 1); c.translate(0, (1 - k) * -26); c.fillStyle = t.color; c.beginPath(); c.roundRect(s * CW + 1.5, y + 1.5, CW - 3, RH - 4, 4); c.fill(); c.fillStyle = '#0000001f'; c.fillRect(s * CW + 1.5, y + 3, 15, RH - 7); c.fillStyle = '#14181a'; c.font = '700 13px "Barlow Semi Condensed",sans-serif'; c.fillText(p + 1, s * CW + 6, y + RH / 2); c.fillStyle = '#14181acc'; c.beginPath(); c.rect(s * CW, y, CW - 3, RH); c.clip(); sketch(c, song.pats[p].n[t.id] || [], s * CW + 20, y + 5, CW - 26, RH - 11, t.kind === 'drum'); c.restore(); } });
  if (age < 900 && !calm) requestAnimationFrame(drawList);
}
{ const cv = $('#plC'); let paint = null; const at = e => { const r = cv.getBoundingClientRect(); return [Math.floor((e.clientX - r.left) / CW), Math.floor((e.clientY - r.top) / RH) - 1]; };
  const dab = ([s, i]) => { const t = song.tracks[i]; if (!t || s < 0 || s >= slotCount(song)) return; const a = song.arr.cells[t.id]; if (a[s] !== paint) { a[s] = paint; drawList(); save(); } };
  let tap = null;
  cv.onpointerdown = e => { const p = at(e); if (e.pointerType === 'touch') { tap = p; return; } if (p[1] < 0) return seek(clamp(p[0], 0, slotCount(song) - 1)); const t = song.tracks[p[1]]; if (!t) return; snap(); paint = e.button === 2 || song.arr.cells[t.id][p[0]] === cur ? -1 : cur; cv.setPointerCapture(e.pointerId); dab(p); };
  cv.onpointermove = e => { if (paint != null) dab(at(e)); }; cv.onpointercancel = () => { paint = tap = null; };
  cv.onpointerup = e => { if (tap) { const p = at(e); if (p + '' === tap + '') { if (p[1] < 0) seek(p[0]); else { snap(); paint = song.arr.cells[song.tracks[p[1]].id][p[0]] === cur ? -1 : cur; dab(p); } } } paint = tap = null; };
  cv.oncontextmenu = e => e.preventDefault();
  cv.ondblclick = e => { const [s, i] = at(e); if (i < 0) { const pi = song.tracks.map(t => song.arr.cells[t.id][s]).find(x => x >= 0); if (pi != null) setPat(pi); } }; }
function drawNames() {
  $('#plNames').replaceChildren(...song.tracks.map(t => { const d = el('div', 'pn' + (t.mute ? ' muted' : ''), `<button class="nm${t.id === sel ? ' sel' : ''}">${esc(t.name)}</button><button class="m${t.mute ? ' on' : ''}" title="Mute">M</button><button class="s${t.solo ? ' on' : ''}" title="Solo: hear only this">S</button><button class="l${t.lock ? ' on' : ''}" title="Keep this part when you make a new song">K</button>`); d.style.setProperty('--c', t.color); const [a, m, s, l] = d.children; a.onclick = () => pickT(t.id); m.onclick = () => flip(t, 'mute'); s.onclick = () => flip(t, 'solo'); l.onclick = () => { flip(t, 'lock'); toast(t.lock ? t.name + ' will be kept in the next song' : t.name + ' is no longer kept'); }; return d; }));
  $('#pats').innerHTML = song.pats.map((p, i) => `<button data-i="${i}" class="${i === cur ? 'on' : ''}" style="--c:${patCol(i)}">${i + 1} ${esc(p.name)}</button>`).join('');
  $('#patSel').innerHTML = song.pats.map((p, i) => `<option value="${i}"${i === cur ? ' selected' : ''}>${i + 1} ${esc(p.name)}</option>`).join('');
}
const flip = (t, k) => { snap(); t[k] = !t[k]; touch(); drawNames(); drawList(); drawEdit(); };
const pickT = id => { sel = id; drawNames(); drawEdit(); };
const setPat = i => { cur = i; drawNames(); drawEdit(); };
$('#pats').onclick = e => { const b = e.target.closest('button'); if (b) setPat(+b.dataset.i); };
$('#patSel').onchange = e => setPat(+e.target.value);
$('#addSlot').onclick = () => { if (slotCount(song) >= 40) return toast('40 sections is the limit'); snap(); song.arr.sec.push(song.pats[cur].name); song.tracks.forEach(t => song.arr.cells[t.id].push(notes(t.id).length ? cur : -1)); drawList(); save(); $('#plScroll').scrollLeft = 1e5; };
$('#cutSlot').onclick = () => { if (slotCount(song) < 2) return; snap(); song.arr.sec.pop(); song.tracks.forEach(t => song.arr.cells[t.id].pop()); if (slot >= slotCount(song)) seek(0); drawList(); save(); };
$('#dupPat').onclick = () => { snap(); const p = structuredClone(song.pats[cur]); p.name = (p.name.replace(/ copy.*/, '') + ' copy').slice(0, 24); song.pats.push(p); setPat(song.pats.length - 1); save(); toast('Copied. Paint it into the playlist to use it'); };

/* ---------- channel rack ---------- */
let stepEls = {}, nameEls = {};
function drawRack() {
  $('#bars').innerHTML = [0, 1, 2, 3].map(i => `<button data-i="${i}" class="${i === bar ? 'on' : ''}">Bar ${i + 1}</button>`).join(''); stepEls = {}; nameEls = {};
  $('#rows').replaceChildren(...song.tracks.map(t => { const d = el('div', 'rw'); d.style.setProperty('--c', t.color);
    const led = el('button', 'led' + (t.mute ? ' off' : '')); led.title = 'Mute ' + t.name; led.setAttribute('aria-label', led.title); led.onclick = () => flip(t, 'mute');
    const nm = nameEls[t.id] = el('button', 'nm' + (t.id === sel ? ' sel' : ''), esc(t.name)); nm.title = 'Open its sound'; nm.onclick = () => { pickT(t.id); show('sound'); hear(t, t.role === 'bass' ? 40 : 67); };
    const vol = pct('Volume', t, 'vol', .7, t.color, { cls: 'kn sm', aria: t.name + ' volume' }), pan = panK(t, { cls: 'kn sm' });
    let mid; if (t.kind === 'drum') { mid = el('div', 'st'); const L = notes(t.id); for (let i = 0; i < 16; i++) { const b = el('button'), n = L.find(x => Math.floor(x[0]) === bar * 16 + i); if (n) b.className = 'a' + (n[3] < .5 ? ' g' : ''); b.dataset.i = i; b.setAttribute('aria-label', `${t.name} step ${i + 1}`); b.setAttribute('aria-pressed', !!n); mid.append(b); } stepEls[t.id] = [...mid.children]; mid.dataset.id = t.id; }
    else { mid = el('button', 'mini', '<canvas></canvas><div class="rh"></div>'); mid.title = 'Open in piano roll'; mid.onclick = () => { sel = t.id; drawNames(); show('roll'); }; requestAnimationFrame(() => { const w = mid.clientWidth; if (!w) return; const c = fit(mid.firstChild, w, 38); c.fillStyle = '#ffffff12'; for (let i = 1; i < 4; i++) c.fillRect(i * w / 4, 0, 1, 38); c.fillStyle = t.color; sketch(c, notes(t.id), 0, 4, w, 30); }); }
    const dc = el('button', 'dice', DICE); dc.title = 'New ' + t.name.toLowerCase(); dc.setAttribute('aria-label', dc.title); dc.onclick = () => reroll([t]);
    d.append(led, nm, vol, pan, mid, dc); return d; }));
}
{ const R = $('#rows'); let on = null, soft = false, id = null, seen; const put = b => { const i = +b.dataset.i; if (seen.has(i)) return; seen.add(i); const L = notes(id), bs = $('#allBars').checked ? [0, 1, 2, 3] : [bar];
    bs.forEach(k => { const s = k * 16 + i; for (let q = L.length; q--;) if (Math.floor(L[q][0]) === s) L.splice(q, 1); if (on) L.push([s, 60, T(id).p.ty === 'riser' ? 16 : 1, soft ? .35 : .9]); }); b.className = on ? 'a' + (soft ? ' g' : '') : ''; b.setAttribute('aria-pressed', on); drawListSoon(); save(); };
  R.addEventListener('pointerdown', e => { const b = e.target.closest('.st button'); if (!b) return; e.preventDefault(); snap(); id = b.parentNode.dataset.id; soft = e.button === 2; seen = new Set(); on = !b.classList.contains('a') || (soft && !b.classList.contains('g')); put(b); if (on && !playing) hear(T(id), 60, .5, soft ? .35 : .9); });
  addEventListener('pointermove', e => { if (on == null) return; const b = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('.st button'); if (b && b.parentNode.dataset.id === id) put(b); });
  addEventListener('pointerup', () => on = null); addEventListener('pointercancel', () => on = null); R.addEventListener('contextmenu', e => { if (e.target.closest('.st')) e.preventDefault(); });
  R.addEventListener('keydown', e => { const b = e.target.closest('.st button'); if (b && (e.key === 'Enter')) { e.preventDefault(); snap(); id = b.parentNode.dataset.id; soft = false; seen = new Set(); on = !b.classList.contains('a'); put(b); on = null; } }); }
let dl; const drawListSoon = () => { clearTimeout(dl); dl = setTimeout(drawList, 60); };
$('#bars').onclick = e => { const b = e.target.closest('button'); if (b) { bar = +b.dataset.i; follow = false; drawRack(); } };
function add(kind) { snap(); const n = song.tracks.length; if (n >= 20) return toast('20 parts is the limit'); const id = 't' + Date.now().toString(36), t = { id, role: kind === 'drum' ? 'perc' : 'lead', name: kind === 'drum' ? 'Drum ' + (n - 10) : 'Synth ' + (n - 10), color: PC[n % PC.length], kind, vol: .7, pan: 0, rev: .15, dly: 0, cut: 1, mute: false, solo: false, lock: false }; applySounds(song, t, kind === 'drum' ? 'Cowbell' : 'Synth pluck'); song.tracks.push(t); song.pats.forEach(p => p.n[id] = []); song.arr.cells[id] = song.arr.sec.map((_, s) => song.tracks.map(x => song.arr.cells[x.id]?.[s] ?? -1).find(x => x >= 0) ?? -1); sel = id; touch(); all(); toast('Added. Write notes, or press its dice'); }
$('#addSyn').onclick = () => add('synth'); $('#addDrm').onclick = () => add('drum');

/* ---------- piano roll ---------- */
const NH = 15, TOP = 96, LOW = 24, VH = 64; let SW = 22, lastLen = 2, marks = new Set();
const rollH = (TOP - LOW + 1) * NH, yOf = m => (TOP - m) * NH;
function drawRoll(center) {
  if (tab !== 'roll') return; let t = T(sel); if (t.kind === 'drum') { t = song.tracks.find(x => x.role === 'lead') || song.tracks.find(x => x.kind === 'synth'); sel = t.id; drawNames(); }
  $('#rollT').innerHTML = song.tracks.filter(x => x.kind === 'synth').map(x => `<option value="${x.id}"${x.id === sel ? ' selected' : ''}>${esc(x.name)}</option>`).join('');
  $('#rollTy').innerHTML = TYPE_OF[t.role] ? typeOpts(t) : ''; $('#rollTy').parentNode.hidden = !TYPE_OF[t.role];
  const P = song.pats[cur]; $('#chords').innerHTML = P.prog ? P.prog.map((d, b) => `<label>Bar ${b + 1}<select data-b="${b}" id="ch${b}" aria-label="Chord in bar ${b + 1}">${[0, 1, 2, 3, 4, 5, 6].map(k => `<option value="${k}"${k === mod(d, 7) ? ' selected' : ''}>${chordName(song, k)}</option>`).join('')}</select></label>`).join('') : '';
  const box = $('#rollScroll'); SW = Math.max(18, Math.floor((box.clientWidth - 2) / PAT)); const W = SW * PAT, H = rollH + VH, c = fit($('#rollC'), W, H), L = notes(sel);
  for (let m = TOP; m >= LOW; m--) { const y = yOf(m); c.fillStyle = mod(m - song.key, 12) === 0 ? '#333c40' : inScale(song, m) ? '#283033' : '#1c2123'; c.fillRect(0, y, W, NH - 1); }
  for (let s = 0; s <= PAT; s++) { c.fillStyle = s % 16 === 0 ? '#ffffff55' : s % 4 === 0 ? '#ffffff22' : '#ffffff0b'; c.fillRect(s * SW, 0, 1, H); }
  c.fillStyle = '#ffffff1f'; song.tracks.forEach(o => { if (o.kind === 'synth' && o.id !== sel && !o.mute) (P.n[o.id] || []).forEach(n => c.fillRect(n[0] * SW + 1, yOf(n[1]) + 4, n[2] * SW - 2, NH - 9)); });
  c.fillStyle = '#15191b'; c.fillRect(0, rollH, W, VH); c.fillStyle = '#ffffff22'; c.fillRect(0, rollH, W, 1);
  c.font = '600 12px "Barlow Semi Condensed",sans-serif'; c.textBaseline = 'middle';
  L.forEach(n => { const x = n[0] * SW, w = Math.max(5, n[2] * SW - 1), y = yOf(n[1]), on = marks.has(n); c.globalAlpha = .5 + n[3] * .5; c.fillStyle = on ? '#fff' : t.color; c.beginPath(); c.roundRect(x + 1, y, w - 1, NH - 1, 3); c.fill(); c.globalAlpha = 1; c.fillStyle = '#0005'; c.fillRect(x + w - 4, y + 3, 2, NH - 7); if (w > 26) { c.fillStyle = '#14181a'; c.fillText(KEYS[mod(n[1], 12)], x + 5, y + NH / 2); } c.fillStyle = on ? '#fff' : t.color; c.fillRect(x + 1, H - n[3] * (VH - 6), Math.max(4, SW * .35), n[3] * (VH - 6)); });
  if (lasso) { c.strokeStyle = '#fff'; c.strokeRect(...lasso); }
  if (center) { const a = L.length ? L.reduce((q, n) => q + n[1], 0) / L.length : 66; box.scrollTop = yOf(a) - 160; } drawKeys();
}
function drawKeys() { const h = $('#rollBox').clientHeight, c = fit($('#keysC'), 46, h), st = $('#rollScroll').scrollTop; c.fillStyle = '#dfe5e4'; c.fillRect(0, 0, 46, h); c.font = '600 12px "Barlow Semi Condensed",sans-serif'; c.textBaseline = 'middle';
  for (let m = TOP; m >= LOW; m--) { const y = yOf(m) - st; if (y < -NH || y > h) continue; const b = [1, 3, 6, 8, 10].includes(m % 12); c.fillStyle = b ? '#2a3033' : '#eef2f1'; c.fillRect(0, y, b ? 30 : 46, NH - 1); if (m % 12 === 0) { c.fillStyle = '#444'; c.fillText('C' + (m / 12 - 1), 25, y + NH / 2); } }
  const y = rollH - st; if (y < h) { c.fillStyle = '#15191b'; c.fillRect(0, y, 46, h); c.fillStyle = '#a9b4b6'; c.fillText('Force', 8, y + 14); } }
let lasso = null;
{ const cv = $('#rollC'), box = $('#rollScroll'); let g = null; box.onscroll = drawKeys;
  const at = e => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }, find = p => { const m = TOP - Math.floor(p.y / NH), L = notes(sel); for (let i = L.length; i--;) { const n = L[i]; if (n[1] === m && p.x >= n[0] * SW && p.x <= (n[0] + Math.max(n[2], .3)) * SW) return n; } };
  const fitKey = m => { if (!$('#snap').checked) return m; for (const d of [0, -1, 1]) if (inScale(song, m + d)) return m + d; return m; }, kill = n => { const L = notes(sel), i = L.indexOf(n); if (i >= 0) { L.splice(i, 1); marks.delete(n); } }, done = () => { drawRoll(); drawListSoon(); save(); };
  const force = p => { const s = p.x / SW, v = clamp((rollH + VH - p.y) / (VH - 6), .08, 1); notes(sel).forEach(n => { if (Math.abs(n[0] + .15 - s) < .6) n[3] = v; }); done(); };
  cv.onpointerdown = e => { if (tool === 'pan' && e.pointerType !== 'mouse') return; const p = at(e), hit = find(p), t = T(sel); cv.setPointerCapture(e.pointerId); snap();
    if (p.y > rollH) { g = { k: 'v' }; return force(p); }
    if (e.button === 2 || tool === 'del') { g = { k: 'e' }; if (hit) { kill(hit); done(); } return; }
    if (tool === 'sel' && !hit) { marks.clear(); g = { k: 'l', p }; return; }
    if (hit) { if (!marks.has(hit)) { marks.clear(); if (tool === 'sel') marks.add(hit); } const S = marks.size ? [...marks] : [hit]; const edge = p.x > (hit[0] + hit[2]) * SW - Math.min(9, hit[2] * SW * .35); g = { k: edge ? 'r' : 'm', p, hit, S, o: S.map(n => [...n]) }; lastLen = hit[2]; hear(t, hit[1], .25, hit[3]); }
    else { marks.clear(); const s = Math.floor(p.x / SW), m = fitKey(TOP - Math.floor(p.y / NH)), n = [s, m, Math.min(Math.max(1, Math.round(lastLen)), PAT - s), .85]; notes(sel).push(n); g = { k: 'm', p, hit: n, S: [n], o: [[...n]] }; hear(t, m, .25); }
    done(); };
  cv.onpointermove = e => { const p = at(e); if (!g) { if (e.pointerType === 'mouse') { const h = find(p); cv.style.cursor = p.y > rollH ? 'ns-resize' : !h ? 'crosshair' : tool === 'del' ? 'not-allowed' : p.x > (h[0] + h[2]) * SW - Math.min(9, h[2] * SW * .35) ? 'ew-resize' : 'grab'; } return; }
    if (g.k === 'v') return force(p); if (g.k === 'e') { const h = find(p); if (h) { kill(h); done(); } return; }
    if (g.k === 'l') { lasso = [Math.min(p.x, g.p.x), Math.min(p.y, g.p.y), Math.abs(p.x - g.p.x), Math.abs(p.y - g.p.y)]; const [x, y, w, h] = lasso; marks = new Set(notes(sel).filter(n => (n[0] + n[2]) * SW > x && n[0] * SW < x + w && yOf(n[1]) + NH > y && yOf(n[1]) < y + h)); return drawRoll(); }
    const ds = Math.round((p.x - g.p.x) / SW), dm = -Math.round((p.y - g.p.y) / NH), was = g.hit[1];
    g.S.forEach((n, i) => { const o = g.o[i]; if (g.k === 'r') { n[2] = clamp(o[2] + ds, 1, PAT - n[0]); lastLen = n[2]; } else { n[0] = clamp(o[0] + ds, 0, PAT - 1); n[1] = clamp(dm ? fitKey(o[1] + dm) : o[1], LOW, TOP); } });
    if (g.hit[1] !== was) hear(T(sel), g.hit[1], .2); drawRoll(); };
  cv.onpointerup = cv.onpointercancel = () => { if (!g) return; g = null; lasso = null; done(); }; cv.oncontextmenu = e => e.preventDefault();
  const kc = $('#keysC'); let kn; const km = e => TOP - Math.floor((e.clientY - kc.getBoundingClientRect().top + box.scrollTop) / NH); kc.onpointerdown = e => { kc.setPointerCapture(e.pointerId); press(kn = km(e)); }; kc.onpointermove = e => { if (kn != null && km(e) !== kn) { lift(kn); press(kn = km(e)); } }; kc.onpointerup = kc.onpointercancel = () => { lift(kn); kn = null; };
  const setTool = k => { tool = k; document.querySelectorAll('#tool button').forEach(b => b.classList.toggle('on', b.dataset.k === k)); cv.style.touchAction = k === 'pan' ? 'auto' : 'none'; }; $('#tool').onclick = e => e.target.dataset.k && setTool(e.target.dataset.k); setTool('draw');
  $('#rollT').onchange = e => { marks.clear(); sel = e.target.value; drawNames(); drawRoll(true); };
  $('#chords').onchange = e => { snap(); changeChord(song, song.pats[cur], +e.target.dataset.b, +e.target.value); done(); };
  const shift = d => { const S = marks.size ? [...marks] : notes(sel); if (S.some(n => n[1] + d > TOP || n[1] + d < LOW)) return toast('That goes off the end of the keyboard'); snap(); S.forEach(n => n[1] += d); drawRoll(true); drawListSoon(); save(); }; $('#oUp').onclick = () => shift(12); $('#oDn').onclick = () => shift(-12);
  $('#rClr').onclick = () => { snap(); song.pats[cur].n[sel] = []; marks.clear(); done(); }; $('#rDice').onclick = () => reroll([T(sel)]);
  addEventListener('keydown', e => { if ((e.key === 'Delete' || e.key === 'Backspace') && marks.size && tab === 'roll' && !typing(e)) { e.preventDefault(); snap(); [...marks].forEach(kill); done(); } }); }

/* ---------- mixer ---------- */
let meters = [];
function drawMix() {
  meters = []; const strip = (name, c, fader, knobs, btns, t) => { const d = el('div', 'ms', `<b>${esc(name)}</b>`); d.style.setProperty('--c', c); const k = el('div', 'k2'); k.append(...knobs); d.append(k, fader); if (btns) d.append(btns); if (t) d.firstChild.onclick = () => { pickT(t.id); show('sound'); }; return d; };
  $('#strips').replaceChildren(...song.tracks.map(t => { const f = pct('Volume', t, 'vol', .7, t.color, { cls: 'fd', aria: t.name + ' volume' }); meters.push([t.id, f]); const b = el('div', 'ms2', `<button class="m${t.mute ? ' on' : ''}">M</button><button class="s${t.solo ? ' on' : ''}">S</button>`); b.children[0].onclick = () => flip(t, 'mute'); b.children[1].onclick = () => flip(t, 'solo');
    return strip(t.name, t.color, f, [panK(t), pct('Filter', t, 'cut', 1, t.color), pct('Reverb', t, 'rev', 0, t.color), pct('Echo', t, 'dly', 0, t.color)], b, t); }),
    ...(song.vox.clips.length ? [(() => { const t = song.vox.tr, f = pct('Volume', t, 'vol', .86, t.color, { cls: 'fd', aria: 'Voice volume' }); meters.push(['vox', f]); const b = el('div', 'ms2', `<button class="m${t.mute ? ' on' : ''}">M</button><button class="s${t.solo ? ' on' : ''}">S</button>`); ['mute', 'solo'].forEach((k, i) => b.children[i].onclick = () => { snap(); t[k] = !t[k]; touch(); drawMix(); }); return strip('Voice', t.color, f, [panK(t), pct('Filter', t, 'cut', 1, t.color), pct('Reverb', t, 'rev', .24, t.color), pct('Echo', t, 'dly', .12, t.color)], b); })()] : []),
    (() => { const f = pct('Volume', song.master, 'vol', .82, '#fff', { cls: 'fd', aria: 'Master volume' }); meters.push([null, f]); return strip('Master', '#eef2f1', f, [pct('Pump', song.master, 'pump', 0, '#fff', { aria: 'Pump: the kick ducks everything else' }), pct('Vinyl', song.master, 'crackle', 0, '#fff')]); })());
}

/* ---------- sound designer ---------- */
const WAVES = { sine: 'M2 10Q7-4 13 10T24 10', triangle: 'M2 10 7 3 18 17 24 10', sawtooth: 'M2 16 12 4V16L23 4V16', square: 'M2 16V4H12V16H23V4', pulse: 'M2 16V4H7V16H18V4H23V16' };
function drawSound() {
  const t = T(sel), p = t.p, box = $('#snd'); box.style.setProperty('--c', t.color); const D = soundOf(t.sound), S = t.kind === 'synth';
  const opts = sndOpts(t);
  box.innerHTML = `<div class="srow"><label class="f">Part<select id="sT">${song.tracks.map(x => `<option value="${x.id}"${x === t ? ' selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label><label class="f">Sound<select id="sP">${opts}</select></label><label class="f">Name<input id="sN" maxlength="16" value="${esc(t.name)}"></label><button id="sR" class="ic">Surprise me</button><button id="sD" class="ic">Delete part</button></div><div class="srow" id="sG" style="align-items:stretch"></div>${S ? '<svg id="env" viewBox="0 0 600 110" preserveAspectRatio="none" aria-hidden="true"></svg>' : ''}<div id="kb"></div>`;
  const G = $('#sG'), grp = (h, ks) => { const g = el('div', 'gr', `<h3>${h}</h3>`), r = el('div', 'knobs'); r.append(...ks); g.append(r); G.append(g); return g; }, test = () => { drawEnv(); if (!playing) hear(t, t.role === 'bass' ? 40 : 67, .35); };
  const K = (label, k, min = 0, max = 1, x = {}) => ctl({ label, min, max, def: D[k], c: t.color, get: () => p[k], set: v => { p[k] = v; drawEnv(); }, done: test, ...x });
  const waves = (k, h) => { const g = el('div', 'gr', `<h3>${h}</h3><div class="wv">${Object.entries(WAVES).map(([w, d]) => `<button data-w="${w}" title="${w}" aria-label="${w}" class="${p[k] === w ? 'on' : ''}"><svg viewBox="0 0 25 20"><path d="${d}"/></svg></button>`).join('')}</div>`); g.onclick = e => { const b = e.target.closest('button'); if (b) { snap(); p[k] = b.dataset.w; touch(); drawSound(); if (!playing) hear(t, t.role === 'bass' ? 40 : 67, .35); } }; return g; };
  const sec = { fmt: v => v < 1 ? Math.round(v * 1000) + ' ms' : v.toFixed(1) + ' s' };
  if (S) { G.append(waves('o1', 'Main wave'), waves('o2', 'Second wave')); grp('Blend', [K('Amount', 'mx'), K('Pitch', 'st', -24, 24, { int: 1, fmt: v => (v > 0 ? '+' : '') + v })]); grp('Fatness', [K('Voices', 'uni', 1, 5, { int: 1, fmt: v => v }), K('Detune', 'det', 0, 40)]);
    grp('Filter', [K('Bright', 'cut', .1, 1), K('Squelch', 'res', .5, 14), K('Pluck', 'env'), K('Speed', 'fd', .03, 1.5, sec)]); grp('Shape', [K('Attack', 'a', .002, 1.5, sec), K('Decay', 'd', .03, 2.5, sec), K('Hold', 's'), K('Release', 'r', .02, 2.5, sec)]); grp('Extras', [K('Metal', 'fm', 0, 2), K('Ratio', 'fr', .5, 8, { fmt: v => v.toFixed(1) }), K('Wobble', 'vib'), K('Breath', 'nz', 0, .3), K('Punch', 'pd'), K('Drive', 'drv')]); }
  else grp('Shape', [K('Pitch', 'tune', -12, 12, { int: 1, fmt: v => (v > 0 ? '+' : '') + v }), K('Length', 'dec'), K('Tone', 'tone'), K('Drive', 'drv')]);
  grp('Mix', [pct('Volume', t, 'vol', .7, t.color), panK(t), pct('Reverb', t, 'rev', 0, t.color), pct('Echo', t, 'dly', 0, t.color)]);
  function drawEnv() { const s = $('#env'); if (!s) return; const X = v => Math.sqrt(v / 2.5) * 145, a = X(p.a) + 4, d = a + X(p.d), h = d + 130, y = 100 - p.s * 88; s.innerHTML = `<path d="M4 100L${a} 12Q${a + (d - a) * .3} ${y} ${d} ${y}L${h} ${y}Q${h + X(p.r) * .3} 100 ${h + X(p.r)} 100Z" fill="${t.color}" fill-opacity=".28" stroke="${t.color}" stroke-width="3" vector-effect="non-scaling-stroke"/>`; } drawEnv();
  $('#sT').onchange = e => pickT(e.target.value); $('#sP').onchange = e => { snap(); applySounds(song, t, e.target.value); touch(); drawSound(); test(); }; $('#sN').onchange = e => { snap(); t.name = e.target.value.trim() || t.name; save(); drawNames(); };
  $('#sR').onclick = () => { snap(); shake(t); touch(); drawSound(); test(); };
  $('#sD').onclick = () => { if (song.tracks.length < 2) return; snap(); song.tracks = song.tracks.filter(x => x !== t); delete song.arr.cells[t.id]; song.pats.forEach(q => delete q.n[t.id]); toast(t.name + ' deleted. Undo brings it back'); fresh(); touch(); };
  const base = t.role === 'bass' ? 36 : 60, lab = 'ZSXDCVGBHNJMQ2W3ER5T6Y7UI', wh = [], bk = []; for (let i = 0; i <= 24; i++) (([1, 3, 6, 8, 10].includes(i % 12)) ? bk : wh).push(i); const kb = $('#kb'); kb.innerHTML = wh.map(i => `<b data-n="${base + i}">${lab[i] || ''}</b>`).join('') + bk.map(i => `<b class="bk" data-n="${base + i}" style="left:${wh.filter(w => w < i).length / wh.length * 100}%">${lab[i] || ''}</b>`).join('');
  let k = null; const hit = e => +document.elementFromPoint(e.clientX, e.clientY)?.dataset?.n || null; kb.onpointerdown = e => { e.preventDefault(); kb.setPointerCapture(e.pointerId); k = hit(e); if (k) press(k); }; kb.onpointermove = e => { if (k == null) return; const n = hit(e); if (n && n !== k) { lift(k); press(k = n); } }; kb.onpointerup = kb.onpointercancel = () => { if (k) lift(k); k = null; };
}
const FAM = { bass: ['Bass'], chords: ['Keys', 'Pads', 'Plucks'], arp: ['Plucks', 'Mallets'], lead: ['Leads', 'Mallets', 'Plucks', 'Leads', '16-bit samples', 'Genesis FM', '8-bit chips'], pad: ['Pads'], kick: ['Punch kick', 'Soft kick', 'Deep kick', 'Hard kick'], snare: ['Snare', 'Lo-fi snare', 'Big snare', 'Clap', 'Rimshot', 'Snap', 'Trash snare'], hat: ['Closed hat', 'Soft hat', 'Shaker', 'Tambourine'], perc: ['Shaker', 'Tom', 'Cowbell', 'Rimshot', 'Open hat', 'Bongo', 'Woodblock', 'Tambourine', 'Zap'] };
function shake(t) { const f = FAM[t.role], S = STYLES[song.meta.style]; if (!f) return; const own = S.game && (S.kit[t.role] || (ALT[song.meta.style][t.role] || []).concat(S.snd[4 + ['bass', 'chords', 'arp', 'lead', 'pad'].indexOf(t.role)] || [])); let n, g = 0; do { n = own?.length > 1 ? pick(Math.random, own) : t.kind === 'drum' ? pick(Math.random, f) : pick(Math.random, Object.keys(PRESETS[pick(Math.random, f)])); } while (n === t.sound && g++ < 20); applySounds(song, t, n); }

/* ---------- tabs and redraw ---------- */
const drawEdit = () => ({ rack: drawRack, roll: () => drawRoll(), mix: drawMix, sound: drawSound })[tab]();
function show(t) { tab = t; document.querySelectorAll('#tabs button').forEach(b => { b.classList.toggle('on', b.dataset.t === t); b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', b.dataset.t === t); }); document.querySelectorAll('.pane').forEach(p => p.classList.toggle('on', p.id === t)); t === 'roll' ? drawRoll(true) : drawEdit(); }
$('#tabs').onclick = e => e.target.dataset.t && show(e.target.dataset.t);
function drawTop() {
  $('#name').value = song.name; $('#bpm').value = song.bpm; $('#key').value = song.key; $('#scale').value = song.scale; $('#mood').value = song.meta.mood; $('#form').value = song.meta.form; $('#energy').value = song.meta.energy; document.body.style.setProperty('--beat', 60 / song.bpm + 's');
  document.querySelectorAll('#styles button').forEach(b => b.classList.toggle('on', b.dataset.s === style)); drawPick(true);
  $('#mk').replaceChildren(ctl({ label: 'Swing', min: 0, max: .5, def: 0, get: () => song.swing, set: v => song.swing = v }), ctl({ label: 'Filter', aria: 'DJ filter', min: -1, max: 1, def: 0, get: () => song.master.filter, set: v => song.master.filter = Math.abs(v) < .05 ? 0 : v, fmt: v => v ? (v < 0 ? 'Muffle' : 'Thin') : 'Off' }), pct('Retro', song.master, 'retro', 0, null, { aria: 'Retro: crunchier and duller, like an old sound chip', get: () => song.master.retro || 0 }), pct('Volume', song.master, 'vol', .82, null, { aria: 'Song volume' }));
}
function all() { drawTop(); drawParts(); VU.draw(); drawNames(); drawList(); drawEdit(); save(); }

/* ---------- making music ---------- */
function make(over = {}) {
  snap(); const e = { style, mood: $('#mood').value, energy: +$('#energy').value, form: $('#form').value, keep: song, ...over }; style = e.style; const vx = song.vox; song = compose(e); song.vox = vx; VU.relay(true); born = performance.now(); cur = 3; if (!T(sel)) sel = 'lead'; marks.clear(); slot = 0; bar = 0; follow = true; setMode('song');
  const b = $('#make'); b.classList.remove('go'); void b.offsetWidth; b.classList.add('go'); all(); if (STYLES[style].game) toast('In the style of ' + STYLES[style].n + ' (' + CONSOLES[con].n + ')'); if (playing) play(false); play(true); if (tab === 'roll') drawRoll(true);
}
$('#make').onclick = () => { const v = $('#vibe').value.trim(); if (!v) return make(); const r = readVibe(v); if (r.style) ensureStyle(r.style); const got = [r.style && STYLES[r.style].n, r.mood, r.bpm && r.bpm + ' bpm', r.scale && KEYS[r.key] + ' ' + r.scale.toLowerCase(), r.energy && (r.energy > .5 ? 'high energy' : 'low energy')].filter(Boolean); if (r.mood) $('#mood').value = r.mood; if (r.energy) $('#energy').value = r.energy; else if (STYLES[r.style]?.game) r.energy = undefined; if (STYLES[r.style]?.game && !r.mood) { $('#mood').value = 'Auto'; r.mood = 'Auto'; } make(r); toast(got.length ? 'Heard: ' + got.join(', ') : 'No style words found, so this uses ' + STYLES[style].n); };
$('#vibe').onkeydown = e => { if (e.key === 'Enter') $('#make').click(); };
function reroll(ts, keep) { // keep = leave the pattern types alone
  ts = ts.filter(t => !t.lock && GEN[t.role]); if (!ts.length) return toast('That part is set to keep'); snap(); const seed = Math.random() * 1e9 | 0, had = ts.map(t => song.pats.map(p => (p.n[t.id] || []).length)); const R = rng(seed + 9), pin = song.meta.pin || {}, whole = ts.some(t => t.role === 'kick'); let dr = false;
  ts.forEach(t => { const f = TYPE_OF[t.role], k = tKey(t); if (f && pin[k]) drawTypes(song, t, R, pin[k]); else if (f && (f !== 'drums' || (whole && !dr)) && (!keep || !pin[k])) drawTypes(song, t, R); if (f === 'drums') dr = true; genRole(song, t, seed); });
  ts.forEach((t, i) => { if (!had[i].some(Boolean)) song.arr.cells[t.id] = song.arr.sec.map((_, s) => song.tracks.map(x => song.arr.cells[x.id]?.[s] ?? -1).find(x => x >= 0) ?? -1); });
  marks.clear(); born = performance.now() - 300; all(); if (tab === 'roll') drawRoll(true); if (!playing) play(true);
}
$('#rrow').onclick = e => { const r = e.target.closest('[data-r]')?.dataset.r; if (!r) return; const by = (...a) => song.tracks.filter(t => a.includes(t.role));
  if (r === 'drums') reroll(by('kick', 'snare', 'hat', 'perc')); else if (r === 'kit') { snap(); by('kick', 'snare', 'hat', 'perc').forEach(t => { if (!t.lock) shake(t); }); touch(); all(); if (!playing) play(true); } else if (r === 'sounds') { snap(); song.tracks.forEach(t => { if (!t.lock && t.role !== 'crash' && t.role !== 'riser') shake(t); }); touch(); all(); if (!playing) play(true); }
  else if (r === 'chords') { if (by('bass', 'chords', 'arp', 'lead', 'pad').some(t => t.lock)) return toast('A kept part needs these chords. Turn off its K first'); snap(); genProgs(song, Math.random() * 1e9 | 0); const u = undo.length; reroll(by('bass', 'chords', 'arp', 'lead', 'pad')); undo.length = Math.min(undo.length, u); VU.relay(); } else { reroll(by(r)); if (r === 'lead' && song.vox.follow) VU.relay(); } };
/* console, then series, then game, then scene. The last game picked on each console is remembered as the favourite */
const GENRES = Object.keys(STYLES).filter(k => !k.includes('/')); let con = 'wii', series = '', fav = {}; try { fav = JSON.parse(localStorage.getItem('songfav1')) || {}; } catch (e) { /* storage may be off */ }
const ICON = { nes: '<path d="M3 8h26v12H3z"/><path class="k" d="M6 10h13v4H6zM21 16h2v2h-2zM25 16h2v2h-2z"/>', snes: '<path d="M4 9h24l1 11H3z"/><path class="k" d="M11 7h10v5H11zM7 16h4v2H7zM21 16h4v2h-4z"/>', gb: '<path d="M9 2h14v23a3 3 0 0 1-3 3H9z"/><path class="k" d="M11 5h10v8H11zM11 18h4v2h-4zM12 17h2v4h-2z"/><circle class="k" cx="20" cy="18" r="1.500"/>', gba: '<path d="M2 11q0-3 4-3h20q4 0 4 3v8q0 4-5 4H7q-5 0-5-4z"/><path class="k" d="M10 11h12v9H10zM4 14h4v2H4zM5 13h2v4H5z"/><circle class="k" cx="26" cy="15" r="1.500"/>', n64: '<path d="M4 8h24v4q0 12-4 12-3 0-4-7l-2-1-1 11h-2l-1-11-2 1q-1 7-4 7-4 0-4-12z"/><circle class="k" cx="16" cy="14" r="2"/><circle class="k" cx="24" cy="12" r="1.500"/><path class="k" d="M7 11h4v2H7zM8 10h2v4H8z"/>', gc: '<path d="M5 9h22v15H5zM11 5h10v4h-2V7h-6v2h-2z"/><circle class="k" cx="16" cy="16" r="5"/><circle cx="16" cy="16" r="1.500"/>', wii: '<path d="M9 3h9v25H9z"/><path class="k" d="M11 8h5v2h-5zM12.500 6.500h2v5h-2zM12 14h3v3h-3zM12 23h3v1.500h-3z"/><path d="M21 9q6 1 5 9l-3 8h-2z"/>', ds: '<path d="M5 3h22v11H5zM5 16h22v12H5z"/><path class="k" d="M9 5h14v7H9zM11 18h10v7H11zM6 20h4v2H6z"/>', wiiu: '<path d="M2 9h28v14H2z"/><path class="k" d="M8 11h16v10H8z"/><circle class="k" cx="5" cy="14" r="1.300"/><circle class="k" cx="27" cy="14" r="1.300"/>', switch: '<path d="M2 12q0-4 4-4h2v16H6q-4 0-4-4zM24 8h2q4 0 4 4v8q0 4-4 4h-2zM9 8h14v16H9z"/><path class="k" d="M10.500 10h11v12h-11z"/>', gen: '<path d="M3 12q0-4 13-4t13 4v7q0 5-5 5-3 0-5-3h-6q-2 3-5 3-5 0-5-5z"/><path class="k" d="M6 14h5v2H6zM7.500 12.500h2v5h-2z"/><circle class="k" cx="20" cy="17" r="1.500"/><circle class="k" cx="23" cy="15.500" r="1.500"/><circle class="k" cx="26" cy="14" r="1.500"/>', dc: '<path d="M4 8h24v17H4z"/><circle class="k" cx="16" cy="16" r="6"/><path d="M16 12a4 4 0 1 1-4 4 2 2 0 1 0 4-4z"/>', ps1: '<path d="M4 9h24v15H4z"/><circle class="k" cx="16" cy="15" r="6"/><path class="k" d="M6 21h3v2H6zM23 21h3v2h-3z"/><circle cx="16" cy="15" r="1.500"/>', ps2: '<path d="M10 2h10v26H10z"/><path class="k" d="M12 5h2v20h-2zM16 5h2v9h-2z"/><path d="M7 28h16v2H7z"/>', ps4: '<path d="M4 10q3-3 6-2h12q3-1 6 2 2 5 1 13-2 3-5 0l-3-4H11l-3 4q-3 3-5 0-1-8 1-13z"/><path class="k" d="M12 9h8v5h-8zM6 12h4v2H6zM7 11h2v4H7z"/><circle class="k" cx="24" cy="13" r="1.600"/>', xbox: '<path d="M5 9q3-2 6 0h10q3-2 6 0 3 6 2 14-2 3-5-1l-3-3H11l-3 3q-3 4-5 1-1-8 2-14z"/><circle class="k" cx="16" cy="11.500" r="2"/><circle class="k" cx="9" cy="13" r="2"/><circle class="k" cx="23" cy="13" r="2"/>', arc: '<path d="M8 2h16v9l3 5v13H5V16l3-5z"/><path class="k" d="M10.500 5h11v6h-11zM8 16h16l1 3H7z"/>', misc: '<path d="M3 5h26v17H3zM12 23h8v3h-8z"/><path class="k" d="M5.500 7.500h21v12h-21z"/><path d="M9 14h3v-3h3v3h-3v3H9z"/>', genre: '<path d="M12 5l14-3v18a4 4 0 1 1-2.500-3.700V8L14.500 10v14A4 4 0 1 1 12 20.300z"/>' };
$('#cons').innerHTML = Object.entries(CONSOLES).map(([k, C]) => `<button data-k="${k}" style="--c:${C.c}"><svg viewBox="0 0 32 32" aria-hidden="true">${ICON[k]}</svg>${C.n}</button>`).join('') + `<button data-k="genre" style="--c:#eef2f1"><svg viewBox="0 0 32 32" aria-hidden="true">${ICON.genre}</svg>Music genres</button>`;
$('#scenes').innerHTML = Object.entries(SCENES).map(([k, q]) => `<button data-k="${k}">${q.n}</button>`).join('');
const pickGame = (id, sc) => { sc ??= STYLES[style]?.scene; const G = GAMES[id]; if (!G) return; fav[G.con] = id; try { localStorage.setItem('songfav1', JSON.stringify(fav)); } catch (e) { /* storage may be off */ } const s = id + (sc && sc !== 'level' ? '/' + sc : ''); ensureStyle(s); $('#mood').value = 'Auto'; make({ style: s, energy: undefined }); };
function drawPick(sync) { // sync = follow the song that is loaded
  const S = STYLES[style], G = S?.game && GAMES[S.game]; if (sync) { if (G) { con = G.con; series = G.fr; } else con = 'genre'; } const C = CONSOLES[con]; readGame.prefer = con; $('#pk').hidden = !C; $('#styles').hidden = !!C; $('#pk').style.setProperty('--c', C?.c || '#fff');
  document.querySelectorAll('#cons button').forEach(b => { b.classList.toggle('on', b.dataset.k === con); b.setAttribute('aria-pressed', b.dataset.k === con); }); if (!C) return;
  const Fr = C.fr.find(f => f.n === series) || C.fr[0]; $('#frs').innerHTML = C.fr.map((f, i) => `<button data-i="${i}" class="${f === Fr ? 'on' : ''}">${esc(f.n)}</button>`).join('') + `<button data-i="any" class="ny">${DICE}Surprise me</button>`; $('#games').innerHTML = Fr.games.map(g => `<button data-g="${g.id}" class="${g === G ? 'on' : ''}">${esc(g.n)}</button>`).join('');
  document.querySelectorAll('#scenes button').forEach(b => b.classList.toggle('on', b.dataset.k === (S?.scene || 'level')));
}
$('#cons').onclick = e => { const k = e.target.closest('button')?.dataset.k; if (!k) return; con = k; if (k === 'genre') return drawPick(); const g = GAMES[fav[k]]?.con === k ? fav[k] : CONSOLES[k].fr[0].games[0].id; pickGame(g); };
$('#frs').onclick = e => { const i = e.target.closest('button')?.dataset.i; if (i == null) return; const all = CONSOLES[con].fr; if (i === 'any') { const L = all.flatMap(f => f.games).filter(g => g.id !== STYLES[style]?.game); return pickGame(pick(Math.random, L).id); } const f = all[+i]; series = f.n; if (f.games.length === 1) pickGame(f.games[0].id); else drawPick(); };
$('#games').onclick = e => { const g = e.target.dataset.g; if (g) pickGame(g); };
$('#scenes').onclick = e => { const k = e.target.dataset.k; if (k) pickGame(STYLES[style]?.game || CONSOLES[con].fr[0].games[0].id, k); };
$('#styles').innerHTML = GENRES.map(k => [k, STYLES[k]]).map(([k, s]) => `<button data-s="${k}" style="--c:${s.c}"><i><b></b><b></b><b></b></i>${s.n}</button>`).join('');
$('#styles').onclick = e => { const b = e.target.closest('button'); if (b) make({ style: b.dataset.s }); };
const opt = (a, f = x => x) => a.map((x, i) => `<option value="${f(x, i)}">${x}</option>`).join('');
$('#key').innerHTML = opt(KEYS, (_, i) => i); $('#scale').innerHTML = opt(Object.keys(SCALES)); $('#mood').innerHTML = opt(Object.keys(MOODS)); $('#form').innerHTML = Object.entries({ Loop: 'Game loop', Short: 'Short', Full: 'Full song', Long: 'Long' }).map(([k, v]) => `<option value="${k}">${v}</option>`).join('');
$('#key').onchange = e => { snap(); changeKey(song, +e.target.value); all(); }; $('#scale').onchange = e => { snap(); changeScale(song, e.target.value); all(); };
$('#bpm').onchange = e => { snap(); song.bpm = clamp(Math.round(+e.target.value) || 100, 50, 200); touch(); drawTop(); }; $('#name').onchange = e => { snap(); song.name = e.target.value.trim() || 'Untitled'; save(); };
$('#play').onclick = () => play(); $('#mode').onclick = e => { if (e.target.dataset.m) { setMode(e.target.dataset.m); step = 0; } };
$('#rec').onclick = e => { rec = !rec; $('#rec').setAttribute('aria-pressed', rec); if (rec) { toast(`Recording into ${T(sel).name}. Play with your letter keys`); if (!playing) play(true); } };
$('#undo').onclick = () => travel(undo, redo); $('#redo').onclick = () => travel(redo, undo);

/* ---------- keyboard ---------- */
const typing = e => /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName) && !/range|checkbox/.test(e.target.type), KM = {}; [...'zsxdcvgbhnjm'].forEach((k, i) => KM[k] = i); [...'q2w3er5t6y7ui'].forEach((k, i) => KM[k] = i + 12);
addEventListener('keydown', e => { if (typing(e)) return; const k = e.key.toLowerCase(); if (e.ctrlKey || e.metaKey) { if (k === 'z') { e.preventDefault(); $(e.shiftKey ? '#redo' : '#undo').click(); } else if (k === 'y') { e.preventDefault(); $('#redo').click(); } return; }
  if (e.key === 'Escape') return void ($('#modal').hidden = !busy || $('#modal').hidden); if (e.key === ' ') { e.preventDefault(); if (!e.repeat) play(); return; } if (k in KM && !e.repeat && !e.altKey) press((T(sel).role === 'bass' ? 36 : 60) + KM[k]); });
addEventListener('keyup', e => { if (e.key === ' ' && !typing(e)) e.preventDefault(); const k = e.key.toLowerCase(); if (k in KM) { lift(36 + KM[k]); lift(60 + KM[k]); } }); addEventListener('blur', () => [...held.keys()].forEach(lift));

/* ---------- export ---------- */
let busy = false; $('#file').onclick = () => $('#modal').hidden = false; $('#mClose').onclick = () => { if (!busy) $('#modal').hidden = true; }; $('#modal').onclick = e => { if (e.target.id === 'modal') $('#mClose').click(); };
const prog = (w, q) => { $('#pTxt').textContent = `${w} ${Math.round(q * 100)}%`; $('#pBar').style.width = q * 100 + '%'; };
async function give(blob, ext) {
  let filename = (song.name.replace(/[^\w -]/g, '').trim().replace(/ +/g, '-').toLowerCase() || 'song') + '.' + ext;
  if (window.claude) { // hosted page: saves go through its download service, which takes zip but not wav or mid
    const dn = window.claude.use && await Promise.race([window.claude.use('downloads'), new Promise(r => setTimeout(r, 8000, null))]); if (!dn) throw new Error('downloads are not available in this view');
    if (ext === 'wav' || ext === 'mid') { const z = new DMZip.ZipWriter(); z.add(filename, new Uint8Array(await blob.arrayBuffer())); blob = z.finish(); filename += '.zip'; }
    try { await dn.save({ filename, data: blob }); } catch (e) { throw new Error(e?.code === 'declined' ? 'you cancelled the save' : e?.message || 'the save was refused'); }
  } else { const a = el('a'); a.href = URL.createObjectURL(blob); a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9000); }
  toast('Exported ' + filename);
}
$('#mBody').onclick = async e => { const x = e.target.closest('[data-x]')?.dataset.x; if (!x || busy) return; if (x === 'open') return $('#openF').click(); busy = true;
  try { if (x === 'json') await give(new Blob([JSON.stringify(song)], { type: 'application/json' }), 'json'); else if (x === 'mid') await give(toMidi(song), 'mid');
    else { if (playing) play(false); $('#mBody').hidden = true; $('#prog').hidden = false; if (song.vox.clips.length) { prog('Singing', 0); await Vox.render(song, q => prog('Singing', Math.floor(q * 4) / 4)); } prog('Rendering', 0); const a = await renderSong(structuredClone(song), $('#loopX').checked, q => prog('Rendering', q)); prog('Rendering', 1); let b; if (x === 'wav') b = toWav(a); else { await new Promise(r => setTimeout(r, 300)); prog('Making MP3', 0); b = await toMp3(a, q => prog('Making MP3', q)); prog('Making MP3', 1); } await give(b, x); } $('#modal').hidden = true; }
  catch (err) { toast('Export did not finish: ' + (err?.message || 'cancelled')); } finally { busy = false; $('#mBody').hidden = false; $('#prog').hidden = true; } };
const valid = s => { try { return s && s.v === 1 && ensureStyle(s.meta.style) && Number.isFinite(s.master.retro ?? 0) && SCALES[s.scale] && s.bpm >= 50 && s.bpm <= 200 && s.tracks.length && s.tracks.every(t => /^\w+$/.test(t.id) && /^#[\da-f]{6}$/i.test(t.color) && t.p && Array.isArray(s.arr.cells[t.id])) && s.pats.length && s.pats.every(p => p.n) && s.arr.sec.length > 0 && !(s.meta.used && Object.entries(s.meta.used).some(([k, u]) => { const t = s.tracks.find(x => x.id === (k === 'drums' ? 'kick' : k)), F = TYPES[k === 'drums' ? 'drums' : TYPE_OF[t?.role]]; return t && (!F || !u.every(x => F[x])); }) && (delete s.meta.used, delete s.meta.pin, false)); } catch (e) { return false; } };
$('#openF').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { const s = JSON.parse(await f.text()); if (!valid(s)) throw 0; snap(); song = s; fresh(); $('#modal').hidden = true; toast('Opened ' + s.name); } catch (err) { toast('That is not a project file from here'); } };

/* ---------- animation loop: playhead, lights, meters, scope ---------- */
const clearNow = () => { document.querySelectorAll('.st .now').forEach(b => b.classList.remove('now')); document.querySelectorAll('#bars .now').forEach(b => b.classList.remove('now')); };
function head(f = 0) { const p = $('#plHead'); p.classList.toggle('v', mode === 'song'); p.style.transform = `translateX(${(now.slot + (now.step + f) / PAT) * CW}px)`; $('#pos').textContent = mode === 'song' ? `Bar ${now.slot * 4 + (now.step >> 4) + 1} of ${slotCount(song) * 4}, ${song.arr.sec[now.slot] ?? ''}` : `Looping ${song.pats[cur].name}`; }
let fr = 0, lastS = -1, stepT = 0; const wave = new Uint8Array(1024), lev = new Float32Array(256), mEase = new Map();
function frame() {
  requestAnimationFrame(frame); if (!ctx) return; const t = ctx.currentTime;
  while (vis.length && vis[0].t <= t) { const v = vis.shift(); if (v.id) { const n = tab === 'rack' && nameEls[v.id]; if (n && !n.classList.contains('hit')) { n.classList.add('hit'); setTimeout(() => n.classList.remove('hit'), 230); } } else { now = v; stepT = v.t; } }
  if (playing) { const S = 60 / song.bpm / 4, f = clamp((t - stepT) / S, 0, 1), key = now.slot * 64 + now.step; fr = f; head(f); const x = now.step + f, heard = id => mode === 'pat' || song.arr.cells[id]?.[now.slot] === cur;
    if (tab === 'roll') { const h = $('#rollHead'); h.classList.toggle('v', heard(sel)); h.style.transform = `translateX(${x * SW}px)`; }
    if (tab === 'rack') { document.querySelectorAll('.mini').forEach(m => { const h = m.lastChild; h.classList.toggle('v', mode === 'pat' || song.tracks.some(q => heard(q.id))); h.style.transform = `translateX(${x / PAT * m.clientWidth}px)`; });
      if (key !== lastS) { lastS = key; const b = now.step >> 4; if (follow && b !== bar && song.tracks.some(q => heard(q.id))) { bar = b; drawRack(); } clearNow(); $('#bars').children[b]?.classList.add('now'); if (b === bar) for (const id in stepEls) if (heard(id)) stepEls[id][now.step % 16]?.classList.add('now'); } } }
  if (tab === 'mix') meters.forEach(([id, f]) => { const a = id ? rig.strips.get(id)?.an : rig.an; if (!a) return; a.getFloatTimeDomainData(lev); let m = 0; for (const v of lev) m = Math.max(m, Math.abs(v)); const e = Math.max(m, (mEase.get(id) || 0) * .9); mEase.set(id, e); f.style.setProperty('--m', 1 - clamp((20 * Math.log10(e + 1e-5) + 48) / 48, 0, 1)); });
  VU.frame(t, now); const cv = $('#scope'), w = cv.clientWidth, h = cv.clientHeight; if (cv.width !== w * 2) { cv.width = w * 2; cv.height = h * 2; } const c = cv.getContext('2d'); c.clearRect(0, 0, w * 2, h * 2); rig.an.getByteFrequencyData(wave); c.fillStyle = '#3c5c38'; const n = 28; for (let i = 0; i < n; i++) { const v = wave[Math.floor(2 + (i / n) ** 2 * 300)] / 255, H = Math.round(v * 12) * h * 2 / 12; for (let y = 0; y < H; y += h / 6) c.fillRect(i * w * 2 / n, h * 2 - y - h / 6 + 2, w * 2 / n - 3, h / 6 - 2); }
}
let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { drawList(); drawEdit(); VU.redraw(); }, 120); });

/* ---------- voice mode ---------- */
const STARTER = "Hello hello, can you hear me sing?\nType any words, I'll do anything\n\n[chorus]\nTURN it up loud, never let it go~\nb-b-baby we're (we're) on the radio";
const VU = voiceUI({ $, el, esc, clamp, fit, ctl, pct, toast, snap, save, touch, boot, play, calm, seek: (s, st) => { setMode('song'); seek(s, st); }, get song() { return song; }, get rig() { return rig; }, get ctx() { return ctx; }, get playing() { return playing; }, get frac() { return playing ? fr : 0; } });
$('#view').onclick = e => { const w = e.target.dataset.w; if (w) { VU.open(w === 'voice'); if (w === 'music') { drawList(); drawEdit(); } } };

/* ---------- start ---------- */
function start(d) { let s = d?.song; if (!valid(s)) try { s = JSON.parse(localStorage.getItem('songengine1')); } catch (e) { s = null; } song = valid(s) ? s : compose({ style: 'wii/mii-channel', form: 'Full' }); if (!song.vox) { fixVox(song); song.vox.text = STARTER; } fresh(); if (d?.voice) VU.open(true); born = performance.now(); drawList(); document.fonts?.ready.then(() => drawList()); requestAnimationFrame(frame); }
const hot = window.claude?.hot; hot?.snapshot?.(() => ({ song, voice: VU.on })); hot?.ready ? hot.ready(start) : start(hot?.data);
if (/^(localhost|127)/.test(location.hostname)) window.__t = { get song() { return song; }, get playing() { return playing; }, get now() { return now; }, get ctx() { return ctx; }, get rig() { return rig; }, get vu() { return VU; } };
}
