import { loadJson, saveJson } from "../storage";

// The parts of the fisherman you can change. The fisherman always wears one
// hat, one beard and one coat (a free default if you haven't picked one);
// the pet is optional.
export type Slot = "hat" | "beard" | "coat" | "pet";

// A named piece of a layer that can be animated on its own (the cat's tail,
// ears and eyelids). It's drawn at the same spot as the layer, and CSS
// shows or hides it using the class `pet-<name>`.
export type LayerPart = {
  name: string;
  rows: string[];
};

export type Layer = {
  rows: string[];
  top: number;
  left?: number;
  parts?: LayerPart[];
};

export type Cosmetic = {
  id: string;
  name: string;
  slot: Slot;
  // 0 means everyone owns it from the start.
  price: number;
  // Side view, as he sits on the dock in the lake scene and the widget.
  layer: Layer;
  // Front view, as he stands in the Customise window. Not used for pets.
  front?: Layer;

  colours?: Record<string, string>;
};

// The fisherman's colours before any item changes them. Recoloured items
// must also change the matching highlight/shadow letters (I, u, z, d).
export const BASE_COLOURS: Record<string, string> = {
  o: "#2a1d14", // outline
  H: "#c9b26a", // hat
  h: "#a08a48", // hat shadow and brim
  I: "#e3d08e", // hat highlight
  s: "#f0c8a0", // skin
  S: "#d9a57e", // skin shadow
  e: "#141414", // eye
  m: "#8a4a3a", // mouth
  B: "#7a4a2a", // beard
  b: "#946038", // beard highlight
  d: "#5e3820", // beard shadow
  y: "#f2c230", // raincoat
  Y: "#c99a1c", // raincoat shadow
  u: "#ffdc66", // raincoat highlight
  z: "#8a6a14", // buttons, seams and stitching
  g: "#3f7a4a", // waders
  G: "#2d5a36", // waders shadow
  k: "#2b2b2b", // boots
  K: "#4a4a4a", // boot highlight
};

// The original shapes, shared by the default items and their recoloured
// versions (a "red bucket hat" is the bucket hat with different colours).
// Side views are 12 pixels wide, front views 14.
const BUCKET_HAT: Layer = {
  top: 0,
  rows: [
    "...oooooo...",
    "..oHIIHHHo..",
    "..ohhhhhho..",
    "oohHHHHHHhoo",
  ],
};

const BUCKET_HAT_FRONT: Layer = {
  top: 0,
  rows: [
    "....oooooo....",
    "...oHIIHHHo...",
    "...ohhhhhho...",
    ".ohHHHHHHHHho.",
  ],
};

const SHORT_BEARD: Layer = {
  top: 6,
  rows: [
    "..oBbBBbbBo.",
    "..odBBdBBo..",
  ],
};

const SHORT_BEARD_FRONT: Layer = {
  top: 6,
  rows: [
    "...oB....Bo...",
    "...oBbmmbBo...",
    "....oBdBBo....",
  ],
};

// Includes his hand holding the rod (the "sss" on the right).
const RAINCOAT: Layer = {
  top: 8,
  rows: [
    ".oYuuyyyyo..",
    "oYYyuyyyyyo.",
    "oYyyyYyysss.",
    "oYyyyYyzyo..",
    "oYYyyYyyyo..",
  ],
};

// Arms at his sides, hands poking out of the sleeves.
const RAINCOAT_FRONT: Layer = {
  top: 9,
  rows: [
    "..ooyyyyyyoo..",
    ".oYuyyyYyyyYo.",
    ".oYuyyyzyyyYo.",
    "oYYyyyyYyyyYYo",
    "oYoyyyyzyyyoYo",
    "oYoyyyyYyyyoYo",
    "osoyyyyzyyyoso",
    ".o.oYYYYYYo.o.",
  ],
};

