# Vyse: what the player discovers, about what, and when

This is the living map of the game's discoveries. Vyse is a game about finding out that the
things you have do more than you thought. This document says, for every piece, what the player is
meant to find out about it and where in the game that happens.

**The guiding principle is the player's discovery.** Not every room reveals a new ability of a
piece. Many rooms should ask the player to use what they already know in a way they had not
considered, or to bring two known things together. A room's "aha" can be a new ability, a new use
of a known one, or a meeting of two; what every room must have is a moment where the player sees
something they did not see before. The tables below say where each new ability is first found;
the rooms between those are the ones where the player finds out what the abilities are good for.

How to read it:

- **Taught** means a room cannot be finished without the discovery. The player will have it after
  that room.
- **Offered** means a room allows it (a shorter or more elegant way) but another way exists. Many
  players will miss it; that is intended. The game should have more to find than anyone finds on
  one climb.
- **Demanded** means a later room assumes the discovery and builds on it, usually with something else.
- A discovery marked *(room to be set)* has a place in the plan but its room is still with the
  designers. Fill it in when the room is accepted; move it if the room moves.

Keep this current: when a room is added, changed or cut, update its lines here in the same commit.
The rules themselves are in [PUZZLE_BRIEF.md](PUZZLE_BRIEF.md); this file is about what the player
comes to believe, not what the engine does.

## The shape of the climb

| Tier | Name | What opens up |
| --- | --- | --- |
| 0 | The Causeway | Light makes rules. Your own body is part of the light's path. A rock is more than a weight. |
| 1 | The Antechamber | Some things are tall and some are low. You are not always the explorer. Doors, plates and gates answer to light and weight. |
| 2 | Hall of Bronze Mirrors | The light's path is yours to lay. Words can be turned round. A rule can be unsaid by another colour. One beam can become three. |
| 3 | The Nile Galleries | Things can be lost for good, and that can be useful. Things can work while you stand still. |

Tiers 4 to 8 are not designed yet. The materials system (below, "Materials") is planned for tier 3 (its natural pieces) and tiers 4 to 8 (its alien ones).

Pieces the owner has asked for in the later tiers (not yet in the engine unless noted):

- **Killing light:** a beam that kills Vyse where it falls. Shadows become shelter: a pushed rock, a low scarab carrying VYSE, your own timing. The strongest fit for the light motif.
- **Fire:** a HOT thing that burns what is MELT (stencils, scarabs, doors). HOT and MELT already exist in the engine; fire itself does not.
- **Teleport holes:** paired holes; what enters one leaves the other. Best if light goes through them too, so a rule or a shadow can be carried across a room.
- **Water:** already in the engine (SINK, FLOAT), first taught in tier 3.

## Discoveries by piece

### Light and words

| # | The player finds out that... | Tier | Room | Kind |
| --- | --- | --- | --- | --- |
| L1 | Standing where a red word and a blue word meet makes the rule true for you | 0 | 0-1 | Taught |
| L2 | Out of the light the rule is gone: you can be no one | 0 | 0-2 | Taught |
| L3 | A stencil can be pushed, and the beam carries its word from where it stands | 0 | 0-3 | Taught |
| L4 | A beam remembers only the last stencil it passed | 0 | 0-4 | Taught |
| L5 | A rule holds only on the tile where both words fall, not in the whole room | 0 | 0-5 | Taught |
| L6 | Carved rules hold everywhere; lit rules only where lit | 0 | *(not taught: dropped from 0-3)* | Taught |
| L7 | A stencil of the wrong colour does nothing to a beam | 1 | 1-4 (weakly) | Taught |
| L8 | Taking a stencil out of a beam unsays the rule, and sometimes that is the goal | 1 | 1-4 | Taught |
| L9 | The goal is whatever the light calls WIN, not always the ankh | 0 or 1 | 1-7 | Taught |

### Vyse's own body

