# Vyse: the owner's direction

This is what the owner of Vyse wants the game to be, gathered from their own words while playing
the drafts. Read it before designing, reviewing or changing anything. When this document and the
brief disagree, this document wins; the brief says how rooms are measured, this says what they are for.

## What went wrong with the first rooms

The owner played the first floors and said the rooms were "so easy they were not interesting".
Puzzles were "instantly solved", or solved by accident. They "never did learn what good the scarab
was". And about the light itself: "there hasn't been a great use of the light motif. Pretty much I
don't usually understand it." Almost every room came down to one move: bring a red word and a blue
word together on the ankh. "Just always having WIN cross ANKH, or whatever, needs to be rethought
and needs more depth."

So there were three problems. The rooms asked for no thought. The pieces never showed what they
could do. The one idea everything rested on was thin and hard to read.

## What the game is about: finding out what things can do

"The guiding principle is the user discovery." Vyse is a game about finding out that the things in
front of you do more than you thought. A rock is a weight; later it is a shutter for a beam; later
still it is the thing that pushes coals for you, or shelter from a light that kills. The player
should keep being surprised by pieces they thought they understood.

Not every room has to introduce something new. "Every puzzle need not reveal a new capability of an
object; some you just use objects in interesting ways." Some rooms teach a new ability. Others use a
known ability in a way the player had not considered, or bring two known things together. Every
room needs a moment where the player sees something they did not see before.

"We need objects that have capabilities as we go up." The higher the player climbs, the more each
piece can do, and the more pieces affect each other.

## How hard, and what kind of hard

- **The start is gentle.** "Getting the first rooms should not be hard." The first several rooms
  of the game teach the groundwork plainly and comfortably. After that it gets harder, a mechanic
  or two at a time.
- **After that, real thought.** If a smart player sees the answer at a glance, the room is not
  finished. Their first plan should fail, and the failure should point toward the idea.
- **Hard because of an idea, never because of length.** A room that is difficult only because it
  takes forty careful moves is "hard but not fun".
- **Some complexity is good.** "I am enjoying some complexity in these puzzles. It isn't all bad.
  Just don't rely on it to make it hard." A room can have several pieces working together, as long
  as the difficulty is in seeing the idea, not in the bookkeeping.
- **No repeats.** Rooms near the end of a floor that were "the same and easy" were a failure. Two
  rooms solved by the same plan means one of them should go.

## Light is one system among several, not the whole game

"I think the light alone might be just a bit too much." And: "Everything doesn't need to be light
too. You can have objects react with objects."

A whole game of reading beams is tiring, and puts all the weight on the light idea, which is the
part the owner found thinnest. So the light stays, but it shares the stage.

**Objects react with objects.** The owner's own examples:

- Coals melt ice.
- You cannot push coals with your hands; you push a rock into them, and the rock moves them.
- Pushed ice slides all the way until it hits something or a wall.

"You get the idea. Continue to great extent." These are things a player understands by looking: ice
slides, coals are hot, water drowns. They should form a real system where one material changes how
another behaves, and each piece has more than one use. Other pieces the owner has asked for:
water, fire, teleport holes, and lasers ("some light is the killing kind").

**When light is used, it must be readable.** Use as few beams as the idea needs, with paths a player
can follow by eye. The physical pieces (rock, scarab, plates, gates, doors) are real objects with
weight and position, not only things that get in the way of beams.

**The best rooms are where systems meet.** Examples: ice that slides into a beam and cuts it; a rock
that is both a shutter and shelter from killing light; coals that are a light source and a danger.

**The goal is not always the ankh.** Sometimes a rock is the goal, sometimes Vyse is, and sometimes
you win by opening the way.

## From pyramid to alien ship

"Remember that we are transitioning to alien. It may take a while to get there but keep it in mind.
Some alien items wouldn't hurt at some level, eventually aliens and alien trappings perhaps?"

The pyramid is not what it seems. As Vyse climbs, the stone gives way to a ship. The game already
tracks this (each floor has an `alien` value in src/levels/index.ts, from 0 at the Causeway to 0.95
at the top), and the floors tell the story:

| Floor | Name | How alien |
| --- | --- | --- |
| 0 | The Causeway | Pure Egypt: dusk, sand, the entrance passage |
| 1 | The Antechamber | Painted halls, offering tables, statues. Almost nothing strange. |
| 2 | Hall of Bronze Mirrors | Bronze that reflects a little too perfectly |
| 3 | The Nile Galleries | A river indoors. It should not be possible. |
| 4 | The Barque of Ra | Night-sky ceilings, the sun's boat on a rail. The first real machines. |
| 5 | The Crystal Sanctum | Hieroglyphs turning into circuit traces |
| 6 | Hall of the Sleepers | Sarcophagi in a cold blue haze. Who is sleeping in them? |
| 7 | The Shadow Engine | Cracked veneer over machinery that is breathing |
| 8 | The Benben Stair | Control rooms, star charts, the capstone overhead |

What this means for pieces and rooms:

- **Slow, not sudden.** The early floors stay Egyptian. Strangeness creeps in: first something
  slightly wrong (a mirror that writes words backwards, a river inside a pyramid), then alien
  objects dressed as Egyptian ones, then plainly alien things.
- **Alien pieces have their place, and they get stranger as you climb.** Things that fit: killing
  light ("some light is the killing kind") as ship defences; teleport holes as ship machinery; ice in
  a desert pyramid as the ship's cold; crystals that are really ship parts; sleepers that are not
  mummies. Each new alien piece follows the same rules as every other piece: several uses, found a
  little at a time.
- **Eventually, aliens.** Somewhere in the upper floors the player meets the ship's makers or what is
  left of them: the sleepers, perhaps, or something that walks on its own (LIVE) and is not a statue.
  They should be puzzle pieces, not scenery.
- **Words can reveal it.** The words the light carries are hieroglyphs at first. Higher up they could
  turn out to be the ship's own language, and VYSE the first word of it the player ever learned.
- **Show it through play.** The player should notice the change because the pieces start doing
  things no Egyptian object would, not because a cutscene tells them.

## The name

The game is called **Vyse**. Vyse is the explorer, and VYSE is the word that makes something the one
you walk as. In capitals (VYSE) it is the logo and the word the light carries. Written normally (Vyse)
it is the name of the game and of the explorer. The owner also said "he dynamited the pyramid": how
Vyse got in, and perhaps a reason daylight floods into some rooms through the breach.

Vyse is **Richard Howard Vyse**, a fictional take on the real colonel who blasted his way into the
Great Pyramid in 1837 and was later accused of faking the cartouche that says Egyptians built it.
In the game he blasts in and finds out who really built it. Setting details should suit the 1830s
(torches, gunpowder, no modern tools). See docs/STORY.md.

## For reviewers

When judging a room, ask in this order:

1. What will the player discover here? Say it in one sentence.
2. Would a smart player see the answer at a glance? (Gentle opening rooms excepted.)
3. Is it hard because of the idea, or because of its length?
4. Can a player read it: the beams, the objects, what each piece is doing?
5. Does it repeat another room's idea or solution?
6. Does it show a piece doing something more than it did before?
