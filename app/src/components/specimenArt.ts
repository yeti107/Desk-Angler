// The specimen card art for the Collection: layered PNGs, all 80x88 and lined
// up exactly, so they're stacked at the same spot (see SpecimenCard.tsx).
//
// Files are picked up by name, so adding a fish's sketch is just dropping in
// specimen_fish_<fishId>.png: drawn on a 40x44 canvas, exported at x2 to
// 80x88 (size guide in notes/2026-12-10.md).

import type { Rarity } from "../game/fish";

// "?no-inline" keeps each PNG a separate file. They're small enough that Vite
// would otherwise paste all ~160 into the JavaScript as text, adding about
// 230 kB to it.
const files = import.meta.glob<string>(
  "../assets/art/collection art and assets/specimen_*.png",
  { eager: true, import: "default", query: "?no-inline" },
);

// File name without folder or ".png" -> its URL.
const byName: Record<string, string> = {};
for (const [path, url] of Object.entries(files)) {
  const name = path.slice(path.lastIndexOf("/") + 1, -".png".length);
  byName[name] = url;
}

function required(name: string) {
  const url = byName[name];
  if (!url) {
    throw new Error(`Missing specimen art: ${name}.png`);
  }
  return url;
}

export const SPECIMEN_TAPE = required("specimen_tape");
export const SPECIMEN_MISSING = required("specimen_missing");
export const SPECIMEN_SHINY = required("specimen_overlay_shiny");
export const SPECIMEN_NEW = required("specimen_overlay_new");
export const SPECIMEN_SELECTED = required("specimen_overlay_selected");

// The paper card with the rarity's wax seal. (There's an epic one too, for
// when that tier is added.)
export function specimenBase(rarity: Rarity) {
  return required(`specimen_base_${rarity}`);
}

// The fish's sketch, or undefined if it hasn't been drawn yet.
export function specimenFish(fishId: string): string | undefined {
  return byName[`specimen_fish_${fishId}`];
}

// Loads every specimen image once, so tiles don't flicker in the first time
// the Collection opens. Kept in a list so the browser can't drop them.
const preloaded: HTMLImageElement[] = [];

export function preloadSpecimenArt() {
  if (preloaded.length > 0) {
    return;
  }
  for (const url of Object.values(byName)) {
    const image = new Image();
    image.src = url;
    preloaded.push(image);
  }
}