| # | The player finds out that... | Tier | Room | Kind |
| --- | --- | --- | --- | --- |
| V1 | Your body stops light: you cast a shadow down the beam you stand in | 0 | 0-5 | Taught |
| V2 | Pushing something along a beam, you always shadow it from the lamp behind you | 0 | 0-6 | Taught |
| V3 | Your shadow is a tool: you can cut a rule by standing in the way | 1 | 1-2 | Taught |
| V4 | Your weight holds a plate | 1 | 1-1 | Taught |
| V5 | You can give up being VYSE on purpose and wait while the room works | 3 | 3-5 | Taught |

### The stencil as an object

| # | The player finds out that... | Tier | Room | Kind |
| --- | --- | --- | --- | --- |
| S1 | A stencil is a block: it can be in the way, and it can be pushed into the way | 0 | 0-4 | Taught |
| S2 | Light passes through a stencil, so it never shadows what is behind it | 0 or 1 | 1-4 | Taught |
| S3 | A stencil can hold a plate (and still say its word if a beam crosses the plate) | 1 | 1-4, 1-6 | Taught |
| S4 | A stencil can be drowned to unsay a rule for good | 3 | 3-5 (seen only by failing) | Taught |

### The rock

| # | The player finds out that... | Tier | Room | Kind |
| --- | --- | --- | --- | --- |
| R1 | A rock cannot be pushed until a rule says so, and then only where the rule reaches | 0 | 0-6 | Taught |
| R2 | A rock is a shutter: put in a beam it cuts the rule beyond it | 0 | 0-6, 0-7 | Taught |
| R3 | A rock can be named by the light like anything else: it can be the goal | 0 or 1 | 1-7 | Taught |
| R4 | You can be the rock (ROCK ━ VYSE): a body that is tall and that nothing pushes | 1 | 1-7 | Taught |
| R5 | A rock holds a plate | 1 | 1-1 | Taught |
| R6 | A rock fills sinking water and makes a crossing | 3 | 3-7 | Taught |
| R7 | A rock shutters one branch of a crystal and leaves the others | 2 | 2-3 | Demanded |

### The scarab

The piece the first players never understood. Its uses must be necessary, not decorative.

| # | The player finds out that... | Tier | Room | Kind |
| --- | --- | --- | --- | --- |
| B1 | The scarab is low: a beam passes over it and still reaches what is behind | 1 | 1-2 | Taught |
| B2 | You can walk over a scarab unless it is PUSH | 1 | 1-6 | Taught |
| B3 | As VYSE, the scarab walks down a beam without cutting it: the one body that carries a word past itself | 1 | 1-3 | Taught |
| B4 | A scarab holds a plate without blocking the light across it | 1 | 1-3, 1-7 | Taught |
| B5 | Two bodies named VYSE move together, and a wall can separate their steps | 1 | 1-2 | Taught |

### Doors, plates and gates

| # | The player finds out that... | Tier | Room | Kind |
| --- | --- | --- | --- | --- |
| D1 | A door is nothing until the light says SHUT | 1 | 0-7, 1-2 | Taught |
| D2 | A shadow opens a door | 1 | 0-7 (first seen), 1-2 | Taught |
| D3 | A shut door is tall: it cuts the light behind it, so one door can open another | 1 | 1-5 | Taught |
| G1 | A gate is open while every plate is held | 1 | 1-1 | Taught |
| G2 | A shut gate is tall: opening it lets a beam through, closing it cuts a rule | 1 | 1-7 | Taught |
| G3 | A gate does not come down on what stands in it | 1 or 3 | 1-1 (now taught) | Offered |

### Mirrors and the crystal

