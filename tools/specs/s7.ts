export const SPEC = {
  base: { id: "t7", name: "Ring Ford", carved: ["SEEKER IS VYSE", "ANKH IS WIN", "WATER IS SINK"],
    legend: { A: "portal 1", B: "portal 1" },
    map: [
      "###########",
      "#.?..#~~~~#",
      "#?..?#~~~.#",
      "#..?.A~B~~a",
      "#?..?#~~~.#",
      "#@..?#~~~~#",
      "###########",
    ] },
  pWall: 0.3, place: "ii", tools: "i", minLen: 10, maxLen: 24,
  score: (len: number, st: number) => -Math.abs(len - 16) - st * 300,
};
