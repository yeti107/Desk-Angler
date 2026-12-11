import type { Rarity } from "../../game/fish";
import type { GlintName, GlowName, RayName, SparkColour } from "./revealArt";

// How big each rarity's reveal is: the tier table from REVEAL_IMPLEMENTATION.md
// as data, so tuning the feel doesn't touch the engine. Frame counts are at
// 15 fps.
export type Tier = {
  // Frames the face-down card trembles (+-2 px) before it flips.
  tremble: number;
  // Frames each of the heavy flip frames is held for (2 makes it feel weightier).
  hold: number;
  // Layered back to front; the second is drawn at 0.7 (rays) or 0.6 (glow).
  rays: RayName[];
  glow: GlowName[];
  // Frames of white flash as the face lands.
  flash: number;
  // Screen shake in screen px when it slams down (decays over ~6 frames).
  shake: number;
  sparkles: number;
  sparkleColours: SparkColour[];
  // Shockwave rings (full-screen), 3 frames apart.
  shockwaves: number;
  // Dust puffs: 2 = the bottom corners, 4 = all four.
  dustCorners: 2 | 4;
  // Frames the card rests on the pile before it glides to the haul.
  settle: number;
  // Extra sparkles every 4 frames for ~1.2 s after the slam.
  trailingSparkles: boolean;
};

const COMMON: Tier = {
  tremble: 0,
  hold: 1,
  rays: [],
  glow: [],
  flash: 0,
  shake: 0,
  sparkles: 0,
  sparkleColours: [],
  shockwaves: 0,
  dustCorners: 2,
  settle: 8,
  trailingSparkles: false,
};

const TIERS: Record<Rarity, Tier> = {
  common: COMMON,
  uncommon: COMMON,
  rare: {
    ...COMMON,
    glow: ["rare"],
    shake: 2,
    sparkles: 8,
    sparkleColours: ["blue", "white"],
  },
  epic: {
    ...COMMON,
    glow: ["epic"],
    flash: 1,
    shake: 4,
    sparkles: 18,
    sparkleColours: ["pink", "white"],
    dustCorners: 4,
    settle: 14,
  },
  legendary: {
    tremble: 4,
    hold: 2,
    rays: ["gold"],
    glow: ["legendary"],
    flash: 2,
    shake: 8,
    sparkles: 28,
    sparkleColours: ["gold", "white"],
    shockwaves: 1,
    dustCorners: 4,
    settle: 14,
    trailingSparkles: false,
  },
};

const SHINY_LEGENDARY: Tier = {
  tremble: 6,
  hold: 2,
  rays: ["rainbow", "gold"],
  glow: ["shiny", "legendary"],
  flash: 3,
  shake: 10,
  sparkles: 42,
  sparkleColours: ["rainbow", "gold", "white"],
  shockwaves: 2,
  dustCorners: 4,
  settle: 14,
  trailingSparkles: true,
};

// A shiny of any other rarity: its tier, plus rainbow. The table gives no
// sparkle count for shiny commons, so shinies get at least this many.
const SHINY_MIN_SPARKLES = 12;

export function tierFor(rarity: Rarity, shiny: boolean): Tier {
  if (!shiny) {
    return TIERS[rarity];
  }
  if (rarity === "legendary") {
    return SHINY_LEGENDARY;
  }
  const base = TIERS[rarity];
  return {
    ...base,
    tremble: base.tremble + 2,
    rays: ["rainbow"],
    glow: ["shiny"],
    flash: base.flash + 1,
    shake: base.shake + 2,
    sparkles: Math.max(base.sparkles, SHINY_MIN_SPARKLES),
    sparkleColours: ["rainbow", ...base.sparkleColours.filter((c) => c !== "rainbow")],
    settle: 14,
  };
}

// Which face-down cards get the glint on hover. The brief wants this as a
// player setting ("off" | "epic+" | "rare+"); for now it's fixed here.
export type HintRarity = "off" | "epic+" | "rare+";
// (The cast stops TypeScript narrowing it to just "epic+", which would make
// the "off" and "rare+" checks below compile errors.)
export const HINT_RARITY = "epic+" as HintRarity;

export function glintFor(rarity: Rarity, shiny: boolean): GlintName | null {
  if (HINT_RARITY === "off") {
    return null;
  }
  if (shiny) {
    return "shiny";
  }
  if (rarity === "legendary" || rarity === "epic") {
    return rarity;
  }
  if (rarity === "rare" && HINT_RARITY === "rare+") {
    return "rare";
  }
  return null;
}

// Rarities from least to most rare, for "rare or better" checks.
export const RARITY_RANK: Rarity[] = ["common", "uncommon", "rare", "epic", "legendary"];
