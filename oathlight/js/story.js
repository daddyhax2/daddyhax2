// story.js - the words and the cutscenes.
'use strict';
const cast = () => G.state.party, heroSay = (h, l) => say(l, h.name, { face: h.cls });
/* ---------- what the party says ---------- */
const BANTER = {
  road: { knight: 'Stay on the road. Stay behind me. If I fall over, stay behind someone else.', rogue: 'Always dusk, huh? Good light for pockets.', brawler: '{happy}Fresh air, open road, things to punch. This is the life.', cleric: 'A keeper alone up there, three nights. I hope we aren\'t late.', mage: 'Perpetual twilight. Fascinating. Horrible! But fascinating.', spellblade: 'My old teacher said every oath weighs the same as the person who keeps it.' },
  tower: { knight: 'No bodies. No blood. Whatever came through here wasn\'t hungry for us.', rogue: 'Nothing\'s been stolen. Who breaks into a tower and takes nothing?', brawler: 'Somebody\'s supper is on the stairs. It\'s still wrapped.', cleric: '{sad}The candles went out all at once. Like a held breath.', mage: 'The wards are broken from the outside. Then mended from the INSIDE.', spellblade: 'Scratches on the wall. Like wings, dragged.' },
  page1: { knight: 'It\'s from his kid. ...Keep moving.', rogue: '{sad}I\'m not crying. It\'s dusty.', brawler: '"Always up at night near the light." Smart kid.', cleric: 'He carried that drawing with him. Every shift.', mage: 'A moth. Why does that bother me?', spellblade: 'Fold it gently. We\'ll give it back.' },
  page2: { knight: 'He was a lamp keeper. And he held the stairs. Alone.', rogue: 'So something ELSE was up here. And he didn\'t run.', brawler: 'Gutsy. I\'d have liked him. I mean, I WILL like him.', cleric: 'The Hollow itself, on these steps. {sad}Oh, that poor man.', mage: 'Shapeless, wants the flame... that isn\'t a Lampeater. That\'s far worse.', spellblade: 'One keeper against the night. That is an oath.' },
  page3: { knight: '...Weapons up. But nobody swings in anger. Understood?', rogue: '{sad}No. No no no. Tell me it doesn\'t say that.', brawler: '{sad}We have to fight him, don\'t we.', cleric: '{sad}He didn\'t lose the light. He hid it. In the only place left.', mage: '{sad}A living vessel. It would change a person. It would take everything but the promise.', spellblade: '{sad}Then we aren\'t here to slay it. We are here to relieve him of his watch.' },
};
async function banter(k, n = 2) { if (G.state.flags['t_' + k]) return; G.state.flags['t_' + k] = 1; const seen = {}, ps = cast().filter(h => !seen[h.cls] && (seen[h.cls] = 1)); const off = { road: 0, tower: 2, page1: 1, page2: 0, page3: 2 }[k]; for (let i = 0; i < Math.min(n, ps.length); i++) { const h = ps[(i + off) % ps.length]; await heroSay(h, BANTER[k][h.cls]); } }