| # | The player finds out that... | Tier | Room | Kind |
| --- | --- | --- | --- | --- |
| M1 | A mirror turns a beam, and which way depends on the face it meets | 2 | 2-1 | Taught |
| M2 | A mirror writes the word backwards: most words become nonsense | 2 | 2-1 | Taught |
| M3 | A stencil placed after the mirror names the turned beam | 2 | 2-1 | Taught |
| M4 | A mirror that can be pushed lets you lay the light's path | 2 | 2-2 | Taught |
| M5 | TON read backwards is NOT, and NOT read backwards is TON | 2 | 2-5 | Taught |
| M6 | LIVE read backwards is EVIL | 2 or 3 | *(not used yet)* | Offered |
| M7 | A mirror is also just a block | 2 | *(none: 2-4 was cut)* | Demanded |
| C1 | A crystal sends a copy of the beam out of each side | 2 | 2-3 | Taught |
| C2 | Blocking one branch leaves the others | 2 | 2-3 | Offered (the shortest line parks the weight, then cuts the word itself) |
| C3 | A pushed crystal moves the whole fan | 2 | 2-6 | Taught |

### NOT and the green light

| # | The player finds out that... | Tier | Room | Kind |
| --- | --- | --- | --- | --- |
| N1 | NOT takes a property away where it falls with the rule | 2 | 2-5 | Taught |
| N2 | NOT beats a carved rule | 2 | 2-7 | Taught |
| N3 | NOT can be turned on yourself (stop being VYSE on one tile) | 2 or 3 | *(not used yet)* | Offered |

### Water, and things that live

| # | The player finds out that... | Tier | Room | Kind |
| --- | --- | --- | --- | --- |
| W1 | Sinking water takes what enters it, and is used up | 3 | 3-1 | Taught |
| W2 | Water is only dangerous where the rule says SINK | 3 | 3-7 | Taught |
| W3 | A thing that FLOATs crosses | 3 | 3-4 | Taught |
| A1 | A LIVE thing walks on its own and turns at a wall | 3 | 3-3 | Taught |
| A2 | A LIVE thing pushes: it is a porter that goes where you cannot | 3 | 3-3 | Taught |
| A3 | It stops the moment it leaves the light: you stop it with a shadow | 3 | 3-3 | Taught |
| A4 | EVIL is only EVIL where lit; in shadow it is safe | 3 | *(not built: EVIL rooms hard to read)* | Taught |
| A5 | TON pins one thing in a chain of pushes | 3 | *(not built)* | Taught |

### Materials: things that react with things

Light is one system among several. These pieces react with each other on their own, and the light
can add to them or take from them. The rules are in [PUZZLE_BRIEF.md](PUZZLE_BRIEF.md) under
"Materials". The showcase rooms are now in the game: Kindling is 3-2, and the rest are tier 5 (5-1 to 5-7); they are proofs of the
system, not yet placed in a tier, so the Room column names the showcase room that teaches it and the
Tier column says where it should be found.

**Low and high.** The natural materials (water, sand, coal, wood, braziers) belong low: they fit the
Nile Galleries (tier 3) and the temple floors, and can carry rooms there with no beams at all. The
alien ones belong high and get stranger as the player climbs: ice, the ship's cold in a desert
pyramid (tier 4 up); floes; killing light, the ship's defences (tier 4 to 5 up); portals, ship
machinery (tier 5 up). Steam goes anywhere water and heat meet.

