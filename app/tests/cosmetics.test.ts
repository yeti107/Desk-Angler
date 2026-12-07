import { describe, expect, it } from "vitest";
import { COSMETICS } from "../src/game/cosmetics";

// Sprites are hand-typed grids, so a missing or extra "." shifts every
// pixel after it. These catch that before it reaches the screen.
describe("cosmetic sprites", () => {
  for (const item of COSMETICS) {
    it(`${item.id}: every row of a layer is the same width`, () => {
      for (const layer of [item.layer, item.front]) {
        if (!layer) continue;
        const widths = new Set(layer.rows.map((row) => row.length));
        expect(widths.size).toBe(1);
      }
    });
  }

  it("side views are 12 wide (14 if they start one column left)", () => {
    for (const item of COSMETICS) {
      if (item.slot === "pet") continue;
      const expected = item.layer.left === -1 ? 14 : 12;
      expect(item.layer.rows[0].length, item.id).toBe(expected);
    }
  });

  it("front views exist and are 14 wide", () => {
    for (const item of COSMETICS) {
      if (item.slot === "pet") continue;
      expect(item.front, item.id).toBeDefined();
      expect(item.front!.rows[0].length, item.id).toBe(14);
    }
  });

  it("the cat's parts are no wider than its body", () => {
    const cat = COSMETICS.find((item) => item.id === "cat")!;
    const width = cat.layer.rows[0].length;
    for (const part of cat.layer.parts ?? []) {
      for (const row of part.rows) {
        expect(row.length, part.name).toBeLessThanOrEqual(width);
      }
    }
  });
});
