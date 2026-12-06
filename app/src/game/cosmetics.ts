import { loadJson, saveJson } from "../storage";

// The parts of the fisherman you can change. The fisherman always wears one
// hat, one beard and one coat (a free default if you haven't picked one);
// the pet is optional.
export type Slot = "hat" | "beard" | "coat" | "pet";


export type Layer = {
  rows: string[];
  top: number;
  left?: number;
};

export type Cosmetic = {
  id: string;
  name: string;
  slot: Slot;
  // 0 means everyone owns it from the start.
  price: number;
  layer: Layer;
 
  colours?: Record<string, string>;
};

// The fisherman's colours before any item changes them.
export const BASE_COLOURS: Record<string, string> = {
  o: "#2a1d14", // outline
  H: "#c9b26a", // hat
  h: "#a08a48", // hat shadow and brim
  s: "#f0c8a0", // skin
  S: "#d9a57e", // skin shadow
  e: "#141414", // eye
  B: "#7a4a2a", // beard
  b: "#946038", // beard highlight
  y: "#f2c230", // raincoat
  Y: "#c99a1c", // raincoat shadow
  g: "#3f7a4a", // waders
  G: "#2d5a36", // waders shadow
  k: "#2b2b2b", // boots
};

// The original shapes, shared by the default items and their recoloured
// versions (a "red bucket hat" is the bucket hat with different colours).
const BUCKET_HAT: Layer = {
  top: 0,
  rows: [
    "...oooooo...",
    "..oHHHHHHo..",
    "..ohHHHHHo..",
    "oohhhhhhhhoo",
  ],
};

const SHORT_BEARD: Layer = {
  top: 6,
  rows: [
    "..oBBBbbbBo.",
    "..ooBBBBBo..",
  ],
};

// Includes his hand holding the rod (the "sss" on the right).
const RAINCOAT: Layer = {
  top: 8,
  rows: [
    ".oyyyyyyyo..",
    "oYYyyyyyyyo.",
    "oYyyyyyysss.",
    "oYyyyyyyyo..",
    "oYyyyyyyyo..",
  ],
};

export const COSMETICS: Cosmetic[] = [
  // Hats
  { id: "bucket-hat", name: "Bucket hat", slot: "hat", price: 0, layer: BUCKET_HAT },
  {
    id: "red-bucket-hat",
    name: "Red bucket hat",
    slot: "hat",
    price: 150,
    layer: BUCKET_HAT,
    colours: { H: "#c0392b", h: "#922b21" },
  },
  {
    id: "wool-beanie",
    name: "Wool beanie",
    slot: "hat",
    price: 300,
    layer: {
      top: 0,
      rows: [
        "....oPPo....",
        "...oHHHHHo..",
        "..oHHHHHHHo.",
        "..ohhhhhhhho",
      ],
    },
    colours: { H: "#3f6fa8", h: "#2c5080", P: "#f4f0e6" },
  },
  {
    id: "straw-hat",
    name: "Wide straw hat",
    slot: "hat",
    price: 400,
    // Two pixels wider than the fisherman, so it starts one column left.
    layer: {
      top: 0,
      left: -1,
      rows: [
        ".....oooo.....",
        "....oHHHHo....",
        "...oRRRRRRo...",
        "ohhhhhhhhhhhho",
      ],
    },
    colours: { H: "#e8cf7a", h: "#c9a94e", R: "#b8433a" },
  },

  // Beards
  { id: "short-beard", name: "Short beard", slot: "beard", price: 0, layer: SHORT_BEARD },
  {
    id: "grey-beard",
    name: "Grey beard",
    slot: "beard",
    price: 150,
    layer: SHORT_BEARD,
    colours: { B: "#8c8c8c", b: "#b5b5b5" },
  },
  {
    id: "long-beard",
    name: "Long beard",
    slot: "beard",
    price: 350,
    // Hangs down over the coat; beards are drawn after coats.
    layer: {
      top: 6,
      rows: [
        "..oBBBbbbBo.",
        "..oBBBBBBBo.",
        "...oBBbBBo..",
        "....oBBBo...",
        ".....obo....",
      ],
    },
  },

  // Coats
  { id: "yellow-raincoat", name: "Yellow raincoat", slot: "coat", price: 0, layer: RAINCOAT },
  {
    id: "green-raincoat",
    name: "Green raincoat",
    slot: "coat",
    price: 150,
    layer: RAINCOAT,
    colours: { y: "#5aa552", Y: "#3f7f3a" },
  },
  {
    id: "blue-raincoat",
    name: "Blue raincoat",
    slot: "coat",
    price: 150,
    layer: RAINCOAT,
    colours: { y: "#4a8ccf", Y: "#336aa3" },
  },
  {
    id: "patched-coat",
    name: "Patched wool coat",
    slot: "coat",
    price: 400,
    layer: {
      top: 8,
      rows: [
        ".oyyyyyyyo..",
        "oYYyypppyyo.",
        "oYyyypppsss.",
        "oYpyyyyyyo..",
        "oYpyyyyyyo..",
      ],
    },
    colours: { y: "#8a6a4a", Y: "#6e5238", p: "#5f7f5a" },
  },

  // Pets. Fisherman.tsx decides where the pet sits, so top is unused.
  {
    id: "cat",
    name: "Cat",
    slot: "pet",
    price: 2000,
    layer: {
      top: 0,
      rows: [
        "C...C.",
        "CCCCC.",
        "CeCeC.",
        ".CnC.T",
        "CcCcCT",
        "CCCCcT",
      ],
    },
    colours: { C: "#e08a3c", c: "#b8642a", T: "#b8642a", n: "#f6a5c0" },
  },
];

