import { LevelDef } from "../core/level";

// Tier 5, The Crystal Sanctum (alien 0.55): the ship's cold and the ship's fire. Ice that slides and
// freezes water into floes, coal that only a rock can push, steam that stops light, the killing light
// and portals. The rules are in docs/PUZZLE_BRIEF.md under "Materials"; what the player finds out,
// and when, is in docs/DISCOVERIES.md under "Materials".
export const TIER5: LevelDef[] = [
  {
    // Lesson. Ice slides until something stops it, so you give it something to stop against.
    id: "5-1", name: "Thin Ice",
    hint: "Ice does not stop where you would like it to.",
    carved: ["SEEKER IS VYSE", "ANKH IS WIN"],
    map: [
      "#########",
      "#....._.#",
      "#.i....o#",
      "#.......#",
      "#.@.....#",
      "####G####",
      "####a####",
      "#########",
    ],
  },
  {
    // Lesson. Hands do not touch a coal; a rock pushed into it moves it. Coal melts the ice beside it.
    id: "5-2", name: "Hands Off",
    hint: "Some things you only touch through other things.",
    carved: ["SEEKER IS VYSE", "ANKH IS WIN", "ROCK IS PUSH"],
    map: [
      "#########",
      "#.......#",
      "#..o....#",
      "#....k..#",
      "#@......#",
      "####A####",
      "#########",
    ],
    legend: { A: "ice+ankh" },
  },
  {
    // Ice freezes the first water it meets, and a second ice glides over that floe to freeze the
    // next. The ice beside the river is a trap: pushed straight in, it leaves the other with no
    // row to follow it along.
    id: "5-3", name: "Cold Ford",
    hint: "The second one goes further than the first.",
    carved: ["SEEKER IS VYSE", "ANKH IS WIN", "WATER IS SINK"],
    map: [
      "##########",
      "#.....~~.#",
      "#...#.~~.#",
      "#....i~~a#",
      "#..i..~~.#",
      "#@....~~.#",
      "##########",
    ],
  },
  {
    // A coal pushed into water boils it into steam, and steam stops light: the killing beam is
    // shaded beyond it. The rock, the obvious shield, only sinks in the pool or blocks the way.
    id: "5-4", name: "Shade of Steam",
    hint: "Not everything that stops light is solid.",
    carved: ["SEEKER IS VYSE", "ANKH IS WIN", "ROCK IS PUSH", "WATER IS SINK"],
    map: [
      "#########",
      "#.......#",
      "#.......#",
      "#.k...o.#",
      "#...@...#",
      "##..#####",
      "F.~.#####",
      "###.#####",
      "###a#####",
      "#########",
    ],
    legend: { F: "lamp fire E" },
  },
  {
    // A ring and its twin are one place. Walk through and you are stranded on the island; throw
    // ice through and it keeps sliding out of the twin and freezes the water you could not reach.
    id: "5-5", name: "Ring Ford",
    hint: "What goes in keeps going.",
    carved: ["SEEKER IS VYSE", "ANKH IS WIN", "WATER IS SINK"],
    map: [
      "###########",
      "#.#..#~~~~#",
      "#.i..#~~~.#",
      "#....A~B~~a",
      "#.i.##~~~.#",
      "#@...#~~~~#",
      "###########",
    ],
    legend: { A: "portal 1", B: "portal 1" },
  },
  {
    // The rock in the killing light is your shelter, and it is also what keeps the light off the
    // ice you need melted. You cannot take it out of the beam without stepping into the beam; the
    // ice can. Then the rock goes back as your shelter.
    id: "5-6", name: "Stone Shelter",
    hint: "Let something else stand where you cannot.",
    carved: ["SEEKER IS VYSE", "ANKH IS WIN", "ROCK IS PUSH"],
    map: [
      "##########",
      "#........#",
      "#...i....#",
      "#........#",
      "#.F.o....A",
      "#........#",
      "#....@...#",
      "##########",
    ],
    legend: { F: "lamp fire E", A: "ice+ankh" },
  },
  {
    // Exam. The ford is in the killing light. Boil the river upstream to shade it, then bridge it
    // in the shade: the rock fills the near water, the ice glides over to freeze the far water.
    id: "5-7", name: "Ford of Fire", exam: true,
    hint: "Make your shade before you make your road.",
    carved: ["SEEKER IS VYSE", "ANKH IS WIN", "ROCK IS PUSH", "WATER IS SINK"],
    map: [
      "##########",
      "#....@...#",
      "#.o...i..#",
      "#..k.....#",
      "F~~~~~~~~#",
      "#~~~~~~~~#",
      "######.###",
      "######a###",
      "##########",
    ],
    legend: { F: "lamp fire E" },
  },
];
