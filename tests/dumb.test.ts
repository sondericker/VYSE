// Magenta and cyan are colours and no words (GIVES and TAKES are gone): a crystal lit in one is struck dumb.
import { describe, expect, it } from "vitest";
import { ALL_LEVELS } from "../src/levels";
import { buildState, type LevelDef } from "../src/core/level";
import { has, step } from "../src/core/sim";
import { roomNow } from "../src/core/oldrule";
import { parseMoves } from "../src/core/solver";
import { Q, VERB } from "../src/core/words";

/** Is the ice I just now? */
const iceIsI = (s: ReturnType<typeof buildState>) => s.ents.some((e) => e.kind === "ice" && has(e, Q.I));
describe("struck dumb", () => {
  it("magenta and cyan are no words", () => expect([VERB.magenta, VERB.cyan]).toEqual([undefined, undefined]));
  it("red and blue together silence the choir, and a body in the blue light lets it speak", () => {
    const s = buildState(ALL_LEVELS.find((l) => l.id === "6-1")!, []);
    expect(iceIsI(s)).toBe(false);
    step(s, parseMoves("SE")[0]);   // into the blue light
    expect(iceIsI(s)).toBe(true);
  });
  it("no room of the game carves or shines a word that is gone", () => {
    for (const l of ALL_LEVELS) {
      expect(roomNow(l), l.id).toBe(l);
      expect(Object.values(l.legend ?? {}).filter((v) => /crystal (magenta|cyan)/.test(v)), l.id).toEqual([]);
    }
  });
  it("an old room file with GIVES carved in it still opens, without that carving", () => {
    const d = roomNow({ id: "x", name: "x", map: ["####", "#@>#", "####"], carved: ["VYSE IS I", "VYSE GIVES ICE", "ROCK TAKES VYSE"] } as unknown as LevelDef);
    expect(d.carved).toEqual(["VYSE IS I"]);
    expect(() => buildState(d, [])).not.toThrow();
  });
});
