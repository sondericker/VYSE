import { LevelDef } from "../core/level";

// Tier 0, The Causeway. 0-1..0-4 teach the groundwork gently; 0-5..0-7 make the player think.
export const TIER0: LevelDef[] = [
  {
    id: "0-1", name: "First Light",
    hint: "Vyse is whoever the light says he is.",
    map: [
      "#############",
      "RS..@.Y...a.B",
      "#############",
    ],
    legend: { R: "lamp red E", S: "glyph SEEKER", B: "lamp blue W", Y: "glyph VYSE" },
    carved: ["ANKH IS WIN"],
  },
  {
    id: "0-2", name: "Two Torches",
    hint: "Step off the lit path and no one is Vyse.",
    map: [
      "#####C#####",
      "#....S....#",
      "#.........#",
      "RS.@.....YB",
      "#.........#",
      "#....a....#",
      "#....Y....#",
      "#####D#####",
    ],
    legend: {
      R: "lamp red E", S: "glyph SEEKER", B: "lamp blue W", Y: "glyph VYSE",
      C: "lamp red S", D: "lamp blue N",
    },
    carved: ["ANKH IS WIN"],
  },
  {
    // L3: a stencil speaks only from where it stands onward. The natural first push lands WIN
    // below (downstream of) the ankh and nothing happens; pushing it back up the beam through the
    // ankh's tile wins.
    id: "0-3", name: "Downstream",
    hint: "A word flows the way the light flows.",
    carved: ["SEEKER IS VYSE"],
    map: [
      "####C#####",
      "####A#####",
      "B...a....#",
      "##.####..#",
      "#........#",
      "#......W.#",
      "#.....@..#",
      "##########",
    ],
    legend: { C: "lamp red S", A: "glyph ANKH", B: "lamp blue E", W: "glyph WIN" },
  },
  {
    // L4: WIN is already in the beam, but the pinned STOP after it has the last word.
    // Take WIN out and bring it back in after STOP. The glass pins STOP (light passes, you cannot).
    id: "0-4", name: "Out of Turn",
    hint: "The beam listens to whoever spoke last.",
    carved: ["SEEKER IS VYSE"],
    map: [
      "##########",
      "#.....####",
      "#......###",
      "B.WgP.a###",
      "#...##A###",
      "#.....L###",
      "#@....####",
      "##########",
    ],
    legend: { L: "lamp red N", A: "glyph ANKH", B: "lamp blue E", W: "glyph WIN", P: "glyph STOP" },
  },
  {
    // L5 (+L4, V1): STOP from both sides. Put PUSH after STOP on the side with room behind it,
    // then shove the ankh off its lit tile, where it is only an ankh again.
    id: "0-5", name: "Out of the Light",
    hint: "A rule lives only where its light falls.",
    carved: ["SEEKER IS VYSE", "ANKH IS WIN"],
    map: [
      "############",
      "#..........#",
      "#.@.....U..#",
      "######.#.###",
      "B.P....a.QE#",
      "#######A####",
      "#######C####",
    ],
    legend: { C: "lamp red N", A: "glyph ANKH", B: "lamp blue E", E: "lamp blue W", P: "glyph STOP", Q: "glyph STOP", U: "glyph PUSH" },
  },
  {
    // V2: pushing along a beam, you shadow the thing you push.
    id: "0-6", name: "Toward the Lamp",
    hint: "The lamp behind you sees only your back.",
    carved: ["SEEKER IS VYSE", "ANKH IS WIN"],
    map: [
      "####R###C##",
      "####K###A##",
      "B......Pa##",
      "#...o....E#",
      "#......#.##",
      "#.@.U.....#",
      "#.........#",
      "####D######",
    ],
    legend: { R: "lamp red S", C: "lamp red S", K: "glyph ROCK", A: "glyph ANKH", B: "lamp blue E", E: "lamp blue W", D: "lamp blue N", P: "glyph STOP", U: "glyph PUSH" },
  },
  {
    // Exam: a door is shut by the light that crosses it. Shutter that light with the rock and the
    // way to the ankh opens. The rock needs two pushes, each lit from a side you are not standing on.
    id: "0-7", name: "The Threshold", exam: true,
    hint: "Every push needs its own light.",
    carved: ["SEEKER IS VYSE", "ANKH IS WIN"],
    map: [
      "##C##N#####",
      "##A##.#####",
      "#aDP......B",
      "##.LK.o...#",
      "#.........#",
      "#.....U.@.#",
      "#.........#",
      "######Y####",
    ],
    legend: { C: "lamp red S", A: "glyph DOOR", D: "door", P: "glyph SHUT", B: "lamp blue W", L: "lamp red E", K: "glyph ROCK", N: "lamp blue S", U: "glyph PUSH", Y: "lamp blue N" },
  },
];
