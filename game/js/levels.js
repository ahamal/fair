/* The 60 levels, drawn as text.

   board   .  a sprite of any colour        #  no tile
           S R L M K C   sun, raindrop, leaf, moon, kite, cloud (fixed at the start)
           1 2 3  gloom, by layers           f F  a sprite under one or two layers of frost
           s  a sunseed                      x  smog
           Gg over gg   a Grey One           -  |  *  @  %   gust, gust, comet, thunderhead, prism
   mist    1 2    layers of mist on the tile
   lanes   rows that a breeze pushes along by one tile after every move
   goal    what to do, and how much of it. Goals without a number mean "all of it".

   Move limits and star scores are not here: tools/balance.js measures them with
   simulated players and writes them to balance.js. `target` is the share of first
   tries that the casual player should win. */
(function (root) {
  'use strict';
  const FW = (root.FW = root.FW || {});

  const WORLDS = [
    { id: 'dawn', name: 'Dawn Meadow', line: 'The first light finds a sky that has forgotten its colours.' },
    { id: 'harbour', name: 'Rain Harbour', line: 'Grumpy little clouds have moved in over the boats.' },
    { id: 'frost', name: 'Frost Peaks', line: 'Up here even the sprites have frozen in place.' },
    { id: 'cliffs', name: 'Kite Cliffs', line: 'The wind never rests, and the sunseeds want to land.' },
    { id: 'storm', name: 'Storm Coast', line: 'Smog creeps in whenever you look away.' },
    { id: 'aurora', name: 'Aurora Night', line: 'The last of the grey waits under the stars.' },
  ];

  const LEVELS = [
    /* ---------- 1. Dawn Meadow: one new idea at a time ---------- */
    { name: 'First Light', colors: 'SRLK', target: 99, goals: { sun: 20 },
      board: ['......', '......', '.SSLS.', '......', '......', '......'],
      teach: { key: 'swap', title: 'Line up three', text: 'Swap two neighbours so that three of a kind line up.', show: [[2, 4], [2, 3]] } },
    { name: 'Morning Dew', colors: 'SRLK', target: 98, goals: { drop: 22, leaf: 22 },
      board: ['#.....#', '.......', '.......', '.......', '.......', '.......', '#.....#'],
      teach: { key: 'forecast', title: 'Check the forecast', text: 'The small sprites above the board are the ones that will fall next.' } },
    { name: 'A Fresh Breeze', colors: 'SRLM', target: 97, goals: { drop: 34 },
      board: ['.......', '.......', '.......', '.RRLR..', '...R...', '.......', '.......'],
      teach: { key: 'gust', title: 'Four in a line makes a Gust', text: 'It blows away the whole line. Tap it or swap it to set it off.', show: [[4, 3], [3, 3]] } },
    { name: 'Low Mist', colors: 'SRLMK', target: 95, goals: { mist: 0 },
      board: ['.......', '.......', '.......', '.......', '.......', '.......', '.......'],
      mist: ['.......', '.11111.', '.11111.', '.11111.', '.11111.', '.11111.', '.......'],
      teach: { key: 'mist', title: 'Clear the mist', text: 'Make matches on misty tiles to clear them.' } },
    { name: 'Shooting Star', colors: 'SRLMK', target: 95, goals: { mist: 0 },
      board: ['........', '........', '........', '...MM...', '...MLM..', '........', '........', '........'],
      mist: ['111..111', '1......1', '1......1', '........', '........', '1......1', '1......1', '111..111'],
      teach: { key: 'comet', title: 'A square makes a Comet', text: 'It flies to something you need and hits it.', show: [[4, 5], [4, 4]] } },
    { name: 'First Rumble', colors: 'SRLMK', target: 93, goals: { mist: 0, kite: 20 },
      board: ['........', '........', '...K....', '...K....', '..KLKK..', '........', '........', '........'],
      mist: ['........', '........', '..2222..', '..2222..', '..2222..', '..2222..', '........', '........'],
      teach: { key: 'thunder', title: 'An L or a T makes a Thunderhead', text: 'It strikes everything within two steps.', show: [[4, 2], [4, 3]] } },
    { name: 'Sunburst', colors: 'SRLMK', target: 93, goals: { sun: 28, moon: 28, kite: 28 }, meter: 130,
      board: ['#......#', '........', '........', '........', '........', '........', '........', '#......#'],
      teach: { key: 'burst', title: 'Fill the sun', text: 'Every match fills it. When it is full, tap it for three free specials.' } },
    { name: 'Every Colour', colors: 'SRLMK', target: 91, goals: { leaf: 40 },
      board: ['........', '........', '........', '........', '.LLSLL..', '...L....', '........', '........'],
      teach: { key: 'prism', title: 'Five in a line makes a Prism', text: 'Swap it with any sprite to clear that whole colour.', show: [[5, 3], [4, 3]] } },
    { name: 'Better Together', colors: 'SRLMK', target: 92, goals: { mist: 0 },
      board: ['##....##', '#......#', '........', '...-@...', '........', '........', '#......#', '##....##'],
      mist: ['##2222##', '#111111#', '11....11', '11....11', '11....11', '11....11', '#111111#', '##2222##'],
      teach: { key: 'combo', title: 'Swap two specials together', text: 'Every pair does something bigger. Try this one.', show: [[3, 3], [3, 4]] } },
    { name: 'The First Grey One', colors: 'SRLMK', target: 86, goals: { grey: 0, sun: 30 }, greyHp: 14, tag: 'finale',
      board: ['........', '........', '........', '...Gg...', '...gg...', '........', '........', '........'],
      teach: { key: 'grey', title: 'Cheer up the Grey One', text: 'Match beside it, or hit it with specials, until it smiles.' } },

    /* ---------- 2. Rain Harbour: gloom ---------- */
    { name: 'Grumpy Clouds', colors: 'SRLMC', target: 92, goals: { gloom: 0 },
      board: ['........', '........', '..1111..', '..1111..', '..1111..', '..1111..', '........', '........'],
      teach: { key: 'gloom', title: 'Gloom', text: 'Match right beside a gloomy cloud to cheer it up. Dark ones need more than one.' } },
    { name: 'Breakwater', colors: 'SRLMC', target: 88, goals: { gloom: 0 },
      board: ['...11...', '...11...', '...22...', '...22...', '...22...', '...22...', '...11...', '........'] },
    { name: 'Puddles', colors: 'SRLMC', target: 85, goals: { drop: 32, gloom: 0 },
      board: ['........', '.2....2.', '........', '...22...', '...22...', '........', '.2....2.', '........'] },
    { name: 'Lighthouse', colors: 'SRLKC', target: 80, goals: { gloom: 0, sun: 22 },
      board: ['##...##', '##...##', '#.....#', '#..2..#', '#..2..#', '...2...', '...2...', '..222..', '.......'] },
    { name: 'High Tide', colors: 'SRLMC', target: 68, goals: { gloom: 0 }, tag: 'hard',
      board: ['........', '........', '........', '........', '........', '........', '22222222', '11111111'] },
    { name: 'Harbour Lights', colors: 'SRMK', target: 90, goals: { sun: 90, drop: 90, moon: 90 }, tag: 'relief',
      board: ['.........', '.........', '.........', '.........', '.........', '.........', '.........', '.........'] },
    { name: 'Two Piers', colors: 'SRLMC', target: 80, goals: { mist: 0 },
      board: ['....#....', '....#....', '....#....', '.........', '....#....', '....#....', '....#....', '....#....'],
      mist: ['11..#..11', '11..#..11', '11..#..11', '11.....11', '11..#..11', '11..#..11', '11..#..11', '11..#..11'] },
    { name: 'Cargo', colors: 'SRLKC', target: 74, goals: { gloom: 0 },
      board: ['........', '.3....3.', '.3....3.', '...22...', '...22...', '.3....3.', '.3....3.', '........'] },
    { name: 'Rough Water', colors: 'SRLMKC', target: 60, goals: { gloom: 0, mist: 0 }, tag: 'hard',
      board: ['#......#', '........', '.2.22.2.', '........', '........', '.1.11.1.', '........', '#......#'],
      mist: ['#......#', '........', '........', '11111111', '11111111', '........', '........', '#......#'] },
    { name: 'Grey over the Harbour', colors: 'SRLMC', target: 66, goals: { grey: 0, gloom: 0 }, greyHp: 14, tag: 'finale',
      board: ['........', '........', '..1111..', '..1Gg1..', '..1gg1..', '..1111..', '........', '........'] },

    /* ---------- 3. Frost Peaks: frost ---------- */
    { name: 'First Frost', colors: 'SRMKC', target: 91, goals: { frost: 0, cloud: 20 },
      board: ['........', '........', '..f..f..', '.f....f.', '.f....f.', '..f..f..', '........', '........'],
      teach: { key: 'frost', title: 'Frost', text: 'Frozen sprites cannot move, but they still match. Matching one sets it free.' } },
    { name: 'Icicles', colors: 'SRMKC', target: 86, goals: { frost: 0 },
      board: ['F..F..F.', 'F..F..F.', 'f..f..f.', 'f..f..f.', 'f..f..f.', '........', '........', '........'] },
    { name: 'Snow Globe', colors: 'SRLMC', target: 81, goals: { frost: 0, moon: 24 },
      board: ['###...###', '##.....##', '#..fff..#', '..f...f..', '..f...f..', '..f...f..', '#..fff..#', '##.....##', '###...###'] },
    { name: 'Avalanche', colors: 'SRLKC', target: 76, goals: { frost: 0 },
      board: ['ff......', '.ff.....', '..ff....', '...ff...', '....ff..', '.....ff.', '......ff', '.......f'] },
    { name: 'Frozen Lake', colors: 'SRMKC', target: 64, goals: { frost: 0 }, tag: 'hard',
      board: ['........', '........', '........', '........', '........', '........', 'ffffffff', 'FFFFFFFF'] },
    { name: 'By the Fire', colors: 'SLKC', target: 88, goals: { sun: 80, kite: 80, leaf: 80 }, tag: 'relief',
      board: ['........', '..*..*..', '........', '........', '........', '........', '........', '........'] },
    { name: 'Ridge Line', colors: 'SRLMC', target: 77, goals: { mist: 0 },
      board: ['###..###', '##....##', '#......#', '#......#', '........', '........', '........', '........'],
      mist: ['###..###', '##....##', '#......#', '#......#', '11....11', '11....11', '22....22', '22....22'] },
    { name: 'Thin Ice', colors: 'SRMKC', target: 71, goals: { frost: 0, mist: 0 },
      board: ['........', '........', '..ffff..', '..f..f..', '..f..f..', '..ffff..', '........', '........'],
      mist: ['........', '........', '..1111..', '..1..1..', '..1..1..', '..1111..', '........', '........'] },
    { name: 'Whiteout', colors: 'SRLMKC', target: 57, goals: { frost: 0, cloud: 22 }, tag: 'hard',
      board: ['#......#', '........', '..ffff..', '..f..f..', '..f..f..', '..ffff..', '........', '#......#'] },
    { name: 'The Grey Peak', colors: 'SRMKC', target: 63, goals: { grey: 0, frost: 0 }, greyHp: 14, tag: 'finale',
      board: ['........', '........', '.f....f.', '.f.Gg.f.', '.f.gg.f.', '.f....f.', '.f....f.', '........'] },

    /* ---------- 4. Kite Cliffs: sunseeds and breezes ---------- */
    { name: 'Sunseeds', colors: 'SRLKC', target: 90, goals: { seed: 3 }, seeds: { total: 3, cap: 2 },
      board: ['..s..s..', '........', '........', '........', '........', '........', '........', '........'],
      teach: { key: 'seed', title: 'Land the sunseeds', text: 'Clear what is under a seed until it reaches the ground.' } },
    { name: 'Breezy', colors: 'SRLKC', target: 86, goals: { kite: 44, leaf: 44 }, lanes: [{ row: 4, dir: 1 }],
      board: ['........', '........', '........', '........', '........', '........', '........', '........'],
      teach: { key: 'lane', title: 'Mind the breeze', text: 'After every move, the marked row shifts by one tile.' } },
    { name: 'Switchback', colors: 'SRLKC', target: 81, goals: { mist: 0 }, lanes: [{ row: 2, dir: 1 }, { row: 5, dir: -1 }],
      board: ['........', '........', '........', '........', '........', '........', '........', '........'],
      mist: ['........', '........', '22222222', '........', '........', '22222222', '22222222', '........'] },
    { name: 'Seed Slide', colors: 'SRLKC', target: 75, goals: { seed: 4 }, seeds: { total: 4, cap: 2 },
      board: ['.s....s.', '........', '........', '........', '.11..11.', '.22..22.', '........', '........'] },
    { name: 'Cross Breeze', colors: 'SRLKC', target: 62, goals: { seed: 5, mist: 0 }, seeds: { total: 5, cap: 2 }, tag: 'hard',
      lanes: [{ row: 1, dir: 1 }, { row: 3, dir: -1 }, { row: 5, dir: 1 }],
      board: ['...ss...', '........', '........', '........', '........', '........', '........', '........'],
      mist: ['........', '........', '11111111', '........', '11111111', '........', '22222222', '22222222'] },
    { name: 'Picnic', colors: 'SLKC', target: 88, goals: { seed: 5, sun: 70, leaf: 70 }, seeds: { total: 5, cap: 2 }, tag: 'relief',
      board: ['..s..s..', '........', '........', '........', '........', '........', '........', '........'] },
    { name: 'Cliff Steps', colors: 'SRLKC', target: 75, goals: { seed: 3, mist: 0 }, seeds: { total: 3, cap: 2 },
      board: ['.s..####', '.....###', '......##', '.......#', '........', '#.......', '##......', '###.....'],
      mist: ['....####', '.....###', '......##', '.......#', '........', '#...1111', '##..1111', '###.1111'] },
    { name: 'Kite Strings', colors: 'SRLMK', target: 69, goals: { kite: 45, frost: 0 }, lanes: [{ row: 5, dir: -1 }],
      board: ['........', '..ffff..', '.f....f.', '........', '..ffff..', '........', '.f....f.', '........'] },
    { name: 'Headwind', colors: 'SRLMKC', target: 55, goals: { gloom: 0, mist: 0 }, tag: 'hard', lanes: [{ row: 2, dir: -1 }, { row: 5, dir: -1 }],
      board: ['........', '........', '........', '..2222..', '..2222..', '........', '........', '........'],
      mist: ['........', '........', '........', '22....22', '22....22', '........', '11111111', '11111111'] },
    { name: 'The Grey Gale', colors: 'SRLKC', target: 60, goals: { grey: 0, seed: 3 }, greyHp: 24, seeds: { total: 3, cap: 1 }, tag: 'finale', lanes: [{ row: 1, dir: 1 }, { row: 6, dir: -1 }],
      board: ['..s.....', '........', '........', '...Gg...', '...gg...', '........', '........', '........'] },

    /* ---------- 5. Storm Coast: smog ---------- */
    { name: 'Smog Bank', colors: 'SRLMK', target: 88, goals: { smog: 0 },
      board: ['........', '........', '........', '........', '........', '..x..x..', '..x..x..', '.xx..xx.'],
      teach: { key: 'smog', title: 'Smog spreads', text: 'Match beside smog to clear it. Leave it alone for a move and it grows.' } },
    { name: 'Keep It Back', colors: 'SRLMK', target: 82, goals: { mist: 0, smog: 0 },
      board: ['........', '........', '........', '........', '........', '........', '........', 'xxx..xxx'],
      mist: ['........', '........', '........', '........', '.111111.', '.111111.', '.111111.', '........'] },
    { name: 'Chimneys', colors: 'SRLMK', target: 77, goals: { smog: 0, sun: 26 },
      board: ['........', '........', '.x....x.', '.x....x.', '.x....x.', '.x....x.', '........', '........'] },
    { name: 'Thunder Row', colors: 'SRLMKC', target: 70, goals: { gloom: 0 },
      board: ['........', '.@.@..@.', '........', '..2222..', '..2222..', '..2222..', '..2222..', '........'] },
    { name: 'Black Cloud', colors: 'SRLMK', target: 58, goals: { gloom: 0, smog: 0 }, tag: 'hard',
      board: ['........', '........', '........', '..2..2..', '.2x22x2.', '.2xxxx2.', '..2222..', '........'] },
    { name: 'Eye of the Storm', colors: 'RLMK', target: 86, goals: { drop: 70, moon: 70, kite: 70 }, tag: 'relief',
      board: ['.........', '.........', '.........', '...###...', '...###...', '...###...', '.........', '.........', '.........'] },
    { name: 'Lightning Alley', colors: 'SRLMK', target: 71, goals: { mist: 0 },
      board: ['..#..#..', '..#..#..', '..#..#..', '........', '........', '..#..#..', '..#..#..', '..#..#..'],
      mist: ['11#..#11', '11#..#11', '..#..#..', '........', '........', '..#..#..', '11#..#11', '11#..#11'] },
    { name: 'Undertow', colors: 'SRLMK', target: 64, goals: { seed: 4, smog: 0 }, seeds: { total: 4, cap: 2 },
      board: ['..s..s..', '........', '........', '........', '........', '........', 'x......x', 'xx....xx'] },
    { name: 'Storm Surge', colors: 'SRLMKC', target: 52, goals: { smog: 0, mist: 0 }, tag: 'hard',
      board: ['#......#', '........', '........', '........', '........', '........', '.xx..xx.', '#xx..xx#'],
      mist: ['#......#', '........', '..1111..', '..1111..', '..1111..', '..1111..', '........', '#......#'] },
    { name: 'The Grey Storm', colors: 'SRLMK', target: 57, goals: { grey: 0, smog: 0 }, greyHp: 18, tag: 'finale',
      board: ['........', '........', '........', '...Gg...', '...gg...', '........', 'x......x', 'xx....xx'] },

    /* ---------- 6. Aurora Night: everything together ---------- */
    { name: 'First Stars', colors: 'SRMKC', target: 86, goals: { mist: 0, moon: 25 },
      board: ['...##...', '........', '........', '#......#', '#......#', '........', '........', '...##...'],
      mist: ['11.##.11', '1......1', '...11...', '#.1111.#', '#.1111.#', '...11...', '1......1', '11.##.11'] },
    { name: 'Northern Lights', colors: 'SRLMK', target: 79, goals: { mist: 0 }, lanes: [{ row: 1, dir: 1 }, { row: 4, dir: -1 }, { row: 7, dir: 1 }],
      board: ['........', '........', '........', '........', '........', '........', '........', '........'],
      mist: ['11111111', '22222222', '........', '........', '22222222', '........', '........', '22222222'] },
    { name: 'Constellation', colors: 'SRLMC', target: 73, goals: { mist: 0 },
      board: ['...##...', '...##...', '...##...', '#......#', '#......#', '...##...', '...##...', '...##...'],
      mist: ['11.##.11', '11.##.11', '...##...', '#..11..#', '#..11..#', '...##...', '11.##.11', '11.##.11'] },
    { name: 'Moonrise', colors: 'SRLMC', target: 66, goals: { moon: 34, gloom: 0 },
      board: ['###...###', '#.......#', '#..222..#', '..2......', '..2......', '..2......', '#..222..#', '#.......#', '###...###'] },
    { name: 'The Long Night', colors: 'SRLMK', target: 55, goals: { smog: 0, frost: 0 }, tag: 'hard',
      board: ['........', '........', '........', '.ffffff.', '........', '.ffffff.', '........', '.xx..xx.'] },
    { name: 'Stargazing', colors: 'SRMC', target: 85, goals: { sun: 100, moon: 100, cloud: 100 }, tag: 'relief',
      board: ['........', '.%......', '........', '........', '........', '........', '......%.', '........'] },
    { name: 'Polar Wind', colors: 'SRMKC', target: 65, goals: { frost: 0, seed: 3 }, seeds: { total: 3, cap: 2 }, lanes: [{ row: 3, dir: 1 }],
      board: ['..s..s..', '........', '........', '........', '.f.ff.f.', '.f.ff.f.', '.f.ff.f.', '........'] },
    { name: 'Eclipse', colors: 'SRLMK', target: 58, goals: { grey: 0, mist: 0 }, greyHp: 10,
      board: ['........', '.Gg.....', '.gg.....', '........', '........', '.....Gg.', '.....gg.', '........'],
      mist: ['.....11.', '.....111', '......1.', '........', '........', '.1......', '111.....', '.11.....'] },
    { name: 'Darkest Hour', colors: 'SRLMKC', target: 48, goals: { gloom: 0, frost: 0, mist: 0 }, tag: 'hard',
      board: ['........', '........', '..2222..', '.F....F.', '.F....F.', '..2222..', '........', '........'],
      mist: ['........', '........', '........', '..2222..', '..2222..', '........', '........', '........'] },
    { name: 'Daybreak', colors: 'SRLMK', target: 52, goals: { grey: 0, gloom: 0, seed: 2 }, greyHp: 12, seeds: { total: 2, cap: 1 }, tag: 'finale',
      board: ['#..s...#', '........', '.Gg..Gg.', '.gg..gg.', '........', '..1111..', '........', '#......#'] },
  ];

  const LETTERS = 'SRLMKC', KIND = { sun: 1, drop: 1, leaf: 1, moon: 1, kite: 1, cloud: 1 };
  LEVELS.forEach((level, n) => {
    level.id = n + 1;
    level.world = Math.floor(n / 10);
    level.colors = [...level.colors].map((ch) => LETTERS.indexOf(ch));
    level.goals = Object.entries(level.goals).map(([type, need]) => (KIND[type] ? { type: 'collect', kind: type, need } : { type, need }));
    const known = FW.BALANCE && FW.BALANCE[level.id];
    level.moves = known ? known.moves : 25;
    level.stars = known ? known.stars : [1, 2, 3];
  });

  Object.assign(FW, { WORLDS, LEVELS });
  if (typeof module !== 'undefined' && module.exports) module.exports = FW;
})(typeof globalThis !== 'undefined' ? globalThis : this);
