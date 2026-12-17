import { describe, expect, it } from "vitest";
import {
  FEATS,
  FEAT_CATEGORIES,
  categoryCount,
  featStatus,
  sortFeats,
  type FeatDef,
  type FeatSources,
} from "../src/game/feats";
import { getFish } from "../src/game/fish";
import { EMPTY_LIFETIME, recordSale, recordSession } from "../src/game/lifetime";

const NO_PROGRESS: FeatSources = {
  speciesStats: {},
  discoveries: [],
  shinyDiscoveries: [],
  lifetime: EMPTY_LIFETIME,
  gold: 0,
};

const feat = (over: Partial<FeatDef>): FeatDef => ({
  id: "test",
  name: "Test",
  description: "A test.",
  category: "catching",
  goal: 10,
  reward: 10,
  progress: () => 0,
  ...over,
});

describe("feat definitions", () => {
  it("have unique ids", () => {
    expect(new Set(FEATS.map((f) => f.id)).size).toBe(FEATS.length);
  });

  it("every category has at least one feat", () => {
    for (const c of FEAT_CATEGORIES) {
      expect(FEATS.some((f) => f.category === c.id), c.id).toBe(true);
    }
  });

  it("fish feats name a real fish", () => {
    for (const f of FEATS) {
      if (f.fishId) expect(getFish(f.fishId), f.id).toBeDefined();
    }
  });

  it("nothing is done with no progress", () => {
    for (const f of FEATS) {
      expect(featStatus(f, NO_PROGRESS, {}).complete, f.id).toBe(false);
    }
  });
});

describe("featStatus", () => {
  it("caps progress at the goal and is claimable when complete", () => {
    const s = featStatus(feat({ progress: () => 15 }), NO_PROGRESS, {});
    expect(s.progress).toBe(10);
    expect(s.state).toBe("claimable");
  });

  it("stays claimed and full even if the source drops", () => {
    const s = featStatus(feat({ progress: () => 2 }), NO_PROGRESS, { test: "2026-12-17" });
    expect(s.state).toBe("claimed");
    expect(s.progress).toBe(10);
  });

  it("hides a secret until it's complete, without showing progress", () => {
    const half = featStatus(feat({ secret: true, progress: () => 5 }), NO_PROGRESS, {});
    expect(half.hidden).toBe(true);
    expect(half.state).toBe("not-started");
    const done = featStatus(feat({ secret: true, progress: () => 10 }), NO_PROGRESS, {});
    expect(done.hidden).toBe(false);
  });
});

describe("sortFeats", () => {
  it("puts claimable first, then furthest along, not started, and claimed last", () => {
    const list = [
      featStatus(feat({ id: "claimed", progress: () => 10 }), NO_PROGRESS, { claimed: "x" }),
      featStatus(feat({ id: "none" }), NO_PROGRESS, {}),
      featStatus(feat({ id: "some", progress: () => 2 }), NO_PROGRESS, {}),
      featStatus(feat({ id: "most", progress: () => 8 }), NO_PROGRESS, {}),
      featStatus(feat({ id: "ready", progress: () => 10 }), NO_PROGRESS, {}),
    ];
    expect(sortFeats(list).map((s) => s.def.id)).toEqual([
      "ready",
      "most",
      "some",
      "none",
      "claimed",
    ]);
  });

  it("counts claimed feats per category, secrets included", () => {
    const list = [
      featStatus(feat({ id: "a" }), NO_PROGRESS, { a: "x" }),
      featStatus(feat({ id: "b", secret: true }), NO_PROGRESS, {}),
    ];
    expect(categoryCount(list, "catching")).toEqual({ done: 1, total: 2 });
  });
});

describe("lifetime stats", () => {
  it("records sessions and sales", () => {
    let stats = recordSession(EMPTY_LIFETIME, 600, 3);
    stats = recordSession(stats, 300, 5);
    stats = recordSale(stats, 2, 40);
    expect(stats).toMatchObject({
      sessions: 2,
      focusSeconds: 900,
      longestSessionSeconds: 600,
      bestSessionCatches: 5,
      fishSold: 2,
      goldFromSales: 40,
    });
  });
});
