/**
 * The deeper-world rules (docs/VYSE Deeper World.html), each with its own switch so the tools can
 * measure what it would change in the built rooms. Every rule counts the moments where it made the
 * world come out differently from the engine before it: a room in which no rule ever fired plays
 * exactly as it did.
 */
export const RULES = {
  fair: true,         // look, then step: walkers that meet are settled by a rule you can see, not by list order
  condense: true,     // cold turns steam back to water; ice that slides into steam melts it and is used up
  float: true,        // wood floats: a crate on water rides it, tall, instead of being eaten
  watch: true,        // an Eye drawn with a pupil turns one notch a turn toward the nearest thing that is I
  filter: true,       // coloured glass takes its colour out of sentence beams too: the verb is what both halves keep
  light: true,        // LIGHT is a noun: what it is, every lit hex is
  sun: true,          // a shaft of daylight: a scarab in it walks toward the sun, a cat in it sleeps
  cat: true,          // the cat stalks the nearest scarab it can see, and catches it (not under a grating; a cornered PUSH one it pounces on)
  cinder: true,       // a coal put out by water stays as a low cinder: pushed by hand, stepped over when it cannot roll on, lit again when warmed
  sleeperLight: true, // a sleeper in plain light or beside a glowing thing moves every turn; a cold one not at all
  shadowCold: true,   // SHADOW IS COLD freezes the water the shade covers
  caught: true,       // lamp light caught in ice or steam makes it glow in the lamp's colour
  glass: true,        // heat fuses sand into glass, which is low, fixed and clear: a carving under it still holds
  resonance: true,    // a crystal's beam wakes a sleeping crystal of its own colour that it strikes
  croc: true,
  warmStart: true,    // a room opens with its heat already done: what touches fire is melted, boiled or lit before the first move
  sealed: true,       // the room's rules are built of real tablets and crystals in walled alcoves under the room, not carved on a plaque         // the crocodile swims its water, eats what shares its hex, basks three turns when fed
};
export type RuleId = keyof typeof RULES;

/** How often each rule changed the outcome, since the tools last cleared it. */
export const FIRED = new Map<RuleId, number>();
export const fired = (r: RuleId) => { FIRED.set(r, (FIRED.get(r) ?? 0) + 1); };
export function setRules(on: boolean | Partial<Record<RuleId, boolean>>): void {
  for (const k of Object.keys(RULES) as RuleId[]) RULES[k] = typeof on === "boolean" ? on : on[k] ?? RULES[k];
}
