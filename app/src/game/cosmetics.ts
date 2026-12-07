import { loadJson, saveJson } from "../storage";

// The parts of the angler you can change. He always wears one of each (a
// free default if you haven't picked one); the pet is optional.
export type Slot = "hat" | "beard" | "top" | "undershirt" | "bottoms" | "pet";

// Each slot's name, as shown in the Shop.
export const SLOT_LABELS: Record<Slot, string> = {
  hat: "Hat",
  beard: "Beard",
  top: "Top",
  undershirt: "Undershirt",
  bottoms: "Bottoms",
  pet: "Pet",
};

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

// How an item looks on the angler in the journal's Customise page (the
// 64x96 wading angler, see Angler.tsx). The defaults are {}: his own art.
// - tint: his own art for that slot, recoloured to this colour (shading kept).
// - art: a drawing of the whole slot on the 64x96 grid, see-through
//   everywhere else, used in place of his own art. Import the PNG and put it
//   here.
export type Look = {
  tint?: string;
  art?: string;
};

export type Cosmetic = {
  id: string;
  name: string;
  slot: Slot;
  // 0 means everyone owns it from the start.
  price: number;
  // Side view, as he sits on the dock in the lake scene and the widget.
  // Undershirts don't show there, so they have none.
  layer?: Layer;
  // How it looks on the angler in Customise. Items without one have no art
  // for the new angler yet, so they're hidden from the Shop and Customise.
  look?: Look;
  // Colour changes for the side view (letters from BASE_COLOURS).
  colours?: Record<string, string>;
};

// The side view's colours before any item changes them, matched to the
// wading angler. Recoloured items must also change the matching
// highlight/shadow letters (I, u, z, d).
export const BASE_COLOURS: Record<string, string> = {
  o: "#1c1a1b", // outline
  H: "#5b564c", // hat
  h: "#3c3934", // hat shadow and brim
  I: "#6f6a5e", // hat highlight
  s: "#6d4c43", // skin
  S: "#4d3a39", // skin shadow
  e: "#1d181a", // eye
  m: "#8a4a3a", // mouth
  B: "#392e31", // beard
  b: "#4a3c3e", // beard highlight
  d: "#281d23", // beard shadow
  y: "#585357", // jumper
  Y: "#474348", // jumper shadow
  u: "#6a6570", // jumper highlight
  z: "#2a282d", // buttons, seams and stitching
  g: "#3c3934", // waders
  G: "#302d2a", // waders shadow
  k: "#242121", // boots
  K: "#3d3735", // boot highlight
};

// The side-view shapes, shared by the default items and their recoloured
// versions (a "red bucket hat" is the bucket hat with different colours).
// Side views are 12 pixels wide.
const BUCKET_HAT: Layer = {
  top: 0,
  rows: [
    "...oooooo...",
    "..oHIIHHHo..",
    "..ohhhhhho..",
    "oohHHHHHHhoo",
  ],
};

const SHORT_BEARD: Layer = {
  top: 6,
  rows: [
    "..oBbBBbbBo.",
    "..odBBdBBo..",
  ],
};

// Includes his hand holding the rod (the "sss" on the right).
const JUMPER: Layer = {
  top: 8,
  rows: [
    ".oYuuyyyyo..",
    "oYYyuyyyyyo.",
    "oYyyyYyysss.",
    "oYyyyYyzyo..",
    "oYYyyYyyyo..",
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
    look: {},
  },
  {
    id: "red-bucket-hat",
    name: "Red bucket hat",
    slot: "hat",
    price: 150,
    layer: BUCKET_HAT,
    look: { tint: "#8e3a2c" },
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
    colours: { H: "#e8cf7a", h: "#c9a94e", I: "#f6e6a8", R: "#b8433a" },
  },

  // Beards
  {
    id: "short-beard",
    name: "Short beard",
    slot: "beard",
    price: 0,
    layer: SHORT_BEARD,
    look: {},
  },
  {
    id: "grey-beard",
    name: "Grey beard",
    slot: "beard",
    price: 150,
    layer: SHORT_BEARD,
    look: { tint: "#8f8c88" },
    colours: { B: "#8c8c8c", b: "#b5b5b5", d: "#6a6a6a" },
  },
  {
    id: "long-beard",
    name: "Long beard",
    slot: "beard",
    price: 350,
    // Hangs down over the top; beards are drawn after tops.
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
  },

  // Tops
  {
    id: "wool-jumper",
    name: "Wool jumper",
    slot: "top",
    price: 0,
    layer: JUMPER,
    look: {},
  },
  {
    id: "green-jumper",
    name: "Green jumper",
    slot: "top",
    price: 150,
    layer: JUMPER,
    look: { tint: "#4f7a46" },
    colours: { y: "#5aa552", Y: "#3f7f3a", u: "#7fc677", z: "#2c5a28" },
  },
  {
    id: "blue-jumper",
    name: "Blue jumper",
    slot: "top",
    price: 150,
    layer: JUMPER,
    look: { tint: "#3f5f8a" },
    colours: { y: "#4a8ccf", Y: "#336aa3", u: "#78b0e6", z: "#23507e" },
  },
  {
    id: "yellow-raincoat",
    name: "Yellow raincoat",
    slot: "top",
    price: 150,
    layer: JUMPER,
    colours: { y: "#f2c230", Y: "#c99a1c", u: "#ffdc66", z: "#8a6a14" },
  },
  {
    id: "patched-coat",
    name: "Patched wool coat",
    slot: "top",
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
    colours: { y: "#8a6a4a", Y: "#6e5238", u: "#a4825e", z: "#3e2c1c", p: "#5f7f5a" },
  },

  // Undershirts (only seen in Customise: the side view's jumper covers it)
  {
    id: "henley",
    name: "Grey henley",
    slot: "undershirt",
    price: 0,
    look: {},
  },
  {
    id: "cream-henley",
    name: "Cream henley",
    slot: "undershirt",
    price: 100,
    look: { tint: "#b3a68a" },
  },

  // Bottoms (the waders and boots)
  {
    id: "waders",
    name: "Waders",
    slot: "bottoms",
    price: 0,
    look: {},
  },
  {
    id: "olive-waders",
    name: "Olive waders",
    slot: "bottoms",
    price: 200,
    look: { tint: "#4d5a37" },
    colours: { g: "#4d5a37", G: "#3a4429" },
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
    look: {},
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
      e: "#141414",
    },
  },
];

// What the angler wears in each slot when nothing else is equipped.
// There is no default pet.
const DEFAULT_ITEMS: Record<Slot, string | undefined> = {
  hat: "bucket-hat",
  beard: "short-beard",
  top: "wool-jumper",
  undershirt: "henley",
  bottoms: "waders",
  pet: undefined,
};

// Can it be shown on the angler in Customise (and sold in the Shop)?
export function hasLook(item: Cosmetic) {
  return item.look !== undefined;
}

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
