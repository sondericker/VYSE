// How every piece and tile in the designer behaves, in plain words, checked against the engine (src/core/sim.ts).
// Keys: a kind as palette.ts KINDS names it ("croc"), a palette entry id for a variant that behaves differently
// ("eye:1", found by its label below), "tile:<tile>", "tablet:<WORD>" for the signs and the field nouns, and
// "tool:<tool>". behaviorFor() takes any palette entry id and falls back from the variant to its kind.
import { KINDS } from "./palette";

export interface Behavior {
  /** What it is by nature: tall or low, solid, pushable, hot... */
  what: string;
  /** What it does by itself, turn after turn. */
  does: string;
  /** How it answers light, heat, water, pushing and sentences. */
  reacts: string;
  /** The surprises a designer is likely to meet. */
  tips?: string;
}

/** The palette id of a kind's variant, found by its label, so the table does not depend on the variants' order. */
const variant = (kind: string, label: string): string => {
  const i = KINDS[kind]?.variants?.findIndex((v) => v.label === label) ?? -1;
  return i < 0 ? `${kind}:?${label}` : `${kind}:${i}`;
};

export const BEHAVIOR: Record<string, Behavior> = {
  // ---------------------------------------------------------------- tiles
  "tile:floor": {
    what: "Open floor.",
    does: "Nothing.",
    reacts: "Anything can stand or move on it.",
  },
  "tile:wall": {
    what: "Solid stone.",
    does: "Nothing.",
    reacts: "Stops everything: walking, pushing, sliding and every beam of light.",
  },
  "tile:grille": {
    what: "A grating of bars across the floor.",
    does: "Nothing.",
    reacts: "Light passes. Low things pass (a scarab, the cat, sand, a mirror, a coal). Tall things cannot enter it, and that includes VYSE, crates, rocks and ice. If something grows tall while standing in a grille, it smashes the bars for good.",
    tips: "A scarab under a grille is safe from the cat. A cat sitting on a grille does not hold down a plate there.",
  },
  "tile:lintel": {
    what: "A fallen beam lying across the floor.",
    does: "Nothing.",
    reacts: "To the engine it is like a grille: tall things (VYSE among them) cannot cross it, low things can, and light passes over it.",
    tips: "It does NOT block light, and VYSE cannot walk through it. Unlike a grille it is never smashed and gives no shelter from the cat.",
  },
  "tile:void": {
    what: "Outside the room.",
    does: "Nothing.",
    reacts: "Like wall: nothing enters and light stops at it.",
  },

  // ---------------------------------------------------------------- figures
  vyse: {
    what: "Colonel Howard Vyse. Tall, so he blocks light and cannot cross a grille or lintel. Not solid by nature.",
    does: "Nothing, unless he is I. A new room carves VYSE IS I for you.",
    reacts: "Whatever is I moves with the keys and pushes what can be pushed. He cannot push a hot thing with his hands. He dies if he walks into a deadly thing, steps onto a crocodile or into devouring water, or stands in the Eye's fire.",
    tips: "Several things can be I at once; they all move together. A socketed thing that is I does not move.",
  },
  stair: {
    what: "Tall to light: it stops a beam. Walkers and VYSE step onto it.",
    does: "It is the way out: whatever is I wins by sharing its hex, whichever of them did the walking.",
    reacts: "A chained stair is no way out. STAIR IS OPEN takes the chain off for as long as it holds. STAIR IS NOT OPEN puts a chain across any stair.",
    tips: "It stops light, though anything can walk onto it; whatever stands on it is what the light touches, so a stair that stands in an OPEN beam is chained again once someone is on it. Whoever steps onto it while it is open is out all the same; someone who was already standing there is not. A stair that shares a hex with devouring water is swallowed.",
  },
  apex: {
    what: "The capstone. Low: walkers step onto it, and plain light passes over it.",
    does: "Nothing. It never moves, even when it is I.",
    reacts: "A crystal's tip beam stops on it and reads it as the noun APEX, as if it were an APEX tablet. Standing on it wins only while something says APEX IS OPEN.",
    tips: "It does not bend or block light. The base half of a sentence passes over it.",
  },
  statue: {
    what: "A tall stone figure: solid, blocks light, cannot be pushed.",
    does: "Nothing by itself.",
    reacts: "A crystal's tip striking it names just that statue. Given WALK it walks the way it faces. Turning light (TURN) turns it.",
    tips: "Socket stops it turning and stops it moving even if it is I.",
  },
  walker: {
    what: "Tall, solid and deadly by nature (it is WALK, STOP and DEADLY). It cannot be pushed.",
    does: "Each turn it steps the way it faces. When the way is blocked it turns about and steps back. It pushes anything pushable in front of it.",
    reacts: "VYSE dies if he walks into it. A crystal can take its WALK or DEADLY away (WALKER IS NOT WALK). Devouring water swallows it.",
    tips: "It does not kill VYSE by walking into him: it treats him as an obstacle and turns about. Set its facing with the direction field.",
  },
  scarab: {
    what: "A small beetle: low, not solid, not pushable. Light passes over it and VYSE can step onto its hex.",
    does: "Nothing in the dark. While daylight (a daylight shaft or a coloured sun boat) shines on it, it walks one hex a turn toward the sun.",
    reacts: "A cat hunts it and catches it when they share a hex. Plain torch light does not lead it, only daylight.",
    tips: "Its facing only matters if a sentence makes it walk.",
  },
  sleeper: {
    what: "A tall sarcophagus figure: solid, blocks light, cannot be pushed.",
    does: "Nothing by itself. It only moves when it is I or has WALK.",
    reacts: "When it does move, it moves on every other turn in the dark, every turn while lamp light falls on it or something glowing is beside it, and never while it or something next to it is COLD.",
    tips: "A sleeper with no sentence on it is just a heavy block.",
  },
  eye: {
    what: "The Eye of Ra: tall, solid, cannot be pushed, never moves.",
    does: "Shoots a beam of fire the way it faces, every turn.",
    reacts: "The fire passes over low things and stops at the first tall one. Whatever is I and tall standing in it burns. The fire turns crates to coal, melts ice and floes, lights braziers, fuses sand to glass and relights cinders. Mirrors bend it and prisms split it; other glass lets it straight through. Steam shields what stands in it.",
    tips: "The fire does not boil water. Only things that are I are burned.",
  },
  [variant("eye", "Watching Eye")]: {
    what: "An Eye of Ra drawn with a pupil.",
    does: "Each turn it turns one notch (60 degrees) toward the nearest thing that is I, then fires as usual.",
    reacts: "It holds still when the I is already within half a notch of its aim, when the I is dead behind it, or when two things that are I are equally near.",
    tips: "Socket stops it turning.",
  },
  cat: {
    what: "Low and not solid: light passes over it, VYSE steps onto its hex.",
    does: "Each turn it looks along its six lines, the way light travels (round mirrors, through portals), and steps toward the nearest scarab it sees. If two are equally near, or it sees none, it sits still. In daylight it sleeps.",
    reacts: "It catches a scarab by stepping onto it. A scarab told to be PUSH is batted along instead, and the cat pounces on it when it is cornered.",
    tips: "Tall things hide scarabs from it. On a grille it cannot reach the scarab.",
  },
  croc: {
    what: "The crocodile: low, not solid, and it DEVOURS by nature. It lives in water: place water under it.",
    does: "Each turn it swims one water hex the way it faces. Where the water ends it turns about. A hungry one swims into the water ahead to snap up whatever is there. After eating it basks for three turns, a safe stepping stone, then sinks and takes whatever still stands on its back.",
    reacts: "It eats anything that shares its hex (VYSE included), except floating things such as crates, hot coals and other crocodiles. Ice slid into its water freezes it in.",
    tips: "On dry land it cannot move, so it turns about every turn (it looks like spinning). It only leaves land when water lies on the hex directly ahead of it or directly behind it: then it turns if it must and swims straight in on the next turn. Water to its side it never reaches. To make it walk on land, carve CROCODILE IS WALK: it then walks like a walker, over land and water alike.",
  },

  // ---------------------------------------------------------------- crystals
  crystal: {
    what: "Tall: it blocks light and walking. Pushable by hand unless socketed (new crystals start socketed).",
    does: "Shines a sentence. The flat base looks the way it faces and reads the object; the tip shines the opposite way and strikes the subject. Its colour is the verb.",
    reacts: "The tip reads a noun tablet as that noun, the apex as APEX, and any other tall thing as just that one thing. The base must reach a sign tablet (for IS, IS NOT, PULSES, MUST) or a noun tablet (for BECOMES, GIVES, TAKES); any other tall thing at the base cuts the sentence. Beams pass over low things, bend in mirrors, split in prisms, pass through combiners and splitters, and jump through wells and portals. A filter changes the verb. A night crystal's darkness cuts it.",
    tips: "The sentence only holds while both halves are whole. Turning light (TURN) turns an unsocketed crystal.",
  },
  [variant("crystal", "Red crystal")]: {
    what: "Red: IS.",
    does: "Gives the subject the sign its base reads (ROCK IS PUSH).",
    reacts: "Its base reads a sign tablet.",
    tips: "IS NOT and MUST beat it.",
  },
  [variant("crystal", "Green crystal")]: {
    what: "Green: IS NOT.",
    does: "Takes the sign away from the subject, even one it has by nature (WALKER IS NOT DEADLY, WATER IS NOT DEVOURS).",
    reacts: "Its base reads a sign tablet.",
    tips: "Only MUST overrules it. Taking STOP from a stone cracks the stone away.",
  },
  [variant("crystal", "Blue crystal")]: {
    what: "Blue: BECOMES.",
    does: "Turns the subject into the thing its base names, for good (ROCK BECOMES WATER). The change stays after the light breaks.",
    reacts: "Its base reads a noun tablet.",
    tips: "Nothing becomes a crystal, a tablet or a sun boat. A changed thing loses its socket and other settings. A thing that becomes a torch shines the way the beam was going.",
  },
  [variant("crystal", "Magenta crystal")]: {
    what: "Magenta: GIVES.",
    does: "Passes everything the subject is on to the object (VYSE GIVES ROCK: rocks become I too).",
    reacts: "Its base reads a noun tablet, or the thing itself if the base strikes a thing.",
  },
  [variant("crystal", "Yellow crystal")]: {
    what: "Yellow: PULSES.",
    does: "Says IS on even turns and IS NOT on odd turns, so the sign blinks on and off.",
    reacts: "Its base reads a sign tablet.",
  },
  [variant("crystal", "Cyan crystal")]: {
    what: "Cyan: TAKES.",
    does: "The subject takes what the object is, and the object loses it (ROCK TAKES VYSE: rocks become I, VYSE stops being I).",
    reacts: "Its base reads a noun tablet, or the thing itself if the base strikes a thing.",
  },
  [variant("crystal", "White crystal")]: {
    what: "White: MUST.",
    does: "Like IS, but it overrules everything: IS NOT, PULSES and COLD.",
    reacts: "Its base reads a sign tablet.",
    tips: "White sentences left standing in a floor's map room hold on the whole floor.",
  },
  [variant("crystal", "Sleeping crystal")]: {
    what: "A crystal that is asleep.",
    does: "Silent until woken. While woken it speaks in its own colour.",
    reacts: "It wakes while plain light reaches it (a torch, a daylight shaft, a coloured sun boat, light through a combiner or splitter), while something glowing stands next to it (a burning brazier, a plain sun boat, ice or steam caught in lamp light), or while another crystal's tip beam of its own colour strikes it.",
    tips: "The torch's colour does not matter to a sleeping crystal: any lamp wakes it in its own colour.",
  },
  [variant("crystal", "Night crystal")]: {
    what: "A crystal of darkness.",
    does: "Shines darkness the way it faces (from the base side).",
    reacts: "Every sentence beam that crosses the darkness is cut there. Plain light and fire are not cut. Mirrors and prisms bend and split the darkness like light.",
  },
  [variant("crystal", "Clear crystal")]: {
    what: "A colourless crystal.",
    does: "Silent in the dark. Speaks in the colour of the plain light that reaches it: a red torch makes it say IS, red and green light together make it yellow (PULSES).",
    reacts: "A glow beside it counts as white light (MUST).",
  },

  // ---------------------------------------------------------------- light
  torch: {
    what: "Tall: blocks light and walking. It cannot be pushed.",
    does: "Shines plain light the way it faces, in its colour (white if none is set).",
    reacts: "Plain light carries no words. It passes over low things and stops at the first tall thing. It wakes a sleeping crystal it reaches (in the crystal's own colour) and gives a clear crystal its own colour. Ice or steam it strikes glows. Mirrors bend it, prisms split it, filters tint it, combiners and splitters take it in. It makes sleepers move every turn.",
    tips: "Torch light is not daylight: scarabs ignore it and cats stay awake. Turning light turns it.",
  },
  shaft: {
    what: "Daylight through a hole in the wall: tall, solid and fixed in place. Turning light does not turn it.",
    does: "Shines white daylight the way it faces.",
    reacts: "Daylight is plain light, so it wakes crystals like a torch. A scarab in it walks toward the shaft; a cat in it falls asleep.",
  },
  barque: {
    what: "The sun boat: tall and solid, cannot be pushed.",
    does: "Moves one hex along the room's rail once every few turns (set the pace in the room's details). On a closed ring it goes round; otherwise to the end and back. It waits while something tall or solid stands on its next hex.",
    reacts: "With no colour it glows: crystals beside it wake and sleepers beside it move every turn. With a colour it shines a beam of that colour the way it faces, and that beam is daylight.",
    tips: "Lay the rail with the Sun-boat rail tool and start the boat on it: a boat off the rail jumps to the rail's second hex. Its beam does not turn as it travels.",
  },
  brazier: {
    what: "Tall and solid, cannot be pushed.",
    does: "Nothing while cold. Once burning it stays lit.",
    reacts: "It is lit by any heat beside it or the Eye's fire. Burning, it is HOT and GLOWS: it wakes crystals next to it, burns crates next to it to coal, melts ice beside it and fuses sand beside it to glass.",
    tips: "A burning brazier next to water does not boil it: only a hot thing standing in water does.",
  },
  [variant("brazier", "Burning brazier")]: {
    what: "A brazier already alight.",
    does: "Burns from the first turn: hot and glowing.",
    reacts: "Its heat reaches its own hex and the six around it.",
    tips: "Anything burnable next to it at the start changes on the first turn.",
  },

  // ---------------------------------------------------------------- glass
  mirror: {
    what: "Bronze. Solid to walk into, but low: it does not block light, it bends it. A plain mirror cannot be pushed.",
    does: "Nothing by itself.",
    reacts: "It reflects every beam from both faces: sentences, lamp light, darkness and fire. The angle field sets its line in 30-degree steps. A sentence that reads TURN turns every mirror its tip beam crosses.",
    tips: "To make a plain mirror movable, put it on a rail or a pivot, or carve MIRROR IS PUSH.",
  },
  [variant("mirror", "Mirror on a rail")]: {
    what: "A mirror that slides along one line.",
    does: "Nothing by itself.",
    reacts: "Pushed along its rail's line it slides; pushed any other way it does not move. With MIRROR IS PUSH it slides any way.",
  },
  [variant("mirror", "Pivot mirror")]: {
    what: "A mirror on a pivot.",
    does: "Nothing by itself.",
    reacts: "Pushing it turns it 30 degrees instead of moving it, and VYSE stays where he is. With MIRROR IS PUSH it slides like a loose mirror instead.",
  },
  prism: {
    what: "Glass: solid to walk into, low (does not block light), pushable by hand unless socketed.",
    does: "Nothing by itself.",
    reacts: "Splits every beam that enters into two, 60 degrees either side: sentences, lamp light, darkness and fire.",
    tips: "Its facing does nothing: it splits the same whichever way it points.",
  },
  combiner: {
    what: "Glass: solid to walk into, low, pushable by hand unless socketed.",
    does: "Gathers the plain light that reaches it and sends it out the way it faces, mixed (red and green make yellow).",
    reacts: "Sentence beams and fire pass straight through it unchanged. Turning light turns it.",
  },
  splitter: {
    what: "Glass: solid to walk into, low, pushable by hand unless socketed.",
    does: "Breaks plain light into red, green and blue: green goes the way it faces, red and blue 60 degrees either side. Only the colours the light holds come out.",
    reacts: "Sentence beams and fire pass straight through it unchanged. Turning light turns it.",
  },
  filter: {
    what: "Coloured glass: solid to walk into, low, pushable by hand unless socketed.",
    does: "Nothing by itself.",
    reacts: "Lets through only the colours it is made of. Lamp light comes out tinted. A sentence passing it keeps only the colour both halves still carry, so the verb changes (yellow through red becomes red IS); with nothing left the sentence is cut. Fire passes untouched.",
    tips: "Its facing does nothing.",
  },

  // ---------------------------------------------------------------- mechanisms
  plate: {
    what: "Low, part of the floor.",
    does: "Nothing by itself.",
    reacts: "It is held down by anything standing on it that is not part of the floor: VYSE, a crate, a rock, a scarab, a crocodile. Gates of its name open only while every plate of that name is held.",
    tips: "A cat on a grille does not hold a plate there.",
  },
  gate: {
    what: "Low and open when open. Shut, it is solid and tall: it blocks walking and light.",
    does: "Stays shut until every plate with its name is held.",
    reacts: "It never shuts on something standing in it.",
    tips: "A gate with no plate of its name never opens.",
  },
  door: {
    what: "Low and open by itself. Shut, it is solid and tall: it blocks walking and light.",
    does: "Nothing.",
    reacts: "It is shut only while a sentence says DOOR IS CLOSED (carved or in light). It never shuts on something standing in it.",
    tips: "A door with no sentence on it stands open.",
  },
  portal: {
    what: "Low, part of the floor. Works in pairs that share a name.",
    does: "Whatever comes onto it (walking, pushed or sliding) appears on its twin, if the twin is clear.",
    reacts: "Light entering it comes out of the twin, going the same way. A portal with no twin does nothing.",
  },
  well: {
    what: "A hole in the floor. Works in pairs that share a name.",
    does: "Nothing by itself.",
    reacts: "Stepping into it, you come out on the hex beyond its twin, going the same way. Light falls in and comes out of the twin.",
    tips: "A well with no twin blocks the way.",
  },

  // ---------------------------------------------------------------- elements
  water: {
    what: "Low, part of the floor. By itself it is harmless: VYSE can walk into it.",
    does: "Nothing.",
    reacts: "It drowns only when a sentence says WATER IS DEVOURS. Then it swallows whatever enters it (except floating things and part-of-the-floor things) and is filled and gone. A hot thing standing in it boils it to steam. Cold beside it freezes it to a floe. Ice slid into it freezes it to a floe. Light passes over it.",
    tips: "Sand pushed into devouring water fills it and both vanish. A crate floats on it. A brazier next to it does not boil it.",
  },
  ice: {
    what: "Tall and solid, pushable by hand.",
    does: "Nothing until pushed. Then it slides on over the floor until something tall or solid, sand, a grille or a lintel stops it.",
    reacts: "Slid into water it freezes the water to a floe and is used up. Slid into steam it turns the steam to water and is used up. Heat beside it melts it to water. Lamp light striking it makes it glow, waking crystals beside it.",
  },
  floe: {
    what: "Frozen water: low, part of the floor, safe to stand on.",
    does: "Nothing by itself.",
    reacts: "Whatever moves onto it keeps sliding the same way, across every floe, and stops on the first hex past the ice. Heat melts it back to water.",
  },
  steam: {
    what: "A cloud: tall to light, but not solid.",
    does: "Nothing by itself.",
    reacts: "It blocks light and hides what stands in it, and shields it from the Eye's fire. VYSE can walk through it. Cold turns it back to water; so does ice slid into it. Lamp light striking it makes it glow.",
    tips: "Water boiled on a grille becomes steam that smashes the bars.",
  },
  sand: {
    what: "Low, pushable by hand.",
    does: "Nothing by itself.",
    reacts: "It buries any floor inlay it lies on, and the inlay stops working. Pushed into devouring water it fills it and both vanish. Sliding things stop on it. Heat fuses it into glass.",
    tips: "Its facing only changes how it looks.",
  },
  coal: {
    what: "Hot, solid and low: light passes over it. Too hot for VYSE to push with his hands.",
    does: "Gives off heat every turn to its own hex and the six around it.",
    reacts: "Its heat burns crates beside it to coal, melts ice and floes, lights braziers and fuses sand to glass. Standing in water it boils the water to steam and goes out, leaving a cinder: low, safe to push by hand, stepped over when it cannot roll on. Heat lights a cinder again.",
    tips: "VYSE can still move a coal by pushing something into it. A crocodile will not eat a hot coal.",
  },
  glass: {
    what: "Sand fused by heat: low, part of the floor, fixed and clear.",
    does: "Nothing.",
    reacts: "Anything can walk over it and light passes over it. An inlay that was buried by the sand shows again and holds.",
    tips: "Sand pushed on top of it buries the inlay again.",
  },
  wood: {
    what: "A crate: tall, solid, pushable, and it floats.",
    does: "Nothing by itself.",
    reacts: "On water it floats instead of sinking, and devouring water does not swallow it. Heat or the Eye's fire burns it to coal (which is low, hot and can no longer be pushed by hand). A crocodile does not eat it.",
    tips: "A burnt crate stops blocking light.",
  },
  rock: {
    what: "Tall and solid. It cannot be pushed.",
    does: "Nothing.",
    reacts: "Only sentences change it: ROCK IS PUSH lets it be pushed. Devouring water swallows a rock and is filled.",
  },
  stone: {
    what: "A casing block of the ship's stone: tall. It has no STOP of its own.",
    does: "Stays only while STONE IS STOP holds.",
    reacts: "The moment it is not STOP it cracks and is gone.",
    tips: "Carve STONE IS STOP in the room, or every stone crumbles on the first turn.",
  },
  tablet: {
    what: "A word in stone: tall, solid, pushable by hand unless socketed. It always blocks light.",
    does: "Nothing by itself.",
    reacts: "A crystal's tip reads a noun tablet as its subject; a crystal's base reads a sign tablet (IS, IS NOT, PULSES, MUST) or a noun tablet (BECOMES, GIVES, TAKES). A sign tablet at the tip is not read.",
    tips: "A tablet told STOP by a sentence can no longer be pushed.",
  },

  // ---------------------------------------------------------------- the field nouns
  "tablet:SHADOW": {
    what: "The noun SHADOW: every hex in shadow.",
    does: "A shadow lies past every tall thing that a beam stops at, all the way to the wall.",
    reacts: "SHADOW IS STOP walls the floor in shade and bridges water; SHADOW IS DEADLY kills whatever is I in it; SHADOW IS HOT or COLD heats or freezes there; SHADOW IS I moves whatever casts it.",
  },
  "tablet:LIGHT": {
    what: "The noun LIGHT: every hex a beam crosses.",
    does: "Nothing by itself.",
    reacts: "LIGHT IS STOP walls the floor where beams run and bridges water; LIGHT IS DEADLY kills whatever is I in a beam; LIGHT IS GLOW, HOT or COLD work along the beams. LIGHT IS I does nothing.",
  },

  // ---------------------------------------------------------------- the signs
  "tablet:I": { what: "The sign I.", does: "Whatever is I moves with the keys.", reacts: "Things that cannot move stay put: socketed things, gates, doors, eyes and the apex." },
  "tablet:PUSH": { what: "The sign PUSH.", does: "Lets a thing be pushed.", reacts: "A socket still holds it fast. Hot things cannot be pushed by hand. A pivot mirror that is PUSH slides instead of turning." },
  "tablet:STOP": { what: "The sign STOP.", does: "Whatever a sentence tells to STOP cannot move: not by the keys if it is I, not by walking, not by a push. It is solid too, but a stair can still be stepped onto.", reacts: "VYSE IS STOP freezes him until the sentence ends. A stone without STOP cracks away." },
  "tablet:OPEN": { what: "The sign OPEN.", does: "Takes the chain off a stair, or opens the Apex, for as long as the sentence holds.", reacts: "CLOSED beats it. Said of anything else it does nothing: a door opens when nothing says it is CLOSED." },
  "tablet:CLOSED": { what: "The sign CLOSED.", does: "Puts the chain across a stair, so that it is no way out, and shuts a door. Anything else that is CLOSED is solid and blocks light.", reacts: "A door never shuts on something standing in it. A chained stair can still be walked over." },
  "tablet:TALL": { what: "The sign TALL.", does: "A tall thing blocks light and cannot cross grilles or lintels.", reacts: "A thing that becomes tall on a grille smashes it." },
  "tablet:CLEAR": { what: "The sign CLEAR.", does: "Light passes through a clear thing.", reacts: "It is still tall to grilles. Tablets always block light." },
  "tablet:FLOAT": { what: "The sign FLOAT.", does: "A floating thing rides devouring water instead of being swallowed.", reacts: "A hot thing that floats does not boil the water. Crocodiles do not eat it." },
  "tablet:DEVOURS": { what: "The sign DEVOURS.", does: "Swallows whatever comes to share its hex, then is used up itself.", reacts: "It spares floating things and things that are part of the floor (sand and stairs are swallowed all the same). A crocodile is not used up: it basks, and it also spares hot coals." },
  "tablet:WALK": { what: "The sign WALK.", does: "A walking thing steps the way it faces every turn and turns about when blocked.", reacts: "It pushes pushable things ahead of it. A sleeper walks at its own slow pace." },
  "tablet:HOT": { what: "The sign HOT.", does: "Heats its own hex and the six around it.", reacts: "Melts ice, burns crates to coal, lights braziers, fuses sand, relights cinders, and boils water it stands in. VYSE cannot push it with his hands." },
  "tablet:DEADLY": { what: "The sign DEADLY.", does: "Kills whatever is I that walks into it or shares its hex.", reacts: "SHADOW IS DEADLY and LIGHT IS DEADLY kill whatever is I standing in shade or in a beam." },
  "tablet:GLOW": { what: "The sign GLOW.", does: "Its hex and the six around it count as lit.", reacts: "Wakes sleeping crystals, makes clear crystals speak white, and speeds up sleepers." },
  "tablet:COLD": { what: "The sign COLD.", does: "Chills its own hex and the six around it.", reacts: "Freezes water to floes, turns steam to water, puts out its own heat, and stops sleepers beside it. MUST beats it." },
  "tablet:ECHO": { what: "The sign ECHO.", does: "A thing that is ECHO keeps what the light said of it for a few turns after the sentence breaks.", reacts: "The memory fades over about three turns." },
  "tablet:TURN": { what: "The sign TURN.", does: "A thing that is TURN goes round one notch every turn: 30 degrees for a mirror, 60 for the rest.", reacts: "A crystal whose base reads TURN turns every mirror its tip beam crosses. A TURN tablet pushed past things turns the two beside its path. Whatever is both I and TURN moves one notch off the key pressed. Socketed things do not turn." },
  "tablet:UNTURN": { what: "The sign UNTURN.", does: "Like TURN, but the other way round.", reacts: "TURN and UNTURN on one thing cancel." },

  // ---------------------------------------------------------------- tools
  "tool:inlay": {
    what: "A sentence cut into the floor of one hex.",
    does: "Holds all the time, with no light needed.",
    reacts: "Sand lying on the hex buries it and it stops working until the sand moves or is fused to glass.",
  },
  "tool:rail": {
    what: "The track of the sun boat.",
    does: "Sets where every sun boat in the room travels, in the order the hexes were clicked.",
    reacts: "If the rail is four hexes or more and its last hex is next to its first, the boat goes round; otherwise it goes to the end and back.",
  },
};

/** What to say about a palette entry: its own notes, or else its kind's. */
export function behaviorFor(id: string): Behavior | undefined {
  return BEHAVIOR[id] ?? BEHAVIOR[id.split(":")[0]];
}
