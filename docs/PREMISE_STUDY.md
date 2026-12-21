# Vyse: rethinking what the light means

*A premise study. Nothing in `src/`, `docs/` or `scratch/design/` was changed. Puzzle sketches
are drawn by hand and checked by hand only, not in the lab; treat them as ideas, not finished rooms.*

The game is now called **Vyse**. The explorer is Vyse, and VYSE is the word for the body you walk
as. Penumbra (the partial shadow) is no longer the title, but it is still the best mechanic the
game is not yet using.

---

## 1. Diagnosis: why the light feels thin and confusing

Short version: **today the light is a wire, not light.** A beam is a cable that carries one word
to one tile. Nothing about it behaves like light. Shadow only means "the cable is cut". The
penumbra, which the game was named for, does not exist in the rules at all. Most of the confusion
comes from the mechanics. The presentation makes it worse. The rooms then repeat the one thing the
mechanics do well.

### 1a. Mechanics (the main cause)

1. **The law is a point, not a place.** A rule holds only on the single tile where a red beam and
   a blue beam cross, and only for an object standing on that tile. So nearly every puzzle comes
   down to the same job: *move the crossing onto the thing* (or the thing onto the crossing). That
   is what the owner meant by "always having WIN cross ankh". It is geometry homework, not
   discovery. The tier 2 designer found the same thing on their own: rooms 2-1 to 2-4 "all come
   down to getting ANKH and WIN onto the ankh."
2. **Why a noun and a property have to cross on one tile has no answer inside the world.** Red
   names things and blue gives them qualities only because the rulebook says so. Light does not
   behave that way. A player cannot reason "light does X, so this will happen"; they have to
   remember a table. In a good mechanic, what you already know about the world does part of the
   teaching. Here it does none.
3. **Light means nothing.** Nobody in the game can say what the light *is*: a god's speech, the
   ship's code, Vyse's torch? Because it has no meaning, being in the light has no feeling to it.
   Light should be warm, revealing and safe, and dark should be hidden and dangerous, or the other
   way round. Today both are neutral. Neither the pyramid nor the alien ship touches the mechanic.
4. **What light really does is unused.** Real light has qualities everyone already knows and that
   puzzles could build on: it fills areas; shadows have shapes; two lights make two shadows, and
   where only one is blocked you get a soft partial shadow (the penumbra); coloured lights mix,
   and their shadows are coloured; light passing through glass changes colour; light warms, grows
   and fades things. The engine uses exactly one of these (tall things block), and only to cut a
   cable.
5. **The rules fight each other once they are combined.** The tier designers kept finding cases
   where the rules defeat themselves or need lawyer-like reading:
   - A stencil overwrites the word of its own colour on its own tile, so "lit SINK" water drowns
     almost nothing (tier 3).
   - A row lit from both ends can never threaten Vyse, because Vyse's body blocks one of the two
     words. EVIL could not be made to work (tier 3).
   - After a mirror turns TON into NOT the beam silently turns green, so blue stencils stop
     loading it. Cancelling a carved rule needs red, blue and green all on one tile (tier 2).
   - The docs call NOT's light white; the engine uses green. STAR and RATS turn into each other
     in a mirror, and no document mentions it.
   - Standing on a scarab's tile lights it, and the two then move as one body. Nobody designed
     that (tier 1).
   - LIVE things move on the previous turn's light, so a shadow used as a brake has to land one
     turn early (tier 3).

   None of the four tier 3 rooms passed the test "does a smart player see it in 10 seconds". This
   is the opposite of the owner's goal. "The world works in hidden ways" is meant to feel like
   *nature*, rules you can come to understand. These hidden ways feel like a tax code.
6. **The useful vocabulary is tiny.** In practice the rooms use four sentences: SEEKER VYSE, ANKH
   WIN, ROCK PUSH, DOOR SHUT. With only four sentences and a one-tile law, rooms will keep coming
   out alike.

