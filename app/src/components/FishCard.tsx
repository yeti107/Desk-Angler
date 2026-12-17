import { useLayoutEffect, useRef, type CSSProperties, type ReactNode } from "react";
import type { Rarity } from "../game/fish";
import {
  shimmerMask,
  templateLayer,
  type CardKind,
  type CardLayer,
} from "./cardArt";
import "./FishCard.css";

// A collectible card, built from stacked layers (bottom to top):
//   1. the fish's art (in the window, or over the whole card for full art)
//   2. the frame, 3. the banner, 4. the text box (rarity, shiny or not)
//   5. the name and text, as live text
//   6. shiny only: rainbow shimmer, masked to the metal and stones
//
// Everything is placed on the 100x140 grid in percentages, so the card is
// exact at any whole-number scale. `scale` is in screen pixels per grid
// pixel: put the card in .screen-scope (Journal.css), which undoes the
// journal's zoom. Use getCardProps (cardArt.tsx) to fill in the props.

// How strong the shimmer is, by rarity.
const SHINE: Record<Rarity, number> = {
  common: 0.2,
  uncommon: 0.3,
  rare: 0.4,
  epic: 0.5,
  legendary: 0.6,
};

// Font sizes to try, in screen px, biggest first. A name or text that
// doesn't fit steps down a size rather than wrapping or spilling out. The
// pixel font is only sharp at whole multiples of 10px, so those are the only
// steps. The name starts at 10 x scale (one font pixel per card pixel), the
// text at 5 x scale (two per card pixel at x4).
function sharpSizes(largest: number) {
  const sizes = [];
  for (let size = Math.floor(largest / 10) * 10; size >= 10; size -= 10) {
    sizes.push(size);
  }
  return sizes.length > 0 ? sizes : [10];
}

const LAYERS: CardLayer[] = ["frame", "banner", "box"];

type FishCardProps = {
  kind: CardKind;
  rarity: Rarity;
  shiny: boolean;
  // Missing: the card shows a dark window with "Art coming soon".
  artSrc?: string;
  name: string;
  description: ReactNode;
  // Whole numbers only (1-6).
  scale?: number;
  // False pauses the shimmer (e.g. during a focus session).
  animate?: boolean;
};

function FishCard({
  kind,
  rarity,
  shiny,
  artSrc,
  name,
  description,
  scale = 4,
  animate = true,
}: FishCardProps) {
  const nameBox = useRef<HTMLSpanElement>(null);
  const textBox = useRef<HTMLSpanElement>(null);

  // Shrinks the name and text one size at a time until they fit.
  useLayoutEffect(() => {
    function fit() {
      shrinkToFit(nameBox.current, sharpSizes(10 * scale), (el) => el.scrollWidth > el.clientWidth);
      shrinkToFit(textBox.current, sharpSizes(5 * scale), (el) => el.scrollHeight > el.clientHeight);
    }
    fit();
    // Measure again once the pixel font has loaded.
    document.fonts?.ready.then(fit);
  }, [name, description, scale, kind]);

  const style = {
    "--s": scale,
    "--shine": SHINE[rarity],
    width: `${100 * scale}px`,
    height: `${140 * scale}px`,
  } as CSSProperties;

  return (
    <div
      className={`fish-card fish-card-${kind} fish-card-${rarity}${
        shiny ? " is-shiny" : ""
      }${animate ? "" : " is-paused"}`}
      style={style}
    >
      {artSrc ? (
        <img className="fish-card-art" src={artSrc} alt="" />
      ) : (
        <span className="fish-card-art is-missing">Art coming soon</span>
      )}
      {LAYERS.map((layer) => (
        <img
          key={layer}
          className="fish-card-layer"
          src={templateLayer(kind, layer, rarity, shiny)}
          alt=""
        />
      ))}
      <span ref={nameBox} className="fish-card-name">
        {name}
      </span>
      <span ref={textBox} className="fish-card-text">
        {description}
      </span>
      {shiny &&
        LAYERS.map((layer) => {
          const mask = `url("${shimmerMask(kind, layer, rarity)}")`;
          return (
            <span
              key={layer}
              className="fish-card-shimmer"
              style={{ WebkitMaskImage: mask, maskImage: mask }}
            />
          );
        })}
    </div>
  );
}

function shrinkToFit(
  el: HTMLElement | null,
  sizes: number[],
  overflows: (el: HTMLElement) => boolean,
) {
  if (!el) {
    return;
  }
  for (const size of sizes) {
    el.style.fontSize = `${size}px`;
    if (!overflows(el)) {
      return;
    }
  }
}

export default FishCard;
