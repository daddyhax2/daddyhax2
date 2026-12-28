// art.js - every pixel in the game is made here: font, heroes, monsters, tiles.
'use strict';
const VW = 256, VH = 224, TS = 16;
const INK = '#17101f', CREAM = '#fff4dc', CORAL = '#ff6f59', GOLD = '#ffd166', MINT = '#7ce0b0', SKY = '#7cc8f0', DIM = '#8d7c9c';

function mk(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.imageSmoothingEnabled = false; return [c, g]; }
function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }

/* ---------- 5x7 bitmap font (columns, ASCII 32-126) ---------- */
const FONT = '000000000000005F00000007000700147F147F14242A7F2A12231308646236495620500008070300001C2241000041221C002A1C7F1C2A08083E08080080703000080808080800006060002010080402' +
  '3E5149453E00427F400072494949462141494D331814127F1027454545393C4A49493141211109073649494936464949291E0000140000004034000000081422411414141414004122140802015909063E415D594E' +
  '7C1211127C7F494949363E414141227F4141413E7F494949417F090909013E414151737F0808087F00417F41002040413F017F081422417F404040407F021C027F7F0408107F3E4141413E7F090909063E4151215E7F09192946264949493203017F01033F4040403F1F2040201F3F4038403F631408146303047804036159494D43' +
  '007F4141410204081020004141417F04020102044040404040000307080020545478407F2844443838444444283844442 87F385454541800087E090218A4A49C787F0804047800447D40002040403D007F1028440000417F40007C047804787C080404783844444438FC182424181824241 8FC7C08040408485454542404043F44243C4040207C1C2040201C3C4030403C44281028444C9090907C4464544C440008364100000077000000413608000201020402';
const fontCache = {};
function fontSheet(color) {
  if (fontCache[color]) return fontCache[color];
  const hex = FONT.replace(/ /g, ''), [c, g] = mk(95 * 6, 9);
  g.fillStyle = color;
  for (let i = 0; i < 95; i++) for (let x = 0; x < 5; x++) {
    const b = parseInt(hex.substr((i * 5 + x) * 2, 2), 16);
    for (let y = 0; y < 8; y++) if (b >> y & 1) g.fillRect(i * 6 + x, y, 1, 1);
  }
  return fontCache[color] = c;
}
function text(g, s, x, y, color = CREAM, shadow = true) {
  s = String(s); x |= 0; y |= 0;
  for (const [col, d] of shadow ? [[INK, 1], [color, 0]] : [[color, 0]]) {
    const f = fontSheet(col);
    for (let i = 0; i < s.length; i++) { const k = s.charCodeAt(i) - 32; if (k > 0 && k < 95) g.drawImage(f, k * 6, 0, 5, 9, x + i * 6 + d, y + d, 5, 9); }
  }
}
const textC = (g, s, x, y, c, sh) => text(g, s, Math.round(x - String(s).length * 3), y, c, sh);
const textR = (g, s, x, y, c, sh) => text(g, s, x - String(s).length * 6, y, c, sh);
function bigText(g, s, cx, y, k, top, bot) { // chunky outlined logo lettering
  const [c, q] = mk(s.length * 6 + 2, 10); text(q, s, 1, 1, '#ffffff', false);
  const w = c.width * k, h = c.height * k, [d, e] = mk(w, h);
  e.drawImage(c, 0, 0, w, h); e.globalCompositeOperation = 'source-in';
  const gr = e.createLinearGradient(0, 0, 0, h * .85); gr.addColorStop(0, top); gr.addColorStop(1, bot); e.fillStyle = gr; e.fillRect(0, 0, w, h);
  const [o, p] = mk(w, h); p.drawImage(d, 0, 0); p.globalCompositeOperation = 'source-in'; p.fillStyle = INK; p.fillRect(0, 0, w, h);
  const x = Math.round(cx - w / 2);
  for (const [a, b] of [[-2, 0], [2, 0], [0, -2], [0, 2], [2, 2], [-2, 2], [0, 4], [2, 4], [-2, 4]]) g.drawImage(o, x + a, y + b);
  g.drawImage(d, x, y);
}

/* ---------- sprite from strings ---------- */
function paint(rows, pal, flip) {
  const w = Math.max(...rows.map(r => r.length)), [c, g] = mk(w, rows.length);
  rows.forEach((r, y) => { for (let x = 0; x < r.length; x++) { const p = pal[r[x]]; if (p) { g.fillStyle = p; g.fillRect(flip ? w - 1 - x : x, y, 1, 1); } } });
  return c;
}
const mir = r => r + [...r].reverse().join('');

/* ---------- people ----------
   k outline  s/S skin  h/H hair or hat  c/C cloth  p trousers  b boots  r accent  m/M metal  w/W white */