/* ---------- letters on the way up ---------- */
const PAGES = {
  tower1: ['page1', ['Keeper\'s log. Clear night, light steady.', 'Tomkin sent a drawing up with my supper. A moth, wearing my scarf. "It\'s you, Dad," the kid says, "because you\'re always up at night near the light."', 'Hung it over the lamp. Best thing in the tower.']],
  tower2: ['page2', ['Keeper\'s log. There is something on the stairs. It has no shape. It asked me, politely, for the flame.', 'I said no. It says it can wait. It says everyone sleeps.', 'I will not sleep.']],
  summit: ['page3', ['Third night. The oil is gone and it is on the last step. It cannot be fought. But I have thought of something.', 'A man could swallow a flame. He would not stay a man for long. It could look for the light and never find it.', 'If I forget my name, if I forget his... I must not forget this. I said I would keep it lit. I promised.']],
};
async function readPage() {
  const [k, lines] = PAGES[F.id]; if (flag(k) || flag('boss')) return; G.state.flags[k] = 1; Sound.fx('page'); Sound.music('letters', .6); const u = push({ top: 1, draw(g) { const k2 = Ease.back(Math.min(1, u.age / 300)), y = Math.round(lerp(VH, 14, k2)); g.globalAlpha = .5; rect(g, INK, 0, 0, VW, VH); g.globalAlpha = 1; rect(g, INK, 77, y - 1, 166, 108); rect(g, '#f8ecc8', 78, y, 164, 106); rect(g, '#e8d4a0', 78, y + 100, 164, 6); for (let i = 0; i < 9; i++) rect(g, '#dcc490', 90, y + 14 + i * 9, 120 + (i * 37 % 24), 1); if (k === 'page1') { const im = decImg('crayon'); g.drawImage(im, 116, y + 18, im.width * 2.6 | 0, im.height * 2.6 | 0); } else if (k === 'page2') { for (let i = 0; i < 16; i++) { const w = 26 + Math.sin(i * .8 + G.t * 2) * 9; rect(g, '#40344c', 160 - w, y + 18 + i * 4, w * 2, 4); } rect(g, '#f8ecc8', 146, y + 38, 8, 3); rect(g, '#f8ecc8', 166, y + 38, 8, 3); } else { g.drawImage(TILE.flame0, 136, y + 26, 48, 36); textC(g, 'I promised', 160, y + 78, '#8c3c44', false); } } });
  await wait(350); await say(lines, null); drop(u); await banter(k); Sound.music(mapSong(), 2); autosave();
}

/* ---------- the prologue ---------- */
function showPic(name, o = {}) { const u = push({ top: 1, a: 0, draw(g) { g.save(); PICS[name](g, G.t, Math.min(1, u.age / (o.ms || 9000)), o); g.restore(); if (u.age < 500) { g.globalAlpha = 1 - Math.floor(u.age / 100) / 5; rect(g, INK, 0, 0, VW, VH); g.globalAlpha = 1; } rect(g, INK, 0, 0, VW, 9); } }); return u; }
async function skippable(fn) { G.skip = 0; G.canSkip = 1; const u = push({ tap() { press('x'); }, draw(g) { rect(g, '#1a1030', 0, 0, BW, BH); star(g, 6, 60, 180); const p = Math.sin(G.t * 2) > 0; g.drawImage(TILE['flame' + ((G.t * 8 | 0) % 3)], 104, 56, 48, 36); textC(g, 'A  next', 128, 116, CREAM); box(g, 88, 136, 80, 22); textC(g, 'X  skip', 128, 143, p ? GOLD : CREAM); } }); try { await fn(); } finally { drop(u); G.canSkip = 0; G.skip = 0; } }
async function prologue() {
  G.mode = 'story'; Sound.music('oath'); await wipeIn(); let p; const next = (n, o) => { const old = p; p = showPic(n, o); if (old) drop(old); };
  await skippable(async () => {
    next('beacons'); await say(['When the world was young, the night was hungry. People called it the Hollow.', 'So four beacons were lit, and four keepers swore one oath between them. KEEP THE LIGHT.']);
    next('keeper', { ms: 14000 }); await say('In Emberwatch the keeper was Halden. Every evening his kid climbed the stairs with his supper.'); await say('Dad? What if it goes out?', 'Tomkin'); await say(['{happy}Then I\'ll light it again.', '{happy}I\'ll keep it lit, Tomkin. I promise.'], 'Halden');
    next('stairs', { ms: 6000 }); await say('Then, three nights ago, something climbed the stairs behind him.');
    next('keeper', { dark: 1 }); await say('The light went out. The sun has not come up since, and nobody has seen Halden.');
    next('road', { party: cast().map(h => h.cls), ms: 8000 }); await say(['The town of Brindle sent for anyone who would come.', 'Four of you did.']);
  }); await wipeOut(); drop(p); G.ui = G.ui.filter(u => u !== p);
}