Look at how the designers had to state their best ideas: *"The SHUT that overrides WIN on the
ankh has to leave its blue beam, and the only plate lies in the red beam, where a blue word says
nothing."* (Tier 1, Wrong Ink.) That is a good puzzle for someone who has learned the rulebook,
but it is not an idea about light. A strong premise produces ahas that fit in a few plain words:
"walk inside your own shadow", "a rock is a shadow you can leave behind".

### 1b. Presentation (a real but secondary cause)

I read `src/render/room.ts` and `src/ui/play.ts`. What the player actually sees:

- **A crossing with nothing on it shows nothing.** The renderer draws law only for an object that
  has a lit rule (`litRules`). The spot where ANKH and WIN *would* meet is invisible until the
  ankh is there. The most important place on the board cannot be seen.
- **The words are tiny and sideways.** A beam's word is written faintly on the floor beside the
  beam, rotated with the beam, about a fifth of a tile tall, red on one side and blue on the
  other, and hidden on any tile that holds a stencil, lamp, mirror or crystal. On the crossing
  tile, which is the one that matters, the player has to read two small rotated words in two
  colours.
- **A rule shows its name for 2.4 seconds and then hides it.** After that a magenta corner bracket
  is all that is left. TAB ("READ THE LIGHT") shows the rules again, but only while held, and it
  is one key among five on the help line.
- **Beams look like lasers.** A beam is a thin line one tile wide. A room lit by four beams still
  looks like a dark room with four strings in it. Since it doesn't look like light, players don't
  think about it the way they think about light.
- **A shadow is only darker floor.** It doesn't say which light is missing, and when a rule breaks
  nothing points at what broke it.
- **Too many names for the player.** The character is Vyse, the noun for the body is SEEKER, the
  property is VYSE, and stencils are GLYPH. The hint "Vyse is whoever the light says he is" needs
  all three ideas to make sense.

The presentation can be fixed (section 4). But fixing it would only make the crossing-tile rule
*easier to read*. It would not give the rule depth.

### 1c. Room design (a symptom)

- The goal is nearly always the ankh made WIN, so the last step of every room is the same.
- Some rooms are near copies. Tier 1's 1-5 *Passing the Crown* and 1-6 *Unsaid* are the same
  map; 1-6 adds one stencil. That is probably the "some at the end of the second floor were the
  same and easy" the owner saw.
- Because the law is one tile, a room can only be made harder by adding steps (more stencils,
  more pushing). The brief rightly bans that. It is not the designers' fault; the premise leaves
  them nowhere else to go.

**Verdict:** mostly mechanics. The rule "a noun and a property meet on one tile" is the root
cause. It makes light a delivery system, makes the law a point, and gives the player nothing they
can reason about from experience. Presentation adds to the confusion, and room design repeats the
problem.

---

## 2. What the light could mean: four directions

The owner suggested four ideas: (1) colouring light or changing its mood through crystals,
(2) male and female light, (3) seasonal light, (4) dark light and light light. Here is my honest
read before the full directions:

| Owner's idea | Depth | Where it lives below |
| --- | --- | --- |
| **4. Dark light and light light** | **The deepest.** Darkness becomes something with its own beam, not just missing light. Where the two meet is the penumbra, a real third state. It also makes NOT intuitive at last: NOT is darkness falling on a rule. | Direction B, the core |
| **3. Seasons** | **Deep and very fitting.** Egypt's year was literally three seasons of the Nile (flood, growth, harvest). The world changes under light and *keeps* the change, which is "light that remembers". But it is costly: many new objects, and the focus moves from light to terrain. | Direction C |
| **1. Crystals change the light** | **Strong as a verb, weak as a premise.** It is the best thing a crystal can do in any direction, but by itself it is a tool, not a reason for the game. | A tool in B (a smoked crystal turns light to dark) and in C (crystals set the season) |
| **2. Male and female light** | **The thinnest as stated.** Two lights that only matter in pairs is exactly what red and blue are today, and that is the part that feels arbitrary. Gender adds a label but no new behaviour, and it could read oddly. Reframed as **sun and moon** it holds a small real idea: moonlight is sunlight that has bounced off something. Light that has passed a mirror could behave differently from direct light. That is worth keeping as one discovery inside B, not as a premise. | A footnote to B |

