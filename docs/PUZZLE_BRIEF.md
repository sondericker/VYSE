# Vyse: puzzle design brief

Vyse is a grid puzzle game set in a pyramid. Rules are made of light: a lamp throws a beam, a
stencil in the beam loads it with a word, and where a red noun and a blue property fall on the same
tile, the rule holds for the matching object on that tile. The explorer is called Vyse.

This brief is for the designers of the 28 rooms. Read all of it before drawing a room.

## Why the rooms are being redone (the player's verdict on the first 14)

The owner played all 14 first rooms and said, in their words:

- "I never found a puzzle that wasn't instantly solved, or if I didn't understand it right away I
  would solve it on accident. There was no game really, no thought required, no discovery of how
  pieces worked."
- "I never did learn what good the scarab was, but I still solved everything it was in easily."
- "The first few puzzles can be fairly easy to get the rules explained, but then we really need to
  make people think."
- "Try to avoid just making complicated puzzles that take many steps to solve as a way to increase
  difficulty. Those puzzles are hard but not fun."
- "The fun puzzles that are hard are when you have to use what you have in a way that you hadn't
  considered yet. This should be the hallmark of the game. You are given tools (like a rock) that
  have more than one use and the player needs to learn over time the different ways each thing can
  be used."
- "Every puzzle doesn't bring in a new mechanic; sometimes you need to use what you know, maybe a
  few things together."
- "The fun comes when you learn that things work in hidden ways that the player has to learn to
  navigate the world. And it opens up along the way."

The lab agreed with them: in the old rooms the scarab could be deleted and the room was still
solvable, and a player who just kept moving finished some rooms 30% of the time.

## The standard every room must meet

1. **One idea, stated in one sentence.** Each room has an "aha": a use of a piece, or a meeting of
   two pieces, that the player has not needed before. Write it down first, then build the smallest
   room in which nothing else works.
2. **The obvious plan must fail, visibly, and teach.** Know what the player will try first. It must
   not work, and the way it fails should point at the idea (their own shadow cuts the beam; the rock
   they needed is now stuck in the door).
3. **No way round.** If the solver's shortest solution does not use the idea, the room is broken.
   Read the solver's answer every time. Close shortcuts with walls, not with more pieces.
4. **Small.** Few pieces, small floor. Every pushable piece and every word must be `needed` in the
   lab's `needs` list. One decoy at most, and only if it makes the wrong plan tempting.
5. **Hard because of the idea, not the length.** Shortest solution 8 to 30 moves for a normal room,
   never above 45. If it needs 40 moves of shuffling, cut the shuffling.
6. **Cannot be solved by wandering.** From the third room of tier 0 on: `accident` under 0.5% and
   `stumble` under 2% in the lab. The first two rooms of tier 0 are lessons and are exempt.
7. **Fair.** Everything needed is visible. No hidden information, no timing a human cannot count,
   no step that depends on a rule this brief does not state. Undo is unlimited, so a dead end is
   acceptable, but a dead end must never be the source of the difficulty.
8. **A hint that nudges and never tells.** One short line under the room's name, in the voice of the
   existing ones ("A beam remembers only the last thing it was told.").
9. **Pieces have several uses, and the game is the discovery of them.** See "What each piece is good
   for" below. A room is at its best when a piece the player thinks they understand turns out to do
   something else.

## The rules, exactly as the engine plays them

Read `src/core/sim.ts` (300 lines) if anything here is unclear; the engine is the authority.

**Turn order:** Act (everything that is VYSE moves one step in the pressed direction, front ones
first) → World (LIVE things step) → Light and Law (to a fixed point) → Effects (SINK, EVIL, HOT/MELT)
→ Judgment (WIN). A move that changes nothing costs no turn. `.` is "wait" and always costs a turn.
If nothing is VYSE the player can still wait and undo.

**Light**
- A lamp is a tall, solid, fixed object on a floor tile. Its beam starts on the tile in front of it
  and runs straight until a wall or a tall thing. The tall thing's tile is lit; tiles behind it are not.
- A stencil (`glyph WORD`) loads a beam of its own colour with its word, from the stencil's own tile
  onward. Red beam + red (noun) stencil, blue beam + blue (property) stencil, green beam + NOT.
  A stencil of the wrong colour does nothing to the beam. A later stencil of the right colour
  replaces the word ("the last word wins").
- Stencils are solid, always pushable, and **not tall**: light passes through them.
- Tall (stop light, cast shadow, are lit themselves): seeker, rock, statue, lamp, sleeper, a SHUT
  door, a closed gate, anything made TALL. Low (light passes over): scarab, ankh, stencil, water,
  glass, mirror (turns it), crystal (splits it), plate, sand, rats, star, an open door or gate,
  anything made LOW or CLEAR.