const HEADS = {
  knight: { f: ['......kr', '.....krr', '.....krr', '....kkrr', '...kmmmr', '..kmmmmm', '..kmMMMM', '..kMssss', '..kMskss', '..kMskss', '..kmmsss', '...kkmss', '....kkkk'],
    s: ['.........kkk....', '.......kkrrrk...', '......krrrrrrk..', '.....kkkkkrrrk..', '....kmmmmmkrrk..', '...kmmmmmmmkrk..', '...kMMMMmmmmkk..', '...ksssMmmmMk...', '...kskssMmmMk...', '...kskssMmmMk...', '...kssssMmMMk...', '....kssmmmMk....', '.....kkkkkk.....'] },
  rogue: { f: ['........', '........', '........', '.....kkk', '....khhh', '...khhhh', '..khhhhh', '..khHsss', '..khHkss', '..khHkss', '..khhsss', '...khhrr', '....krrr'],
    s: ['................', '................', '................', '......kkkkk.....', '....kkhhhhhkk...', '...khhhhhhhhhk..', '...khhhhhhhhhhk.', '...ksssHhhhhhhk.', '...ksksHhhhhkk..', '...ksksHhhhhk...', '...ksssHhhhk....', '....krrrrrkkk...', '.....krrrrrrrk..'] },
  brawler: { f: ['........', '......k.', '...k.khk', '...khkhh', '..khhhhh', '..khhhhh', '..krrrrr', '..khssss', '..ksskss', '..ksskss', '...kssss', '....ksss', '....kkkk'],
    s: ['................', '......k..k......', '....kkhkkhkk....', '...khhhhhhhhk...', '..khhhhhhhhhhk..', '...khhhhhhhhhk..', '...krrrrrrrrrkk.', '...kssshhhhhkrk.', '...kskssshhhkrrk', '...kskssshhk.krk', '...ksssssshk..k.', '....kssssSk.....', '.....kkkkk......'] },
  cleric: { f: ['........', '........', '........', '.....kkk', '...kkwww', '..kwwwww', '..kwwrrr', '.kwwrhhh', '.kwWhkss', '.kwWhkss', '.kwWssss', '..kwWsss', '..kwwkkk'],
    s: ['................', '................', '................', '.....kkkkkk.....', '....kwwwwwwkk...', '...kwwwwwwwwwk..', '...krrwwwwwwwk..', '...khhrwwwwwwwk.', '...kskhrwwwwwWk.', '...ksksrwwwwwWk.', '...ksssrwwwwWWk.', '....kssrwwwWWk..', '.....kkwwwwwk...'] },
  mage: { f: ['......kk', '.....khh', '.....khh', '....khhh', '....khhh', '...krrrr', '.kkhhhhh', 'khhhhhhh', '.kkHHkss', '...kskss', '...kssss', '....ksss', '....kkkk'],
    s: ['..........kkk...', '........kkhhhk..', '.......khhhkk...', '......khhhhk....', '.....khhhhhk....', '....krrrrrrrk...', '..kkhhhhhhhhhkk.', '.khhhhhhhhhhhhhk', '..kkkHHHHHHHkkk.', '...kskssyyyk....', '...ksssssyyk....', '....kssssyk.....', '.....kkkkk......'] },
  spellblade: { f: ['........', '........', '........', '......kk', '...kkrrr', '..krrrrr', '.krrrRRR', '..khhsss', '..khskss', '..khskss', '..khssss', '..khksss', '...kkkkk'],
    s: ['................', '..........kkk...', '.........kwwwk..', '......kkkwwwk...', '....kkrrwwwk....', '...krrrrrwrrk...', '..krrrrrrrrrrk..', '...kRRRRRRRRk...', '...kskssshhhhk..', '...kskssshhhhk..', '...ksssssshhhk..', '....kssssShhhk..', '.....kkkkkkkk...'] },
  plain: { f: ['........', '........', '........', '.....kkk', '....khhh', '...khhhh', '..khhhhh', '..khhhss', '..khskss', '..khskss', '...kssss', '....ksss', '....kkkk'],
    s: ['................', '................', '................', '.....kkkkkk.....', '....khhhhhhk....', '...khhhhhhhhk...', '...khhhhhhhhhk..', '...ksshhhhhhhk..', '...kskssshhhhk..', '...kskssshhhk...', '...ksssssshk....', '....kssssSk.....', '.....kkkkk......'] },
};
const BODY = {
  f: ['...kkccc', '..kccccc', '..kscccc', '..kkrrrr'],
  s: ['.....kcccck.....', '....kccccCk.....', '....kcsscCk.....', '....krssrrk.....'],
};
const LEGS = {
  f: [['....kppppppk....', '....kppkkppk....', '....kkk..kkk....'], ['....kppppppk....', '....kppkkbbk....', '....kbbk.kk.....'], ['....kppppppk....', '....kbbkkppk....', '.....kk.kbbk....']],
  s: [['.....kppppk.....', '.....kppppk.....', '.....kbbbbk.....'], ['....kpppppk.....', '...kppkkppk.....', '...kbk..kbbk....'], ['.....kppppk.....', '.....kpppk......', '....kbbbk.......']],
};
const ROBE = {
  f: [['...kcccccccck...', '...kcCccccCck...', '....kkkkkkkk....'], ['...kcccccccck...', '..kccCcccCcck...', '...kkkkkkkkk....'], ['...kcccccccck...', '...kccCcccCcck..', '....kkkkkkkkk...']],
  s: [['....kcccccCk....', '....kccccCCk....', '.....kkkkkk.....'], ['....kcccccCk....', '...kcccccCCk....', '....kkkkkkkk....'], ['....kcccccCk....', '....kccccCCCk...', '.....kkkkkkk....']],
};
const PAL0 = { k: INK, s: '#f6c79a', S: '#d9945f', m: '#c9d6e6', M: '#7f8fb0', w: '#fffaf0', W: '#cfc3d8', p: '#4a3b5c', b: '#6b4028', y: '#f0b94a' };
const CLOTH = {
  knight: { c: '#c8413f', C: '#8c2838', r: '#ffd166', h: '#7a4a2a', H: '#532f22' },
  rogue: { c: '#5b8f5a', C: '#386349', h: '#3f7f6a', H: '#285548', r: '#ff8a4c' },
  brawler: { c: '#f08c3a', C: '#b85a28', h: '#5a3322', H: '#3c2119', r: '#e6404a', s: '#d99a66', S: '#a86a40' },
  cleric: { c: '#fff4e4', C: '#d3b9c9', h: '#c86a3c', H: '#8c4430', r: '#ff7f8a' },
  mage: { c: '#5a4bb0', C: '#3b2f80', h: '#4a5fd0', H: '#2f3c94', r: '#ffd166' },
  spellblade: { c: '#a03c78', C: '#6e2858', h: '#f2c55c', H: '#c08a38', r: '#d0405c', R: '#8c2848' },
};
const ROBED = { cleric: 1, mage: 1 };
function backOf(rows) { return rows.map((r, y) => y > 5 ? r.replace(/[sS]/g, y > 9 ? 'H' : 'h').replace(/k(?=[hH]+$)/, m => 'h') : r); }
function person(head, cloth, robe) {
  const pal = { ...PAL0, ...cloth }, H = HEADS[head], out = { down: [], up: [], left: [], right: [] };
  if (head === 'cleric') pal.h = cloth.h;
  const L = robe ? ROBE : LEGS, front = H.f.map(mir);
  let bk = backOf(H.f); if (head === 'cleric') bk = bk.map((r, y) => y > 5 ? r.replace(/[hHr]/g, 'w') : r); if (head === 'knight') bk = bk.map((r, y) => y > 5 ? r.replace(/[hH]/g, 'm') : r);
  bk = bk.map(mir);
  const bf = BODY.f.map(mir), bb = bf.map(r => r.replace(/s/g, 'c'));
  for (let i = 0; i < 3; i++) {
    out.down.push(paint([...front, ...bf, ...L.f[i]], pal)); out.up.push(paint([...bk, ...bb, ...L.f[i]], pal));
    out.left.push(paint([...H.s, ...BODY.s, ...L.s[i]], pal)); out.right.push(paint([...H.s, ...BODY.s, ...L.s[i]], pal, true));
  }
  return out;
}
/* battle poses, facing left */
const B_TOP = {
  idle: ['....kkcccckk....', '...kcccccccCk...', '..kccccccccCCk..', '..kcckccccckCk..', '..ksskrrrrrkssk.', '...kkccccccCkk..'],
  ready: ['....kkcccckk....', '..kkcccccccCk...', '.kcccccccccCCk..', '.kssskccccckCk..', '..kkkkrrrrrkssk.', '....kcccccccCk..'],
  swing: ['kkk.kkcccckk....', 'ksskccccccccCk..', '.kkccccccccCCk..', '...kkcccccckCk..', '....krrrrrrkssk.', '....kcccccccCk..'],
  cast: ['.kk.kkcccckk.kk.', 'ksskcccccccCkssk', '.kccccccccccccCk', '..kkccccccccCkk.', '....krrrrrrk....', '....kcccccccCk..'],
};
const B_LEG = {
  stand: ['...kccCccCccCk..', '....kpppkpppk...', '....kppk.kppk...', '...kbbbk.kbbbk..', '...kkkkk.kkkkk..'],
  lunge: ['...kccCccCccCk..', '...kppppkppppk..', '..kpppk..kpppk..', '.kbbbk....kbbbk.', '.kkkkk....kkkkk.'],
  kneel: ['...kccCccCccCk..', '..kpppppkppppk..', '..kbbbkkbbbbbk..', '..kkkkkkkkkkkk..'],
};
const B_ROBE = {
  stand: ['...kccccccccCk..', '...kcCcccCccCk..', '..kccCccccCccCk.', '..kccCccccCcCCk.', '..kkkkkkkkkkkkk.'],
  kneel: ['..kcccccccccCk..', '..kccCcccCccCCk.', '..kkkkkkkkkkkkk.'],
};
function battler(cls) {
  const pal = { ...PAL0, ...CLOTH[cls] }, H = HEADS[cls].s, L = ROBED[cls] ? B_ROBE : B_LEG, f = {};
  const go = (t, l) => paint([...H, ...B_TOP[t], ...L[l]], pal);
  f.idle = go('idle', 'stand'); f.ready = go('ready', 'stand'); f.swing = go('swing', ROBED[cls] ? 'stand' : 'lunge'); f.cast = go('cast', 'stand'); f.kneel = go('idle', 'kneel');
  const [c, g] = mk(26, 16); g.translate(26, 0); g.rotate(Math.PI / 2); g.drawImage(f.idle, 0, 0); f.dead = c;
  f.white = tint(f.idle, '#ffffff');
  return f;
}
function tint(src, col) { const [c, g] = mk(src.width, src.height); g.drawImage(src, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = col; g.fillRect(0, 0, c.width, c.height); return c; }

/* ---------- monsters: lit solid shapes, dithered down to a few colours ---------- */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const hexRGB = h => [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16));
const E = (x, y, rx, ry, ramp, o) => ({ t: 'e', x, y, rx, ry, ramp, ...o });
const L = (x1, y1, x2, y2, r1, r2, ramp, o) => ({ t: 'l', x1, y1, x2, y2, r1, r2, ramp, ...o });
const P = (pts, ramp, o) => ({ t: 'p', pts, ramp, ...o });
const R = (x, y, w, h, c) => ({ t: 'r', x, y, w, h, c });
const both = (...parts) => parts.flatMap(p => [{ ...p, flip: 1 }, p]);
function sculpt(w, h, parts, k = 1) {
  const W = Math.ceil(w * k) + 2, H = Math.ceil(h * k) + 2, col = new Array(W * H).fill(null);
  const LX = -.5, LY = -.68, LZ = .54;
  for (const p of parts) {
    const mask = new Array(W * H).fill(null);
    for (let j = 1; j < H - 1; j++) for (let i = 1; i < W - 1; i++) {
      let x = (i - .5) / k; const y = (j - .5) / k; if (p.flip) x = w - x;
      let nx = 0, ny = 0, lum = -1, sx = p.flip ? -1 : 1;
      if (p.t === 'e') { nx = (x - p.x) / p.rx; ny = (y - p.y) / p.ry; const d = nx * nx + ny * ny; if (d > 1) continue; lum = nx * sx * LX + ny * LY + Math.sqrt(1 - d) * LZ; }
      else if (p.t === 'l') {
        const dx = p.x2 - p.x1, dy = p.y2 - p.y1, t = Math.max(0, Math.min(1, ((x - p.x1) * dx + (y - p.y1) * dy) / (dx * dx + dy * dy || 1))), r = Math.max(p.r1 + (p.r2 - p.r1) * t, .55 / k);
        nx = (x - p.x1 - dx * t) / r; ny = (y - p.y1 - dy * t) / r; const d = nx * nx + ny * ny; if (d > 1) continue; lum = nx * sx * LX + ny * LY + Math.sqrt(1 - d) * LZ;
      } else if (p.t === 'p') {
        let inside = false; const q = p.pts;
        for (let a = 0, b = q.length - 1; a < q.length; b = a++) if ((q[a][1] > y) !== (q[b][1] > y) && x < (q[b][0] - q[a][0]) * (y - q[a][1]) / (q[b][1] - q[a][1]) + q[a][0]) inside = !inside;
        if (!inside) continue; const ys = q.map(v => v[1]), a = Math.min(...ys), b = Math.max(...ys); lum = .85 - 1.1 * (y - a) / (b - a || 1);
      } else { const rw = Math.max(p.w, 1 / k), rh = Math.max(p.h, 1 / k); if (x < p.x || x >= p.x + rw || y < p.y || y >= p.y + rh) continue; mask[j * W + i] = p.c; continue; }
      const n = p.ramp.length, v = (lum * .5 + .5) * n - .35 + (BAYER[(j & 3) * 4 + (i & 3)] / 16 - .5) * .55;
      mask[j * W + i] = p.ramp[Math.max(0, Math.min(n - 1, Math.floor(v)))];
    }
    if (p.t !== 'r' && !p.soft) for (let j = 1; j < H - 1; j++) for (let i = 1; i < W - 1; i++) { const q = j * W + i; if (!mask[q] && col[q] && (mask[q - 1] || mask[q + 1] || mask[q - W] || mask[q + W])) col[q] = INK; }
    for (let q = 0; q < mask.length; q++) if (mask[q]) col[q] = mask[q];
  }
  const [c, g] = mk(W, H);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const q = j * W + i; let v = col[q];
    if (!v && ((i && col[q - 1]) || (i < W - 1 && col[q + 1]) || (j && col[q - W]) || (j < H - 1 && col[q + W]))) v = INK;
    if (v) { g.fillStyle = v; g.fillRect(i, j, 1, 1); }
  }
  return c;
}
const RAMP = {
  goo: ['#1d5c58', '#2f9a78', '#66d08a', '#c8f7a0'], fur: ['#2d2748', '#4a4272', '#7468a0', '#a99cc8'], furL: ['#6b5f8c', '#9a8db8', '#cfc4e0'], green: ['#3a4a22', '#647a2c', '#94a83c', '#cbd468'],
  leather: ['#4a2a22', '#7a4830', '#a86c40'], bone: ['#6f6480', '#a99bb0', '#ddd0cc', '#fff6e0'], ember: ['#6e1f34', '#b83a3c', '#f0703c', '#ffc25a'], ogre: ['#5a2c3c', '#96483f', '#cc7450', '#f2a878'],
  cap: ['#5c1c4a', '#a02c5c', '#e0506a', '#ff9a8a'], stem: ['#8a6a70', '#cfb09c', '#fbe6c4'], steel: ['#3f4664', '#7482a4', '#b4c2d8', '#f0f6ff'], wing: ['#241a44', '#43316e', '#6d4f98', '#a57cbc'], wing2: ['#7a2c54', '#c04c5c', '#f58c5c'], glow: ['#f08038', '#ffc04c', '#fff09c', '#ffffff'], moth: ['#3c2c58', '#66507e', '#9c84a4', '#d8c8cc'],
};
const MON = {
  gloop: [32, 26, [E(16, 16, 14, 9, RAMP.goo), E(16, 11, 10, 9, RAMP.goo, { soft: 1 }), R(10, 11, 3, 4, INK), R(18, 11, 3, 4, INK), R(10, 11, 1, 1, '#fff'), R(18, 11, 1, 1, '#fff'), R(13, 17, 5, 1, INK), R(9, 5, 3, 2, '#f2ffd8')]],
  grubkin: [36, 38, [L(14, 27, 12, 35, 3, 3, RAMP.green), L(21, 27, 23, 35, 3, 3, RAMP.green), L(12, 20, 5, 25, 2.5, 2.5, RAMP.green), P([[1, 8], [5, 8], [7, 25], [4, 26]], RAMP.steel), E(17, 23, 7, 7, RAMP.leather), P([[4, 9], [13, 10], [13, 17]], RAMP.green), P([[33, 7], [22, 10], [22, 17]], RAMP.green), E(17.5, 13, 9, 8, RAMP.green), R(10, 11, 4, 3, '#ffe066'), R(18, 11, 4, 3, '#ffe066'), R(11, 12, 2, 2, INK), R(19, 12, 2, 2, INK), L(14, 15, 13, 17, 2, 2, RAMP.green), R(12, 19, 8, 1, INK), R(13, 18, 1, 1, '#fff'), R(18, 18, 1, 1, '#fff'), L(23, 20, 28, 26, 2.5, 2.5, RAMP.green)]],
  wolf: [50, 34, [P([[38, 14], [49, 5], [48, 15], [40, 20]], RAMP.fur), L(34, 20, 38, 31, 3.5, 2, RAMP.fur), L(19, 20, 21, 31, 3.5, 2, RAMP.fur), E(28, 17, 14, 8, RAMP.fur), L(30, 21, 32, 32, 3.5, 2, RAMP.fur), L(15, 20, 14, 32, 3.5, 2, RAMP.fur), E(17, 16, 8, 8, RAMP.furL), P([[10, 6], [12, 0], [16, 7]], RAMP.fur), P([[17, 7], [21, 1], [22, 10]], RAMP.fur), E(14, 11, 8, 6, RAMP.fur), L(10, 13, 4, 15, 4, 2.5, RAMP.furL), R(1, 13, 3, 2, INK), R(10, 9, 3, 2, '#ff5a4a'), R(4, 17, 7, 1, INK), R(5, 18, 1, 2, '#fff'), R(8, 18, 1, 2, '#fff')]],
  bat: [44, 30, [...both(P([[21, 13], [13, 3], [2, 2], [0, 15], [6, 13], [9, 20], [13, 15], [17, 21]], RAMP.ember), L(20, 13, 3, 3, 1.2, .8, RAMP.wing)), E(22, 16, 6, 8, RAMP.wing), ...both(P([[17, 10], [16, 3], [21, 8]], RAMP.wing)), E(22, 12, 6, 5, RAMP.wing), R(18, 11, 2, 2, '#ffe066'), R(24, 11, 2, 2, '#ffe066'), R(20, 15, 1, 2, '#fff'), R(23, 15, 1, 2, '#fff')]],
  sporecap: [36, 38, [L(18, 22, 18, 32, 7, 8, RAMP.stem), L(11, 26, 6, 30, 2, 2, RAMP.stem), L(25, 26, 30, 30, 2, 2, RAMP.stem), E(18, 14, 16, 11, RAMP.cap), E(18, 21, 14, 3, RAMP.stem), E(11, 9, 3, 2.5, RAMP.stem, { soft: 1 }), E(22, 7, 3.5, 2.5, RAMP.stem, { soft: 1 }), E(28, 14, 2, 2.5, RAMP.stem, { soft: 1 }), R(13, 25, 3, 4, INK), R(20, 25, 3, 4, INK), R(13, 25, 1, 1, '#fff'), R(20, 25, 1, 1, '#fff'), R(16, 32, 4, 2, INK)]],
  boneward: [40, 46, [P([[3, 2], [7, 2], [10, 27], [7, 28]], RAMP.steel), L(4, 28, 12, 26, 1.2, 1.2, RAMP.leather), L(17, 30, 15, 43, 1.8, 1.8, RAMP.bone), L(23, 30, 26, 43, 1.8, 1.8, RAMP.bone), L(13, 18, 9, 27, 1.6, 1.6, RAMP.bone), E(20, 29, 6, 3, RAMP.bone), L(20, 17, 20, 28, 1.6, 1.6, RAMP.bone), E(20, 18, 7, 2, RAMP.bone), E(20, 22, 6, 1.7, RAMP.bone), E(20, 26, 5, 1.5, RAMP.bone), L(27, 18, 31, 25, 1.6, 1.6, RAMP.bone), E(31, 25, 6, 8, RAMP.ember), E(31, 25, 2, 3, RAMP.steel), E(19, 9, 8, 7, RAMP.bone), E(18, 14, 5, 3, RAMP.bone, { soft: 1 }), R(13, 8, 4, 4, INK), R(20, 8, 4, 4, INK), R(14, 9, 2, 2, '#ff6f59'), R(21, 9, 2, 2, '#ff6f59'), R(14, 15, 9, 1, INK), R(16, 14, 1, 3, INK), R(19, 14, 1, 3, INK), P([[11, 6], [13, 0], [26, 0], [28, 6]], RAMP.steel)]],
  ogre: [66, 64, [L(9, 8, 14, 44, 6, 3, RAMP.leather), E(8, 6, 7, 7, RAMP.leather), L(25, 46, 23, 58, 7, 6, RAMP.ogre), L(41, 46, 44, 58, 7, 6, RAMP.ogre), L(48, 27, 57, 42, 7, 6, RAMP.ogre), E(33, 36, 17, 17, RAMP.ogre), E(33, 47, 15, 7, RAMP.leather), L(18, 27, 13, 38, 7, 6, RAMP.ogre), E(33, 15, 11, 11, RAMP.ogre), P([[23, 10], [18, 1], [28, 6]], RAMP.bone), P([[43, 10], [48, 1], [38, 6]], RAMP.bone), R(26, 13, 5, 3, '#ffe066'), R(35, 13, 5, 3, '#ffe066'), R(27, 14, 2, 2, INK), R(36, 14, 2, 2, INK), R(25, 11, 6, 1, INK), R(35, 11, 6, 1, INK), E(33, 18, 3, 2.5, RAMP.ogre), R(27, 22, 12, 2, INK), R(28, 19, 2, 3, '#fff6e0'), R(36, 19, 2, 3, '#fff6e0'), R(33, 38, 1, 2, INK)]],
  lampeater: [104, 92, [
    ...both(P([[50, 46], [30, 52], [14, 72], [22, 86], [36, 84], [48, 62]], RAMP.wing2), P([[50, 42], [40, 20], [18, 4], [2, 8], [0, 28], [8, 48], [28, 58], [48, 54]], RAMP.wing), E(18, 28, 9, 9, RAMP.ember), E(18, 28, 5, 5, RAMP.glow), R(16, 26, 4, 5, INK), P([[40, 24], [30, 16], [32, 30], [44, 40]], RAMP.wing2, { soft: 1 }), E(27, 72, 4, 4, RAMP.glow)),
    ...both(L(46, 50, 36, 62, 1.5, 1.2, RAMP.moth), L(46, 56, 40, 72, 1.5, 1.2, RAMP.moth)),
    E(52, 66, 12, 20, RAMP.moth), E(52, 68, 8.5, 14, RAMP.glow), R(43, 60, 18, 1, '#b83a3c'), R(43, 67, 18, 1, '#b83a3c'), R(44, 74, 16, 1, '#b83a3c'),
    E(52, 44, 13, 11, RAMP.moth), E(52, 28, 11, 10, RAMP.moth), ...both(L(48, 20, 34, 4, 1.4, .8, RAMP.moth), L(42, 12, 36, 14, .8, .7, RAMP.moth), L(39, 8, 32, 9, .8, .7, RAMP.moth), E(45, 27, 5, 6, RAMP.ember), R(43, 25, 2, 3, '#fff')),
    P([[47, 35], [57, 35], [54, 44], [52, 39], [50, 44]], RAMP.bone)]],
};

