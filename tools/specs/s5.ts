export const SPEC = {
  base: { id: "t5", name: "Kindling", carved: ["SEEKER IS VYSE"],
    legend: { B: "brazier blue S", W: "glyph WIN", R: "lamp red E", A: "glyph ANKH" },
    map: [
      "#####B###",
      "#.?.?.?.#",
      "#?..?W?.k",
      "#..?...?#",
      "RA..?a..#",
      "#.?.?.?.#",
      "#@...?..#",
      "#########",
    ] },
  pWall: 0.35, place: "www", tools: "wk", minLen: 10, maxLen: 26,
  score: (len: number, st: number) => -Math.abs(len - 18) - st * 300,
};
