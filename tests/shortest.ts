/** Shortest solutions, by the solver. All agree with the design document except 3-9, where it says 34. */
export const SHORTEST: Record<string, number> = {
  "0-1": 8, "0-2": 5, "0-3": 14, "0-4": 27, "0-5": 23, "0-6": 10, "0-7": 28, "0-8": 27,
  "1-1": 12, "1-2": 18, "1-3": 29, "1-4": 26, "1-5": 22, "1-6": 25, "1-7": 30, "1-8": 22,
  "2-1": 26, "2-2": 24, "2-3": 29, "2-4": 24, "2-5": 24, "2-6": 45, "2-7": 29, "2-8": 11, "2-9": 26,
  "3-1": 10, "3-2": 43, "3-3": 31, "3-4": 22, "3-5": 24, "3-6": 38, "3-7": 18, "3-8": 17, "3-9": 38,
  "4-1": 24, "4-2": 23, "4-3": 26, "4-4": 28, "4-5": 31, "4-6": 15, "4-7": 22, "4-8": 25, "4-9": 28, "4-10": 25,
  "5-1": 24, "5-2": 30, "5-3": 36, "5-4": 26, "5-5": 31, "5-6": 26, "5-7": 22,
  "6-1": 25, "6-2": 30, "6-3": 14, "6-4": 29, "6-5": 36, "6-6": 44,
  "7-1": 23, "7-2": 30, "7-3": 36, "7-4": 23, "7-5": 22, "7-6": 37, "7-7": 25,
  "8-1": 31, "8-2": 39, "8-3": 36, "8-4": 23, "8-5": 30, "8-6": 24, "F-1": 28,
};
/** Rooms with the biggest search. Run them side by side with the rest: ROOMS=quick, ROOMS=0-8, ROOMS=1-7, ROOMS=1-8, ROOMS=4-5, ROOMS=4-7, ROOMS=4-8. */
export const SLOW = ["0-8", "1-7", "1-8", "3-9", "4-5", "4-7", "4-10", "5-1", "5-3", "8-2", "8-3", "F-1"];

/** Floor 8: the white sentence the Chart Room leaves standing, which these rooms are built to need. */
export const LAW: Record<string, string[]> = {
  "8-3": ["SAND MUST WALK"], "8-4": ["STATUE MUST WALK"], "8-5": ["STATUE MUST WALK"],
};
