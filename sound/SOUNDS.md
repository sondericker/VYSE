# VYSE sound list

Every sound the game makes today, rendered from the game's own audio engine. The game has no audio files: all of
it is synthesised in `src/audio/audio.ts`. These WAVs (44.1 kHz, 16-bit stereo) show what each sound is for, how
long it runs and how loud it sits in the mix. Peak levels are the in-game levels, so quiet files are meant to be quiet.

To remake them: `node scratch/soundbank.mjs sound` with the dev server running on port 5199.

Musical key throughout: **D hijaz** (D, E♭, F♯, G, A, B♭, C), root D3. The score runs at **52 beats a minute**.

## effects/ (29 sounds)

### Moving in a room
| File | When it plays |
|---|---|
| step.wav | VYSE takes a step. Alternate feet differ slightly in pitch. Also plays on redo, in the intro walk, and as the test sound for the effects-volume slider. |
| skitter.wav | VYSE steps while he is a scarab (SCARAB IS I). |
| push.wav | VYSE pushes something: stone dragged over stone, then it settles. |
| bump.wav | VYSE walks into a wall or something that won't move. Also used in the intro when the door gives. |
| wait.wav | VYSE waits a turn (Space). |
| undo.wav | Undo. |
| reset.wav | Restart the room. |

### Things happening in a room
| File | When it plays |
|---|---|
| smash.wav | Iron bars are smashed. |
| sink.wav | Something is drowned (devoured) by water. |
| die.wav | VYSE dies any other way (killing light, DEADLY…). |
| melt.wav | Ice melts. |
| dark.wav | No one is YOU any more: the torch gutters. The music turns tense at the same moment. |
| light.wav | Someone is YOU again. Also ends the intro, when the lamps take. |
| door.wav | A door opens or shuts. |
| rumble.wav | The weight of the pyramid shifts above (a floor-wide event). |
| win.wav | The room is solved: VYSE reaches the stair. |

### Sentences of light
| File | When it plays |
|---|---|
| sentence-red.wav | A red sentence forms (IS). |
| sentence-green.wav | A green sentence forms (IS NOT). |
| sentence-blue.wav | A blue sentence forms (BECOMES). |
| sentence-magenta.wav | A magenta sentence forms (GIVES). |
| sentence-yellow.wav | A yellow sentence forms (PULSES). |
| sentence-cyan.wav | A cyan sentence forms (TAKES). |
| sentence-white.wav | A white sentence forms (MUST). |
| sentence-lost.wav | A sentence breaks and none forms in its place. |

Each colour is a short chord in its own shape, so the player learns to hear the verb. A new set should keep the
seven distinct and related.

### The map, menus and notebook
| File | When it plays |
|---|---|
| enter.wav | Going into a room: the slab shuts behind you, then the lamps take. Also in the intro. |
| stair.wav | A new floor's stair opens on the map. Also at the very start of the ending (launch scene). |
| locked.wav | Trying a closed room or a floor you can't reach yet. |
| move.wav | Moving the cursor in any menu, or between rooms on the map. |
| select.wav | Choosing a menu item, or changing floor on the map. |
| back.wav | Leaving a menu, the notebook or the map. |
| on.wav / off.wav | A settings switch turned on / off. Also closing the notebook (on). |
| page.wav | The notebook opens, or a page turns. |
| erase.wav | Erasing the saved game. |
| tick-low / mid / high.wav | A volume or pace slider moves; the pitch follows the setting (one sound, three samples). |

### The opening (intro scene only)
| File | When it plays |
|---|---|
| fuse.wav | Colonel Howard Vyse lights the fuse: two seconds of hiss and crackle. |
| blast.wav | The gunpowder blast against the pyramid. The loudest sound in the game. |
| rubble.wav | Stones falling after the blast (plays four times). |

## beams/ (8 loops)
While a coloured beam is in the room it hums quietly under everything, louder the more of that colour there is.
These are 8-second samples of each colour on its own; in the game they loop and crossfade.
red (low drone), blue (middle tone), magenta, yellow (high, pulsing), cyan, white (bright chord, shimmering),
green (high shimmer), night (a low, dark rasp).

## music/ (examples)
The score is generated as it plays. It never repeats exactly, and it is made of layers that fade in and out with
the mood:
- **pad:** a slow chord of warm strings that drifts between four shapes, one change every 4 bars.
- **ney:** a breathy flute that plays a few long notes, then rests.
- **oud:** sparse low plucks, with a far-off frame drum inside the chambers.
- **tense:** a heartbeat, a close cluster and a low growl.
- **alien:** glass bells, telemetry pips and a breathing machine. There is more of it the higher you climb.

| File | Mood | Where |
|---|---|---|
| menu-title-and-map.wav | menu | Title screen, map, settings. Outside air with wind and crickets. |
| room-early-floors.wav | room | Inside a chamber on floors 0–3: pad, ney, oud and drum; almost no alien. |
| room-deep-floors.wav | room | The same mood on floors 7–9: full alien layer (bells, pips, machine). |
| tense-no-one-is-you.wav | tense | No one is YOU: heartbeat and cluster; the melody stops. |
| won-room-solved.wav | won | The moment after a room is solved, before you leave. |
| ambience-outside.wav | air only | The desert behind the title/map: gusts, sand, crickets. No music. |
| ambience-inside.wav | air only | Inside the pyramid: drips, the torch crackling, stone settling. No music. |

Moods change with a slow crossfade (about a second; tense comes in faster). Behind a pause menu the music is
muffled (low-passed at 700 Hz).

If you write your own music, these are the pieces the game needs:
1. A **menu/outside** piece.
2. A **room** piece, ideally in layers or stems so it can thin out or turn alien as you climb.
3. A **tense** variant that can crossfade in at any moment and back out.
4. A short **won** lift.

All of it must loop seamlessly, in D hijaz or something that sits with the sentence chords. Separate **ambience** loops (outside, inside) play under the music on their own volume slider.

The ending (launch scene) currently uses only stair.wav. It has no music of its own, so a launch cue would be new.