// What the fisherman wears in each slot when nothing else is equipped.
// There is no default pet.
const DEFAULT_ITEMS: Record<Slot, string | undefined> = {
  hat: "bucket-hat",
  beard: "short-beard",
  coat: "yellow-raincoat",
  pet: undefined,
};

// Slot -> id of the equipped item. A missing slot means the default.
export type Equipped = Partial<Record<Slot, string>>;

export function getCosmetic(id: string | undefined) {
  return COSMETICS.find((item) => item.id === id);
}

// The item worn in a slot: the equipped one, or the default.
export function equippedItem(equipped: Equipped, slot: Slot) {
  return getCosmetic(equipped[slot] ?? DEFAULT_ITEMS[slot]);
}

export function isOwned(item: Cosmetic, owned: string[]) {
  return item.price === 0 || owned.includes(item.id);
}

export function fishermanColours(items: Cosmetic[]): Record<string, string> {
  let colours = BASE_COLOURS
  for (const item of items) {
     const changes = item.colours
     colours = {...colours, ...changes};
  }
  return colours;
}


export function buyItem(
  item: Cosmetic,
  gold: number,
  owned: string[],
): { gold: number; owned: string[] } | null {
  // [1] Allowed only if they don't own it yet AND have at least the price.
  if (!isOwned(item, owned) && gold >= item.price) {
    // [2] New values, not changes to the old ones: a new number, and a new
    // array holding everything in `owned` plus this item's id.
    return {
      gold: gold - item.price,
      owned: [...owned, item.id],
    };
  }
  // [3] Already owned, or not enough gold.
  return null;
}

// Saved data: the ids of items bought, and what's equipped.
const OWNED_KEY = "ownedCosmetics";
const EQUIPPED_KEY = "equippedCosmetics";

export function loadOwnedCosmetics() {
  return loadJson<string[]>(OWNED_KEY, []);
}

export function saveOwnedCosmetics(owned: string[]) {
  saveJson(OWNED_KEY, owned);
}

export function loadEquipped() {
  return loadJson<Equipped>(EQUIPPED_KEY, {});
}

export function saveEquipped(equipped: Equipped) {
  saveJson(EQUIPPED_KEY, equipped);
}
