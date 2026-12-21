import { writeFileSync } from "node:fs";
import { afterAll, describe, expect, it } from "vitest";
import { buildState } from "../src/core/level";
import { movesText, solve } from "../src/core/solver";
import { ALL_LEVELS } from "../src/levels";

const lines: string[] = [];

describe("every room can be solved", () => {
  const only = process.env.ROOMS;
  for (const def of ALL_LEVELS.filter((d) => !only || d.id.startsWith(only))) {
    it(`${def.id} ${def.name}`, () => {
      const r = solve(buildState(def), 1500000);
      lines.push(`${def.id.padEnd(5)} ${def.name.padEnd(22)} ${r.solved ? String(r.moves.length).padStart(3) + " moves  " + movesText(r.moves) : "NOT SOLVED"}  (${r.states} positions)`);
      expect(r.solved).toBe(true);
    }, 120000);
  }
  // the shortest way through every room, as found by the solver
  afterAll(() => { if (!only) writeFileSync("tests/solutions.txt", lines.join("\n") + "\n"); else console.log(lines.join("\n")); });
});
