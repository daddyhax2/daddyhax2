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
  lampeater: { name: 'Lampeater', hp: 640, atk: 19, def: 10, mag: 12, agi: 10, xp: 300, gold: 300, weak: 'frost', eats: 'fire', boss: 1 },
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
    'tttttttttttttttttttttttttttttt', 'tttttttttttttttttttttttttttttt', 'ttt......t.........t.......ttt', 'tt........t.........t.......tt', 'tt.......t..................tt', 'tt..........................tt', 'tt......*.....==...*........tt', 'tt...=........==.......=....tt', 'tt.*.======oooooooo=====....tt', 'tt.........oooooooo......*..tt', 'ttt........oooooooo........ttt', 'ttt........oooooooo.*......ttt', 'tt.........oooooooo.........tt', 'tt.......*....==............tt', 'tt............==.*..........tt', 'tt...=......*.==.......=....tt', 'tt.*.===================..*.tt', 'ttt...........==...........ttt', 'tt...~~~~.*...==..*.*.......tt', 'tt..~~~~~..*..==............tt', 'tt..~~~~~.....==............tt', 'ttt..~~~....t.===========..ttt', 'tt............==............tt', 'tttttttttttttt==tttttttttttttt', 'tttttttttttttt==tttttttttttttt'],
    decor: [['inn', 3, 6], ['chapel', 12, 5], ['smith', 21, 6], ['apoth', 3, 14], ['maudHouse', 21, 14], ['cottage', 22, 20], ['well', 14, 10, 'A deep old well. Your reflection looks braver than you feel.'], ['stall', 17, 13], ['bench', 11, 13], ['lampost', 10, 9], ['lampost', 19, 9], ['lampost', 13, 17], ['lampost', 16, 19], ['lampost', 26, 21],
      ['barrel', 2, 7], ['crate', 8, 7], ['barrel', 26, 7], ['crate', 20, 7], ['apples', 16, 13], ['hay', 25, 11], ['garden', 6, 11], ['fence', 3, 11], ['fence', 4, 11], ['fence', 5, 11], ['laundry', 18, 20], ['cherry', 10, 14], ['cherry', 19, 14], ['cherry', 9, 9], ['cherry', 20, 10], ['cherry', 10, 21], ['cherry', 20, 19], ['bush', 11, 6], ['bush', 18, 6], ['bush', 12, 7], ['bush', 17, 7], ['bush', 8, 14], ['bush', 20, 15], ['post', 13, 21, 'North: the plaza. South: the Duskmarch. Emberwatch is east over the bridge, then north. Mind the bats.'], ['stump', 25, 18], ['rock', 9, 19], ['rock', 3, 21]],
    npcs: [
      [16, 20, 'guard', 'Guard', ['Beacon went dark three nights ago. Monsters walk right on the road now.', 'Sneak up behind one and you strike first. Let it catch your back and... well. Don\'t.'], ['{happy}Look at that sky! I can see my own boots again.']],
      [21, 21, 'tomkin', 'Tomkin', ['My dad\'s Halden. He keeps the beacon. He\'s just late, that\'s all.', '{happy}When a big one winds up, he says DEFEND. He fought an ogre once. With a pan!'], ['{happy}I polish the bell every morning. Dad said a keeper\'s bell should ring clear.']],
      [18, 11, 'woman', 'Adela', ['Hit a monster with what it hates and it hurts far more. Wolves and spores hate fire. Bonewards can\'t stand holy light.', '{sad}Halden\'s boy sits on the step every night, looking at that dark tower.'], ['{happy}The lamps are staying lit all night. You did that.']],
      [9, 17, 'man', 'Joss', ['There\'s an old ogre up the northwest valley, sat on a chest. Frost-forged blade in there, they say.', 'He\'s slow, but one swing took the roof off my barn.'], ['{happy}Off to fix my barn roof, at last!']],
      [12, 11, 'bard', 'Lyle', ['~ It drinks the lamp, it drinks the flame, but winter\'s kiss will make it tame... ~', '~ It wears a bell. Nobody knows why. ~', 'Catchy? It\'s about the thing in the tower. Don\'t bring FIRE to it. That\'s the whole second verse.'], ['~ He promised a light and he kept it inside, and he flew it all home on the turn of the tide... ~', '{sad}Sorry. Got something in my eye. It\'s the song.']]] },
  inn: { name: 'The Warm Spoon', music: 'hearth', room: 1, theme: 'inn', rows: [
    '################', '#HHHHHHHHHHHHHH#', '#HHHHHHHHHHHHHH#', '#..............#', '#..............#', '#..............#', '#..............#', '#..............#', '#..............#', '#..............#', '#######xx#######'],
    decor: [['shelf', 2, 2], ['window', 5, 2], ['painting', 11, 2, 'A little painting of Emberwatch with its light on. The frame has been dusted today.'], ['hearth', 8, 3, 'The soup smells of onions and good decisions.'], ['barInn', 2, 5], ['bedRed', 12, 4], ['candles', 13, 3], ['bedBlue', 14, 4], ['rug', 6, 7], ['table', 3, 8], ['stool', 2, 8], ['stool', 5, 8], ['table', 11, 8], ['stool', 10, 8], ['plant', 14, 9], ['barrel', 1, 3], ['barrel', 1, 9]], npcs: [[3, 4, 'marta', 'Marta', 'inn', 0, 1]] },
  smith: { name: 'Dorn\'s Forge', music: 'maud', room: 1, theme: 'smith', rows: [
    '################', '#HHHHHHHHHHHHHH#', '#HHHHHHHHHHHHHH#', '#..............#', '#..............#', '#..............#', '#..............#', '#..............#', '#..............#', '#..............#', '#######xx#######'],
    decor: [['forge', 2, 4, 'Heat rolls off the coals. Your eyebrows file a complaint.'], ['anvil', 5, 6, 'A half-finished bell hook lies on the anvil. It has been there three days.'], ['coal', 1, 6], ['weapons', 6, 2], ['weapons', 11, 2], ['barSmith', 9, 5], ['swords', 14, 5], ['armorStand', 14, 3], ['crate', 14, 9], ['crate', 13, 9], ['barrel', 1, 9], ['barrel', 2, 9]], npcs: [[10, 4, 'dorn', 'Dorn', 'smith', 0, 1]] },
  apoth: { name: 'Pell\'s Remedies', music: 'hearth', room: 1, theme: 'apoth', rows: [
    '################', '#HHHHHHHHHHHHHH#', '#HHHHHHHHHHHHHH#', '#..............#', '#..............#', '#..............#', '#..............#', '#..............#', '#..............#', '#..............#', '#######xx#######'],
    decor: [['potions', 1, 2], ['potions', 3, 2], ['herbs', 6, 2], ['potions', 8, 2], ['potions', 10, 2], ['books', 13, 2, '"Moths of the Duskmarch, Vol. 3". One page is folded: "They are not drawn to light. They are drawn home."'], ['cauldron', 3, 5, 'It bubbles. It might have winked.'], ['barApoth', 8, 5], ['plant', 14, 4], ['plant', 1, 9], ['rugBlue', 5, 8], ['table', 11, 8], ['stool', 13, 8], ['barrel', 1, 4]], npcs: [[9, 4, 'pell', 'Pell', 'apothecary', 0, 1]] },
  elder: { name: 'Elder Maud\'s House', music: 'maud', room: 1, theme: 'elder', rows: [
    '################', '#HHHHHHHHHHHHHH#', '#HHHHHHHHHHHHHH#', '#..............#', '#..............#', '#..............#', '#..............#', '#..............#', '#..............#', '#..............#', '#######xx#######'],
    decor: [['books', 2, 2, 'Every book here is about the four beacons. Two of them disagree about who swore the oath first.'], ['books', 4, 2, 'Every book here is about the four beacons. Two of them disagree about who swore the oath first.'], ['window', 7, 2], ['books', 10, 2], ['hearth', 12, 3, 'A kettle, a cat-shaped dent in the cushion, no cat.'], ['desk', 5, 5, 'A map of four towers. Someone has drawn a small, worried face next to Emberwatch.'], ['rugBlue', 6, 8], ['telescope', 14, 6, 'It points at Emberwatch. The lens is fogged, as if somebody stood here a long time.'], ['globe', 2, 5], ['armchair', 13, 5], ['plant', 1, 9], ['candles', 1, 3]], npcs: [[9, 5, 'maud', 'Elder Maud', 'elder']] },
  chapel: { name: 'Chapel of the Oath', music: 'vow', room: 1, theme: 'chapel', rows: [
    '################', '#HHHHHHHHHHHHHH#', '#HHHHHHHHHHHHHH#', '#..............#', '#..............#', '#..............#', '#..............#', '#..............#', '#..............#', '#..............#', '#######xx#######'],
    decor: [['stained', 3, 2], ['stained', 7, 2], ['stained', 11, 2], ['banner', 5, 2], ['banner', 10, 2], ['altar', 6, 4, 'Four names are carved here. The newest one reads HALDEN, KEEPER OF EMBERWATCH.'], ['statue', 2, 4, 'st0'], ['statue', 4, 4, 'st1'], ['statue', 11, 4, 'st2'], ['statue', 13, 4, 'st3'], ['rug', 6, 7], ['pew', 2, 7], ['pew', 11, 7], ['pew', 2, 9], ['pew', 11, 9], ['candles', 1, 3], ['candles', 14, 3]], npcs: [[9, 5, 'osk', 'Brother Osk', 'osk']] },
  cottage: { name: 'Halden\'s Cottage', music: 'empty', room: 1, theme: 'cottage', rows: [
    '################', '#HHHHHHHHHHHHHH#', '#HHHHHHHHHHHHHH#', '#..............#', '#..............#', '#..............#', '#..............#', '#..............#', '#..............#', '#..............#', '#######xx#######'],
    decor: [['hooks', 1, 2, 'Two coat hooks. The small one has a yellow raincoat. The big one is empty.'], ['crayon', 7, 2, 'crayon'], ['window', 4, 2, 'From here you can see the tower exactly. The sill is worn smooth by small elbows.'], ['shelf', 10, 2], ['hearthCold', 12, 3, 'Cold ash. Nobody has lit it in three nights.'], ['bedBig', 2, 5, 'Neatly made. Nobody has slept here since the beacon went dark.'], ['bedKid', 5, 5, 'The blanket has little moons on it. Under the pillow: a list titled THINGS TO TELL DAD.'], ['table', 9, 7, 'Two bowls are set out. One is still full.'], ['stool', 8, 7], ['stool', 11, 7], ['rug', 7, 9], ['toy', 3, 7, 'A wooden boat. The name on the hull says PROMISE.'], ['plant', 14, 9]], npcs: [] },
  tower1: { name: 'Emberwatch 1F', music: 'tower', bg: 'tower', inside: 1, rows: [
    '######################', '#########....#########', '#########.>..#########', '#########....#########', '##########D###########', '#....#..........#....#', '#.B..#..........#..B.#', '#....#..##..##..#....#', '#.......##..##.......#', '#....#..........#....#', '###.##..........##.###', '#....#..##..##..#....#', '#.C..#..##..##..#.C..#', '#....#..........#....#', '######..........######', '########......########', '########..B...########', '########......########', '##########..##########', '##########<<##########'],
    foes: [[10, 9, ['bat', 'bat']], [13, 6, ['boneward']], [3, 9, ['sporecap', 'bat']], [18, 9, ['boneward', 'bat']]],
    chests: { '2,12': ['tonic', 3], '18,12': ['star'] },
    decor: [['page', 10, 3], ['column', 8, 9], ['column', 13, 9], ['banner', 7, 5], ['banner', 14, 5], ['bones', 2, 9], ['rubble', 7, 13], ['rubble', 13, 15], ['bones', 12, 11], ['web', 1, 5], ['web', 17, 11], ['rubble', 20, 9]] },
  tower2: { name: 'Emberwatch 2F', music: 'climb', bg: 'tower', inside: 1, dark: 1, rows: [
    '######################', '#........#####.......#', '#.######.#####.#####.#', '#.#C...#.......#...#.#', '#.####.#.#####.#.C.#.#', '#......#.#...#.###.#.#', '#.######.#.>.#.....#.#', '#........#...#.#####.#', '########.##.##.......#', '#......#..........####', '#.####.##########.####', '#.#..#......#........#', '#.#.C#.####.#.######.#', '#.#..#.#..#.#.#....#.#', '#.##.#.#..#...#.C..#.#', '#....#.##.#.###.####.#', '####.#......#........#', '#..........#####.....#', '##########<###########'],
    foes: [[9, 11, ['boneward', 'bat']], [18, 11, ['boneward', 'boneward']], [14, 9, ['bat', 'bat', 'bat']], [18, 6, ['sporecap', 'boneward']], [4, 7, ['boneward', 'boneward', 'bat']]],
    chests: { '3,3': ['kindle', 2], '17,4': ['gold', 180], '4,12': ['ether', 2], '16,14': ['tonic', 4] },
    decor: [['page', 11, 7], ['bones', 5, 5], ['rubble', 1, 9], ['bones', 14, 12], ['web', 1, 1], ['rubble', 19, 7], ['web', 11, 11], ['bones', 6, 17]] },
  summit: { name: 'The Dead Beacon', music: 'vigil', bg: 'summit', inside: 1, sky: 1, rows: [
    '                ', '  ############  ', '  #..........#  ', '  #..........#  ', '  #..........#  ', '  #..........#  ', '  #..........#  ', '  #..........#  ', '  #.S........#  ', '  #..........#  ', '  #######<####  ', '                '],
    decor: [['page', 9, 8]] },
};
// where doors lead: map@x,y -> [map, x, y, facing]
const DOORS = { 'world@15,17': ['town', 14, 23, 'up'], 'world@25,3': ['tower1', 10, 18, 'up'], 'town@14,24': ['world', 15, 18, 'down'], 'town@15,24': ['world', 15, 18, 'down'], 'tower1@10,19': ['world', 25, 4, 'down'], 'tower1@11,19': ['world', 25, 4, 'down'], 'tower1@10,2': ['tower2', 10, 17, 'up'], 'tower2@10,18': ['tower1', 10, 3, 'down'], 'tower2@11,6': ['summit', 9, 9, 'up'], 'summit@9,10': ['tower2', 11, 7, 'down'] };
for (const [id, x, y] of [['inn', 5, 6], ['chapel', 14, 5], ['smith', 23, 6], ['apoth', 5, 14], ['elder', 23, 14], ['cottage', 24, 20]]) { DOORS['town@' + x + ',' + y] = [id, 7, 9, 'up']; DOORS[id + '@7,10'] = DOORS[id + '@8,10'] = ['town', x, y + 1, 'down']; }
Object.assign(WHO, { 'Elder Maud': 'maud', Guard: 'guard', Tomkin: 'tomkin', Adela: 'woman', Joss: 'man', Lyle: 'bard', Marta: 'marta', Dorn: 'dorn', Pell: 'pell', 'Brother Osk': 'osk', Halden: 'halden', Lampeater: 'moth', 'The Hollow King': 'hollow', '???': 'moth2' });