/* ---------- Brindle ---------- */
async function lanternScene() { // Tomkin catches you at the gate
  const n = F.npcs.find(q => q.k === 'tomkin') || F.npcs[0]; F.mv = null; Sound.music('lantern', .8); await say('Wait! WAIT!', 'Tomkin'); n.x = F.px === 14 ? 15 : 14; n.y = F.py - 3; n.walk = 1; n.dir = 'down'; n.t = 99; for (let i = 0; i < 2; i++) { n.y++; n.slide = 1; await wait(240); } n.walk = 0; F.dir = 'up'; await say(['You\'re going up the tower. Right? To get my dad?', 'Take my lantern. He made it. It\'s little, but it doesn\'t blow out.', '{sad}Everyone gets quiet when I ask about him. But he PROMISED. He said he\'d keep it lit.'], 'Tomkin');
  G.state.flags.lantern = 1; Sound.fx('holy'); burst(F.px * 16 + 8, F.py * 16 - 6, 24, [GOLD, '#fff'], { world: 1, g: -60 }); await say('Got Tomkin\'s Lantern! It is warm, and it weighs almost nothing.'); await heroSay(cast()[0], { knight: 'We\'ll bring him home, little one.', rogue: 'We\'ll get him. Finding things is my job.', brawler: 'I\'ll carry your dad down myself. On my shoulders!', cleric: 'We will find him. Keep a window lit for us.', mage: 'I\'ll keep it safe. I promise. ...Oh. I just promised.', spellblade: 'On my blade. We\'ll find him.' }[cast()[0].cls]); await say('{happy}Tell him his supper\'s still warm!', 'Tomkin'); n.x = 21; n.y = 21; n.t = 2; Sound.music(mapSong(), 2); autosave();
}
async function dream() { // once, the first night at the inn
  G.state.flags.dream = 1; const p = showPic('keeper', { ms: 16000 }); Sound.music('lullaby'); await wait(500); await say('You dream of somebody else\'s evening.'); await say('Dad, are moths stupid? They keep bumping the lamp.', 'Tomkin'); await say(['{happy}Ha! No. They steer by the light, see. All the way across the dark.', 'They\'re not lost. They\'re just trying to get home.'], 'Halden'); await say('{happy}Then I\'m a moth!', 'Tomkin'); await say('{happy}Me too, kid. Me too.', 'Halden'); await wipeOut(); drop(p);
}
async function osk() {
  if (flag('boss')) return say(['You felt it too? When Emberwatch woke, the other three went dark. All in one breath.', 'Something has been waiting for one keeper to look away. Rest tonight, Oathbearers. The road is longer than we knew.'], 'Brother Osk');
  await say(['Four statues for four beacons. Three still burn. Ours is cold.', 'The Hollow cannot put out a light that somebody is keeping. It can only wait until they stop.', '{sad}Halden never stopped a day in his life. That is what frightens me.'], 'Brother Osk');
}
const crayon = () => say(flag('page3') ? ['A crayon moth with a big smile. Underneath, in wobbly letters: DAD.', 'You look at it for a long time.'] : ['A crayon drawing of a big purple moth with a light in its tummy. Underneath, in wobbly letters: DAD.']);
const statueText = i => say(flag('boss') ? (i ? 'The bowl is cold. It was burning yesterday.' : 'EMBERWATCH. The flame stands tall and steady.') : i ? ['', 'TIDEWATCH, in the drowned west. Burning.', 'FROSTWATCH, on the roof of the world. Burning.', 'SANDWATCH, where the maps give up. Burning.'][i] : 'EMBERWATCH. The bowl is cold.');