And **"he dynamited the pyramid"**: whatever it means for the story, it gives the game a second
kind of light. **Daylight pours through a breach** Vyse blasted. It floods a whole hall from one
side, unlike a lamp's narrow beam. Later, a charge of dynamite could be a tool: *you* choose which
wall opens and where the sun comes in, and you can't take it back except with undo. This fits
best in Direction B and is noted there.

The four directions are:

- **A. The Lamp Reads Aloud.** Keep the words; one beam speaks one whole sentence, and its light is how far the law reaches. *(conservative)*
- **B. Light and Dark.** Light and darkness are both beams, and both are matter; the penumbra is where they meet. *(bold; owner's ideas 4 + 1 + dynamite)*
- **C. The Seasons of the Nile.** Light carries a season, and the world grows, floods, dries and freezes under it, and stays changed. *(bold; owner's ideas 3 + 1)*
- **D. Sheut, the Shadow That Walks.** Your shadow is a second body that can only exist in the dark. *(boldest; who Vyse is)*

---

### Direction A: The Lamp Reads Aloud *(keeps the words)*

**The fantasy:** *A lamp reads the words in its path aloud, and whatever its light falls on
afterwards must obey.*

**Core rules** (implementable on today's grid engine):

1. All lamps throw the same plain light. Beams are straight; tall things stop them; mirrors turn
   them; crystals split them; all as now.
2. Word stones (today's stencils: low, pushable) lie on the floor. A beam **reads the stones it
   crosses, in the order the light meets them**. A noun followed later by a property makes a
   sentence, NOUN IS PROPERTY. Last word wins in each slot, as now. A property with no noun before
   it is ignored. Words have no colours any more.
3. The sentence is **law on every tile the beam lights after the property stone**, up to and
   including the tall thing that stops it. Every matching object in that stretch obeys.
4. Darkness is NOT (borrowed from B): a dark beam crossing a stretch of law cancels it there. This
   replaces the green lamp and the colour switching after a mirror.
5. Carved rules stay as they are. The goal of a room is a stair or doorway, always visible. WIN
   becomes a rare twist, not the ending of every room.

**Why light matters now:** the light is the law's *reach*. A shadow is literally the edge of the
law: the tall thing at the end of a beam hears the sentence and shelters everything behind it.
The order of the words depends on the direction of the light, so the same row of stones says
different things to lamps at its two ends. VYSE is still the first and most important word.

**What the player discovers, in order:**

1. The player finds out that a lamp reads the floor: SEEKER then VYSE in one beam, and whoever
   stands further down the beam is Vyse.
2. ...that being Vyse is a leash: step sideways out of the beam and you are no one, but walk along
   it and you stay yourself.
3. ...that the law reaches only as far as the light, and the first tall thing in the beam is the
   only one that hears it (a line of rocks: only the front one moves).
4. ...that word order follows the light: lit from the other end, ROCK·VYSE·WIN says something else.
5. ...that a body standing between two words cuts the sentence in half, so it is never spoken.
6. ...that a mirror carries a whole sentence around a corner, and a crystal says it three ways.
7. ...that a dark beam unsays a stretch of law, even a carved one.
8. ...that you can be something tall on purpose: be the rock at the end of the beam, and the
   beam follows wherever you go along it.

**Puzzle sketch A1: "The Leash"** (aha: being Vyse is tied to a line of light, so move the line,
not the body)

```
#########
L.S.Y...#     L lamp shining east;  S = SEEKER stone, Y = VYSE stone
#.....#.#     Vyse starts at the end of the beam (row 1); exit X is off the line
#..m..#X#     m = a pushable mirror
#########
```

Vyse is Vyse only while standing in row 1, beyond the VYSE stone. The exit is two rows down.
Walking down drops you out of the beam, and nobody is Vyse. The aha: walk back along the beam
(you stay Vyse the whole way), shove the VYSE stone so the mirror can be pushed into the beam, and
the sentence then turns the corner and follows you down. (The real room needs walls to stop easy
dodges; this shows the idea only.)

**Puzzle sketch A2: "Two Readings"** (aha: one row of words, two meanings, chosen by which end is
lit)

```
###########
L..V.K.W..M    L lamp shining east, M lamp shining west, blocked by a rock o
#........o#    V = VYSE, K = ROCK, W = WIN
#.@.......#
###########
```

From the west the row reads (VYSE ignored) ROCK WIN: rocks east of W are the goal. From the east
it reads (WIN ignored) ROCK VYSE: rocks west of V are you. A single rock needs both: first it is
you (so you can move it, being the rock), then it is the goal. The player has to switch which lamp
reads the row at the right moment, by unblocking M and then shadowing L with the rock itself.

**Keeps:** the word engine, stencils, carved rules, mirrors, crystals, plates, gates, doors, and
most of tiers 0 and 1 in spirit. **Throws away:** colours of words, the crossing-tile rule, green
NOT.

**Risks:** it is still words carried by light. Light gains a role (reach) but not a meaning, so it
fixes the confusion more than the thinness. Rules covering a whole stretch are stronger than
point rules, so rooms need careful balancing. It also looks more like *Baba Is You*.

---

### Direction B: Light and Dark *(the owner's "dark light and light light")*

**The fantasy:** *Vyse let the sun into a ship that lives in darkness. Light and dark are both
real, and where they meet is the penumbra.*

The fiction writes itself. Vyse blasted a breach and **daylight** came in. The pyramid's own
lamps throw **dark light**: the builders saw by darkness, and these "lamps of night" were never
Egyptian. That is the first sign of the alien ship, and it is a mechanic, not a cutscene.

**Core rules:**

1. **Two kinds of beam.** Light lamps (gold) and dark lamps (black, an "eye of night"). Both are
   straight beams that tall things stop, mirrors turn and crystals split, exactly like today's
   beams. **Daylight** from a breach is a flood: every row along that wall gets a beam, so whole
   areas are lit and shadows have shapes.
2. **Every tile is in one of four states:** **lit** (light only), **dark** (dark only),
   **penumbra** (both), or **dim** (neither). The floor shows the state with its colour: gold,
   black, grey with a shimmer, or plain stone.
3. **Matter made of light and dark** (the core piece, with several uses):
   - **Sunstone** is solid only on *lit* tiles. Anywhere else it is a faint outline you can walk
     through.
   - **Nightstone** is solid only on *dark* tiles.
   - **Ashstone** is solid only in the *penumbra*.
   None of them is tall: beams pass through them. A stone already holding something never drops
   or traps it; whether a tile is solid matters only when something tries to enter.
4. **Your body is tall: it blocks both kinds of beam.** In a dark beam your shadow is a strip of
   not-dark. Rocks, statues and closed gates block both kinds too.
5. **Crystals change the light** (owner's idea 1): a clear crystal splits a beam as now; a
   **smoked crystal turns light into dark and dark into light** as it passes through.
6. Later (Act 2, the ship): darkness falling on a rule is NOT, if words return (see the
   recommendation). Dynamite charges let the player choose where daylight comes in.

**Why this is the heart of the game:** the player reads the floor's colour and knows what is
solid. Everyone already understands shadows, so new rules can come from what players already know
("my shadow falls behind me, away from the lamp"). The surprising results follow from the rules
rather than being written into them: you can walk through a sunstone wall *away* from the lamp,
because your own shadow falls on it, but not *toward* the lamp. Light and dark mean something:
daylight is Vyse's, darkness belongs to the ship, and the penumbra is where they meet.

**What the player discovers, in order:**

1. The player finds out that the gold wall is made of light: it is only there where the light
   falls on it.
2. ...that their own shadow unmakes it, so a sunstone wall opens when you walk at it from the lamp
   side and blocks you from the other side.
3. ...that a rock is a shadow you can leave behind: put it in the beam before you cross, and the
   way back stays open.
4. ...that darkness is a beam too: nightstone stands only in dark light, and light falling on it
   melts it.
5. ...that where light and dark meet there is a third thing: ashstone, which only the penumbra
   holds up.
6. ...that the shadow you carry can make a path: walk *inside* your own shadow down a beam, and
   the wall dissolves just ahead of you as you go.
7. ...that a smoked crystal turns day into night, so one lamp can make both kinds of stone.
8. ...that light that has bounced off a mirror ("moonlight") is not the same as direct light (the
   sun-and-moon footnote), and that the breach is yours to choose (dynamite).

**Puzzle sketch B1: "The Way Back"** (aha: a rock is a shadow you can leave behind)

```
###########
>....$....#     > daylight from the breach: rows 1–4 lit from the west
>.o..$.._.#     $ = sunstone wall (lit, so solid)
>..@.$..o.#     _ = plate, holds the gate open
>....$....#     o = rocks
#.#########
#G#             G = gate (open while the plate is held), X beyond it
#X#
```

Walking east is easy: your own shadow falls on the wall in front of you, and you pass. Push the
east rock onto the plate, and the gate opens. Coming back fails, and the failure is visible: from
the east the wall is in full daylight and solid. The fix: before crossing, push the west rock
into a row west of the wall. That row stays in shadow, and its sunstone stays open both ways.
(Checked by hand: a single rock can't do both jobs, so the idea can't be dodged. Pushing the east
rock west through the wall is the same idea in another form.)

**Puzzle sketch B2: "Inside Your Own Shadow"** (aha: the penumbra needs both kinds of beam, and
your body can take one away exactly where you stand)

```
######D##     D = dark lamp shining south down column 6
######..#     row 1: the top of the column, reached from the east
>.....%.#     % = ashstone (solid only in penumbra)
>.....%.#     > daylight from the west on rows 2–4
>X....%@#     Vyse starts east; exit X west
#########
```

Each ashstone tile gets daylight from the west and darkness from above, so it is penumbra and
solid. Walking at the wall does nothing. Go up to the top of the column and step into the dark
beam. Your body blocks the darkness, and the whole wall below you turns pure gold and fades. Walk
straight down: your shadow travels ahead of you, so each tile clears just before you step on it.
Then go west to the exit. (Checked by hand.) A later room can make the column too long, or add a
second dark lamp, so that a rock has to do the job your body did here.

**Keeps:** grid, turns, the light caster (beams, tall things, mirrors, crystals all reused),
rocks, plates, gates, undo, the lab and solver. Today's shadow ideas carry over directly: the body
as a shadow, the rock as a shutter, pushing along a beam shadows the thing you push. **Throws
away (or postpones):** words and the crossing-tile rule for the first act, red, blue and green
lamps, the ankh as the goal.

**Engine cost:** small. Add a "dark" lamp colour; each turn work out every tile's state (the
caster already knows which lamp reaches which tile); one new solidity check for three stone
kinds; a "flood" lamp = a lamp on every tile along an edge.

**Risks:** it moves away from Baba-style rules, which the owner may love. Light and shadow games
exist (*Closure*, *Lightmatter*, *Chroma*), though a pushing-block grid game with two kinds of
light and a penumbra state is fresh. Floods could make rooms busy to read, so the floor colours
must be crisp. A one-way rule (passable away from the lamp, solid toward it) has to be shown
clearly the first time, or it will feel like a bug.

---

### Direction C: The Seasons of the Nile *(the owner's seasons, with crystals)*

**The fantasy:** *The light carries a season, and the world grows, floods, ripens and dies under
it, and stays that way after the light has gone.*

Egypt had three seasons, all set by the Nile: **Akhet** (flood), **Peret** (growth), **Shemu**
(drought and harvest). The owner's four seasons work too. Winter can be the ship's cold, from the
"cold blue haze" of the Hall of Sleepers.

**Core rules:**

1. Lamps throw plain light. **Coloured crystals give a beam a season** from that crystal onward
   (last crystal wins): green = growth, gold = drought, blue = frost, brown = decay.
2. At the end of each turn, things on tiles lit by a season change one step:
   - **Growth:** a seed grows into a reed (tall and solid); a reed already grown spreads one tile
     along the beam.
   - **Drought:** water dries into mud, and mud into firm ground; ice melts.
   - **Frost:** water freezes into ice (walkable); a growing reed stops.
   - **Decay:** reeds and wood rot to nothing; ropes and bridges give way.
3. **Changes stay.** The world remembers what the light did to it. Shadow is how you *protect*
   something from a season.
4. Tall things block seasons like any light. A grown reed is tall, so it shadows whatever is
   behind it: growth limits itself.

**What the player discovers, in order:**

1. The player finds out that green light grows a seed into a reed.
2. ...that a reed is tall: once grown it shadows the next seed, so only the first seed in a beam
   grows.
3. ...that changes stay after the light leaves; the world remembers.
4. ...that a shadow protects: stand over a seed and it waits.
5. ...that frost turns the river into a road, and drought takes the river away for good.
6. ...that one thing has a different use in each season: water is a wall, a road (ice), or
   nothing (dried); a reed is a wall, a shutter, or a gap.
7. ...that swapping a crystal changes the season of a whole beam, and the order of crystals
   matters.
8. ...that the ship decides the seasons; in the last halls the seasons cycle by themselves, like a
   machine breathing.

**Puzzle sketch C1: "The Third Seed"** (aha: what you shadow is as important as what you light)

```
#########
G.s.s.s.#    G = lamp behind a green crystal, shining east; s = seeds
#...#...#    you need a reed at the THIRD seed (it would shade the gold beam
#.@.#.D.#    from D, which is drying the pool you need)
#########
```

Left alone, only the first seed grows, and its reed shadows the other two. The player has to
shadow the first two seeds, with their body and with a rock, until the third has grown, then
step away. (Idea only; it needs a room built around it.)

**Puzzle sketch C2: "Ice, Then Walk"** (aha: frost freezes the river ahead of you only if you are
not standing in its way)

```
#########
F~~~~~~X#    F = lamp with a blue crystal, shining east across the river ~
#.......#    walking east on new ice, your own shadow stops the next tile freezing
#.@.....#
#########
```

Run onto the river and you stop at open water: you shadowed it. Wait a turn first and the whole
row freezes, and stays frozen once you are on it. A later room combines it: you need part of the
river liquid (to float something) and part frozen, so you stand where your shadow keeps that part
liquid.

**Keeps:** grid, beams, tall/low, crystals (now with a clear job), water, rocks; much of tier 3's
river theme. **Throws away:** words for the most part; most of tiers 0–2.

**Risks:** the most new art and objects. Things that change over turns can turn into counting
puzzles, which the owner doesn't enjoy. Light becomes a weather machine, so shadow and light are
less central than in B. It is a good *layer* for the Nile Galleries tier on top of B, but a lot to
make into the whole premise.

---

### Direction D: Sheut, the Shadow That Walks *(who Vyse is)*

**The fantasy:** *In Egypt your shadow (the sheut) was part of your soul. In this pyramid, Vyse's
shadow walks too, but only where there is no light.*

This is the direction that most fits the new title: "VYSE" is not one body but two, and the light
decides which of them can act.

**Core rules:**

1. Each room has Vyse and Vyse's **Shade**, a dark figure. Both are VYSE: one key press moves both,
   as two VYSE bodies move together today.
2. **The Shade cannot enter a lit tile.** A beam is a wall to it. If light falls on it, it is
   **pinned**: it can't move until it is dark again. (Movement is judged on the light at the start
   of the turn, as solidity is now.)
3. The Shade is not solid and not tall. It slips through **grates** that stop Vyse and stop
   nothing else.
4. Some plates answer only to the Shade ("dark seals").
5. Vyse's body is tall, so wherever Vyse stands in a beam, a dark corridor opens behind for the
   Shade.

**What the player discovers, in order:**

1. The player finds out that their shadow copies every step.
2. ...that it can't cross light: a beam is a fence.
3. ...that by standing in a beam they open a dark corridor for it.
4. ...that light pins it, so they can walk on alone and change the gap between the two.
5. ...that it slips through grates where Vyse can't follow.
6. ...that a rock is a shadow that doesn't follow them; it keeps a corridor open.
7. ...that two lamps mean two shadows (two Shades) later on.
8. ...(the ship) that the Shades are the crew. The sleepers were never asleep; they were shadows
   waiting for someone to bring light.

**Puzzle sketch D1: "Fence of Light"** (aha: stand in the light so your shadow can cross it)

```
#########
#####S###    S = the Shade, at the top of its dark corridor (column 5)
L.@.....#    L = lamp shining east along row 2, across the Shade's corridor
#####.###    Vyse walks row 2; the Shade walks column 5
#####_###    _ = dark seal the Shade must reach
#########
```

The Shade's way down to its dark seal crosses the beam, and a beam is a wall to it. Every key
press moves both bodies, so pressing down while Vyse stands against the wall moves only the Shade.
The aha: first walk Vyse into the beam *between the lamp and the crossing* (as drawn). Vyse's body
shadows the crossing tile, and the Shade can step down through the dark Vyse is making. Stand
anywhere east of the crossing and the Shade is fenced in. A later room makes Vyse step away
mid-crossing, leaving the Shade pinned in the light (discovery 4).

**Puzzle sketch D2: "Pinned"** (aha: light changes the distance between your two bodies)

```
#########
#@.....E#    Vyse's corridor; E = stair
#########
#S..._..#    the Shade's corridor; _ = dark seal. It must be on _ when Vyse reaches E.
#L......#    a lamp you can unshade for one turn
#########
```

Both move together, so the gap between them is fixed, and it is one tile wrong. Let light fall on
the Shade for exactly one turn while Vyse steps, and the gap changes.

**Keeps:** VYSE shared between bodies (already in the engine), beams, tall things, grates (like
glass), plates. **Throws away:** words except VYSE, the crossing rule.

**Risks:** two-body puzzles easily become fiddly and long, which the owner dislikes. Puzzles about
keeping two bodies in step have been done (*Brothers*, *The Swapper*, Parabox's clones), and they
need very clean presentation. This is the strongest *late-game reveal*, a weaker foundation.

---

## 3. Recommendation

**Build Direction B, Light and Dark, as the foundation of the game.** Bring the words back later
as the ship's language, and keep the Shade as the late-game reveal.

Why B:

- It makes the penumbra, the shadow and the light *the* puzzle, which is what the owner asked for.
  You read the floor's colour and know what is solid.
- Its ahas can be said in a few plain words ("walk inside your own shadow", "a rock is a shadow
  you leave behind", "light melts the night"). The current game's ahas need a paragraph.
- Each piece gets several uses without new rules. A rock is a shadow for light, a shadow for dark,
  a weight for plates, and something to leave behind. Your body opens sunstone, closes the path
  for nightstone, and splits a penumbra.
- It takes the owner's best idea (dark light) and uses crystals the way the owner suggested. The
  dynamite gives daylight a story.
- It needs the least new engine of the bold directions, and the lab and solver still work.

**How the whole game could open up (the discovery arc):**

- **Act 1, the pyramid (tiers 0–2):** daylight and shadow. Sunstone, rocks, your body. Then the
  dark lamps appear: "these lamps throw night".
- **Act 2, the ship shows through (tiers 3–5):** penumbra, smoked crystals, moonlight. Then the
  big reveal: the dark-and-light patterns on the walls are *writing*. The ship's light carries
  words. The first word the player reads is **VYSE**, and the light names them. From here the
  words return, using Direction A's rule (one beam reads a whole sentence, and its light is the
  law's reach), with darkness as NOT. Everything learned about light and shadow in Act 1 now
  governs the law. The premise itself is the hidden working the player uncovers. The seasons
  (C) can be the Nile Galleries' variation.
- **Act 3, the Shadow Engine (tiers 6–8):** the sheut. Your shadow walks; the crew are shadows.
  "Who is Vyse?" becomes the last question.

**The smallest test (playable within a day): three rooms in a scratch copy**

Engine work, for a programmer: a dark lamp colour; a tile-state pass after the light is cast
(lit / dark / penumbra / dim); three stone kinds (sunstone, nightstone, ashstone) solid in their
state; a flood lamp (a row of lamps along one wall); floor tinting for the four states. Seeker is
carved VYSE; the goal is a stair. Then three rooms:

1. **"The Way Back"** (sketch B1): sunstone only. Teaches that light makes the wall, your shadow
   opens it, and a rock is a shadow left behind.
2. **"Night Wall":** a dark lamp, a nightstone wall, and a light lamp blocked by a rock. Teaches
   that darkness is a beam too and that light melts nightstone. Make it the gentle one, with one
   small twist: the rock that blocks the light lamp is also needed on the other side.
3. **"Inside Your Own Shadow"** (sketch B2): ashstone and the penumbra.

Ask the owner three questions afterwards: did you understand what the light was doing at a
glance? Was there a moment you saw something you hadn't seen? Did it feel like light? If the
answers are yes, go on. If not, fall back to Direction A, which can be retrofitted to the current
rooms with the least disruption.

**What should happen to the 28-room redesign:**

- **Pause tiers 2 and 3 now.** Their designers have shown the current rules fight themselves, so
  more rooms on them is wasted work.
- **Keep tiers 0 and 1 as they are** (accepted rooms stay in git) until the prototype verdict.
  Don't delete anything.
- If B wins, many tier 0/1 ideas carry straight over: the body as a shadow, the rock as a shutter,
  pushing along a beam shadows the thing you push, a gate that won't close on you, the low scarab
  as the one body that doesn't cast a shadow. Rebuild them as light-and-dark rooms. The words come
  back in Act 2.
- Rewrite `docs/DISCOVERIES.md` around the new arc *before* drawing rooms. It is the right tool,
  and its principle (the player's discovery) is still right.

---

## 4. Presentation fixes (helpful in any direction)

The aim: **a player should understand what the light is doing from one look at a still frame.**

1. **Light should look like light.** Light the floor, not just a thin line: a lit tile is warm and
   bright, a shadowed tile is clearly dark, and the edge of a shadow is crisp. Floods (daylight
   through a breach) make shadows into shapes players already know how to read.
2. **Show every important place, even an empty one.** Where a rule *would* hold (Direction A), or
   where the penumbra is (B), mark the tile whether or not anything stands there. Today the most
   important tile is invisible until something is on it.
3. **One look, one state.** A small set of floor colours, each with its own pattern for
   colour-blind players (gold = lit, black = dark, shimmering grey = penumbra, plain = dim). A
   stone that is solid looks solid; when not, it looks like an outline of itself. Never ask the
   player to read two small rotated words to find out what a tile does.
4. **Show cause and effect.** When something changes (a wall fades, a rule breaks, a door opens),
   flash the thing that caused it for a moment: the body that cast the shadow, the rock that
   blocked the lamp. The player should never wonder *why* something happened.
5. **Write words big and once.** If words return, write the sentence once along the beam near the
   lamp, large, like a banner ("ROCK IS PUSH →"), and mark the stretch it governs. Keep a small
   panel listing every rule in force, not a popup that disappears after 2.4 seconds.
6. **Show the first failure clearly.** The first time a sunstone wall refuses you, show *why*: the
   lamp glows, the light runs to the wall, the wall brightens. The failure should teach.
7. **One name per thing.** Use Vyse everywhere: the character, the word and the noun. Drop SEEKER
   and GLYPH as player-facing words. Put the documents and the engine in step (white vs green NOT,
   STAR↔RATS), or remove what can't be explained.
8. **A goal that never changes.** A stair or doorway, always visible. Then a room is about the
   path, and a room that makes something else the goal is a real surprise.
9. **Test on the hardest readers.** Tier 1's *Wrong Ink* and *Idol* are the rooms where reading the
   beams *is* the puzzle. Show them to someone new before and after any presentation change. If
   they can say what the light is doing, the presentation works.
