import { loadJson, saveJson } from "../storage";
import { getFish } from "./fish";
import type { LifetimeStats } from "./lifetime";
import type { StatsBook } from "./speciesStats";

// Feats: the achievements on the journal's Feats tab. Progress isn't saved:
// it's worked out from the player's stats every time, so feats added later
// count what the player has already done. Only claims are saved.

export type FeatCategory = "catching" | "focus" | "collection" | "trade" | "kit" | "secrets";

// In the order the left page lists them.
export const FEAT_CATEGORIES: { id: FeatCategory; name: string }[] = [
  { id: "catching", name: "Catching" },
  { id: "focus", name: "Focus" },
  { id: "collection", name: "Collection" },
  { id: "trade", name: "Trade" },
  { id: "kit", name: "Kit" },
  { id: "secrets", name: "Secrets" },
];

// Everything a feat's progress can be worked out from.
export type FeatSources = {
  speciesStats: StatsBook;
  discoveries: string[];
  shinyDiscoveries: string[];
  lifetime: LifetimeStats;
  gold: number;
};

export type FeatDef = {
  id: string;
  name: string;
  // Short: one line on the slip.
  description: string;
  category: FeatCategory;
  goal: number;
  // Gold paid when it's claimed.
  reward: number;
  // If the feat is about one fish, the slip shows its sketch, not the seal.
  fishId?: string;
  // Shows "???" and the locked seal until it's complete.
  secret?: boolean;
  // How far along the player is. Can go past goal; it's capped for display.
  progress: (s: FeatSources) => number;
};

const minutes = (seconds: number) => Math.floor(seconds / 60);

const totalCaught = (s: FeatSources) =>
  Object.values(s.speciesStats).reduce((sum, stats) => sum + stats.timesCaught, 0);

const caughtOf = (fishId: string) => (s: FeatSources) =>
  s.speciesStats[fishId]?.timesCaught ?? 0;

const discoveredOfRarity = (rarity: string) => (s: FeatSources) =>
  s.discoveries.filter((id) => getFish(id)?.rarity === rarity).length;

// Placeholder feats, a couple per category; more to come. Trade and Kit
// aren't in early access, so for now Trade is about selling at the fish shop
// and Kit about saving up gold.
export const FEATS: FeatDef[] = [
  // Catching
  { id: "first-bite", name: "First Bite", description: "Catch your first fish.", category: "catching", goal: 1, reward: 10, progress: totalCaught },
  { id: "hooked", name: "Hooked", description: "Catch 100 fish.", category: "catching", goal: 100, reward: 50, progress: totalCaught },
  { id: "full-nets", name: "Full Nets", description: "10 fish in one session.", category: "catching", goal: 10, reward: 40, progress: (s) => s.lifetime.bestSessionCatches },
  { id: "pike-hunter", name: "Pike Hunter", description: "Catch 5 Pike.", category: "catching", goal: 5, reward: 40, fishId: "pike", progress: caughtOf("pike") },

  // Focus (goals in minutes)
  { id: "warming-up", name: "Warming Up", description: "Focus for an hour total.", category: "focus", goal: 60, reward: 20, progress: (s) => minutes(s.lifetime.focusSeconds) },
  { id: "deep-work", name: "Deep Work", description: "A 50 minute session.", category: "focus", goal: 50, reward: 40, progress: (s) => minutes(s.lifetime.longestSessionSeconds) },
  { id: "regular", name: "Regular", description: "Finish 10 sessions.", category: "focus", goal: 10, reward: 30, progress: (s) => s.lifetime.sessions },

  // Collection
  { id: "naturalist", name: "Naturalist", description: "Discover 10 species.", category: "collection", goal: 10, reward: 30, progress: (s) => s.discoveries.length },
  { id: "something-shiny", name: "Something Shiny", description: "Catch a shiny fish.", category: "collection", goal: 1, reward: 50, progress: (s) => s.shinyDiscoveries.length },
  { id: "the-big-one", name: "The Big One", description: "Discover a legendary.", category: "collection", goal: 1, reward: 100, progress: discoveredOfRarity("legendary") },

  // Trade (selling, for now)
  { id: "first-sale", name: "First Sale", description: "Sell a fish at the shop.", category: "trade", goal: 1, reward: 10, progress: (s) => s.lifetime.fishSold },
  { id: "merchant", name: "Merchant", description: "Earn 1000g from sales.", category: "trade", goal: 1000, reward: 50, progress: (s) => s.lifetime.goldFromSales },

  // Kit (saving up, for now)
  { id: "nest-egg", name: "Nest Egg", description: "Hold 500 gold at once.", category: "kit", goal: 500, reward: 25, progress: (s) => Math.max(s.lifetime.peakGold, s.gold) },
  { id: "saving-up", name: "Saving Up", description: "Hold 2000 gold at once.", category: "kit", goal: 2000, reward: 75, progress: (s) => Math.max(s.lifetime.peakGold, s.gold) },

  // Secrets
  { id: "night-owl", name: "Night Owl", description: "A catch after midnight.", category: "secrets", goal: 1, reward: 50, secret: true, progress: (s) => s.lifetime.nightCatches },
  { id: "marathon", name: "Marathon", description: "A two hour session.", category: "secrets", goal: 120, reward: 100, secret: true, progress: (s) => minutes(s.lifetime.longestSessionSeconds) },
];

