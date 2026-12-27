# Fairweather in 3D: the plan

27 December 2026. An alternative way to see the same game. 2D stays the default.

Marks used below: **[found]** comes from a source in the research notes. **[ours]** is our own design choice or arithmetic and still has to be proved by playing.

## 1. The idea in one paragraph

The board becomes a small toy stage standing in a living miniature landscape. Sprites are glossy, rounded toys with real depth. The weather happens in the space around and in front of the board: storms gather above it, comets fly towards you before they fall, wind bends the grass on its way to the row it clears. The puzzle itself stays calm, flat enough to read at a glance, and exactly as fair as in 2D.

## 2. Rules we do not break

1. **Same game.** Rules, levels, scores, sounds, timing and saves are shared. Switching changes the picture and nothing else, even in the middle of a level.
2. **Reading the board comes first.** If an effect looks great and makes a sprite harder to recognise, the effect loses. Players of Marvel Puzzle Quest filled 604 replies when a recolour made two gems look alike **[found]**.
3. **The camera is still while you think.** It moves only for big moments, a little, and settles back.
4. **No more than three flashes a second**, measured with the same test as 2D. One limiter allows one large flash a second. Anything refused a flash darkens, moves or shifts colour instead.
5. **It must run on an ordinary phone.** 60 frames a second while things move.
6. **2D is always the way out.** If 3D cannot start, or crashed last time, the game opens in 2D and says so.

## 3. How it fits into the game we have

The board logic (`stage.js`) already describes everything that happens: where each sprite is, and calls such as "gust here", "comet from here to there", "rainbow over the board". 3D is a second set of answers to those calls.

| New file | What it does |
| --- | --- |
| `three/three.min.js` | three.js r188, MIT licence, one local file, about 200 KB to download. Fetched only when 3D is chosen |
| `three/toy.js` | The toy material and the shapes of every sprite and prop |
| `three/world.js` | Camera, light, board, drawing, glow, final colour. Stands in for `gfx.js` |
| `three/places.js` | The six landscapes |
| `three/fx3.js` | Every effect. Stands in for `fx.js` and `life.js` |
| `three/stage3.js` | The board view: takes the 2D one and replaces only how it is drawn and touched |

Tested already: the packed library loads by double-clicking the page, with no server.

**Why the older WebGL 2 renderer and not WebGPU:** the three.js manual still calls the WebGPU renderer experimental, its first frame took 167 to 344 ms against 32 ms in one comparison, and it is a bigger download **[found]**. Nothing in this plan needs it.

## 4. Camera and board

| Choice | Value | Why |
| --- | --- | --- |
| Tilt of the board to the eye | 12° | The far row keeps about 90% of the near row's area. At 30° and a wide lens it would keep 65% **[ours, geometry]** |
| Lens | 25° | A narrow lens reads as a miniature **[found]** and keeps cells even |
| Turn to the side | none | Identical pieces seen from different angles are harder to match **[found]** |
| Board width | same as 2D | Touch size must not shrink |
| Touch | finger cast onto the board's plane, then to a cell | Tall pieces must not steal taps |
| Sprites | about 85% of a cell wide, 40% deep | Room between silhouettes |
| Picked up | lifts 0.15 cell, 8% bigger | |
| Zoom in big moments | at most 5% | |
| Shake | at most 0.1 cell, off with the setting | |

The mouse may shift the *landscape* slightly for depth. It never moves the board.

## 5. The look

**One toy material for everything**, so the world feels made of the same stuff. In layers: a colour ramp whose shadows shift hue instead of turning grey; an inner glow that fakes thickness; light shining through from behind; a drawn studio reflection with crisp soft-box shapes; a rim in the sky's colour; one small, hard highlight. No true see-through glass: it draws the scene twice **[found]**.

**One fixed key light** from the upper left, so equal sprites always look equal. A dark, soft contact shadow lies under every piece. Four effect lights (lightning, comets, prism) are part of the material and always present, because adding lights while playing forces a pause to rebuild shaders.

### Sprites

