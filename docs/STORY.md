# Vyse: the premise and the story

A living plan for what Vyse is about and the story the climb tells. It builds on the original
design document (`docs/Penumra Design Document.pdf`, December 2026) and folds in the owner's
direction since (`docs/DIRECTION.md`). Where the two differ, this file says so. Decisions that
are the owner's to make are collected at the end under **Open questions**; nothing there is settled.

Keep this current: when a floor, a piece or a story beat changes, change it here in the same commit.

## The premise in one paragraph

Richard Howard Vyse, a British colonel and explorer of the 1830s, gets into the Great Pyramid the
direct way: he blasts his way in. Inside, the old
chambers run on laws. A lamp's light carries carved words, and where the words fall, they are true:
a rock becomes pushable, a door becomes shut, a beetle becomes the one who walks. Vyse learns to
bend those laws with his own shadow, with rocks and mirrors, and with the things of the place (water,
coals, ice, sand) that react with each other in ways no tomb should need. As he climbs, the stone
thins and machinery shows through. The river runs indoors. The sleepers in the sarcophagi are not
human. The pyramid was never a tomb. It is a ship, and the laws were its controls. Under the
capstone, Vyse makes the last move he learned in the first room, stepping out of the light, and the
ship wakes and rises.

## What the game is about, underneath

**Finding out what things can do.** The player's journey and Vyse's are the same: arriving with a
torch and a few certainties, and discovering at every floor that the things around him do more
than he thought. A rock is a weight, then a shutter, then shelter. A word is a label, then a law,
then (near the top) a word in a language that is not Egyptian at all.

**Who you are is a rule.** VYSE is both the explorer's name and the word the light uses to make
something "the one you walk as". It can be handed to a beetle, a stone, a sleeper. The story can use
that: by the end, the player should wonder what Vyse is, if being Vyse is only a matter of where
the light falls.

## Vyse

- **Name:** Vyse. VYSE (in capitals) is the word that makes something the one you walk as.
  The original document called him the Seeker and the word YOU; both are replaced. SEEKER survives
  only as the noun for his body in the rules, and the premise study recommends retiring it so the
  player meets one name, not three.
- **Who he is (decided by the owner): Richard Howard Vyse.** The game's hero is a fictional take on
  the real Colonel Richard William Howard Vyse (1784-1853), the British soldier and early
  Egyptologist who in 1837 blasted his way into the Great Pyramid of Giza with gunpowder. He broke
  into the sealed "relieving chambers" above the King's Chamber and found builders' marks there,
  including the cartouche of Khufu. Ancient-astronaut writers (Zecharia Sitchin above all) later
  accused him of painting that cartouche himself, to make a pyramid built by someone else look
  Egyptian.
  - **Why it fits:** the real accusation was that Vyse faked the evidence that Egyptians built the
    pyramid. In the game he blasts in and finds out who really did. The sealed chambers he blew open
    are the natural first rooms; the cartouches he is accused of painting become the words the light
    carries, which turn out to be the ship's own writing.
  - **Care:** he was a real man. Present him as a fictional version, and keep the alien story
    clearly the game's invention, not a claim about the historical Vyse or about Egypt.
  - **Period:** the 1830s. Torches, gunpowder, a colonel's coat; no modern tools. "Dynamite" in
    the owner's words is the legend; historically it was gunpowder (dynamite came in 1867).
- **How he got in:** "He dynamited the pyramid." A blunt, physical entrance, which sets the tone:
  Vyse is not a priest or a scholar. He breaks things open. The breach may matter in play: daylight
  pours through it into some early rooms, a wide flood unlike a lamp's beam (premise study, option B).
- **The shadow layer** (from the original document): from the river floor up, Vyse's shadow on the
  walls grows subtly stranger: longer fingers, a different head. Never explained in words.

## The climb, floor by floor

Each floor has an `alien` value in `src/levels/index.ts`. The story moves at the same pace.

