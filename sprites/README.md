# VYSE sprites

Every tile and sprite the game draws, exported as PNGs by the game's own drawing code. The game does not load any of
these files: it draws everything in code each time (src/render, src/ui). This folder is a picture of what it draws,
for reference and for making art outside the game.

Each folder has a `_sheet.png` contact sheet. `_contact-sheet.png` here shows every picture, small, folder by folder.
Backgrounds are transparent unless the art has its own (rooms, hall murals, the examine turntable's shadow).

## Regenerating

With the dev server running (`npm run dev`, port 5199; set `PORT` for another):

```
node tools/sprites/save.mjs sprites
```

That empties and redraws every folder below and remakes all the sheets. To redraw only some folders:
`node tools/sprites/save.mjs sprites tiles,critters`. The drawing is in `tools/sprites/draw.ts`; add a new piece,
state or creature there when the game gains one.

## Folders

| Folder | What | Size |
|---|---|---|
| `pieces/` | Every kind of piece in the rooms (src/core/words.ts Kind), in the states the renderer draws differently: stairs (chained, open, barred, breaking), doors and gates open and shut, plates held, braziers burning, coal put out, torches of every light colour, mirrors at each 30° step (`mirror` is 30°), pivot mirrors, and mirrors on each of the three rails (`mirror-rail` is the first), prism / combiner / splitter, filters of every colour, sleepers in lamp light and cold, the watching eye, things that are I (eyes open), rocks that are HOT / GLOW / CLEAR / FLOAT / COLD, the room's own sealed rules (crystal, tablet). Drawn at the foot of the pyramid. | 256², hex 160 wide |
| `vyse/` | VYSE himself: awake and asleep, facing each of the six ways, three walking gaits, pushing, bumping, dazzled, waking, and each of his idle businesses (look, watch, hat, brow, whisker, shift, peer, torch, shiver, swat, yawn, sneeze, doze). | 256² |
| `crystals/` | Every crystal colour loose, set in a socket, and speaking; the sleeping crystal asleep and woken; a clear crystal woken; red facing each of the six ways. | 256² |
| `tablets/` | A tablet for every noun and sign, plain and lit red; ROCK lit in every other light; VYSE's cartouche before he knows his name. | 256² |
| `glyphs/` | The sign hieroglyphs as drawn on tablets. | 256² |
| `nouns/` | The noun pictures (also used small on tablets, in sentences and in the notebook), and VYSE's blank one. | 256² |
| `pieces-by-floor/floor-N-name/` | The pieces whose look changes as the pyramid turns into a ship (stairs, crystals, tablets, mirror, glassware, filter, torch, stone, eye, walker, shaft, cat), once for each of the ten floors. | 256² |
| `deeper/` | The deeper world's art: the temple cat sitting, stalking, torn, asleep, in the sun, pouncing, and facing each way; the crocodile basking 0-3, snapping, out of the water, and in its pool; glass, sand fusing to glass, the shaft of daylight each way, the cinder, coal being quenched and relit; a sleeper and VYSE in daylight. | 256² |
| `creatures/` | The small creatures of the rooms (src/render/creatures.ts): lizard (still, running, push-up, basking, snapping, the ship's), mouse (sniffing, grooming, running, freezing, nibbling, the ship's), crumb, fish (and rising, and the ship's), moth (flying, sitting, the ship's), gnat, dragonfly (flying, darting, perched), and the wall cat (sitting, watching, yawning, slow blink, feint, tail flick, alarmed, asleep, washing, the ship's). Drawn four times their size in a room, smaller where that would not fit (the gnat, moth and crumb larger, being tiny). | 256² |
| `critters/` | All 30 kinds of small life in the rooms and halls (src/render/critters): cobra, viper, scarab, ants, centipede, scorpion, spider, cricket, agama, gecko, fly, mantis, antlion, solifuge, millipede, bat, toad, silverfish, skitter, triskel, eelpede, hexlizard, larva, blinker, drone, nanites, floater, nutcrab, prismite, reeler. The earthly ones also as they look high up (`-high`, tinted toward the ship's blue-grey). Each turned to face right and scaled to fill the picture, so their sizes are not to scale with each other. | 256² |
| `tiles/floor-N-name/` | Each floor's stone, painted by its own Stone (src/render/stone.ts): `room.png` (a small sample room in full light, with walls, a pillar, a grating and a fallen lintel), ten floor hexes, a floor hex beside a wall, a wall top, a wall with its lit face, a pillar, a wall edge, the grille, the lintel, a rim stone, a floor inlay, and a carved stone with its slab. | hexes 224² (hex 160 wide); room and carved stone their own size |
| `tiles/water/` | Water: open, a pool alone, and with shores on each side. | 224² |
| `murals/signs/` | The painted panel of each sign on a room's far wall. | 440×180 |
| `murals/scenes/` | The scene inside each panel (also on used tablets in the examine view), mid-play. | 320×200 |
| `murals/halls/` | Each floor's painted hall wall on the map, with the leaning wedges past it on the top floors. | their own size |
| `murals/guardians/` | The guardian painted under each floor's stair on the map. | 296² |
| `examine/` | The examine view's turntable models of each piece, the floor inlay, and (`examine/tiles/floor-N-name/`) each floor's floor, wall, grille and lintel blocks. | 320² |
| `intro/` | The shadow-play figures of the opening and closing films: VYSE standing, walking, with his torch, pushing, crouching; his hat, the torch flame, the keg rolling and standing, camel, jackal, birds flying and perched, a palm, the moon. Scaled to fill the picture. | 256² |
| `ui/` | The round buttons of the touch screen (menu, undo, reset, book, eye, wait), the colour-blind aid's mark for each light, and a sentence in each verb colour as the screen writes it. | 128²; sentences their own size |
| `cursor/` | The mouse cursor images, copied from src/images. | as in the game |

## What is not here, and why

- **Lighting and gloom.** Rooms are drawn here in full, even light. In the game each room is multiplied by a light map
  (torches, beams, darkness), so it looks warmer and darker there.
- **Every frame of every animation.** One frame of each thing, plus key poses where the pose really differs.
- **Beams of light, sparks, motes, dust, and other particles.** These are effects drawn along paths, not sprites.
- **Fonts and text-only UI** (menus, the notebook's pages, key caps and controller button labels): text, not art.
- **The scrapbook photographs** in src/images/scrapbook: photographs, not drawn art.
- **The level designer's own palette icons** (src/ui/designer): they are the same piece drawings shown here.