/* ---------- map tiles ---------- */
const TILE = {};
function speck(g, r, cols, n) { for (let i = 0; i < n; i++) { g.fillStyle = cols[r() * cols.length | 0]; g.fillRect(r() * 16 | 0, r() * 16 | 0, 1, 1); } }
function tileOf(fill, seed, fn, w = 16, h = 16) { const [c, g] = mk(w, h); if (fill) { g.fillStyle = fill; g.fillRect(0, 0, w, h); } fn && fn(g, rng(seed)); return c; }
const rect = (g, c, x, y, w = 1, h = 1) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
function buildTiles() {
  const G1 = '#6fb04c', G2 = '#5a9a45', G3 = '#93cc5c';
  TILE.grass = [1, 2, 3, 4].map(s => tileOf(G1, s * 77, (g, r) => { speck(g, r, [G2], 5); for (let i = 0; i < s; i++) { const x = 1 + r() * 12 | 0, y = 2 + r() * 11 | 0; rect(g, G3, x, y); rect(g, G3, x + 2, y); rect(g, G2, x + 1, y + 1); } }));
  TILE.flower = [1, 2].map(s => tileOf(G1, s * 31, (g, r) => { for (let i = 0; i < 4; i++) { const x = 2 + (i % 2) * 7 + r() * 3 | 0, y = 2 + (i >> 1) * 7 + r() * 3 | 0, c = ['#ff8a80', '#fff4dc', '#ffd166', '#e8a0e0'][(i + s) % 4]; rect(g, c, x - 1, y, 3, 1); rect(g, c, x, y - 1, 1, 3); rect(g, '#f08038', x, y); rect(g, G2, x, y + 2, 1, 2); } }));
  TILE.sand = [1, 2].map(s => tileOf('#eccf8a', s * 91, (g, r) => { speck(g, r, ['#d9b56c', '#f8e4ac'], 12); }));
  TILE.path = [1, 2].map(s => tileOf('#d8a868', s * 41, (g, r) => { speck(g, r, ['#c08e52', '#eac488'], 12); rect(g, '#c08e52', r() * 12 | 0, r() * 12 | 0, 3, 1); }));
  TILE.water = [0, 1, 2, 3].map(f => tileOf('#3a78c8', 5, (g) => { for (const [x, y, w] of [[1, 3, 5], [9, 7, 5], [3, 11, 4], [11, 14, 4]]) { const X = (x + f * 2) % 16; rect(g, '#5c9ce0', X, y, w); rect(g, '#5c9ce0', X - 16, y, w); if (f % 2) rect(g, '#a8d8f8', (X + 1) % 16, y, 2); } speck(g, rng(9), ['#2f66b0'], 8); }));
  const tree = (g, x, y, R1, a, b, c, d) => { rect(g, INK, x - 2, y + R1 - 1, 4, 5); rect(g, '#7a4830', x - 1, y + R1 - 1, 2, 4); for (let j = -R1; j <= R1; j++) for (let i = -R1; i <= R1; i++) { const q = i * i + j * j; if (q > R1 * R1 + 1) continue; const l = (-i * .6 - j) / R1, e = q > (R1 - 1) * (R1 - 1); rect(g, e ? INK : l > .55 ? d : l > .05 ? c : l > -.5 ? b : a, x + i, y + j); } };
  TILE.forest = [1, 2].map(s => tileOf(G2, s, g => { tree(g, s === 1 ? 11 : 5, 5, 4, '#1f5a44', '#2c7a4c', '#46985a', '#7cc060'); tree(g, s === 1 ? 5 : 11, 8, 5, '#1f5a44', '#2c7a4c', '#46985a', '#7cc060'); }));
  TILE.tree = tileOf(G1, 3, g => { rect(g, G2, 2, 13, 12, 3); tree(g, 8, 6, 6, '#1f5a44', '#2c7a4c', '#46985a', '#7cc060'); });
  TILE.mount = [1, 2].map(s => tileOf(G2, s, (g) => { const px = s === 1 ? 8 : 7; for (let y = 0; y < 16; y++) { const hw = Math.min(8, y * .56 + 1); for (let x = 0; x < 16; x++) { const d = x + .5 - px; if (Math.abs(d) > hw + 1) continue; const e = Math.abs(d) > hw; const z = ((x * 3 + y * 5) % 7 < 2) ? 1 : 0; rect(g, e ? '#4c3650' : y < 5 + z ? (d < 0 ? '#ffffff' : '#c8c4e0') : d + z < 0 ? '#b08a80' : '#7c5a68', x, y); } } }));
  TILE.bridge = tileOf('#3a78c8', 1, g => { rect(g, INK, 0, 2, 16, 12); for (let x = 0; x < 16; x += 4) { rect(g, '#b87c48', x, 4, 3, 8); rect(g, '#d8a868', x, 4, 3, 1); } rect(g, '#7a4830', 0, 2, 16, 1); rect(g, '#7a4830', 0, 13, 16, 1); });
  TILE.townIcon = tileOf(null, 1, g => { const house = (x, y, c, d) => { rect(g, INK, x - 1, y - 1, 9, 10); rect(g, c, x, y, 7, 4); rect(g, d, x, y + 3, 7, 1); rect(g, '#fbe6c4', x, y + 4, 7, 4); rect(g, '#7a4830', x + 3, y + 5, 2, 3); rect(g, '#ffd166', x + 1, y + 5, 1, 1); }; house(1, 1, '#e8604c', '#a83a44'); house(8, 4, '#4a8ad0', '#2f5a9c'); house(2, 8, '#f0a040', '#b86c30'); });
  TILE.tower = tileOf(null, 1, g => { // 16x34
    rect(g, INK, 2, 8, 12, 26); rect(g, '#8c84a8', 3, 9, 10, 24); rect(g, '#b8b0cc', 3, 9, 3, 24); rect(g, '#645c84', 11, 9, 2, 24); for (let y = 11; y < 32; y += 4) { rect(g, '#645c84', 4 + (y % 8 ? 3 : 0), y, 3, 1); rect(g, '#645c84', 9 - (y % 8 ? 3 : 0), y + 2, 2, 1); }
    rect(g, INK, 0, 5, 16, 6); rect(g, '#b8b0cc', 1, 6, 14, 3); rect(g, '#645c84', 1, 9, 14, 1); for (let x = 1; x < 15; x += 5) { rect(g, INK, x - 1, 2, 5, 4); rect(g, '#b8b0cc', x, 3, 3, 4); } rect(g, INK, 6, 26, 5, 8); rect(g, '#3a2438', 7, 27, 3, 7); rect(g, INK, 7, 15, 2, 4); rect(g, INK, 7, 21, 2, 3); }, 16, 34);
  const roof = (a, b, c) => tileOf(a, 1, g => { for (let y = 0; y < 16; y += 4) { rect(g, b, 0, y + 3, 16, 1); for (let x = (y / 4 % 2) * 4; x < 16; x += 8) rect(g, b, x, y, 1, 3); rect(g, c, 0, y, 16, 1); } });
  TILE.roofs = [roof('#d8583f', '#9c3440', '#f0805c'), roof('#4a86c8', '#305894', '#78b0e4'), roof('#58a06c', '#34705a', '#88c888'), roof('#9c64b4', '#6a3f88', '#c490d0')];
  TILE.wall = tileOf('#f4dcb0', 1, g => { rect(g, '#7a4830', 0, 0, 16, 2); rect(g, '#7a4830', 0, 14, 16, 2); rect(g, '#a86c40', 0, 0, 16, 1); speck(g, rng(6), ['#e0c090'], 10); });
  TILE.window = tileOf(null, 1, g => { g.drawImage(TILE.wall, 0, 0); rect(g, '#5a3322', 3, 4, 10, 9); rect(g, '#ffd98a', 4, 5, 8, 7); rect(g, '#fff4c8', 4, 5, 3, 3); rect(g, '#5a3322', 7, 5, 2, 7); rect(g, '#5a3322', 4, 8, 8, 1); });
  TILE.door = tileOf(null, 1, g => { g.drawImage(TILE.wall, 0, 0); rect(g, INK, 3, 2, 10, 14); rect(g, '#a05c34', 4, 3, 8, 13); rect(g, '#c47c48', 4, 3, 3, 13); rect(g, '#7a4028', 7, 3, 1, 13); rect(g, '#ffd166', 10, 9, 1, 2); });
  const sign = (c, fn) => tileOf(null, 1, g => { rect(g, INK, 1, 1, 14, 11); rect(g, '#7a4830', 2, 2, 12, 9); rect(g, c, 3, 3, 10, 7); fn(g); });
  TILE.signs = { inn: sign('#34406c', g => { rect(g, '#ffe9a0', 6, 4, 4, 5); rect(g, '#34406c', 8, 4, 2, 3); }), smith: sign('#8c3440', g => { for (let i = 0; i < 5; i++) rect(g, '#f0f6ff', 5 + i, 8 - i, 2, 1); rect(g, '#ffd166', 4, 7, 3, 1); rect(g, '#ffd166', 5, 8, 1, 1); }), apoth: sign('#2f6a5c', g => { rect(g, '#ffffff', 7, 4, 2, 1); rect(g, '#ff8a9c', 6, 6, 4, 3); rect(g, '#ffffff', 7, 5, 2, 1); }), elder: sign('#5a3f80', g => { rect(g, '#ffd166', 7, 4, 2, 4); rect(g, '#ff8a4c', 6, 6, 4, 2); rect(g, '#fff', 7, 6, 2, 1); }) };
  TILE.lamp = tileOf(null, 1, g => { rect(g, INK, 6, 0, 4, 16); rect(g, INK, 4, 0, 8, 7); rect(g, '#ffd166', 5, 1, 6, 5); rect(g, '#fff4c8', 6, 2, 3, 3); rect(g, '#645c84', 7, 7, 2, 8); rect(g, INK, 5, 14, 6, 2); });
  TILE.well = tileOf(null, 1, g => { rect(g, INK, 1, 4, 14, 12); rect(g, '#a89cb8', 2, 5, 12, 10); rect(g, '#cfc4d8', 2, 5, 12, 2); rect(g, INK, 4, 7, 8, 4); rect(g, '#3a78c8', 5, 8, 6, 3); rect(g, '#a8d8f8', 6, 8, 2, 1); for (let x = 3; x < 14; x += 4) rect(g, '#7c708c', x, 13, 2, 1); });
  // dungeon
  TILE.floor = [1, 2, 3].map(s => tileOf('#6a5c78', s * 17, (g, r) => { rect(g, '#57496a', 0, 15, 16, 1); rect(g, '#57496a', 15, 0, 1, 16); rect(g, '#7d6f8c', 0, 0, 15, 1); rect(g, '#7d6f8c', 0, 0, 1, 15); speck(g, r, ['#57496a', '#7d6f8c'], 6); if (s === 3) { rect(g, '#4a3e5c', 5, 4, 1, 4); rect(g, '#4a3e5c', 6, 7, 3, 1); rect(g, '#4a3e5c', 8, 8, 1, 3); } }));
  TILE.wallTop = tileOf('#2a2038', 1, g => { speck(g, rng(4), ['#352a46'], 8); });
  TILE.wallFace = tileOf('#4c4262', 1, g => { for (let y = 0; y < 16; y += 5) { rect(g, '#2f2644', 0, y + 4, 16, 1); for (let x = (y % 2) * 4 + 3; x < 16; x += 8) rect(g, '#2f2644', x, y, 1, 4); rect(g, '#62567c', 0, y, 16, 1); } rect(g, '#1c1428', 0, 15, 16, 1); });
  TILE.gate = tileOf(null, 1, g => { g.drawImage(TILE.wallFace, 0, 0); rect(g, INK, 1, 0, 14, 16); rect(g, '#8c5a3c', 2, 1, 12, 15); for (let x = 4; x < 14; x += 4) rect(g, '#5a3322', x, 1, 1, 15); rect(g, '#b4c2d8', 2, 4, 12, 1); rect(g, '#b4c2d8', 2, 11, 12, 1); rect(g, '#ff6f59', 6, 6, 4, 4); rect(g, '#ffd166', 7, 7, 2, 2); });
  const stairs = (a, b) => tileOf(a, 1, g => { for (let i = 0; i < 5; i++) { rect(g, b[i], 1, 1 + i * 3, 14, 2); rect(g, INK, 1, 3 + i * 3, 14, 1); } });
  TILE.up = stairs(INK, ['#fff0d0', '#d8c8c8', '#b0a0b0', '#8c7c94', '#6a5c78']); TILE.downS = stairs(INK, ['#8c7c94', '#6a5c78', '#4c4262', '#352a46', '#241a30']);
  TILE.brazier = tileOf(null, 1, g => { rect(g, INK, 2, 6, 12, 5); rect(g, '#7482a4', 3, 7, 10, 2); rect(g, '#3f4664', 4, 9, 8, 1); rect(g, INK, 6, 10, 4, 6); rect(g, '#7482a4', 7, 10, 2, 4); rect(g, INK, 4, 14, 8, 2); rect(g, '#3a2438', 4, 6, 8, 1); });
  const chest = open => tileOf(null, 1, g => { rect(g, INK, 1, open ? 1 : 3, 14, open ? 14 : 12); rect(g, '#b8683c', 2, open ? 9 : 8, 12, 5); if (open) { rect(g, '#7a4028', 2, 2, 12, 4); rect(g, '#2a1a28', 2, 6, 12, 3); } else { rect(g, '#d88c50', 2, 4, 12, 4); rect(g, '#f0b070', 2, 4, 12, 1); } rect(g, '#ffd166', 2, open ? 9 : 8, 12, 1); rect(g, '#ffd166', 7, open ? 9 : 7, 2, 4); });
  TILE.chest = [chest(false), chest(true)];
  TILE.spring = tileOf(null, 1, g => { rect(g, INK, 0, 3, 16, 12); rect(g, '#b8b0cc', 1, 4, 14, 10); rect(g, '#2f9a9c', 3, 6, 10, 6); rect(g, '#7ce0d0', 4, 7, 5, 1); rect(g, '#e0fff4', 9, 9, 2, 1); });
  TILE.beacon = tileOf(null, 1, g => { rect(g, INK, 1, 12, 30, 20); rect(g, '#8c84a8', 2, 13, 28, 18); rect(g, '#b8b0cc', 2, 13, 28, 3); rect(g, '#645c84', 2, 26, 28, 5); for (let x = 5; x < 28; x += 7) rect(g, '#ffd166', x, 19, 3, 3); rect(g, INK, 4, 8, 24, 5); rect(g, '#7482a4', 5, 9, 22, 3); }, 32, 32);
  for (const k of ['f0', 'f1', 'f2']) { const i = +k[1]; TILE['flame' + i] = tileOf(null, 1, g => { const o = [0, 1, -1][i]; rect(g, '#e6503c', 4, 6, 8, 5); rect(g, '#e6503c', 5 + o, 3, 6, 4); rect(g, '#e6503c', 7 + o, 0, 2, 4); rect(g, '#ff9a3c', 5, 6, 6, 4); rect(g, '#ff9a3c', 6 + o, 4, 4, 3); rect(g, '#ffe27a', 6, 7, 4, 3); rect(g, '#ffffff', 7, 8, 2, 2); }, 16, 12); }
}

