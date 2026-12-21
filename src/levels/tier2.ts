import { LevelDef } from "../core/level";

// Tier 2, Hall of Bronze Mirrors: mirrors (fixed, then pushed), words written backwards,
// NOT and the green light, the crystal that splits a beam.
export const TIER2: LevelDef[] = [
  {
    // A mirror writes ROCK backwards, so the stencil must name the beam after the turn; then the
    // rock can be pushed only the one way your own shadow does not cancel.
    id: "2-1", name: "Mirror Writing",
    hint: "Bronze repeats what it hears, backwards.",
    carved: ["SEEKER IS VYSE", "ANKH IS WIN"],
    map: [
      "###########",
      "#.........#",
      "R.....%...#",
      "#.........#",
      "##.....##.#",
      "BP....o.a##",
      "##.K...##.#",
      "#.......@.#",
      "###########",
    ],
    legend: { R: "lamp red E", K: "glyph ROCK", B: "lamp blue E", P: "glyph PUSH" },
  },
  {
    // The stencil cannot follow the beam, but a second mirror reads the word forwards again.
    id: "2-2", name: "Twice Turned",
    hint: "Every mirror in this hall reads right to left.",
    carved: ["SEEKER IS VYSE", "MIRROR IS PUSH"],
    map: [
      "###########",
      "##........#",
      "RK........#",
      "##........#",
      "#..%......#",
      "#.@a../...#",
      "###W#######",
      "###B#######",
    ],
    legend: { R: "lamp red E", K: "glyph ANKH", B: "lamp blue N", W: "glyph WIN" },
  },
  {
    // A crystal sends SCARAB IS PUSH both ways: you need the north scarab pushable (one push west,
    // off its lit tile, onto the plate) and the corner scarab not (a PUSH scarab can no longer be
    // stepped over). The rock can reach the plate, but it has to be the shutter instead.
    id: "2-3", name: "The Other Branch",
    hint: "A crystal gives its word to both sides, wanted or not.",
    carved: ["SEEKER IS VYSE", "ROCK IS PUSH", "ANKH IS WIN"],
    map: [
      "#####B######",
      "#####P######",
      "##.._s.#####",
      "RK.o.c.....#",
      "#.@........#",
      "####.g######",
      "####.s######",
      "#####.Ga####",
      "############",
    ],
    legend: { R: "lamp red E", K: "glyph SCARAB", B: "lamp blue S", P: "glyph PUSH", g: "glass" },
  },
  // 2-4: left empty on purpose (Clear Weight was cut; the slot is for a material room).
  {
    // TON in a mirror is NOT; each mirror flips it again, and your own shadow can cut it.
    id: "2-5", name: "Looking Glass",
    hint: "Not every word is nonsense backwards.",
    carved: ["SEEKER IS VYSE", "ANKH IS WIN", "MIRROR IS PUSH"],
    map: [
      "#####R######",
      "#####K...###",
      "##....a..###",
      "BSgggDgggg%#",
      "###........#",
      "###....../.#",
      "##C....N...#",
      "###...@....#",
      "############",
    ],
    legend: {
      R: "lamp red S", K: "glyph DOOR", B: "lamp blue E", S: "glyph SHUT",
      C: "lamp blue E", N: "glyph TON", g: "glass", D: "door",
    },
  },
  {
    // A crystal at the crossing makes the whole arm say ROCK IS VYSE; walk the rock off the arm
    // onto the plate, where the light no longer reaches it and it stops.
    id: "2-6", name: "The Long Arm",
    hint: "A crossroads is more than the tile where it crosses.",
    carved: ["SEEKER IS VYSE", "CRYSTAL IS PUSH", "ANKH IS WIN"],
    map: [
      "####B#######",
      "####W#####a#",
      "##.....#.#G#",
      "RK.......o.#",
      "##....#_#..#",
      "#...c.###..#",
      "#.@........#",
      "############",
    ],
    legend: { R: "lamp red E", K: "glyph ROCK", B: "lamp blue S", W: "glyph VYSE" },
  },
  {
    // A carved SHUT can only be unsaid where SHUT and NOT both fall on it, and there is one blue
    // lamp: split it, rename one branch SHUT where the beam is still blue, let a mirror turn the
    // other's TON into NOT.
    id: "2-7", name: "The Carved Door", exam: true,
    hint: "To unsay a carved word, say it first.",
    carved: ["SEEKER IS VYSE", "ANKH IS WIN", "DOOR IS SHUT", "CRYSTAL IS PUSH"],
    map: [
      "#####R#######",
      "#####K#..a###",
      "###.#......##",
      "#/gggDggggg%#",
      "#...........#",
      "#%......c...#",
      "#.....S.@...#",
      "#.........#N#",
      "###########B#",
    ],
    legend: {
      R: "lamp red S", K: "glyph DOOR", B: "lamp blue N", N: "glyph TON", S: "glyph SHUT",
      g: "glass", D: "door",
    },
  },
];
