/** Shortest solutions, by the solver. All agree with the design document except 3-9, where it says 34. */
export const SHORTEST: Record<string, number> = {
  "0-1": 8, "0-2": 4, "0-3": 14, "0-4": 27, "0-5": 19, "0-6": 10, "0-7": 12, "0-8": 18,
  "1-1": 12, "1-2": 18, "1-3": 17, "1-4": 15, "1-5": 13, "1-6": 21, "1-7": 21, "1-8": 22,
  "2-1": 20, "2-2": 18, "2-3": 29, "2-4": 18, "2-5": 12, "2-6": 15, "2-7": 17, "2-8": 11, "2-9": 26,
  "3-1": 10, "3-2": 17, "3-3": 34, "3-4": 22, "3-5": 24, "3-6": 15, "3-7": 18, "3-8": 19, "3-9": 40,
  "4-1": 31, "4-2": 23, "4-3": 17, "4-4": 26, "4-5": 17, "4-6": 18,
};
/** Rooms with the biggest search. Run them side by side with the rest: ROOMS=quick, ROOMS=0-8, ROOMS=1-7, ROOMS=1-8, ROOMS=4-5, ROOMS=4-6. */
export const SLOW = ["0-8", "1-7", "1-8", "4-5", "4-6"];