| Sprite | Shape in 3D | Material |
| --- | --- | --- |
| Sun | Domed face, ring of puffy rays | Warm, glows from inside |
| Drop | Full teardrop | Fake glass, bright lower edge |
| Leaf | Curved leaf with a raised rib | Satin, light shines through |
| Moon | Rounded crescent and a small star | Pearly |
| Kite | Faceted diamond, cross ribs, tail with bows | Lacquer |
| Cloud | Cluster of balls shaded as one | Soft, no shine |
| Gust | Glassy swirl with two arrow fins | Glows |
| Comet | Plump star with a short tail | Glows |
| Thunderhead | Storm cloud lit from inside, with a bolt | Pulses |
| Prism | Cut crystal with moving rainbow facets | Glows |

Faces are the ones from 2D, laid on the front. Moods, blinking, breathing, hopping and squashing all carry over, since the board logic already does them.

Obstacles: gloom as heavy grey tiles with a scowling cloud, frost as a block of ice around the sprite, mist as low fog on the tile, smog as a grubby cloud, sunseeds with a real parachute, the Grey One as a big storm cloud.

## 6. The effects

Every effect has three beats: a wind-up, an early peak, a long fade. Just before a hit the scene darkens 10 to 20%, so the hit needs less light.

| Moment | What you see |
| --- | --- |
| Match | Squash, swell, then a burst into chunks made of the sprite's own stuff, a thin ring, a puff. Neighbours rock |
| Gust | Curling ribbons spiral *around* the row like a screw, leaves and chunks fly out towards the edges, grass outside leans with it |
| Comet | Jumps out of the board towards you, turns, dives. Its light slides over the sprites below, tighter as it nears. Impact: shrinking white core, growing ring, chunks that bounce |
| Thunderhead | A real cloud swells above the tile and darkens, motes rise, bolts grow downwards in 80 ms, strike, then fade once. Never a flicker |
| Prism | The crystal lifts and turns, a fan of colour opens, curved beams rise over the board and land on each matching sprite |
| Sunburst | The clouds part, three shafts of light with dust in them come down |
| Crosswind, Squall, Jet Stream | Two or three wind screws crossing; the Squall becomes a small tornado |
| Supercell | A wide storm rolls over the whole board, many bolts in turn |
| Meteor Shower, Starfall | Streaks across the real sky first, then the stars fall in front of the camera, one after another |
| Double Rainbow | Two arches rise in front of the board, the second fainter and with its colours reversed, as in nature |
| Golden Hour | The camera eases back, the sun comes out, every remaining move becomes a light that dives in |

| Moment | Freeze | Slow motion | Camera |
| --- | --- | --- | --- |
| Match | none | none | none |
| Special | 55 ms | none | tiny kick |
| Pair | 80 to 110 ms | brief | 2 to 4% push |
| Win | as in 2D | as in 2D | slow ease back |

## 7. The six places

Each has ground, water with waves, props, moving life and weather. All of it is built by code and shares the wind.

| Place | In 3D |
| --- | --- |
| Dawn Meadow | Rolling grass that bends in the wind, windmill, cottage, blossom trees, lake, mountains, petals |
| Rain Harbour | Stacked houses with lit windows, lighthouse with a turning beam, rocking boats, light rain, rings on the water |
| Frost Peaks | Snowy peaks, firs, frozen lake, cabins with smoke, snowman, glittering snow |
| Kite Cliffs | Rock stacks in a bright sea, waterfalls, white village, kites on strings, balloons |
| Storm Coast | Rolling waves with foam, lighthouse on its rock, storm clouds that light up when you play thunder |
| Aurora Night | Curtains of light behind dark peaks, tents and a campfire, fireflies, lake |

As now, a place starts subdued and gains colour as you win.

## 8. Phones

| | High | Medium | Low |
| --- | --- | --- | --- |
| Sharpness (pixels per point) | 2 | 1.5 | 1 |
| Glow | five steps | three steps | none, painted glows only |
| Edge smoothing | 2x on sharp screens, 4x on others | the same | the same |
| Particles at once | 1,500 | 500 | 250 |
| Grass and props | all | half | few |

- It starts sharp everywhere, because blurry sprites are harder to read. Phones start with fewer particles, less grass and simpler shapes. Then it watches how fast frames arrive. It must not mistake an iPhone in Low Power Mode, which is capped at 30, for a slow one.
- After a few idle seconds it draws 30 frames a second, to save battery and heat.
- Graphics memory stays under 150 MB. iPhones can close a heavy page without warning **[found]**, so a note is written when 3D starts and cleared when it closes properly.
- All effects are drawn once behind the loading screen. Otherwise the first lightning bolt would stutter.