// ---------- Claims ----------

// Feat id -> when it was claimed (ISO date string).
export type FeatClaims = Record<string, string>;

const CLAIMS_KEY = "featClaims";

export function loadFeatClaims() {
  return loadJson<FeatClaims>(CLAIMS_KEY, {});
}

export function saveFeatClaims(claims: FeatClaims) {
  saveJson(CLAIMS_KEY, claims);
}

// ---------- Derived state ----------

export type FeatState = "claimable" | "in-progress" | "not-started" | "claimed";

export type FeatStatus = {
  def: FeatDef;
  // 0..goal.
  progress: number;
  complete: boolean;
  claimed: boolean;
  state: FeatState;
  // Shown as "???" with the locked seal: a secret that isn't complete yet.
  hidden: boolean;
};

export function featStatus(def: FeatDef, sources: FeatSources, claims: FeatClaims): FeatStatus {
  const claimed = def.id in claims;
  // A claimed feat stays full even if its source goes back down (gold spent).
  const progress = claimed ? def.goal : Math.min(Math.max(def.progress(sources), 0), def.goal);
  const complete = progress >= def.goal;
  const hidden = !!def.secret && !complete;
  let state: FeatState;
  if (claimed) state = "claimed";
  else if (complete) state = "claimable";
  // A hidden secret doesn't give away how close it is.
  else if (progress > 0 && !hidden) state = "in-progress";
  else state = "not-started";
  return { def, progress, complete, claimed, state, hidden };
}

const STATE_ORDER: Record<FeatState, number> = {
  claimable: 0,
  "in-progress": 1,
  "not-started": 2,
  claimed: 3,
};

// Claimable first, then in progress (furthest along first), not started,
// and claimed at the bottom. Ties keep the order of FEATS.
export function sortFeats(list: FeatStatus[]): FeatStatus[] {
  return [...list].sort((a, b) => {
    const byState = STATE_ORDER[a.state] - STATE_ORDER[b.state];
    if (byState !== 0) return byState;
    if (a.state === "in-progress") {
      return b.progress / b.def.goal - a.progress / a.def.goal;
    }
    return 0;
  });
}

// A category's count: claimed feats out of all of them (secrets included).
export function categoryCount(list: FeatStatus[], category: FeatCategory) {
  const inCategory = list.filter((f) => f.def.category === category);
  return {
    done: inCategory.filter((f) => f.claimed).length,
    total: inCategory.length,
  };
}
