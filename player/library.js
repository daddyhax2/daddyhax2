// library.js - every song in the player. Files: music/<id>.mp3, viz/<id>.json, art/<id>.png (or drawn live in covers.js)
const ALBUMS = [
 {
  "id": "band",
  "name": "The Band Comes Back",
  "sub": "Stacked voices with a live soul group",
  "cover": "lightband",
  "about": "Three songs from Still Lit with a full band behind the singers, and two new ones. Every song still has a moment where the band stops.",
  "songs": [
   {
    "id": "lightband",
    "name": "Keep the Light On, Full Band",
    "sub": "Slow soul, 66 bpm",
    "len": 154.9
   },
   {
    "id": "burnband",
    "name": "Leave It Burning, Full Band",
    "sub": "Last dance in 12/8, 58 bpm",
    "len": 146.8
   },
   {
    "id": "porchband",
    "name": "Porch Light, Full Band",
    "sub": "Shuffle with hand claps, 88 bpm",
    "len": 103.5
   },
   {
    "id": "carry",
    "name": "Carry Me Slow",
    "sub": "Gospel waltz, 92 bpm",
    "len": 139.0
   },
   {
    "id": "stay",
    "name": "Stay for Breakfast",
    "sub": "Neo-soul, 82 bpm",
    "len": 148.9
   }
  ]
 },
 {
  "id": "lit",
  "name": "Still Lit",
  "sub": "Five songs of stacked voices",
  "cover": "burn",
  "about": "Grown from the last thirty seconds of Keep the Light On, where the band stops and only the singers are left.",
  "songs": [
   {
    "id": "allnight",
    "name": "Keep the Light On, All Night",
    "sub": "Voices only, 64 bpm",
    "len": 146
   },
   {
    "id": "burn",
    "name": "Leave It Burning",
    "sub": "Voices only, 60 bpm",
    "len": 151.5
   },
   {
    "id": "porch",
    "name": "Porch Light",
    "sub": "Voices and finger snaps, 72 bpm",
    "len": 109.7
   },
   {
    "id": "twice",
    "name": "The Bell Rings Twice",
    "sub": "Deep chords and a choir, 62 bpm",
    "len": 139.5
   },
   {
    "id": "tail",
    "name": "Taillights",
    "sub": "Synthwave with singers, 104 bpm",
    "len": 114
   }
  ]
 },
 {
  "id": "home",
  "name": "Words and Voices",
  "sub": "Three songs with words",
  "cover": "halfway",
  "about": "Sung songs. The words and tunes are new; the voice is a computer reading them onto the notes.",
  "songs": [
   {
    "id": "halfway",
    "name": "Halfway Home",
    "sub": "Slow jam, 68 bpm",
    "len": 208.2
   },
   {
    "id": "salt",
    "name": "Salt and Sunlight",
    "sub": "Beach harmonies, 124 bpm",
    "len": 114.9
   },
   {
    "id": "slow",
    "name": "Say It Slow",
    "sub": "Voices only, 58 bpm",
    "len": 144.3
   }
  ]
 },
 {
  "id": "odd",
  "name": "Four Places to Be",
  "sub": "Beats, chips and neon",
  "cover": "neon",
  "about": "Four instrumentals that have nothing to do with each other.",
  "songs": [
   {
    "id": "rain",
    "name": "Rooftop Rain",
    "sub": "Lo-fi, 76 bpm",
    "len": 124.0
   },
   {
    "id": "pixel",
    "name": "Pixel Heart",
    "sub": "8-bit, 150 bpm",
    "len": 84.8
   },
   {
    "id": "neon",
    "name": "Neon Getaway",
    "sub": "Synthwave, 112 bpm",
    "len": 105.9
   },
   {
    "id": "ice",
    "name": "Under the Ice",
    "sub": "Water level, 88 bpm",
    "len": 102.2
   }
  ]
 },
 {
  "id": "story",
  "name": "Oathlight: Story",
  "sub": "Scenes and battles",
  "cover": "oath",
  "about": "The story half of the Oathlight score.",
  "songs": [
   {
    "id": "oath",
    "name": "Oathlight",
    "sub": "Title and prologue",
    "len": 101.2
   },
   {
    "id": "lantern",
    "name": "A Small Light",
    "sub": "Tomkin at the gate",
    "len": 93.2
   },
   {
    "id": "letters",
    "name": "Keeper's Log",
    "sub": "Halden's letters",
    "len": 107.4
   },
   {
    "id": "lullaby",
    "name": "Then I'm a Moth",
    "sub": "A night at the inn",
    "len": 67.9
   },
   {
    "id": "promise",
    "name": "The Promise",
    "sub": "When it remembers",
    "len": 98.4
   },
   {
    "id": "bell",
    "name": "He Promised",
    "sub": "Tomkin and the bell",
    "len": 118.8
   },
   {
    "id": "light",
    "name": "Keep the Light On",
    "sub": "End card, sung in layers",
    "len": 122.4
   },
   {
    "id": "battle",
    "name": "Steel and Kindle",
    "sub": "Battle",
    "len": 63.2
   },
   {
    "id": "win",
    "name": "Still Standing",
    "sub": "Victory",
    "len": 39.0
   },
   {
    "id": "fallen",
    "name": "Get Up Again",
    "sub": "Defeat",
    "len": 73.5
   },
   {
    "id": "boss",
    "name": "Lampeater",
    "sub": "The boss",
    "len": 66.4
   },
   {
    "id": "kept",
    "name": "I Kept It Lit",
    "sub": "The boss, halfway",
    "len": 55.7
   },
   {
    "id": "hollow",
    "name": "The Hollow King",
    "sub": "Afterwards",
    "len": 40.8
   }
  ]
 },
 {
  "id": "places",
  "name": "Oathlight: Places",
  "sub": "Every town, road and stair",
  "cover": "town",
  "about": "What you hear while walking around the game.",
  "songs": [
   {
    "id": "town",
    "name": "Brindle",
    "sub": "The town",
    "len": 66.7
   },
   {
    "id": "hearth",
    "name": "The Warm Spoon",
    "sub": "The inn",
    "len": 103.5
   },
   {
    "id": "maud",
    "name": "The Years Before",
    "sub": "Elder Maud, Dorn's forge",
    "len": 71.0
   },
   {
    "id": "vow",
    "name": "Four Keepers",
    "sub": "Chapel of the Oath",
    "len": 130.4
   },
   {
    "id": "empty",
    "name": "Two Plates",
    "sub": "Halden's cottage",
    "len": 118.3
   },
   {
    "id": "world",
    "name": "The Duskmarch",
    "sub": "The long road at dusk",
    "len": 68.6
   },
   {
    "id": "road",
    "name": "Walking Home",
    "sub": "The long road by daylight",
    "len": 93.8
   },
   {
    "id": "tower",
    "name": "Emberwatch",
    "sub": "The tower, first floor",
    "len": 71.0
   },
   {
    "id": "climb",
    "name": "The Last Stair",
    "sub": "The tower, second floor",
    "len": 95.7
   },
   {
    "id": "vigil",
    "name": "Before It Wakes",
    "sub": "The roof",
    "len": 79.2
   },
   {
    "id": "dawn",
    "name": "Dawn",
    "sub": "The beacon, lit",
    "len": 103.5
   }
  ]
 }
];
const MIXES = [{"id": "soul", "name": "Soul", "songs": ["lightband", "stay", "burnband", "carry", "porchband", "halfway"]}, {"id": "stack", "name": "Only the singers", "songs": ["allnight", "light", "burn", "porch", "slow", "twice", "tail"]}, {"id": "deep", "name": "Deep chords", "songs": ["bell", "twice", "slow", "promise", "oath", "vow", "halfway", "empty", "dawn"]}, {"id": "sing", "name": "Voices", "songs": ["halfway", "slow", "salt", "light", "bell"]}, {"id": "drive", "name": "Night drive", "songs": ["neon", "tail", "halfway", "rain", "climb", "boss", "pixel"]}, {"id": "calm", "name": "Wind down", "songs": ["lullaby", "ice", "rain", "hearth", "town", "letters", "vigil"]}];
// words with the second each line starts
const LYRICS = {"halfway": [[14.56, "Street lights hum on the avenue"],
 [21.62, "Every window thinking of you"],
 [28.68, "Phone face down in the passenger seat"],
 [35.74, "Still I feel your name in the beat"],
 [42.79, "And I'm halfway home"],
 [49.85, "You can leave the door on the latch"],
 [57.35, "I'm halfway home"],
 [63.97, "And I'm not looking back"],
 [71.03, "Rain on the glass like a slow goodbye"],
 [78.09, "I don't wanna hear it tonight"],
 [85.15, "I took the long road, I took my time"],
 [92.21, "Love was waiting at the last light"],
 [99.26, "And I'm halfway home"],
 [106.32, "You can leave the door on the latch"],
 [113.82, "I'm halfway home"],
 [120.44, "And I'm not looking back"],
 [127.06, "Stay with me"],
 [134.12, "Till the sun comes up"],
 [141.18, "Stay with me"],
 [148.24, "Till the sun comes up"],
 [155.74, "And I'm halfway home"],
 [162.79, "You can leave the door on the latch"],
 [170.29, "I'm halfway home"],
 [176.91, "And I'm not looking back"],
 [198.09, "Halfway home"]], "salt": [[0.0, "Salt in your hair, sun on the water"],
 [3.87, "Stay till the tide comes in"],
 [7.74, "Woke up early, windows down"],
 [11.61, "Took the last road out of town"],
 [15.48, "Sand in my shoes and the radio loud"],
 [19.35, "Never felt this found"],
 [23.23, "Salt in your hair, sun on the water"],
 [27.1, "Stay till the tide comes in"],
 [30.97, "Nobody's there, just you and the summer"],
 [34.84, "Singing it over again"],
 [38.71, "Read your letter, read it twice"],
 [42.58, "Folded up the words I liked"],
 [46.45, "Put all of the rest in a paper boat"],
 [50.32, "Watched it learn to float"],
 [54.19, "Salt in your hair, sun on the water"],
 [58.06, "Stay till the tide comes in"],
 [61.94, "Nobody's there, just you and the summer"],
 [65.81, "Singing it over again"],
 [69.68, "Salt in your hair, sun on the water"],
 [73.55, "Stay till the tide comes in"],
 [77.42, "Nobody's there, just you and the summer"],
 [81.29, "Singing it over again"],
 [85.16, "Salt in your hair, sun on the water"],
 [89.03, "Stay till the tide comes in"],
 [92.9, "Nobody's there, just you and the summer"],
 [96.77, "Singing it over again"],
 [100.65, "Singing it over again"],
 [104.52, "Singing it over again"],
 [108.39, "Over again"]], "slow": [[0.0, "Say it slow"],
 [8.28, "Like you mean it"],
 [16.55, "Let me go"],
 [24.83, "And I'll come home"],
 [33.1, "Say it low"],
 [41.38, "Like a secret"],
 [49.66, "Let it go"],
 [57.93, "I will keep it"],
 [67.24, "I have been a long time gone"],
 [71.9, "Long time gone"],
 [75.0, "Singing to an empty room"],
 [80.17, "Empty room"],
 [83.28, "If you hear me, hum along"],
 [88.45, "Hum along"],
 [91.55, "And I will hum to you"],
 [96.72, "Hum to you"],
 [99.31, "Say it slow"],
 [101.9, "Say it slow"],
 [107.59, "Like you mean it"],
 [110.17, "Like you mean it"],
 [115.86, "Let me go"],
 [118.45, "Let me go"],
 [124.14, "And I'll come home"],
 [126.72, "And I'll come home"],
 [132.41, "Home"]]};
