// library.js - every song in the player. Files: music/<id>.mp3, viz/<id>.json, art/<id>.png (or drawn live in covers.js)
const ALBUMS = [
 {
  "id": "therapy",
  "name": "Group Therapy",
  "sub": "Nineties slow jams, with words",
  "cover": "edges",
  "about": "Six new songs in the manner of the great nineties vocal groups. Every title plays on a name you might know.",
  "songs": [
   {
    "id": "onetwelve",
    "name": "1:12 in the Morning",
    "sub": "Slow jam, 68 bpm",
    "len": 198.1
   },
   {
    "id": "likenew",
    "name": "Like New",
    "sub": "Live band slow jam, 63 bpm",
    "len": 221.1
   },
   {
    "id": "overhill",
    "name": "Over the Hill for You",
    "sub": "Big ballad in 12/8, 62 bpm",
    "len": 216.9
   },
   {
    "id": "mend",
    "name": "Boys to Mend",
    "sub": "Piano and five voices, 60 bpm",
    "len": 210.0
   },
   {
    "id": "fashion",
    "name": "Out of Fashion",
    "sub": "New jack swing, 104 bpm",
    "len": 153.5
   },
   {
    "id": "edges",
    "name": "Smooth Edges",
    "sub": "Make-up song, 64 bpm",
    "len": 237.3
   }
  ]
 },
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
const MIXES = [{"id": "nineties", "name": "Nineties", "songs": ["edges", "onetwelve", "likenew", "fashion", "mend", "overhill"]}, {"id": "soul", "name": "Soul", "songs": ["lightband", "stay", "burnband", "carry", "porchband", "halfway"]}, {"id": "stack", "name": "Only the singers", "songs": ["allnight", "light", "burn", "porch", "slow", "twice", "tail"]}, {"id": "deep", "name": "Deep chords", "songs": ["bell", "twice", "slow", "promise", "oath", "vow", "halfway", "empty", "dawn"]}, {"id": "sing", "name": "Voices", "songs": ["halfway", "slow", "salt", "light", "bell"]}, {"id": "drive", "name": "Night drive", "songs": ["neon", "tail", "halfway", "rain", "climb", "boss", "pixel"]}, {"id": "calm", "name": "Wind down", "songs": ["lullaby", "ice", "rain", "hearth", "town", "letters", "vigil"]}];
// words with the second each line starts
const LYRICS = {"onetwelve": [[14.32, "City's asleep but I'm not"], [21.38, "Watching the numbers turn red"], [28.44, "You said you'd call when you stopped"], [35.49, "Now I hear rain overhead"], [42.55, "It's one twelve in the morning"], [49.61, "And I'm still up with your name"], [56.67, "If you're awake, come on over"], [63.73, "Baby, I'm feeling the same"], [70.79, "Shoes by the door where you left"], [77.85, "Two empty cups in the sink"], [84.91, "I could be strong and forget"], [91.96, "But I'm not strong like you think"], [99.02, "It's one twelve in the morning"], [106.08, "And I'm still up with your name"], [113.14, "If you're awake, come on over"], [120.2, "Baby, I'm feeling the same"], [127.26, "It's one twelve in the morning"], [134.32, "And I'm still up with your name"], [148.44, "Baby, I'm feeling the same"], [155.49, "It's one twelve in the morning"], [162.55, "And I'm still up with your name"], [169.61, "If you're awake, come on over"], [176.67, "Baby, I'm feeling the same"]],
"likenew": [[15.44, "Ten years of scratches on this heart"], [23.06, "You held it up into the light"], [30.68, "You never saw a broken part"], [38.3, "You only saw what still was right"], [45.91, "You got me feeling like new"], [53.53, "Every old corner of me"], [61.15, "Nobody loves like you do"], [68.77, "Hold me where no one can see"], [76.39, "Kept every ticket, every song"], [84.01, "Folded away inside your coat"], [91.63, "I had been thinking I was wrong"], [99.25, "Then you could read me like a note"], [106.87, "You got me feeling like new"], [114.49, "Every old corner of me"], [122.1, "Nobody loves like you do"], [129.72, "Hold me where no one can see"], [137.34, "You got me feeling like new"], [152.58, "Nobody loves like you do"], [160.2, "Hold me where no one can see"], [167.82, "You got me feeling like new"], [175.44, "Every old corner of me"], [183.06, "Nobody loves like you do"], [190.68, "Hold me where no one can see"], [198.3, "You got me feeling like new"]],
"overhill": [[15.68, "They said the road was washed away"], [23.43, "They said the bridge had fallen in"], [31.17, "I started walking anyway"], [38.91, "To hear you say my name again"], [46.65, "Over the hill for you"], [54.39, "Through every storm I've ever seen"], [62.14, "Over the hill for you"], [69.88, "There ain't a mountain in between"], [77.62, "My shoes are gone, my coat is thin"], [85.36, "The wind is telling me go home"], [93.1, "But I can see your window lit"], [100.85, "And I won't leave you there alone"], [108.59, "Over the hill for you"], [116.33, "Through every storm I've ever seen"], [124.07, "Over the hill for you"], [131.81, "There ain't a mountain in between"], [139.55, "Over the hill for you"], [147.3, "Through every storm I've ever seen"], [155.04, "Over the hill for you"], [170.52, "Over the hill for you"], [178.26, "Through every storm I've ever seen"], [186.01, "Over the hill for you"], [193.75, "There ain't a mountain in between"], [201.49, "Over the hill for you"]],
"mend": [[8.2, "We were just kids out on the stairs"], [16.2, "Singing to brick and to snow"], [24.2, "Nobody taught us how to care"], [32.2, "Somebody should let us know"], [40.2, "We're only boys to mend"], [48.2, "Broken in all the same places"], [56.2, "Come sit with me, my friend"], [64.2, "Tears look the same on all faces"], [72.2, "Now we are men who never call"], [80.2, "Heavy stones inside each coat"], [88.2, "I've got a crack in every wall"], [96.2, "I've got a lump in my throat"], [104.2, "We're only boys to mend"], [112.2, "Broken in all the same places"], [120.2, "Come sit with me, my friend"], [128.2, "Tears look the same on all faces"], [136.2, "We're only boys to mend"], [144.2, "Broken in all the same places"], [152.2, "Come sit with me, my friend"], [160.2, "Tears look the same on all faces"], [168.2, "We're only boys to mend"], [176.2, "Broken in all the same places"], [184.2, "Come sit with me, my friend"], [192.2, "Tears look the same on all faces"]],
"fashion": [[9.43, "You changed your number, changed your hair"], [14.05, "Changed all your friends on the way"], [18.66, "Now you come back like I'd still care"], [23.28, "What did you want me to say"], [27.89, "You went out of fashion"], [32.51, "And I went out on the town"], [37.12, "Baby, keep on passing"], [41.74, "I'm not turning back around"], [46.35, "I learned to dance all by myself"], [50.97, "I learned to sleep through the night"], [55.58, "Put all your letters on the shelf"], [60.2, "Turns out I'm doing all right"], [64.82, "You went out of fashion"], [69.43, "And I went out on the town"], [74.05, "Baby, keep on passing"], [78.66, "I'm not turning back around"], [101.74, "You went out of fashion"], [106.35, "And I went out on the town"], [110.97, "Baby, keep on passing"], [115.58, "I'm not turning back around"], [120.2, "You went out of fashion"], [124.82, "And I went out on the town"], [129.43, "Baby, keep on passing"], [134.05, "I'm not turning back around"], [138.66, "You went out of fashion"]],
"edges": [[15.2, "I was a wall, I was a blade"], [22.7, "I cut the hands that reached for me"], [30.2, "You never ran, you never strayed"], [37.7, "You only held me patiently"], [45.2, "You smoothed out every edge"], [52.7, "You loved the anger out of me"], [60.2, "I'm making you a pledge"], [67.7, "I'll be as soft as I can be"], [75.2, "I built a house with no front door"], [82.7, "You found a window in the rain"], [90.2, "I don't know what I fought you for"], [97.7, "I'll never make you fight again"], [105.2, "You smoothed out every edge"], [112.7, "You loved the anger out of me"], [120.2, "I'm making you a pledge"], [127.7, "I'll be as soft as I can be"], [135.2, "You smoothed out every edge"], [142.7, "You loved the anger out of me"], [150.2, "I'm making you a pledge"], [157.7, "I'll be as soft as I can be"], [165.2, "You smoothed out every edge"], [172.7, "You loved the anger out of me"], [180.2, "I'm making you a pledge"], [187.7, "I'll be as soft as I can be"], [195.2, "You smoothed out every edge"], [202.7, "You loved the anger out of me"], [210.2, "I'm making you a pledge"], [217.7, "I'll be as soft as I can be"]],
"halfway": [[14.56, "Street lights hum on the avenue"],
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
