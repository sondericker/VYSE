import { LevelDef } from "../core/level";

// Tier 3, The Nile Galleries. Five rooms; slots 3-2 and 3-6 are left open for material rooms. See tier3-STATE.md.
export const TIER3: LevelDef[] = [
  {
    id: "3-1", name: "Ballast",
    hint: "The river takes one thing, and is gone.",
    carved: ["SEEKER IS VYSE", "WATER IS SINK", "ROCK IS PUSH", "SCARAB IS PUSH", "ANKH IS WIN"],
    map: [
      "#######B####",
      "#....~#H####",
      "#....~..####",
      "#@o..~.g####",
      "#..s.~.D.aKR",
      "#....~.#####",
      "############",
    ],
    legend: { B: "lamp blue S", H: "glyph SHUT", K: "glyph DOOR", R: "lamp red W" },
  },
  {
    // Hands cannot carry a coal, but wood pushed beside heat becomes a coal where it stands, and
    // fire runs down a touching line of wood at once. Burnt wood cannot be pushed, so the fuse is
    // laid from the far end: light the near end first and the far end can never be reached.
    id: "3-2", name: "Kindling",
    hint: "Lay the far end first.",
    carved: ["SEEKER IS VYSE", "GLYPH IS TON"],
    map: [
      "###B####",
      "###...k#",
      "##.W..##",
      "RA.a...#",
      "##..ww.#",
      "##...w.#",
      "##@....#",
      "########",
    ],
    legend: { B: "brazier blue S", W: "glyph WIN", R: "lamp red E", A: "glyph ANKH" },
  },
  {
    id: "3-3", name: "Porter",
    hint: "It walks while the light holds it.",
    carved: ["SEEKER IS VYSE", "ROCK IS PUSH"],
    map: [
      "########U####",
      "B..gT..W...SR",
      "#..#####.####",
      "#V..........#",
      "#.@.o...a...#",
      "#.......A...#",
      "########Q####",
    ],
    legend: { B: "lamp blue E", T: "statue E", W: "glyph WIN", S: "glyph STATUE", R: "lamp red W", U: "lamp blue S", V: "glyph LIVE", A: "glyph ANKH", Q: "lamp red N" },
  },
  { id: "3-4", name: "Raft", hint: "Save the river, not yourself.",
    carved: ["SEEKER IS VYSE", "WATER IS SINK", "ROCK IS PUSH", "ANKH IS WIN"],
    map: [
      "#############",
      "#.........@.#",
      "#.#W#..o#.###",
      "RS....~~~~~FB",
      "#######_#G###",
      "#########a###",
      "#############",
    ],
    legend: { R: "lamp red E", W: "glyph WATER", S: "glyph SEEKER", F: "glyph FLOAT", B: "lamp blue W" } },
  {
    id: "3-5", name: "Stand Aside",
    hint: "Being no one is not the same as being stuck.",
    carved: ["ANKH IS WIN"],
    map: [
      "###############",
      "####.a......KC#",
      "BVsL....Q...@SR",
      "####.U......###",
      "###############",
    ],
    legend: { B: "lamp blue E", V: "glyph LIVE", s: "scarab E", Q: "glyph VYSE", L: "glyph SCARAB", S: "glyph SEEKER", R: "lamp red W", K: "glyph SEEKER", C: "lamp red W", U: "lamp blue N" },
  },
  { id: "3-7", name: "Cage", hint: "A gate that will not close on you will close behind you.",
    carved: ["SEEKER IS VYSE", "STATUE IS LIVE", "ROCK IS PUSH", "ANKH IS WIN"],
    map: [
      "##E###########",
      "##v###########",
      "##.G..T......#",
      "##.###########",
      "##~.P........#",
      "##~###.......#",
      "##~###.....@.#",
      "#a.###.......#",
      "##k###########",
      "##L###########",
    ],
    legend: { E: "lamp blue S", v: "glyph SINK", T: "statue E", k: "glyph WATER", L: "lamp red N", P: "plate+rock" } },
];