/* the soundtrack, as the Music room on the title screen lists it: file, name, where you hear it, picture behind it */
const TRACKS = [[
  ['town', 'Brindle', 'The town', 'day'], ['hearth', 'The Warm Spoon', 'The inn and Pell\'s shop', 'keeper'], ['maud', 'The Years Before', 'Elder Maud, Dorn\'s forge', 'field'], ['vow', 'Four Keepers', 'Chapel of the Oath', 'beacons'], ['empty', 'Two Plates', 'Halden\'s cottage', 'keeper'],
  ['world', 'The Duskmarch', 'The long road, at dusk', 'field'], ['road', 'Walking Home', 'The long road, by daylight', 'valley'], ['tower', 'Emberwatch', 'The tower, first floor', 'tower'], ['climb', 'The Last Stair', 'The tower, second floor', 'stairs'], ['vigil', 'Before It Wakes', 'The roof', 'summit'], ['dawn', 'Dawn', 'The beacon, lit', 'valley'],
], [
  ['oath', 'Oathlight', 'Title and prologue', 'beacons'], ['lantern', 'A Small Light', 'Tomkin at the gate', 'road'], ['letters', 'Keeper\'s Log', 'Halden\'s letters', 'stairs'], ['lullaby', 'Then I\'m a Moth', 'A night at the inn', 'keeper'], ['promise', 'The Promise', 'When it remembers', 'summit'], ['bell', 'He Promised', 'Tomkin and the bell', 'keeper'],
  ['battle', 'Steel and Kindle', 'Battle', 'forest'], ['win', 'Still Standing', 'Victory', 'day'], ['fallen', 'Get Up Again', 'Defeat', 'forest'], ['boss', 'Lampeater', 'The boss', 'summit'], ['kept', 'I Kept It Lit', 'The boss, halfway', 'summit'], ['light', 'Keep the Light On', 'The end card, sung in layers', 'beacons'], ['hollow', 'The Hollow King', 'Afterwards', 'hollow'],
]];