/* ---------- battle backdrops ---------- */
function backdrop(kind) {
  const [c, g] = mk(VW, 152), r = rng(kind.length * 97 + 3), hz = 58;
  const sky = { field: ['#54488c', '#c8688c', '#ffb884'], day: ['#4a9ae0', '#8cc8f0', '#dcf4f0'], forest: ['#1c3c4c', '#2c6458', '#5c9868'], tower: ['#241a34', '#352a4c', '#4c3c5c'], summit: ['#140e2c', '#33205c', '#7c3868'] }[kind];
  const bands = 9; for (let i = 0; i < bands; i++) { const t = i / (bands - 1) * 2, a = hexRGB(sky[Math.min(1, t | 0)]), b = hexRGB(sky[Math.min(1, t | 0) + 1]), f = t - Math.min(1, t | 0); g.fillStyle = `rgb(${a.map((v, k) => v + (b[k] - v) * f | 0)})`; g.fillRect(0, i * hz / bands | 0, VW, 9); }
  const ridge = (y, amp, col, st) => { g.fillStyle = col; let h = y; for (let x = 0; x < VW; x += st) { h = y + Math.sin(x * .03 + y) * amp + Math.sin(x * .11) * amp * .4 + (r() - .5) * 2 | 0; g.fillRect(x, h, st, hz + 4 - h); } };
  const ground = (a, b, d) => { g.fillStyle = a; g.fillRect(0, hz, VW, 100); let y = hz, s = 2, i = 0; while (y < 152) { if (i++ % 2) { g.fillStyle = b; g.fillRect(0, y, VW, s); } y += s; s += 2; } for (let k = 0; k < 90; k++) { const q = r(), yy = hz + 3 + q * q * 90 | 0; g.fillStyle = d[k % d.length]; const w = 2 + (yy - hz) / 16 | 0; g.fillRect(r() * VW | 0, yy, w, 1); } };
  if (kind === 'field' || kind === 'day') { if (kind === 'field') { rect(g, '#ffe0a0', 40, 26, 16, 16); rect(g, '#ffe0a0', 38, 29, 20, 10); } else for (const [x, y] of [[30, 12], [150, 20], [210, 8]]) { rect(g, '#fff', x, y, 30, 5); rect(g, '#fff', x + 7, y - 4, 14, 5); } ridge(36, 8, kind === 'day' ? '#86b0d0' : '#8c5484', 3); ridge(47, 5, kind === 'day' ? '#4c9474' : '#5a4474', 2); ground('#64a04c', '#6fae52', ['#4c8844', '#98cc60', '#4c8844']); }
  if (kind === 'forest') { for (let l = 0; l < 3; l++) for (let x = -6; x < VW; x += 17 - l * -5) { const w = 5 + l * 3, X = x + r() * 9 | 0; rect(g, ['#2a6054', '#1f4a48', '#17343c'][l], X, 0, w, hz + l * 2); rect(g, ['#347060', '#285a54', '#204448'][l], X, 0, 2, hz + l * 2); } for (let x = 0; x < VW; x += 6) rect(g, '#142c34', x, 0, 7, 8 + r() * 10 | 0); ground('#3c6c4c', '#447854', ['#2c5444', '#6ca060', '#c88c54']); }
  if (kind === 'tower') { for (let y = 0; y < hz; y += 8) for (let x = -8 + (y % 16); x < VW; x += 16) { rect(g, '#2a2038', x, y, 16, 8); rect(g, r() < .25 ? '#54486c' : '#463a5c', x, y, 15, 7); rect(g, '#5e5278', x, y, 15, 1); } for (const x of [34, 112, 190]) { rect(g, INK, x - 1, 0, 18, hz); rect(g, '#6a5c84', x, 0, 16, hz); rect(g, '#8c7ca4', x, 0, 4, hz); rect(g, '#4c4066', x + 12, 0, 4, hz); rect(g, INK, x - 3, hz - 6, 22, 7); rect(g, '#7c6e98', x - 2, hz - 5, 20, 5); } ground('#5c4e6c', '#665878', ['#483c58', '#7c6e8c', '#483c58']); }
  if (kind === 'summit') { for (let i = 0; i < 60; i++) rect(g, r() < .3 ? '#ffffff' : '#a890d0', r() * VW | 0, r() * 44 | 0); ridge(50, 5, '#22163c', 3); for (let x = 0; x < VW; x += 26) { rect(g, INK, x, 46, 17, 14); rect(g, '#5e5278', x + 1, 47, 15, 13); rect(g, '#7c6e98', x + 1, 47, 15, 2); } ground('#524668', '#5c5074', ['#40345a', '#74688c', '#40345a']); }
  return c;
}