- (A mirror also swaps STAR and RATS: each is the other written backwards.)
- Mirror `/` sends east→north, south→west, west→south, north→east. Mirror `\` (map char `%`) sends
  east→south, north→west, west→north, south→east. A mirror writes the word backwards: if the result
  is a real word the beam takes that word's colour (TON↔NOT, LIVE↔EVIL), otherwise the beam is
  garbled and carries nothing until a stencil loads it again.
- Crystal: the beam passes straight through, and a copy leaves from each side (left and right),
  carrying the same word. Solid, not tall.

**Law**
- On one tile: a red noun word + a blue property word → every object of that noun's kind **on that
  tile** has the property while it stands there. With green NOT on the same tile, the property is
  taken away instead (this also removes a carved property).
- Carved rules (`carved: ["SEEKER IS VYSE"]`) hold everywhere, always. In files rules are written
  with IS; on screen the IS is drawn as a beam of light.
- Properties: an object's properties are (carved | lit) minus negated. Light and law are solved
  together until they settle (a rule that makes a thing TALL changes the light, and so on).
- Nouns: SEEKER ROCK ANKH STATUE SCARAB DOOR STAR RATS WATER SAND LAMP MIRROR GLASS GLYPH SLEEPER
  CRYSTAL PLATE GATE. (GLYPH is the noun for stencils themselves.)
- Properties:
  - VYSE: the player moves it. Several things can be VYSE at once; they all move together.
  - WIN: a VYSE thing on the same tile as a WIN thing wins. A thing that is both wins at once.
  - PUSH: can be pushed (chains of any length). Stencils are always pushable.
  - STOP: solid. TON: solid and cannot be pushed (it beats PUSH). A stencil is a GLYPH, so
    `GLYPH IS TON` on a stencil's tile pins that stencil.
  - SHUT: solid and tall, unless also OPEN. A door is nothing at all until it is SHUT.
  - LIVE: steps forward every turn in the direction it faces, turns round when blocked, pushes
    what can be pushed. Does not step while it is VYSE.
  - EVIL: kills anything VYSE it touches; an EVIL solid walks over Vyse.
  - SINK: when it shares a tile with anything (of the same FLOAT state), both are destroyed.
  - FLOAT: SINK only bites things with the same FLOAT state.
  - HOT / MELT: a HOT thing destroys MELT things on its tile.
  - TALL / LOW / CLEAR: stops light / lets it pass. LOW and CLEAR beat TALL.
  - GLOW exists as a word but does nothing yet. Do not use it.

**Solidity (who can walk where)**
- Solid without any rule: seeker, rock, statue, lamp, sleeper, glass, mirror, crystal, stencil, a
  closed gate.
- Not solid (you can stand on the same tile): ankh, scarab, door (until SHUT), water, sand, rats,
  star, plate, open gate. A scarab that is PUSH is pushed instead of stepped over.
- Rock and statue cannot be pushed unless PUSH holds for them, by carving or by light on their tile.

**Plates and gates**
- A plate (`_`) is held while any object rests on it (Vyse, a rock, a scarab, a stencil; not water or
  sand). Gates (`G`) are open while **every** plate in the room is held. A gate does not come down on
  something standing in it. A closed gate is solid and tall. Gates change at the end of the turn.

## Materials: things that react with things

Light is one system among several. Materials are things a player understands by looking: ice
slides, coal is hot, water drowns, wood burns. They react with each other on their own, with no rule
in the light, and the light can still add to them or take from them. Read `src/core/sim.ts`
(`natureOf`, `slide`, `warp`, `heat`) if anything here is unclear.

**Turn order with materials:** Act → World → **Slide** (sliders slide; anything that came onto a
portal steps out of its twin) → Light and Law → **Heat** (repeated, relighting after each pass, until
nothing more changes) → Effects (killing light burns, then SINK, EVIL, HOT/MELT) → Judgment.

**Nature.** Some materials have properties with no rule at all. They count exactly like carved
rules: light can add to them, and white light (NOT) takes them away.

| Material | Map | Solid | Tall | By nature | Belongs |
| --- | --- | --- | --- | --- | --- |
| Coal | `k` | yes | no (embers: light passes over) | PUSH, HOT | low: the river and the temple |
| Wood (a crate) | `w` | yes | yes | PUSH | low |
| Water | `~` | no | no | (nothing; carve or light SINK to make it drown) | low |
| Sand | `:` | no | no | (nothing) | low |
| Brazier | `"brazier red S"` | yes | yes | HOT once kindled | low |
| Ice | `i` | yes | yes | PUSH | high: the ship's cold, in a desert |
| Floe (frozen water) | `f` | no | no | (nothing) | high |
| Steam | `^` | no | yes | (nothing) | either |
| Killing light | `"lamp fire E"` | as a lamp | as a lamp | its beam burns | high: the ship's defences |
| Portal | `"portal 1"` (twins share a name) | no | no | (nothing) | high: ship machinery |

**Bare hands do not touch a HOT thing.** When something VYSE moves into a pushable thing that is HOT,
it bumps and nothing moves. A HOT thing can still be moved by pushing something else into it (a rock
that is PUSH, a stencil), by something LIVE, or by a chain: only the first thing in front of VYSE is
checked. `COAL ━ NOT HOT` lets hands push a coal (and stops it melting anything) while the rule holds;
`ROCK ━ HOT` makes a rock that hands can no longer push.

**Sliding.**
- Ice that moves for any reason (pushed by Vyse, pushed in a chain, pushed by something LIVE, or
  moving because ICE is VYSE) keeps moving the same way after the push. So does *anything* that
  moves while it stands on a floe, Vyse included.
- A slider moves one tile at a time and stops: before a wall or void; before anything solid or
  pushable (it never pushes); on sand; when it enters water; and, if it is not ice, as soon as it
  stands on anything but a floe (so you slide off a floe onto the first dry tile and stop there).
- It slides over things that are not solid: plates (they are not held in passing), ankhs, open
  doors, steam, floes.
- Ice that enters water (pushed or sliding) freezes it: the water becomes a floe and the ice is used
  up. So ice freezes **the first water it meets**; a second ice glides over that floe and freezes the
  next water.
- Things that slid are moved in the order they were first moved this turn (in a pushed chain, the
  front one first).
- Floes are walked on like floor and are never SINK.

**Heat.** Every HOT thing (coal by nature, a kindled brazier, anything lit or carved HOT) warms its
own tile and the four tiles beside it. Killing light warms each tile it lights (not the lamp's own
tile). Then, all at once:
- Ice and floes that are warmed become water. (A floe melting under something leaves it standing in
  water: where water is SINK it drowns at Effects.)
- Wood that is warmed becomes coal. Coal is HOT, so fire runs down a touching line of wood in one
  turn. Wood cannot push a coal: it would catch the moment it touched it.
- A brazier that is warmed is kindled, for good. A kindled brazier is a lamp of its colour, and HOT.
- Water boils into steam only when a HOT thing stands **in** it (heat beside water does nothing). A
  coal that boils water goes out and is gone; anything else HOT that boils water stays.
- Heat happens before Effects, so a coal pushed into sinking water boils it instead of sinking.
- Because ice is solid and heat reaches beside, ice can never come to rest next to a coal: a slide
  that a coal stops ends with the ice melting into a puddle at that spot.

**Steam** is a cloud: walked through, never pushed, does not hold a plate, and is tall: it stops
light. The tile it stands on is lit; the tiles behind it are in shadow.

**Killing light** (`lamp fire E`). Its beam is orange and carries no words (stencils, mirrors and
crystals treat it like any beam: a mirror turns it, a crystal splits it, a stencil does nothing).
At Effects it burns anything VYSE that stands up in it: like all light it passes over low things,
so a low VYSE body (a scarab) is not burnt. Since Vyse is tall, standing in the beam is being lit.
Tier 4's Eye of Ra is this same lamp (it was a separate "sun" colour before the merge). Shelter is anything tall upstream that does not burn or melt: a rock, a statue, steam.
Ice melts in it and wood burns to coal, which is low, so neither shelters for longer than a turn.

**Portals** come in twins with the same name. Anything that comes onto a portal by moving (walking,
pushed, sliding) steps out of its twin at once, still facing the same way, if the twin's tile holds
nothing solid or pushable; otherwise it stays on the near ring. A slider keeps sliding out of the
twin. A beam that reaches a portal comes out of the twin in the same direction with the same word
(something tall standing on the twin stops it there). Portals are low and not solid; nothing can
push them.

**Star-wells** (`h`, or `"well A"` in a legend; twins share a name) are tier 4's older, Egyptian
cousin of the portal, and they behave differently. Nothing ever stands on a well: a step (or push,
or slide) into one comes out of its twin and lands on the tile **beyond** it, still going the same
way, so the side you enter decides where you come out. A well with no twin cannot be entered.
Light falls through a well and climbs out of its twin, word and all. A portal, by contrast, puts
what arrives **on** its twin.

**Plates** are not held by water, sand, steam or floes.

## Room files

```ts
export const TIER2: LevelDef[] = [
  {
    id: "2-1", name: "Short Name", hint: "One line that nudges.",
    carved: ["SEEKER IS VYSE", "ROCK IS PUSH"],
    map: [
      "#########",
      "R.K.....#",
      "#...o..a#",
      "#.@.....#",
      "#########",
    ],
    legend: { R: "lamp red E", K: "glyph ROCK" },
  },
];
```

Map characters: `#` wall, `.` floor, space = nothing, `@` Vyse (the seeker), `a` ankh, `o` rock,
`s` scarab, `T` statue, `D` door, `~` water, `/` and `%` mirrors, `g` glass, `c` crystal, `_` plate,
`G` gate, `*` star, `r` rats, `:` sand, `i` ice, `k` coal, `w` wood, `f` floe, `^` steam. Anything else needs a legend entry: `"lamp red E"` (colour,
then the way it shines: E S W N), `"glyph WORD"`, `"statue E"` (facing), and stacks with `+`
(`"plate+rock"`, `"water+scarab"`). Lamps stand on floor tiles; put them in a niche in the wall.
Rooms must fit 13 wide by 9 tall including walls; smaller is better.

