import type { ReactNode } from "react";
import { FISH, type Fish, type Rarity } from "../game/fish";

// Everything a collectible card is built from (see FishCard.tsx):
// - the template layers in "card art/standard" and "card art/fullart":
//   frame, banner and text box per rarity, normal and shiny, plus the shiny
//   shimmer masks. All 600x840 (the 100x140 grid at x6).
// - each fish's art in "card art/art", found by file name, so adding art is
//   just dropping in a file (<id> is the fish id from fish.ts):
//     card_<id>.png                standard art, 70x61 (or a whole multiple)
//     card_<id>_fullart.png        full-art card, 100x140 (or a multiple)
//     card_<id>_shiny.png          shiny standard art, if it differs
//     card_<id>_shiny_fullart.png  shiny full-art card

export type CardKind = "standard" | "fullart";
export type CardLayer = "frame" | "banner" | "box";

// "?no-inline" keeps every PNG a separate file instead of pasting it into
// the JavaScript.
const templateFiles = import.meta.glob<string>(
  [
    "../assets/art/card art/standard/*.png",
    "../assets/art/card art/fullart/*.png",
    "../assets/art/card art/standard/masks/*.png",
    "../assets/art/card art/fullart/masks/*.png",
  ],
  { eager: true, import: "default", query: "?no-inline" },
);

const artFiles = import.meta.glob<string>(
  "../assets/art/card art/art/card_*.png",
  { eager: true, import: "default", query: "?no-inline" },
);

// "standard/frame_rare_shiny" -> URL, and "card_minnow" -> URL.
function byName(files: Record<string, string>, keepFolders: number) {
  const out: Record<string, string> = {};
  for (const [path, url] of Object.entries(files)) {
    const parts = path.slice(0, -".png".length).split("/");
    out[parts.slice(-1 - keepFolders).join("/")] = url;
  }
  return out;
}

const TEMPLATE = byName(templateFiles, 1);
const MASKS = byName(templateFiles, 2);
const ART = byName(artFiles, 0);

function required(table: Record<string, string>, name: string) {
  const url = table[name];
  if (!url) {
    throw new Error(`Missing card template file: ${name}.png`);
  }
  return url;
}

// A template layer, e.g. templateLayer("standard", "frame", "rare", true).
export function templateLayer(
  kind: CardKind,
  layer: CardLayer,
  rarity: Rarity,
  shiny: boolean,
) {
  return required(TEMPLATE, `${kind}/${layer}_${rarity}${shiny ? "_shiny" : ""}`);
}

// Where the shimmer shows on a shiny layer (alpha = metal and stones).
export function shimmerMask(kind: CardKind, layer: CardLayer, rarity: Rarity) {
  return required(MASKS, `${kind}/masks/mask_${layer}_${rarity}_shiny`);
}

// The art a fish has, read off the files that exist.
function cardArtFor(fishId: string) {
  return {
    standard: ART[`card_${fishId}`],
    fullart: ART[`card_${fishId}_fullart`],
    shiny: ART[`card_${fishId}_shiny`],
    shinyFullart: ART[`card_${fishId}_shiny_fullart`],
  };
}

export type CardProps = {
  kind: CardKind;
  rarity: Rarity;
  shiny: boolean;
  // Missing if the fish has no art yet: the card shows a placeholder.
  artSrc?: string;
  name: string;
  description: ReactNode;
};

function capitalise(text: string) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

// What a fish's card shows.
// - Shiny: its shiny full art, else its shiny standard art, else its normal
//   standard art. Always on the shiny layers.
// - Normal: its full art, else its standard art.
// The text is the rarity line ("Legendary catch", "Shiny legendary"), then
// the flavour text (the shiny's own, if it has one).
export function getCardProps(fish: Fish, { shiny }: { shiny: boolean }): CardProps {
  const art = cardArtFor(fish.id);
  let kind: CardKind = "standard";
  let artSrc: string | undefined;
  if (shiny && art.shinyFullart) {
    kind = "fullart";
    artSrc = art.shinyFullart;
  } else if (shiny && art.shiny) {
    artSrc = art.shiny;
  } else if (!shiny && art.fullart) {
    kind = "fullart";
    artSrc = art.fullart;
  } else {
    artSrc = art.standard;
  }

  const rarityLine = shiny
    ? `Shiny ${fish.rarity}`
    : `${capitalise(fish.rarity)} catch`;
  const flavour = (shiny && fish.shinyDescription) || fish.description;

  return {
    kind,
    rarity: fish.rarity,
    shiny,
    artSrc,
    name: fish.name,
    description: (
      <>
        <span className="fish-card-rarity-line">{rarityLine}</span>
        {flavour && <span className="fish-card-flavour">{flavour}</span>}
      </>
    ),
  };
}

// In development, list the fish that still need card art (once, on load).
if (import.meta.env.DEV) {
  const missing = FISH.filter((fish) => !cardArtFor(fish.id).standard).map(
    (fish) => fish.id,
  );
  if (missing.length > 0) {
    console.warn(
      `Card art missing for ${missing.length} fish (they show "Art coming soon"):`,
      missing.join(", "),
    );
  }
}

// Loads card images ahead of time, so "View card" doesn't flicker: the three
// template layers for each rarity, and the fish's art. Shiny layers only for
// fish whose shiny the player owns. Kept in a list so the browser can't drop
// them.
const preloaded = new Set<string>();
const preloadedImages: HTMLImageElement[] = [];

function preload(url: string | undefined) {
  if (!url || preloaded.has(url)) {
    return;
  }
  preloaded.add(url);
  const image = new Image();
  image.src = url;
  preloadedImages.push(image);
}

export function preloadCards(fishList: Fish[], hasShiny: (fish: Fish) => boolean) {
  for (const fish of fishList) {
    const shinyToo = hasShiny(fish);
    for (const shiny of shinyToo ? [false, true] : [false]) {
      const { kind, artSrc } = getCardProps(fish, { shiny });
      preload(artSrc);
      for (const layer of ["frame", "banner", "box"] as const) {
        preload(templateLayer(kind, layer, fish.rarity, shiny));
        if (shiny) {
          preload(shimmerMask(kind, layer, fish.rarity));
        }
      }
    }
  }
}
