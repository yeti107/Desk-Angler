import { describe, expect, it } from "vitest";
import { COSMETICS, type Slot, equippedItem } from "../src/game/cosmetics";

// Sprites are hand-typed grids, so a missing or extra "." shifts every
// pixel after it. These catch that before it reaches the screen.
describe("cosmetic sprites", () => {
  for (const item of COSMETICS) {
    if (!item.layer) continue;
    it(`${item.id}: every row of its side view is the same width`, () => {
      const widths = new Set(item.layer!.rows.map((row) => row.length));
      expect(widths.size).toBe(1);
    });
  }

  it("side views are 12 wide (14 if they start one column left)", () => {
    for (const item of COSMETICS) {
      if (item.slot === "pet" || !item.layer) continue;
      const expected = item.layer.left === -1 ? 14 : 12;
      expect(item.layer.rows[0].length, item.id).toBe(expected);
    }
  });

  it("the cat's parts are no wider than its body", () => {
    const cat = COSMETICS.find((item) => item.id === "cat")!;
    const width = cat.layer!.rows[0].length;
    for (const part of cat.layer!.parts ?? []) {
      for (const row of part.rows) {
        expect(row.length, part.name).toBeLessThanOrEqual(width);
      }
    }
  });
});

describe("the angler's outfit", () => {
  const worn: Slot[] = ["hat", "beard", "top", "undershirt", "bottoms"];

  it("has a free default with a look in every slot but the pet", () => {
    for (const slot of worn) {
      const item = equippedItem({}, slot);
      expect(item, slot).toBeDefined();
      expect(item!.price, slot).toBe(0);
      expect(item!.look, slot).toBeDefined();
    }
    expect(equippedItem({}, "pet")).toBeUndefined();
  });

  it("tints are #rrggbb colours", () => {
    for (const item of COSMETICS) {
      const tint = item.look?.tint;
      if (tint !== undefined) {
        expect(tint, item.id).toMatch(/^#[0-9a-f]{6}$/i);
      }
    }
  });

  it("ids are unique", () => {
    const ids = COSMETICS.map((item) => item.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