## 9. The switch

Settings, under *Picture and comfort*: **3D view**, off by default, and a small **2D / 3D** button on the title screen. The change is a short crossfade, works in the middle of a level, and is remembered. Reduced effects and reduced motion keep the 3D look but stop camera moves, shake and idle motion.

## 10. Order of work, and the test at each step

1. **One stormy board.** Storm Coast, all six sprites, Thunderhead and Starfall. *Continue only if it clearly beats 2D in screenshots and film, reads as well, and holds 60 frames a second here.*
2. **All sprites, specials, obstacles and pairs.** *Every event in the game plays with no errors.*
3. **All six places.**
4. **The switch, loading, falling back to 2D.**
5. **Polish and proof.** All 60 levels on the real screen, the flash test, seven screen sizes, Safari on a simulated iPhone, memory and speed.
6. **Online**, once all of that passes.

## 11. What could go wrong

| Risk | Answer |
| --- | --- |
| Harder to read than 2D | Compare both side by side in grey and in simulated colour blindness. Fix the sprites, not the player |
| Phones get hot | The three levels above, fewer see-through layers, 30 frames when idle |
| The page is closed by the phone | Low memory use, saving after every move, reopening in 2D |
| More flashing than 2D | Same test, stricter rule |
| Looks like plastic from 2005 | Hue-shifted shadows, soft-box reflections, a tight palette, no grey |

## 12. What only people can tell us

The best tilt (0°, 12° and 20° are worth comparing), whether 3D makes matching slower, and how warm a real phone gets. No source we found settles these.

## 13. As built, 27 December 2026

All of steps 1 to 5 are done. What turned out differently:

- **The board has its own light.** At first each place lit the sprites, and they looked different everywhere. Now a sun is the same sun in all six places.
- **A limiter for light.** The more light is on screen, the gentler each new glow becomes, recovering slowly, like an eye. Without it some big pairs reached four flashes in a second.
- **The board is drawn before the landscape**, so nothing hidden behind it is painted. With lighter edge smoothing this roughly halved the time a large, sharp screen needs.
- **The Squall is crossing winds and a storm**, not a separate tornado, and the Sunburst's clouds do not part yet. Both could still be added.
- **The flash test itself was improved.** It used to look at scattered pixels, so a thin bolt could pass for a flashing patch. Now it averages every pixel, for 2D and 3D alike.
- **Not possible to test here:** a real phone. Heat, battery and the feel of it are open.

Measured on an M1 computer: 9 ms a frame at 1440 by 900 on a sharp screen and 4 ms at phone size when the computer is otherwise idle, about double when it is busy. All 60 levels were won in 3D by a simulated player with no errors and no wrong pictures. It also ran in Safari on a simulated iPhone 16 Pro.

## 14. Second version: the show moves to the board, 27 December 2026

The first version put too much of its spectacle into the scenery, and its effects were mostly the 2D ones with depth. This version gives the board and the sprites effects of their own (`three/show.js`).

- **A board with a body.** Every tile is a block on springs. Hits run through the board as waves, tiles turn over, and the whole board rocks.
- **Sprites break into themselves.** Each is cut into up to nine pieces that tumble, bounce and sometimes fly past the camera. Each kind also has its own ending: flares, a splash, a whirl of leaves, stardust, ribbons, fluff.
- **A lens that opens.** In big moments the camera goes close and wide while the board stays the same size, so things coming towards you grow enormously. This replaces rule 3 and the 5% zoom limit in section 4: the camera is still while you think, but swings by up to about 30 degrees when something goes off. *Screen shake* or *Full effects* turned off keeps it still.
- **New specials.** A tornado that lifts sprites up its funnel, a storm that pulls them off the board before it strikes, comets on burning cloud that leave a crater, a prism you walk around.
- **New pairs.** Two specials rise, circle and slam together first. The Squall is now one giant tornado, which the first version was missing.
- **Steadier than it sounds.** The camera keeps to one side per moment, and darkness lingers between hits. Both came out of the flash test.

Research notes: `research_notes/Fairweather in 3D/` (tools, effects, play and comfort).