| # | The player finds out that... | Low / high | Tier | Room | Kind |
| --- | --- | --- | --- | --- | --- |
| X1 | Pushed ice slides until something stops it, so you have to give it something to stop against | high | 4 | 5-1 | Taught |
| X2 | Hands do not touch a coal; pushing a rock into it moves it | low | 3 or 4 | 5-2 | Taught |
| X3 | Coal melts the ice beside it (ice never comes to rest next to a coal) | low + high | 4 | 5-2 | Taught |
| X4 | Ice pushed into water is not lost: it freezes the first water it meets into a floe you can cross | high | 4 | 5-3 | Taught |
| X5 | A second ice glides over the first floe and freezes the next water; so does anything over a floe | high | 4 | 5-3 | Taught |
| X6 | A floe is slippery: you slide across it and off the far side, into the river if that is what is there | high | 4 | 5-3 | Taught |
| X7 | A coal pushed into water boils it away and goes out; the steam it leaves can be walked through | low | 3 or 4 | 5-4 | Taught |
| X8 | Steam stops light: a shadow you can put where there was water | low | 4 | 5-4 | Taught |
| X9 | Some light kills: standing in it burns you; a rock in it is shelter, and pushing a rock up the beam shelters you as you go | high | 4 or 5 | 5-4, 5-6 | Taught |
| X10 | Killing light melts ice and burns wood to coal, so neither is shelter; a sinking rock is no shelter either | high | 5 | 5-4, 5-6 | Taught |
| X11 | Killing light is heat: it melts what you need melted, if you let it reach | high | 5 | 5-6 | Taught |
| X12 | Ice is a pusher that can go where you cannot stand: it shoves a rock out of a beam and melts there | high | 5 | 5-6 | Taught |
| X13 | A ring and its twin are one place: step in, step out of the other | high | 5 | 5-5 | Taught |
| X14 | Sliding ice keeps going out of the twin ring, so you can throw it where you could never push it | high | 5 or 6 | 5-5 | Taught |
| X15 | A beam goes into a ring and out of its twin, word and all; something tall on the twin stops it | high | 6 | *(room to be set)* | Taught |
| X16 | Wood is a crate you can push, and next to heat it becomes a coal where you put it | low | 3 or 4 | 3-2 | Taught |
| X17 | Fire runs down a touching line of wood in one turn: a fuse | low | 4 | 3-2 | Taught |
| X18 | A cold brazier is kindled by heat and then is a lamp, and hot itself | low | 4 | 3-2 | Taught |
| X19 | Burnt wood is coal: low, so light passes, but solid, so you can wall yourself out with your own fuse | low | 4 or 5 | 3-2 | Demanded |
| X20 | Sand stops a slide | low | 4 | *(room to be set)* | Offered |
| X21 | Heat melts a floe back to water, and whatever stood on it drowns (or fills it, if it is a rock) | high | 6 | *(room to be set)* | Taught |
| X22 | The light can give heat: a rock lit HOT melts ice, and your hands can no longer push it | high | 6 or 7 | *(room to be set)* | Taught |
| X23 | White light can take heat away: a coal that is NOT HOT can be carried by hand, and melts nothing | high | 7 | *(room to be set)* | Taught |
| X24 | Boil to shade, then bridge in the shade: the order of the reactions is the puzzle | high | 7 or 8 | 5-7 | Demanded |

## Things a player may never find (and that is fine)

Keep a list here of discoveries no room demands. They reward the curious and give a second climb
something new.

- Being two things at once to step through a place one body cannot. *(candidate)*
- A stencil holding a plate while still naming the beam that crosses it. *(candidate)*
- Standing in an open gate so it cannot close. *(candidate)*
- LIVE turned to EVIL by a mirror. *(candidate)*

- ICE ━ VYSE: you are the ice, and you slide. *(candidate)*
- A fire lamp's beam through a ring, coming out where it burns something you could not reach. *(candidate)*
- A floe that a coal melts under a rock, so the rock fills the river where it could never be pushed. *(candidate)*

## Change log

- 2026-12-20: first version, written with the brief for the 28-room redesign. Rooms 0-1 and 0-2
  are fixed as the two lessons; every other room number is waiting on the designers.
- 2026-12-20 (evening): room numbers filled in from the draft tiers in `scratch/design/`
  (tiers 0-3, reviewed by the playtester, not yet moved into `src/levels/`). Room 2-4 was cut and
  room 3-6 left open; both are reserved for material rooms. L6, M6, M7, N3, A4 and A5 are not
  taught by any room yet. The game is now called Vyse.
- 2026-12-20: the Materials table (X1 to X24) and the showcase rooms m-1 to m-8 in `levels/materials.ts`.
- 2026-12-20 (late): first release. Draft tiers 0-4 moved into `src/levels/`; the materials rooms placed as
  3-2 (Kindling) and tier 5 (the rest, in their old order). Tier 4's sun became the fire lamp, which now
  spares low things; its star-wells stay a separate piece from portals. 2-4 and 3-6 are still empty;
  Cage (3-7) and The Barque (4-7) are no longer called exams. 4-3 and 4-7 are known to be weak.