const ART = { hero: {}, battle: {}, mon: {}, monS: {}, monW: {}, bg: {}, npc: {} };
function buildArt() {
  buildTiles();
  for (const k in CLOTH) { ART.hero[k] = person(k, CLOTH[k], ROBED[k]); ART.battle[k] = battler(k); }
  for (const k in MON) { const [w, h, p] = MON[k]; ART.mon[k] = sculpt(w, h, p); ART.monW[k] = tint(ART.mon[k], '#ffffff'); ART.monS[k] = k === 'lampeater' ? sculpt(w, h, p, .5) : sculpt(w, h, p, Math.min(.62, 20 / Math.max(w, h))); }
  const V = (h, c, robe) => person(h, c, robe);
  ART.npc = {
    elder: V('cleric', { c: '#8a5cb0', C: '#5e3a80', h: '#e8e0ea', r: '#ffd166', w: '#a878c8', W: '#7a50a0' }, 1), guard: V('knight', { c: '#4a78b8', C: '#305488', r: '#f4f4ff' }), kid: V('brawler', { c: '#f4d060', C: '#c89c3c', h: '#c8743c', r: '#c8743c' }),
    woman: V('plain', { c: '#e87c8c', C: '#b04c68', h: '#6a3a2a', H: '#4a2a22', r: '#fff4dc' }, 1), man: V('plain', { c: '#5c9c88', C: '#3c6c64', h: '#3a2c3c', H: '#241c2c', r: '#8c5a3c', s: '#a8683f', S: '#7c4a30' }), bard: V('spellblade', { c: '#4c9c6c', C: '#30705a', h: '#e8843c', r: '#3c8c5c', R: '#2a6448' }),
  };
  for (const k of ['field', 'day', 'forest', 'tower', 'summit']) ART.bg[k] = backdrop(k);
}