| Floor | Name | What the player sees | What is wrong | Pieces (planned) | Story beat |
| --- | --- | --- | --- | --- | --- |
| 0 | The Causeway | The game opens with Vyse blasting in; dusk through the breach, rubble, torches | Almost nothing. One hieroglyph of a figure with too many fingers. | Lamps, stencils, rocks, carved law | A tomb that runs on laws. Vyse learns that light makes things true. |
| 1 | The Antechamber | Painted halls, offering tables, statues | A door hinge of seamless metal. A statue's eyes follow light, not you. | Scarab, doors, plates, gates | Vyse can hand himself to another body. |
| 2 | Hall of Bronze Mirrors | Polished bronze | The mirrors have no backs; behind them, a starfield that isn't there. | Mirrors, reversed words, crystals | Words can be turned around. Some turn into other words. |
| 3 | The Nile Galleries | Indoor river channels, papyrus, reed boats | A river inside a pyramid. In one gallery it flows uphill and glows. Ice in the desert. | Water, floating, walking statues; first materials (ice, coals) | The building is far bigger and stranger than a tomb. |
| 4 | The Barque of Ra | Night-sky ceilings, the sun's boat on a rail | The barque is a vehicle; its rail hums. The first light that kills. | Killing light, fire, teleport holes | The first real machines. The ship defends itself. |
| 5 | The Crystal Sanctum | Quartz pillars | Hieroglyphs turning into circuit traces. A mural of the pyramid being lowered from the sky. | Prisms, NOT, GLYPH; alien materials | The words are not Egyptian. They are the ship's own language. |
| 6 | Hall of the Sleepers | Sarcophagi, linen, cold blue haze | The pods hum. The wrappings are fibre optics. One pod is empty and shaped wrong. | Sleepers as pieces; rhythm and echo | The builders are here, asleep. Something is missing from one pod. |
| 7 | The Shadow Engine | Cracked plaster over breathing machinery | Almost nothing Egyptian is left. | Shadows as objects | The ship is alive. Vyse's own shadow becomes a piece. |
| 8 | The Benben Stair | Control rooms, star charts, the capstone above | Only the outline is still a pyramid. | The lit map; remixes of everything | The controls. Vyse is, it seems, expected. |
| F | The Apex | The chamber under the capstone, before dawn | It is the cockpit. | APEX, STONE, ASCEND | Step out of the light; the ship rises. |

The floor names, settings and "what is wrong" lines come from the original document and the game's
floor blurbs. The pieces column reflects tonight's plan: materials and alien machinery join the light
from floor 3 up, because the owner felt "the light alone might be just a bit too much".

## Three threads that run the whole way

1. **The light.** Lamps, words, shadow. Readable, used where it is the idea, sharing the stage with
   the other systems. Near the top, light is revealed as the ship's control system: the words were
   commands all along.
