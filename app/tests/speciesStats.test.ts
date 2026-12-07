import { describe, it, expect } from "vitest";
import type { CaughtFish } from "../src/game/inventory";
import {
    describeFocusTime,
    pickDuplicateToSell,
    recordCatch,
    recordSessionFocus,
    statsFromInventory,
} from "../src/game/speciesStats";

// A minnow with just the fields these tests care about.
function minnow(id: string, length: number | undefined, caughtAt: string, isShiny = false): CaughtFish {
    return { id, fishId: "minnow", caughtAt, sessionId: "s1", verified: true, length, isShiny };
}

describe("recordCatch", () => {
    it("starts a species' stats on its first catch", () => {
        const book = recordCatch({}, minnow("a", 5, "2026-12-01T10:00:00.000Z"));
        expect(book.minnow).toEqual({
            timesCaught: 1,
            biggest: 5,
            firstCaught: "2026-12-01T10:00:00.000Z",
            focusSeconds: 0,
        });
    });
    it("counts catches, keeps the biggest and the earliest date", () => {
        let book = recordCatch({}, minnow("a", 5, "2026-12-02T10:00:00.000Z"));
        book = recordCatch(book, minnow("b", 9, "2026-12-03T10:00:00.000Z"));
        book = recordCatch(book, minnow("c", 7, "2026-12-01T10:00:00.000Z"));
        expect(book.minnow.timesCaught).toBe(3);
        expect(book.minnow.biggest).toBe(9);
        expect(book.minnow.firstCaught).toBe("2026-12-01T10:00:00.000Z");
    });
    it("keeps the old biggest when a catch wasn't measured", () => {
        let book = recordCatch({}, minnow("a", 6, "2026-12-01T10:00:00.000Z"));
        book = recordCatch(book, minnow("b", undefined, "2026-12-02T10:00:00.000Z"));
        expect(book.minnow.biggest).toBe(6);
    });
    it("doesn't change the book it was given", () => {
        const before = {};
        recordCatch(before, minnow("a", 5, "2026-12-01T10:00:00.000Z"));
        expect(before).toEqual({});
    });
});

describe("statsFromInventory", () => {
    it("works out stats from the fish held", () => {
        const book = statsFromInventory([
            minnow("a", 4, "2026-12-02T10:00:00.000Z"),
            minnow("b", 8, "2026-12-01T10:00:00.000Z"),
        ]);
        expect(book.minnow.timesCaught).toBe(2);
        expect(book.minnow.biggest).toBe(8);
        expect(book.minnow.firstCaught).toBe("2026-12-01T10:00:00.000Z");
    });
});

describe("recordSessionFocus", () => {
    it("adds the session's focus time once per species that bit", () => {
        const book = recordCatch({}, minnow("a", 5, "2026-12-01T10:00:00.000Z"));
        const next = recordSessionFocus(book, ["minnow", "minnow"], 600);
        expect(next.minnow.focusSeconds).toBe(600);
    });
    it("ignores species with no stats", () => {
        expect(recordSessionFocus({}, ["perch"], 600)).toEqual({});
    });
});

describe("pickDuplicateToSell", () => {
    it("picks the smallest, never the biggest", () => {
        const held = [
            minnow("a", 6, "2026-12-01T10:00:00.000Z"),
            minnow("b", 9, "2026-12-01T10:00:00.000Z"),
            minnow("c", 4, "2026-12-01T10:00:00.000Z"),
        ];
        expect(pickDuplicateToSell(held)?.id).toBe("c");
    });
    it("never picks a shiny", () => {
        const held = [
            minnow("a", 9, "2026-12-01T10:00:00.000Z"),
            minnow("b", 3, "2026-12-01T10:00:00.000Z", true),
        ];
        expect(pickDuplicateToSell(held)).toBeUndefined();
    });
    it("has nothing to sell with only one fish", () => {
        expect(pickDuplicateToSell([minnow("a", 5, "2026-12-01T10:00:00.000Z")])).toBeUndefined();
    });
});

describe("describeFocusTime", () => {
    it("shows minutes under an hour", () => {
        expect(describeFocusTime(25 * 60 + 30)).toBe("25 m");
    });
    it("shows hours and minutes", () => {
        expect(describeFocusTime(6 * 3600 + 40 * 60)).toBe("6 h 40 m");
    });
});