## The lab

```
npx tsx tools/lab.ts <file.ts> [id ...]            full report
npx tsx tools/lab.ts <file.ts> 2-3 --quick         shortest solution only
npx tsx tools/lab.ts <file.ts> 2-3 --play EENNW.   draw the room after each move, with the lit rules
npx tsx tools/gen.ts tools/specs/s3.ts 1500         search random walls/pieces around a template (see tools/specs)
```

The report gives the shortest solution, how many positions can be reached, `accident` and `stumble`
(random players), and `needs` (is the room still solvable with a piece or a carved rule taken out).
In `needs`, obstacles (a lamp whose beam is in your way, a door) will naturally read SPARE; **tools**
(rocks, scarabs, stencils, plates, mirrors, crystals) and carved rules must read `needed`.

Work in a loop: sentence → smallest room → lab → read the solver's answer move by move with
`--play` → if it dodged the idea, wall the dodge off → repeat. Expect to throw rooms away.

## What each piece is good for (the uses the game teaches, a few at a time)

- **Vyse's body:** walks; pushes; is tall, so it cuts any beam it stands in (its own included, and
  it always shadows a beam that comes from behind it while it pushes along that beam); holds a plate.
- **A stencil:** names a beam; replaces the word of the stencil before it; taken out of a beam,
  unsays the rule; is a block that light passes through; holds a plate; the wrong colour is only a block.
