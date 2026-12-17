import { loadJson, saveJson } from "../storage";
import type { CaughtFish } from "./inventory";

// Player-wide lifetime stats that nothing else keeps, for the Feats tab.
// (Per-species stats live in speciesStats.ts.)
export type LifetimeStats = {
  sessions: number;
  // Focused seconds over every session.
  focusSeconds: number;
  // The most focused seconds in a single session.
  longestSessionSeconds: number;
  // The most fish caught in a single session.
  bestSessionCatches: number;
  // Fish caught between midnight and 4am (local time).
  nightCatches: number;
  fishSold: number;
  goldFromSales: number;
  // The most gold the player has held at once.
  peakGold: number;
};

const LIFETIME_KEY = "lifetimeStats";

export const EMPTY_LIFETIME: LifetimeStats = {
  sessions: 0,
  focusSeconds: 0,
  longestSessionSeconds: 0,
  bestSessionCatches: 0,
  nightCatches: 0,
  fishSold: 0,
  goldFromSales: 0,
  peakGold: 0,
};

export function isNightCatch(caught: CaughtFish) {
  return new Date(caught.caughtAt).getHours() < 4;
}

// These stats started on 2026-12-17. The first time they load, what can be
// is worked out from the fish the player holds and their gold. Sessions,
// focus time and sales before then are unknown, so they start at 0.
export function lifetimeFromSaves(inventory: CaughtFish[], gold: number): LifetimeStats {
  const perSession = new Map<string, number>();
  for (const caught of inventory) {
    perSession.set(caught.sessionId, (perSession.get(caught.sessionId) ?? 0) + 1);
  }
  return {
    ...EMPTY_LIFETIME,
    bestSessionCatches: Math.max(0, ...perSession.values()),
    nightCatches: inventory.filter(isNightCatch).length,
    peakGold: gold,
  };
}

export function loadLifetime(inventory: CaughtFish[], gold: number): LifetimeStats {
  // Spread over the defaults so stats added later start at 0 in old saves.
  return {
    ...EMPTY_LIFETIME,
    ...loadJson<Partial<LifetimeStats>>(LIFETIME_KEY, lifetimeFromSaves(inventory, gold)),
  };
}

export function saveLifetime(stats: LifetimeStats) {
  saveJson(LIFETIME_KEY, stats);
}

// At the end of a session. Returns new stats; the old ones are unchanged.
export function recordSession(
  stats: LifetimeStats,
  focusSeconds: number,
  catches: number,
): LifetimeStats {
  return {
    ...stats,
    sessions: stats.sessions + 1,
    focusSeconds: stats.focusSeconds + focusSeconds,
    longestSessionSeconds: Math.max(stats.longestSessionSeconds, focusSeconds),
    bestSessionCatches: Math.max(stats.bestSessionCatches, catches),
  };
}

export function recordSale(stats: LifetimeStats, fish: number, gold: number): LifetimeStats {
  return {
    ...stats,
    fishSold: stats.fishSold + fish,
    goldFromSales: stats.goldFromSales + gold,
  };
}