export const COSMETICS: Cosmetic[] = [
  // Hats
  {
    id: "bucket-hat",
    name: "Bucket hat",
    slot: "hat",
    price: 0,
    layer: BUCKET_HAT,
    front: BUCKET_HAT_FRONT,
  },
  {
    id: "red-bucket-hat",
    name: "Red bucket hat",
    slot: "hat",
    price: 150,
    layer: BUCKET_HAT,
    front: BUCKET_HAT_FRONT,
    colours: { H: "#c0392b", h: "#922b21", I: "#e2604f" },
  },
  {
    id: "wool-beanie",
    name: "Wool beanie",
    slot: "hat",
    price: 300,
    // The cuff is ribbed: alternating light and dark stitches.
    layer: {
      top: 0,
      rows: [
        "....oPPo....",
        "...oHIHHHo..",
        "..oHHIHHHHo.",
        "..ohHhHhHhHo",
      ],
    },
    front: {
      top: 0,
      rows: [
        ".....oPPo.....",
        "....oHIHHo....",
        "...oHIHHHHo...",
        "..ohHhHhHhHo..",
      ],
    },
    colours: { H: "#3f6fa8", h: "#2c5080", I: "#6a95c8", P: "#f4f0e6" },
  },
  {
    id: "straw-hat",
    name: "Wide straw hat",
    slot: "hat",
    price: 400,
    // Two pixels wider than the fisherman, so it starts one column left.
    // The brim is woven: alternating light and dark straw.
    layer: {
      top: 0,
      left: -1,
      rows: [
        ".....oooo.....",
        "....oHIHHo....",
        "...oRRRRRRo...",
        "ohHhHhHhHhHhho",
      ],
    },
    front: {
      top: 0,
      rows: [
        ".....oooo.....",
        "....oHIHHo....",
        "...oRRRRRRo...",
        "ohHhHhHhHhHhho",
      ],
    },
    colours: { H: "#e8cf7a", h: "#c9a94e", I: "#f6e6a8", R: "#b8433a" },
  },

  // Beards
  {
    id: "short-beard",
    name: "Short beard",
    slot: "beard",
    price: 0,
    layer: SHORT_BEARD,
    front: SHORT_BEARD_FRONT,
  },
  {
    id: "grey-beard",
    name: "Grey beard",
    slot: "beard",
    price: 150,
    layer: SHORT_BEARD,
    front: SHORT_BEARD_FRONT,
    colours: { B: "#8c8c8c", b: "#b5b5b5", d: "#6a6a6a" },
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
        "..oBbBBbbBo.",
        "..oBdBbBdBo.",
        "...oBbdBBo..",
        "....odBbo...",
        ".....obo....",
      ],
    },
    front: {
      top: 6,
      rows: [
        "...oB....Bo...",
        "...oBbmmbBo...",
        "...oBBdBBBo...",
        "....oBbBdo....",
        ".....oBBo.....",
        "......oo......",
      ],
    },
  },

  // Coats
  {
    id: "yellow-raincoat",
    name: "Yellow raincoat",
    slot: "coat",
    price: 0,
    layer: RAINCOAT,
    front: RAINCOAT_FRONT,
  },
  {
    id: "green-raincoat",
    name: "Green raincoat",
    slot: "coat",
    price: 150,
    layer: RAINCOAT,
    front: RAINCOAT_FRONT,
    colours: { y: "#5aa552", Y: "#3f7f3a", u: "#7fc677", z: "#2c5a28" },
  },
  {
    id: "blue-raincoat",
    name: "Blue raincoat",
    slot: "coat",
    price: 150,
    layer: RAINCOAT,
    front: RAINCOAT_FRONT,
    colours: { y: "#4a8ccf", Y: "#336aa3", u: "#78b0e6", z: "#23507e" },
  },
  {
    id: "patched-coat",
    name: "Patched wool coat",
    slot: "coat",
    price: 400,
    // The z pixels are the stitches around the patches.
    layer: {
      top: 8,
      rows: [
        ".oYuyyyyyo..",
        "oYYyypzpyyo.",
        "oYyyypppsss.",
        "oYpyyYyyyo..",
        "oYzyyYyzyo..",
      ],
    },
    front: {
      top: 9,
      rows: [
        "..ooyyyyyyoo..",
        ".oYuyyyYypzYo.",
        ".oYuyyyzyppYo.",
        "oYYyyyyYyyyYYo",
        "oYoppyyzyyyoYo",
        "oYozpyyYyyyoYo",
        "osoyyyyzyyyoso",
        ".o.oYYYYYYo.o.",
      ],
    },
    colours: { y: "#8a6a4a", Y: "#6e5238", u: "#a4825e", z: "#3e2c1c", p: "#5f7f5a" },
  },

  // Pets. The scene decides where the pet sits, so top is unused.
  // The cat is drawn in pieces so it can move: the base body, then two ear
  // frames, two tail frames and an eyelid frame. Fisherman.css flips
  // between the frames (and makes the whole cat breathe).
  {
    id: "cat",
    name: "Cat",
    slot: "pet",
    price: 2000,
    layer: {
      top: 0,
      rows: [
        ".......",
        "CcCcC..",
        "CeCeC..",
        "CwnwC..",
        ".CwC...",
        "CCwCC..",
        "CcwcC..",
        "cwcwc..",
      ],
      parts: [
        { name: "ears", rows: ["C...C.."] },
        // One ear flicks out sideways.
        { name: "ears-twitch", rows: ["C......", ".....C."] },
        {
          name: "tail-a",
          rows: ["", "", "", "", "......T", "......T", "......T", ".....T."],
        },
        {
          name: "tail-b",
          rows: ["", "", "", "", ".....T.", "......T", "......T", ".....T."],
        },
        { name: "blink", rows: ["", "", ".c.c..."] },
      ],
    },
    colours: {
      C: "#e08a3c",
      c: "#b8642a",
      T: "#b8642a",
      n: "#f6a5c0",
      w: "#f6eadc",
    },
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
