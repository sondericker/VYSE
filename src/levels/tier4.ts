// Tier 4, The Barque of Ra (alien 0.4): night-sky ceilings, the sun's boat on a rail. The first machines.
// New pieces: the Eye of Ra ("lamp fire D"), whose light kills what is VYSE where it falls, and the
// star-wells ("well X" in a legend, or plain h), paired wells: what goes in one comes out of the
// other, still going the same way. Light goes through them too.
import { LevelDef } from "../core/level";

const SUN = { Z: "lamp fire E" };
const TWO_SUNS = { Z: "lamp fire E", Y: "lamp fire S" };

export const TIER4: LevelDef[] = [
  {
    id: "4-1", name: "Two Mouths",
    hint: "What falls into one star-well climbs out of its twin, still going the same way.",
    carved: ["SEEKER IS VYSE", "ROCK IS PUSH", "ANKH IS WIN"],
    map: [
      "###########",
      "#.....#####",
      "#.....#h#a#",
      "#.oh..#_#G#",
      "#.....###.#",
      "#@........#",
      "###########",
    ],
  },
  {
    id: "4-2", name: "The Eye Opens",
    hint: "Walk toward the Eye, never away from it.",
    carved: ["SEEKER IS VYSE", "ROCK IS PUSH", "ANKH IS WIN"],
    map: [
      "##########",
      "Z........#",
      "##.##.##.#",
      "#a.#..o..#",
      "####.@...#",
      "##########",
    ],
    legend: SUN,
  },
  {
    id: "4-3", name: "Where the Gazes Cross",
    hint: "Two Eyes, one stone. Choose where it stands.",
    carved: ["SEEKER IS VYSE", "ROCK IS PUSH", "ANKH IS WIN"],
    map: [
      "####Y#####",
      "####.#####",
      "####.#####",
      "Z.......a#",
      "#..#..####",
      "#.o..#####",
      "#@...#####",
      "##########",
    ],
    legend: TWO_SUNS,
  },
  {
    id: "4-4", name: "Low Company",
    hint: "The scarab holds a plate. It holds back nothing else.",
    carved: ["SEEKER IS VYSE", "ROCK IS PUSH", "SCARAB IS PUSH", "ANKH IS WIN"],
    map: [
      "##########",
      "Z.._..G.a#",
      "###.#.####",
      "#..s.o_..#",
      "#....@...#",
      "##########",
    ],
    legend: SUN,
  },
  {
    id: "4-5", name: "Ferry",
    hint: "The stone and you may take the same well and leave by different doors.",
    carved: ["SEEKER IS VYSE", "ROCK IS PUSH", "WATER IS SINK", "ANKH IS WIN"],
    map: [
      "#############",
      "#.....#~~~~~#",
      "#.o.o.#.h~~~#",
      "#..h..#.~~a~#",
      "#..@..#~~~~~#",
      "#############",
    ],
  },
  {
    id: "4-6", name: "Swallowed Sun",
    hint: "Feed the well the sun climbs out of.",
    carved: ["SEEKER IS VYSE", "ROCK IS PUSH", "ANKH IS WIN"],
    map: [
      "############",
      "Z..h#@....##",
      "##a#..o...##",
      "#######.#.##",
      "#######.#.##",
      "###h.......#",
      "############",
    ],
    legend: SUN,
  },
  {
    id: "4-7", name: "The Barque",
    hint: "The Eye cannot see what crawls.",
    carved: ["SEEKER IS VYSE", "SCARAB IS VYSE", "ROCK IS PUSH", "ANKH IS WIN"],
    map: [
      "############",
      "Z....h######",
      "#.o.G#######",
      "#s.#a###h__#",
      "##########.#",
      "#@.........#",
      "############",
    ],
    legend: SUN,
  },
];