2. **The things of the place.** Rocks, scarabs, water, coals, ice, sand, then alien materials and
   machines. They react with each other ("coals melt ice; you push coals with a rock; pushed ice
   slides until it hits something"). They start as Egyptian and natural and become alien.
3. **Vyse himself.** His body casts shadows, holds plates, can give VYSE away. His shadow grows
   stranger. By the top, the question of who he is should feel earned, not announced.

## Aliens

"Eventually aliens and alien trappings perhaps." Following the direction document, aliens should be
**puzzle pieces, not scenery**. Candidates, low to high:

- **Floors 1-3, hints only:** the statue whose eyes follow light; the hand with too many fingers.
- **Floor 4, their machines:** killing light (the ship's defences), teleport holes, the barque.
- **Floor 6, the builders:** the sleepers. A sleeper is tall, does not walk, and can be named by the
  light; SLEEPER IS VYSE lets the player walk as one (from the original document's "Sleeper Wakes").
  The empty pod is a question the game never answers outright.
- **Floor 7, something that walks on its own and is not a statue:** a LIVE thing that belongs here.
  Does it help, hinder, or follow Vyse?

## The opening (decided)

The owner's words: "He blasts his way in at the start of the game."

The game begins with Vyse blasting his way into the pyramid. That is the first thing the player sees,
and it bookends the ending: the game opens with Vyse breaking **into** the stone and closes with the
stone breaking away as he leaves Earth.

**Built (src/ui/intro.ts):** a wordless scene of about 24 seconds that plays on New game and Start over;
any key skips it. There are three shots:
1. Giza at dusk ("eighteen thirty-seven"). A small Vyse rolls a keg toward the Great Pyramid.
2. At the foot of the face, he pays out the fuse, lights it, plants his torch and covers his ears.
   The blast throws his top hat into the sky, and it lands back on his head. He coughs, dusts off,
   takes up the torch and walks into the breach.
3. Inside, by torchlight, past painted glyphs (one hand has six fingers), to the first chamber. A red
   lamp and a blue lamp wake. SEEKER and VYSE fall together on him, and the name VYSE appears above
   him: the first rule of the game, shown before it is taught.

The tone is a little comic, a silent-film explorer, because the comedy lets the alien end land
harder. The Causeway's first rooms sit just inside the blast hole: dusk light and dust through the
breach, rubble, the first torches beyond.

## The ending (decided)

The owner's words: "At the end Vyse enters the last room, he solves it, it is a ship that takes off
with him and the game ends with him leaving Earth heading out into space."

So the shape is settled:

1. **Vyse enters the last room**, the chamber under the capstone.
2. **He solves it.** It is a real puzzle, the last and biggest of the climb. The original document's
   plan fits: three phases, ending with Vyse standing in the beam that would wake the ship. He
   steps out of the light, the first lesson of the game, and the APEX takes VYSE and ASCEND at once.
3. **The room is a ship, and it pops out of the top of the pyramid with him aboard.** In the
   owner's words: "it ends with the pyramid taking him away from Earth in a ship that pops out of
   the top." The ship is the pyramid's tip: the capstone chamber Vyse is standing in. The casing
   around the apex cracks open, the ship lifts clear of the summit, and the rest of the pyramid stays
   standing below, an empty launch tower, as the ship rises over the Nile at sunrise.
4. **The game ends with Vyse leaving Earth, heading out into space.** The last image is the ship
   climbing through the atmosphere into the stars, with Earth falling away behind. The map can
   become a star chart with one unlit word on it: ???.

The ending is a departure, not a homecoming shown on screen: the game stops as he leaves Earth.
Where he is going is left for the player (and perhaps a sequel; the original document's Lost Tombs
and the ??? word both leave that door open).

## What changed from the original document

- The game is **Vyse**, not Penumra. The explorer is Vyse, not the Seeker; the word is VYSE, not YOU.
- **Not everything is light.** The original pillar "every mechanic is something light physically
  does" is relaxed: materials and machines that react with each other now carry many rooms.
- **The ankh is not always the goal.**
- **NOT's light is green**, as the game draws it; the original called negated tiles white.
- **Vyse dynamited his way in.**
- The rule set has moved on since the document (stencils, carved rules, the TALL/LOW set, plates
  and gates): `docs/PUZZLE_BRIEF.md` is the authority for rules.

## Open questions (the owner's to decide)

1. **Who is Vyse?** The original left two readings open: one of the builders coming home, or the
   pyramid changing whoever climbs it. A third, suggested by the name: there is no "Vyse" apart from
   the word, and whoever the light names is him. Which, or leave it unsaid?
2. **Why the dynamite?** Partly answered: he is Richard Howard Vyse, the man who blasted into the
   Great Pyramid in 1837. Still open: in the game, is he after proof, glory or treasure, and did he
   suspect what he would find? Does the game nod to the forged-cartouche accusation (for example,
   Vyse painting a cartouche as a puzzle move, or finding one already there that no Egyptian wrote)?
3. **What are the builders like,** and are they asleep, gone or waiting?
4. **The ending's feeling.** The events are decided (see "The ending"). Still open: should leaving
   Earth feel triumphant, uncanny or both? Does Vyse choose to go, or is he taken? Is it a going home?
   The answer ties to question 1.
5. **How much is ever said?** The original document's rule is no text and no cutscene until the
   launch; the story is told only by rooms, art and the words themselves. Keep that?
6. ~~How the opening blast is shown~~: answered by the owner's request, a short wordless scene (see The opening).
7. **Daylight through the breach:** worth a mechanic (a wide flood of light) or only scenery?