/* ---------- the top of the tower ---------- */
async function bossIntro() {
  Sound.music(''); await wait(300); shake(.4); Sound.fx('wing'); await say('Something enormous turns over in the dark. Wings as wide as a barn unfold across the dead beacon.'); await say(['...light. You carry sso much light.', 'Give it. GIVE it. It has to be kept. Has to be... kept...'], 'Lampeater');
}
async function phaseTwo(u) { // halfway: it stops being a monster for a second
  B.busy = 1; Sound.music('', .6); hitStop(200); flash(1, '#fff09c'); shake(1); Sound.fx('roar'); cam(1.5, u); await wait(700); Sound.fx('bell'); await wait(900); await say('A bell. There is a keeper\'s bell, tied at its throat.'); await say(['Mine! Not yours! I ssaid... I said I would...', '{mad}DON\'T LOOK AT IT! IT WILL SEE THE LIGHT!'], 'Lampeater');
  Sound.music('kept', .3); u.rage = 1; flash(1, '#ff9a3c'); shake(1); Sound.fx('boom'); const [x, y] = mid(u); for (let i = 0; i < 6; i++) { burst(x + rand(-60, 60), y + rand(-40, 30), 26, ['#ffe27a', '#ff9a3c', '#e6503c'], { speed: 170, g: -60 }); await wait(90); } cam(1); await msg('Its wings catch fire. It does not seem to notice.', 1300); B.busy = 0;
}
async function lastLight(u) { // no killing blow
  B.busy = 1; B.quiet = 1; u.hp = 1; u.down = 0; u.st = {}; u.rage = 0; u.dimmed = 1; u.fallen = 1; Sound.music('', .5); flash(1); shake(1); hitStop(260); Sound.fx('boom'); B.dark = 0; tween(B, { dark: .55 }, 1600); tween(u, { y: u.y + 6 }, 700, 'bounce'); B.heroes.forEach(h => { if (h.h.hp <= 0) { h.h.hp = 1; h.down = 0; } }); cam(1.35, u); await wait(1500); await msg('It falls. It curls both wings around the glow in its belly.', 1900);
  await msg('It isn\'t attacking. It\'s hiding something.', 1700); if (!G.bot) await ask({ w: 200, y: 122, rh: 32, cancel: false, kind: 'lantern', items: [{ t: 'Raise Tomkin\'s lantern', c: GOLD }] });
  B.lantern = 0; Sound.fx('holy'); Sound.music('promise', .4); tween(B, { lantern: 1 }, 2600); B.heroes[0].pose = 'cast'; await wait(2300); u.calm = 1; u.dimmed = 0; flash(.4, '#a8d8f8'); await wait(700);
  await say(['...that light.', '{sad}I know that light. I made that light.'], '???'); await say('{sad}Is it morning yet?', '???');
  const h = cast()[0]; await heroSay(h, '{sad}' + { knight: 'Almost, Keeper. We have the watch now.', rogue: 'Nearly. You can put it down now, okay?', brawler: 'Any minute now, big guy. You did it.', cleric: 'Almost. You\'ve kept it so long. Let us carry it a while.', mage: 'Almost. Your numbers were perfect, you know. Every single night.', spellblade: 'Almost. Your watch is ended, Halden of Emberwatch.' }[h.cls]);
  await say(['{sad}It never found it. Three nights on the stairs, and it never found it.', '{sad}Tell Tomkin... I forgot my name. I forgot my own hands. I never forgot that.', '{happy}Tell him I kept it lit.'], 'Halden', { slow: 1 });
  await wait(400); u.scatter = 1; Sound.fx('heal'); cam(1); await scatter(u); await msg('The bell rings once, all by itself.', 100); Sound.fx('bell'); await wait(2600); B.msg = ''; G.state.known[u.k] = 1; u.hp = 0; u.al = 0; u.down = 1; B.busy = 0;
}
async function scatter(u) { // the monster comes apart into little glowing moths
  const im = monImg('lampeater', 0, 'fold', { calm: 1 }), d = im.getContext('2d').getImageData(0, 0, im.width, im.height).data, x0 = u.x - im.width / 2, y0 = u.y - im.height; B.moths = []; for (let y = 0; y < im.height; y += 6) for (let x = 0; x < im.width; x += 6) { const i = (y * im.width + x) * 4; if (d[i + 3]) B.moths.push({ x: x0 + x, y: y0 + y, d: y / im.height * 1.6 + rand(0, .7), vx: rand(-14, 14), vy: rand(-34, -16), p: rand(0, 6), t: 0, c: `rgb(${d[i]},${d[i + 1]},${d[i + 2]})` }); } tween(u, { al: 0 }, 2600, 'io'); await wait(4200); B.dark = 0; await wait(900);
}
async function relight() {
  F.lit = 0; F.px = 7; F.py = 6; F.dir = 'up'; F.trail = F.trail.map((_, i) => [[7, 6], [8, 7], [7, 7], [6, 7]][Math.min(i, 3)].concat('up')); await wipeIn(); await say('The flame he carried drifts down out of the dark, and settles in the cold beacon...'); await wait(500);
  Sound.music('dawn', .3); Sound.fx('ignite'); await wait(300); Sound.fx('boom'); shake(1); flash(1, '#fff09c'); tween(F, { lit: 1 }, 2600, 'out'); for (let i = 0; i < 14; i++) { burst(8 * 16, 3 * 16, 22, ['#fff09c', '#ffc04c', '#fff', '#ff9a3c'], { g: -70, speed: 120, world: 1, life: 2 }); await wait(170); }
  const p = showPic('valley', { ms: 9000 }); await wait(700); await say(['Emberwatch burns again, and for the first time in three days the sun comes up.', 'Down in Brindle one window opens. Then another. Then all of them.']);
  await wipeOut(); drop(p); setMap('town', 23, 21, 'left'); Sound.music('bell', 2); Sound.warm('light'); const n = F.npcs.find(q => q.k === 'tomkin'); n.x = 21; n.y = 21; n.dir = 'right'; n.t = 99; healAll(); await wipeIn(); await wait(500);
  await say(['{happy}You did it! It\'s lit! I saw it from the step!', 'Is he coming? Is he behind you?'], 'Tomkin'); await wait(500); await say('You hold out the bell.'); Sound.fx('bell'); await wait(900); await say('{sad}...That\'s Dad\'s.', 'Tomkin'); const h = cast()[0]; await heroSay(h, ['{sad}He hid the light where nothing could find it. He held on to it for three nights.', '{sad}He said to tell you he kept it lit.']);
  await say(['{sad}...', '{sad}I know. I could see it. Every night, way up in the window, one little light flying round and round.', '{sad}I knew it was him. He PROMISED.'], 'Tomkin'); await wait(300); await say(['{happy}Somebody has to polish this. A keeper\'s bell should ring clear.', '{happy}I\'m going to keep it lit. Okay? You can tell everybody. I promise.'], 'Tomkin'); autosave();
  Sound.music('light', 2); await ending(); Sound.music('hollow', .4); const q = showPic('hollow', { ms: 14000 }); G.talk = 1; await wait(1400); await say(['One light back.', 'How sweet. I took the other three while you were climbing.'], 'The Hollow King', { slow: 1 }); await say('Good night, Oathbearers.', 'The Hollow King', { slow: 1 }); G.talk = 0; await wipeOut(); drop(q); Sound.music('town'); await wipeIn(); toast('To be continued', 2600);
}
/* what to do next, shown on the bottom screen */
function goal() {
  const f = G.state.flags, id = F.id; if (f.boss) return 'Emberwatch is lit. Three beacons are dark. Roam, rest, and finish what you skipped.'; if (id === 'summit') return 'Something is waiting at the beacon.'; if (id === 'tower2') return 'It is dark here. Find the stairs to the roof.'; if (id === 'tower1') { const n = ['2,6', '19,6', '10,16'].filter(q => f['b' + q]).length; return f.gate ? 'The gate is open. Climb!' : 'Light the three braziers to open the gate. ' + n + ' of 3 lit.'; }
  if (!f.gift) return 'See Elder Maud. Purple roof, east side of Brindle.'; if (!f.lantern) return 'Buy steel from Dorn, then leave by the south gate.'; return 'Emberwatch: east over the bridge, then north.';
}
