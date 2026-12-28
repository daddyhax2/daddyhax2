// data.js - the numbers and words. Tweak this file to rebalance or rewrite the game.
'use strict';
const CLASSES = {
  knight: { name: 'Knight', desc: ['Tough front-liner.', 'Bulwark takes hits', 'for the whole party.'], hp: [38, 9], mp: [8, 1.5], atk: [7, 1.7], mag: [2, .4], def: [5, 1.0], agi: [5, .7], crit: .05, skills: [[1, 'bulwark'], [3, 'cleave']], names: ['Bram', 'Hild', 'Oswin', 'Greta'] },
  rogue: { name: 'Rogue', desc: ['Fast, crits often.', 'Pilfer grabs gold', 'in the middle of fights.'], hp: [28, 6], mp: [10, 2], atk: [6, 1.4], mag: [3, .5], def: [3, .7], agi: [11, 1.4], crit: .2, skills: [[1, 'pilfer'], [2, 'twinfang']], names: ['Wren', 'Pike', 'Sable', 'Finch'] },
  brawler: { name: 'Brawler', desc: ['Huge damage, no armor', 'needed. Focus, then', 'hit like a cart.'], hp: [34, 8], mp: [8, 1.5], atk: [9, 2.1], mag: [2, .3], def: [2, .7], agi: [8, 1.0], crit: .1, skills: [[1, 'focus'], [3, 'quake']], names: ['Koda', 'Runa', 'Tam', 'Boro'] },
  cleric: { name: 'Cleric', desc: ['Keeps everyone alive.', 'Radiance burns the', 'undead.'], hp: [26, 6], mp: [18, 4], atk: [4, .9], mag: [7, 1.4], def: [3, .8], agi: [5, .7], crit: .03, skills: [[1, 'mend'], [2, 'radiance'], [3, 'bless'], [4, 'mendall']], names: ['Elsa', 'Odo', 'Mira', 'Piers'] },
  mage: { name: 'Mage', desc: ['Hits weak points hard.', 'Fire, Frost and Storm.', 'Folds like paper.'], hp: [21, 4.5], mp: [20, 4.2], atk: [3, .7], mag: [9, 1.8], def: [2, .5], agi: [6, .8], crit: .03, skills: [[1, 'fire'], [1, 'frost'], [3, 'storm']], names: ['Zell', 'Iva', 'Corin', 'Nyx'] },
  spellblade: { name: 'Spellblade', desc: ['A bit of everything:', 'sword, small heals', 'and Frost.'], hp: [30, 6.5], mp: [14, 3], atk: [6, 1.4], mag: [5, 1.1], def: [3, .8], agi: [7, 1.0], crit: .08, skills: [[1, 'frost'], [2, 'mend'], [3, 'runeblade']], names: ['Lucan', 'Vera', 'Rook', 'Isolde'] },
};
// who: foe | foes | ally | party | self
const SKILLS = {
  fire: { name: 'Fire', mp: 4, who: 'foe', pow: 17, el: 'fire', help: 'Flame on one foe' },
  frost: { name: 'Frost', mp: 4, who: 'foe', pow: 17, el: 'frost', help: 'Ice on one foe' },
  storm: { name: 'Storm', mp: 9, who: 'foes', pow: 14, el: 'storm', help: 'Lightning on every foe' },
  radiance: { name: 'Radiance', mp: 5, who: 'foe', pow: 17, el: 'holy', help: 'Holy light on one foe' },
  mend: { name: 'Mend', mp: 4, who: 'ally', heal: 16, help: 'Heal one ally' },
  mendall: { name: 'Mend All', mp: 10, who: 'party', heal: 13, help: 'Heal the whole party' },
  bless: { name: 'Bless', mp: 6, who: 'party', buff: 3, help: 'Party hits harder, 3 turns' },
  bulwark: { name: 'Bulwark', mp: 2, who: 'self', cover: 1, help: 'Guard, and take hits for all' },
  cleave: { name: 'Cleave', mp: 5, who: 'foes', phys: .8, help: 'Sword sweep on every foe' },
  pilfer: { name: 'Pilfer', mp: 0, who: 'foe', phys: .5, steal: 1, help: 'Light hit that steals gold' },
  twinfang: { name: 'Twinfang', mp: 4, who: 'foe', phys: .85, hits: 2, help: 'Strike twice' },
  focus: { name: 'Focus', mp: 0, who: 'self', focus: 1, help: 'Next attack hits x2.5' },
  quake: { name: 'Quake Kick', mp: 5, who: 'foe', phys: 1.75, help: 'One very heavy hit' },
  runeblade: { name: 'Runeblade', mp: 5, who: 'foe', phys: 1.2, el: 'frost', help: 'Frozen sword strike' },
};
const ITEMS = {
  tonic: { name: 'Tonic', cost: 12, who: 'ally', heal: 35, help: 'Heals 35 HP' },
  ether: { name: 'Dewdrop', cost: 30, who: 'ally', mp: 15, help: 'Restores 15 MP' },
  kindle: { name: 'Kindle', cost: 40, who: 'ally', raise: 1, help: 'Revives a fallen ally' },
};
const GEAR = {
  // slot, power, who can use it
  w0: { name: 'Worn Arms', slot: 'weapon', pow: 0, cost: 0 },
  sword: { name: 'Iron Sword', slot: 'weapon', pow: 5, cost: 60, use: ['knight', 'spellblade'] }, knife: { name: 'Twin Knives', slot: 'weapon', pow: 5, cost: 55, use: ['rogue'] }, wraps: { name: 'Lead Wraps', slot: 'weapon', pow: 4, cost: 50, use: ['brawler'] }, rod: { name: 'Ash Rod', slot: 'weapon', pow: 2, mag: 4, cost: 60, use: ['mage', 'cleric'] },
  sword2: { name: 'Steel Sword', slot: 'weapon', pow: 8, cost: 150, use: ['knight', 'spellblade'] }, knife2: { name: 'Fang Knives', slot: 'weapon', pow: 8, cost: 140, use: ['rogue'] }, wraps2: { name: 'Steel Wraps', slot: 'weapon', pow: 7, cost: 130, use: ['brawler'] }, rod2: { name: 'Elder Rod', slot: 'weapon', pow: 3, mag: 6, cost: 150, use: ['mage', 'cleric'] },
  rime: { name: 'Rimebrand', slot: 'weapon', pow: 9, el: 'frost', cost: 260, use: ['knight', 'spellblade', 'rogue'] }, star: { name: 'Star Rod', slot: 'weapon', pow: 4, mag: 8, cost: 260, use: ['mage', 'cleric'] },
  a0: { name: 'Plain Cloth', slot: 'armor', pow: 0, cost: 0 },
  mail: { name: 'Chain Mail', slot: 'armor', pow: 5, cost: 70, use: ['knight', 'spellblade'] }, coat: { name: 'Hide Coat', slot: 'armor', pow: 3, cost: 45, use: ['rogue', 'brawler', 'spellblade', 'knight'] }, robe: { name: 'Woven Robe', slot: 'armor', pow: 3, mag: 1, cost: 45, use: ['mage', 'cleric'] },
  plate: { name: 'Plate Mail', slot: 'armor', pow: 8, cost: 170, use: ['knight'] }, vest: { name: 'Studded Vest', slot: 'armor', pow: 5, cost: 120, use: ['rogue', 'brawler', 'spellblade'] }, robe2: { name: 'Moon Robe', slot: 'armor', pow: 5, mag: 2, cost: 120, use: ['mage', 'cleric'] },
  cloak: { name: 'Dusk Cloak', slot: 'armor', pow: 7, mag: 2, cost: 240 },
};
const FOES = {
  gloop: { name: 'Gloop', hp: 20, atk: 9, def: 2, mag: 3, agi: 3, xp: 8, gold: 6, weak: 'fire' },
  grubkin: { name: 'Grubkin', hp: 25, atk: 11, def: 3, mag: 2, agi: 7, xp: 11, gold: 11, weak: 'storm' },
  wolf: { name: 'Dusk Wolf', hp: 29, atk: 13, def: 3, mag: 2, agi: 11, xp: 14, gold: 9, weak: 'fire' },
  bat: { name: 'Cinderbat', hp: 26, atk: 13, def: 3, mag: 8, agi: 13, xp: 16, gold: 11, weak: 'frost', cast: ['Ember Spit', 'fire', 10, .35] },
  sporecap: { name: 'Sporecap', hp: 40, atk: 12, def: 5, mag: 7, agi: 3, xp: 19, gold: 14, weak: 'fire', cast: ['Spore Cloud', 'all', 7, .35] },
  boneward: { name: 'Boneward', hp: 46, atk: 18, def: 7, mag: 3, agi: 7, xp: 25, gold: 20, weak: 'holy' },
  ogre: { name: 'Hill Ogre', hp: 150, atk: 18, def: 6, mag: 3, agi: 5, xp: 90, gold: 90, weak: 'frost', smash: 1 },
  lampeater: { name: 'Lampeater', hp: 520, atk: 19, def: 10, mag: 12, agi: 10, xp: 300, gold: 300, weak: 'frost', eats: 'fire', boss: 1 },
};
const EL = { fire: '#ff8a4c', frost: '#9ce4ff', storm: '#ffe27a', holy: '#fff4c8' };
const xpFor = lv => Math.round(22 * lv ** 1.75);

