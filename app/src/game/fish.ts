const SIZE_RARITY_POWER = 2;

export type Rarity = "common" | "uncommon" | "rare" | "legendary";

// Chance of each rarity tier per catch. These are relative weights, so they
// don't have to add up to 100.
export const RARITY_CHANCES: Record<Rarity, number> = {
  common: 70,
  uncommon: 20,
  rare: 8,
  legendary: 2,
};

// The waters fish live in. Each one is a page (or a few) of the Collection,
// in this order. Placeholder names from the Collection mockup: add the rest
// here.
export const AREAS = ["Shallows", "River", "Deep lake"] as const;
export type Area = (typeof AREAS)[number];

export type Fish = {
  id: string;
  name: string;
  rarity: Rarity;
  // Where it lives. Optional for now: fish without one go on an "Unsorted"
  // page in the Collection.
  area?: Area;
  // Chance of this fish relative to the others in the same rarity tier.
  weight: number;
  length: {min: number; max: number;}; // cm
  fishWeight: {min: number; max: number;}; // kg
  // Flavour text for the plaque on the fish's card. Optional until every fish
  // has one.
  description?: string;
};

export function getFish(fishId: string) {
  return FISH.find((fish) => fish.id === fishId);
}

export function rollSizeFraction(): number {
  const roll = Math.random();
  return roll ** SIZE_RARITY_POWER;
}

// Chance that any catch is a shiny variant. 1 in 100 for testing (about one
// per 9 focused hours); the real game will probably make it rarer.
const SHINY_CHANCE = 1 / 100;
// A shiny sells for this many times the normal price.
export const SHINY_PRICE_MULTIPLIER = 5;

export function rollShiny(): boolean {
  return Math.random() < SHINY_CHANCE;
}

// Placeholder fish until the real roster is designed.
export const FISH: Fish[] = [
  { id: "minnow", name: "Minnow", rarity: "common", weight: 1, length: {min:3, max:10}, fishWeight: {min:0.002, max:0.015}, description: "A skittish silver fish of murky shallows." },
  { id: "perch", name: "Perch", rarity: "common", weight: 1, length: {min:15, max:40}, fishWeight: {min:0.1, max:1.5}  },
  { id: "roach", name: "Roach", rarity: "common", weight: 1, length: {min:10, max:35}, fishWeight: {min:0.05, max:1} },
  { id: "bluegill", name: "Bluegill", rarity: "common", weight: 1, length: {min:10, max:30}, fishWeight: {min:0.05, max:1} },
  { id: "smelt", name: "Smelt", rarity: "common", weight: 1, length: {min:10, max:25}, fishWeight: {min:0.01, max:0.15} },
  { id: "guppy", name: "Guppy", rarity: "common", weight: 1, length: {min:2, max:6}, fishWeight: {min:0.0005, max:0.003} },
  { id: "seahorse", name: "Seahorse", rarity: "common", weight: 1, length: {min:5, max:30}, fishWeight: {min:0.005, max:0.03} },
  { id: "trout", name: "Trout", rarity: "uncommon", weight: 1, length: {min:25, max:75}, fishWeight: {min:0.2, max:5} },
  { id: "carp", name: "Carp", rarity: "uncommon", weight: 1, length: {min:30, max:100}, fishWeight: {min:1, max:20} },
  { id: "bass", name: "Bass", rarity: "uncommon", weight: 1, length: {min:25, max:65}, fishWeight: {min:0.5, max:5} },
  { id: "bream", name: "Bream", rarity: "uncommon", weight: 1, length: {min:25, max:60}, fishWeight: {min:0.5, max:5} },
  { id: "mackerel", name: "Mackerel", rarity: "uncommon", weight: 1, length: {min:25, max:50}, fishWeight: {min:0.2, max:1.5} },
  { id: "stingray", name: "Stingray", rarity: "uncommon", weight: 1, length: {min:40, max:180}, fishWeight: {min:3, max:80} },
  { id: "pike", name: "Pike", rarity: "rare", weight: 1, length: {min:40, max:130}, fishWeight: {min:1, max:20} },
  { id: "catfish", name: "Catfish", rarity: "rare", weight: 1, length: {min:30, max:130}, fishWeight: {min:1, max:25} },
  { id: "eel", name: "Eel", rarity: "rare", weight: 1, length: {min:40, max:120}, fishWeight: {min:0.3, max:4} },
  { id: "barracuda", name: "Barracuda", rarity: "rare", weight: 1, length: {min:50, max:180}, fishWeight: {min:2, max:40} },
  { id: "lionfish", name: "Lionfish", rarity: "rare", weight: 1, length: {min:15, max:40}, fishWeight: {min:0.2, max:1.3} },
  { id: "great-white", name: "Great White", rarity: "legendary", weight: 1, length: {min:300, max:600}, fishWeight: {min:500, max:2000} },
  { id: "anglerfish", name: "Anglerfish", rarity: "legendary", weight: 1, length: {min:20, max:100}, fishWeight: {min:0.5, max:25} },
];

//   pricing for fish
export const RARITY_PRICES: Record<Rarity, number> = {
  common: 20,
  uncommon: 30,
  rare: 45,
  legendary: 100,
};
