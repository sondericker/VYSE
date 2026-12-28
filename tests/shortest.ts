/** Shortest solutions, by the solver. All agree with the design document except 4-9, where it says 34. */
export const SHORTEST: Record<string, number> = {
  "1-1": 8, "1-2": 14, "1-3": 27, "1-4": 7, "1-5": 10, "1-6": 22, "1-7": 30, "1-8": 27, "1-n1": 19, "1-n2": 17, "1-n3": 11,
  "2-1": 12, "2-2": 18, "2-3": 21, "2-4": 26, "2-5": 22, "2-6": 25, "2-7": 30, "2-8": 22, "2-n1": 12,
  "3-1": 19, "3-2": 24, "3-3": 29, "3-4": 25, "3-5": 24, "3-6": 45, "3-7": 29, "3-8": 11, "3-9": 26, "3-n1": 39,
  "4-1": 10, "4-2": 43, "4-3": 31, "4-4": 22, "4-5": 24, "4-6": 38, "4-7": 18, "4-8": 17, "4-9": 38, "4-n1": 40,
  "5-1": 24, "5-2": 23, "5-3": 26, "5-4": 28, "5-5": 31, "6-n2": 15, "5-7": 24, "5-8": 25, "5-9": 28, "5-10": 25, "5-n1": 27,
  "6-1": 25, "6-2": 31, "6-3": 36, "6-4": 26, "6-5": 31, "6-6": 27, "6-7": 23, "6-n1": 25, "6-n3": 32, "6-n4": 15, "6-n5": 37,
  "7-1": 25, "7-2": 29, "7-3": 14, "7-4": 29, "7-5": 36, "7-6": 44, "7-n1": 22, "7-n2": 21, "7-n4": 24, "7-n5": 22, "7-n10": 33,
  "8-1": 23, "8-2": 30, "8-3": 36, "8-4": 23, "8-5": 22, "8-6": 37, "8-7": 25, "5-n2": 28, "8-n2": 27, "8-n4": 24, "8-n5": 25,
  "9-1": 31, "9-2": 39, "9-3": 36, "9-4": 23, "9-5": 30, "9-6": 29, "F-1": 28, "9-n1": 30, "9-n4": 25, "8-n1": 22,
};
/**
 * Rooms with the biggest search (minutes each). The tests replay their known solutions, below; SEARCH=1 searches them
 * in full, which is needed after changing one of them or a rule of the engine: one at a time, SEARCH=1 ROOMS=4-9.
 */
export const SLOW = ["1-8", "2-7", "2-8", "3-5", "4-9", "5-5", "5-7", "5-10", "6-1", "6-3", "9-1", "9-2", "9-3", "F-1", "3-n1", "4-n1", "6-n5"];

/** A shortest solution of each slow room, as the solver found it and the design document prints it. */
export const KNOWN: Record<string, string> = {
  "1-8": "NE NE NE E SW E E E E SE SE SW NW W W W SW W NE NW W W NE W W W W",
  "2-7": "E E SE SE SE SE E NW NE W W NW SW E E E E NE E NE SE E SW SE SW NW E NE E E",
  "2-8": "E SW SW E E E SW W W W W NE NW W SE NE E E W E E E",
  "3-5": "SE E SE E W E W SW W NW SW E SE NE E NE E NE SE E E E NE NE",
  "4-9": "E SE SE SE SW SE SW E NW NW NE E SW SE NW W SE E SW SW E SW SW SW NW E E E E E NW NE NE NE NE NE NE E",
  "5-5": "W W W NW NW W NW NW E E NE SE SE E E SE E NW NE W W W NE NW NW W W W W W W",
  "5-7": "NW NW NW NW W E NE NE W W W NW SW SE SE SE NW NW W W SW SW SW W",
  "5-10": "SE W W NW NE E E SW SE E NE NE NE NE NW NE NE NE NW W W W W W W",
  "6-1": "E E SE E NE W W W E NE E SW SE SE NE NW NE NW NE NE E SE SE SE E",
  "6-3": "SE W SE E W NW NE E E SE W W NE NW SW E NE W NE SE SE W SW E W NW NE E E SE W NW NE SE W NE",
  "9-1": "E E E NE NE W W SW NW NW NW E E E E E E E E E E E E NE E E E E E NE NE",
  "9-2": "W W W W W W NW E SE NE NE SW SE E E NE NE NW NW W W W SW W NE NE NE E NW E E E SE SE SE SE SE SE SE",
  "9-3": "E E W W W W NW E E E W W W W NW W W SW E E E E E E E E E W NE NE SE SW SE SE SE SW",
  "F-1": "E E E SE E E SW SW SW W W W NW E E E NE NE NE E SE W NW SW E E E SE",
  "3-n1": "W NW NW E SE E E E E SE E NE W W W W SW NW W NW NW E SW E E E SE NE NE SE E E E E E E SE SE E",
  "4-n1": "E E E W W SE SE E NE E NE E E SE W W NW W SW SW E NE NE E SE W NW SW W SE NE E E E E E SE SW SW SE",
  "6-n5": "E E E NE NW E NE SE E SE W SW NW NE NW SW SW E E SE W W W NW SW W SW E E E E SE E NE E E E",
};

/** Floor 8: the white sentence the Chart Room leaves standing, which these rooms are built to need. */
export const LAW: Record<string, string[]> = {
  "9-3": ["SAND MUST WALK"], "9-4": ["STATUE MUST WALK"], "9-5": ["STATUE MUST WALK"],
};