- **A rock:** dead weight until a rule lets it be pushed, and then only where the rule reaches; a
  shutter that cuts a beam; a thing a rule can fall on (ROCK ━ VYSE: be the rock; ROCK ━ WIN: the
  rock is the goal); holds a plate; fills water if water sinks.
- **A scarab:** low, so it can sit in a beam, or walk down one as VYSE, without cutting it (the one
  body that can carry a word past itself); stepped over unless it is PUSH; holds a plate without
  blocking light.
- **A door:** nothing until SHUT; shut only where the light says so, so a shadow opens it.
- **A statue:** a tall thing with a facing; LIVE makes it walk and push on its own clock.
- **A mirror / a crystal / a plate and gate / water:** as in the rules above.
- **Words themselves:** VYSE can be handed to another body, shared between two bodies, or lost on
  purpose (step out of the light to stop moving while something LIVE does the work).

## The four tiers (seven rooms each)

Each tier may use everything the tiers before it taught. Each lists its themes; you choose the
rooms, but cover the uses named.

- **Tier 0, The Causeway.** Light, stencils, carved rules, the body as a shadow, the rock. Rooms 1
  and 2 are gentle lessons (walk in the light; step out of it and you are no one). From room 3 the
  player must think. Uses to teach: last word wins; a stencil is also a block; pushing along a beam
  shadows it; a rule holds only on its lit tile (the rock that can only be pushed inside the beam);
  the rock as a shutter. Room 7 is the tier's exam.
- **Tier 1, The Antechamber.** Tall and low; the scarab and what it is good for (this is the piece
  the player never understood: make its uses unmissable and necessary); handing VYSE to another
  body; doors shut by light and opened by shadow; plates and gates; the wrong-colour stencil.
- **Tier 2, Hall of Bronze Mirrors.** Mirrors (fixed first, then pushed), words written backwards
  (TON↔NOT, LIVE↔EVIL), NOT and the green light, the crystal that splits a beam.
- **Tier 3, The Nile Galleries.** Water that sinks, FLOAT, things that are LIVE and work while you
  wait, EVIL, TON, and combinations of everything. Room 7 is the exam for the whole game so far.

## What to hand back

Your tier file, passing `npx tsc --noEmit`, and a report with, for each room: the idea in one
sentence; the plan a player tries first and why it fails; the solver's shortest solution and
whether it is the intended one; the lab numbers; anything you are not satisfied with. Say plainly
which rooms are weak. A weak room named is worth more than a weak room hidden.
