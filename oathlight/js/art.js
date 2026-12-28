// art.js - every pixel in the game is made here: font, heroes, monsters, tiles.
'use strict';
const VW = 320, VH = 192, TS = 16;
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

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const hexRGB = h => [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16));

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

const ART = { hero: {}, battle: {}, mon: {}, monS: {}, monW: {}, bg: {}, npc: {} };
function buildArt() {
  buildTiles(); buildDecor();
  for (const k in CLOTH) { ART.hero[k] = person(k, CLOTH[k], ROBED[k]); ART.battle[k] = battler(k); }
  const V = (h, c, robe) => person(h, c, robe);
  ART.npc = {
    elder: V('cleric', { c: '#8a5cb0', C: '#5e3a80', h: '#e8e0ea', r: '#ffd166', w: '#a878c8', W: '#7a50a0' }, 1), guard: V('knight', { c: '#4a78b8', C: '#305488', r: '#f4f4ff' }), kid: V('brawler', { c: '#f4d060', C: '#c89c3c', h: '#c8743c', r: '#c8743c' }),
    woman: V('plain', { c: '#e87c8c', C: '#b04c68', h: '#6a3a2a', H: '#4a2a22', r: '#fff4dc' }, 1), man: V('plain', { c: '#5c9c88', C: '#3c6c64', h: '#3a2c3c', H: '#241c2c', r: '#8c5a3c', s: '#a8683f', S: '#7c4a30' }), bard: V('spellblade', { c: '#4c9c6c', C: '#30705a', h: '#e8843c', r: '#3c8c5c', R: '#2a6448' }),
    marta: V('rogue', { c: '#4a78b8', C: '#305488', h: '#e0506a', H: '#a02c58', r: '#fff4dc' }, 1), dorn: V('plain', { c: '#7c4c38', C: '#54302e', h: '#c0482c', H: '#842c28', r: '#54302e', s: '#e0a06c', S: '#b87048' }), pell: V('plain', { c: '#e8e0ea', C: '#b8a8c4', h: '#54305c', H: '#381e40', r: '#2f8f7c', s: '#a86c44', S: '#7c4830' }, 1),
    osk: V('cleric', { c: '#6c84a0', C: '#445870', h: '#f4f0f0', r: '#ffd166', w: '#6c84a0', W: '#445870' }, 1), halden: V('plain', { c: '#3c5c74', C: '#283c54', h: '#c8683c', H: '#904030', r: '#e8b850' }),
  };
}