/* ---------- maps ---------- */
const MAPS = {
  world: { name: 'The Duskmarch', music: 'world', bg: 'field', rows: [
    '~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~', '~~~~~~~^^^^^~~~~~~~~~^^^^^^^^^^~~~~~~~~', '~~~~~^^^^^^^^^~~~~~^^^^^^^^^^^^^^~~~~~~', '~~~~^^ff..ff^^^~~~^^^^...D...^^^^~~~~~', '~~~^^ff....ff^^~~~^^^....=....^^^~~~~~', '~~~^^f..C..f.^^~~~^^f....=...ff^^^~~~~',
    '~~~^^ff....f..^^^^^^ff...=..fff^^^~~~~', '~~~~^^ff..f...f^^^^^^ff..==.ff^^^~~~~~', '~~~~~^^^f....ff^^^^^^^ff..=..^^^^~~~~~', '~~~~~~^^^f....f..^^^^^^^..=..^^^^~~~~~', '~~~~:..ff........ff^^^^^^.=..^^^~~~~~~', '~~~::........ff....ff^^^..=..^^~~~~~~~',
    '~~~:...ff..........f.~~..==..ff~~~~~~~', '~~::..fff......======##===...ff:~~~~~~', '~~:...ff*......=.....~~.....fff:~~~~~~', '~~:....*.......=.....~~..ff..ff::~~~~~', '~~::....ff.....=....f~~.ffff...::~~~~~', '~~~:...ffff....T...ff~~.fffff..:~~~~~~', '~~~::...ff...*....fff~~..fff..::~~~~~~',
    '~~~~:............ff..~~...f.C.:~~~~~~~', '~~~~::....ff.........:~~.....::~~~~~~~', '~~~~~::..fff....::::::~~~..:::~~~~~~~~', '~~~~~~:::...::::~~~~~~~~~:::~~~~~~~~~~', '~~~~~~~~:::::~~~~~~~~~~~~~~~~~~~~~~~~~', '~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~'],
    foes: [[9, 14, ['gloop', 'gloop']], [18, 11, ['grubkin', 'gloop']], [6, 19, ['gloop', 'gloop', 'gloop']], [12, 11, ['wolf']], [14, 19, ['grubkin', 'grubkin']], [27, 14, ['wolf', 'wolf']], [26, 17, ['sporecap', 'gloop']], [25, 20, ['sporecap', 'sporecap']], [28, 10, ['grubkin', 'grubkin', 'bat']], [23, 6, ['wolf', 'wolf', 'wolf']], [28, 5, ['bat', 'bat', 'sporecap']], [8, 7, ['ogre'], 'still']],
    chests: { '8,5': ['rime'], '28,19': ['cloak'] } },
  town: { name: 'Brindle', music: 'town', rows: [
    'tttttttttttttttttttttttt', 'tttRRRRRttttttttRRRRRttt', 'tt.RRRRR.tt..tt.RRRRR.tt', 't..WwWwW........WwWwW..t', 't*.WWIWW...L....WWSWW.*t', 't....=............=....t', 't..*.==============.*..t', 'tt......===O====......tt', 't.......========.......t', 't..RRRRR...==...RRRRR..t', 't..RRRRR...==...RRRRR..t', 't..WwWwW...==...WwWwW..t', 't..WWAWW.*.==.*.WWEWW..t', 't....=.....==.....=....t', 't....==============....t', 't.~~~......==......**..t', 't.~~~~.L...==...L.*..*.t', 'tt.~~..tt..==..tt....ttt', 'ttttttttttt==ttttttttttt'],
    npcs: [
      [13, 16, 'guard', 'Guard', ['The beacon in Emberwatch tower went dark three nights ago.', 'Foes roam in plain sight now. Sneak up behind one and you strike first. Let it catch your back, and...well. Don\'t.'], ['Look at that sky! I can see my own boots again.']],
      [9, 9, 'kid', 'Tomkin', ['When a big one winds up, my gran says DEFEND. She fought an ogre once. With a pan!'], ['I\'m going to be an Oathbearer too! Or a frog. Haven\'t picked.']],
      [15, 8, 'woman', 'Adela', ['Hit a monster with what it hates and it hurts far more. Wolves and spores hate fire. Bonewards can\'t stand holy light.'], ['The lamps are staying lit all night. You did that.']],
      [7, 14, 'man', 'Joss', ['There\'s an old ogre up the northwest valley, sat on a chest. Frost-forged blade in there, they say.', 'He\'s slow, but one swing took the roof off my barn.'], ['Off to fix my barn roof, at last!']],
      [20, 14, 'bard', 'Lyle', ['~ It drinks the lamp, it drinks the flame, ~', '~ but winter\'s kiss will make it tame... ~', 'Catchy? It\'s about the thing in the tower. Don\'t bring FIRE to it. That\'s the whole second verse.'], ['~ And the Oathbearers climbed, and the dark came undone! ~', 'Still working on verse three.']]] },
  tower1: { name: 'Emberwatch 1F', music: 'tower', bg: 'tower', inside: 1, rows: [
    '######################', '#########....#########', '#########.>..#########', '#########....#########', '##########D###########', '#....#..........#....#', '#.B..#..........#..B.#', '#....#..##..##..#....#', '#.......##..##.......#', '#....#..........#....#', '###.##..........##.###', '#....#..##..##..#....#', '#.C..#..##..##..#.C..#', '#....#..........#....#', '######..........######', '########......########', '########..B...########', '########......########', '##########..##########', '##########<<##########'],
    foes: [[10, 9, ['bat', 'bat']], [13, 6, ['boneward']], [3, 9, ['sporecap', 'bat']], [18, 9, ['boneward', 'bat']]],
    chests: { '2,12': ['tonic', 3], '18,12': ['star'] } },
  tower2: { name: 'Emberwatch 2F', music: 'tower', bg: 'tower', inside: 1, dark: 1, rows: [
    '######################', '#........#####.......#', '#.######.#####.#####.#', '#.#C...#.......#...#.#', '#.####.#.#####.#.C.#.#', '#......#.#...#.###.#.#', '#.######.#.>.#.....#.#', '#........#...#.#####.#', '########.##.##.......#', '#......#..........####', '#.####.##########.####', '#.#..#......#........#', '#.#.C#.####.#.######.#', '#.#..#.#..#.#.#....#.#', '#.##.#.#..#...#.C..#.#', '#....#.##.#.###.####.#', '####.#......#........#', '#..........#####.....#', '##########<###########'],
    foes: [[9, 11, ['boneward', 'bat']], [18, 11, ['boneward', 'boneward']], [14, 9, ['bat', 'bat', 'bat']], [18, 6, ['sporecap', 'boneward']], [4, 7, ['boneward', 'boneward', 'bat']]],
    chests: { '3,3': ['kindle', 2], '17,4': ['gold', 180], '4,12': ['ether', 2], '16,14': ['tonic', 4] } },
  summit: { name: 'The Dead Beacon', music: 'tower', bg: 'summit', inside: 1, sky: 1, rows: [
    '                ', '  ############  ', '  #..........#  ', '  #..........#  ', '  #..........#  ', '  #..........#  ', '  #..........#  ', '  #..........#  ', '  #.S........#  ', '  #..........#  ', '  #######<####  ', '                '] },
};
// where doors lead: map@x,y -> [map, x, y, facing]
const DOORS = { 'world@15,17': ['town', 11, 17, 'up'], 'world@25,3': ['tower1', 10, 18, 'up'], 'town@11,18': ['world', 15, 18, 'down'], 'town@12,18': ['world', 15, 18, 'down'], 'tower1@10,19': ['world', 25, 4, 'down'], 'tower1@11,19': ['world', 25, 4, 'down'], 'tower1@10,2': ['tower2', 10, 17, 'up'], 'tower2@10,18': ['tower1', 10, 3, 'down'], 'tower2@11,6': ['summit', 9, 9, 'up'], 'summit@9,10': ['tower2', 11, 7, 'down'] };
