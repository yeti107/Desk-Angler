import type { KeyboardEvent } from "react";
import type { Fish } from "../game/fish";
import FishSprite from "./FishSprite";
import {
  SPECIMEN_MISSING,
  SPECIMEN_NEW,
  SPECIMEN_SELECTED,
  SPECIMEN_SHINY,
  SPECIMEN_TAPE,
  specimenBase,
  specimenFish,
} from "./specimenArt";
import "./SpecimenCard.css";

// A fish's specimen card, taped into the journal. Built from layers that all
// line up (bottom to top): the paper card with the rarity's seal, the fish's
// sketch, the tape, then the shiny edge and the "new" ribbon.
//
// An uncaught fish is the dashed pencil outline with the fish as a dark
// silhouette (or just the outline, if the fish hides its shape).
//
// Sizes are in screen pixels: the art is 80x88 and is only ever shown at a
// whole-number scale. Put it inside .screen-scope, which undoes the
// journal's zoom, so 1 CSS pixel here is 1 screen pixel.

type SpecimenCardProps = {
  fish: Fish;
  caught: boolean;
  // Shows the iridescent shiny edge.
  shiny?: boolean;
  // Shows the red "new" ribbon.
  isNew?: boolean;
  // 1 for the grid (80x88), 2 for the detail page (160x176).
  scale?: 1 | 2;
};

export function SpecimenCard({
  fish,
  caught,
  shiny = false,
  isNew = false,
  scale = 1,
}: SpecimenCardProps) {
  const showFish = caught || !fish.hideSilhouette;
  return (
    <span className={`specimen-card specimen-x${scale}`}>
      <img src={caught ? specimenBase(fish.rarity) : SPECIMEN_MISSING} alt="" />
      {showFish && (
        <SpecimenFish fish={fish} silhouette={!caught} scale={scale} />
      )}
      {caught && <img src={SPECIMEN_TAPE} alt="" />}
      {caught && shiny && <img src={SPECIMEN_SHINY} alt="" />}
      {caught && isNew && <img src={SPECIMEN_NEW} alt="" />}
    </span>
  );
}

type SpecimenFishProps = {
  fish: Fish;
  silhouette: boolean;
  scale: 1 | 2;
};

// The fish's sketch. Fish that haven't been drawn yet get their placeholder
// sprite in the card's picture area instead.
function SpecimenFish({ fish, silhouette, scale }: SpecimenFishProps) {
  const art = specimenFish(fish.id);
  const className = silhouette
    ? "specimen-fish specimen-silhouette"
    : "specimen-fish";
  if (art) {
    return <img className={className} src={art} alt="" />;
  }
  // The sprite is 16x10, so at 32 wide each sprite pixel is 2 screen pixels,
  // the same as the specimen art's pixels. The x2 card is drawn at 3 screen
  // px per art pixel (SpecimenCard.css), so there it's 48 wide.
  return (
    <span className={`specimen-placeholder${silhouette ? " specimen-silhouette" : ""}`}>
      <FishSprite fish={fish} size={scale === 2 ? 48 : 32} />
    </span>
  );
}

type SpecimenTileProps = {
  fish: Fish;
  caught: boolean;
  shinyCaught: boolean;
  isNew: boolean;
  selected: boolean;
  onSelect: () => void;
  // Arrow keys, for moving round the grid.
  onKeyDown?: (event: KeyboardEvent<HTMLButtonElement>) => void;
  // For a roving tab stop: only one tile in the grid is reachable with Tab.
  tabIndex?: number;
};

// One tile in the Collection grid. The pencil outline shows when it's
// selected or has keyboard focus (CSS), and the tile lifts 2px.
export function SpecimenTile({
  fish,
  caught,
  shinyCaught,
  isNew,
  selected,
  onSelect,
  onKeyDown,
  tabIndex,
}: SpecimenTileProps) {
  const label = caught
    ? `${fish.name}, ${shinyCaught ? "shiny " : ""}${fish.rarity}, caught${
        isNew ? ", new" : ""
      }`
    : "Unknown fish, not caught";
  return (
    <span className="specimen-slot">
      <button
        className={`specimen-tile${selected ? " is-selected" : ""}`}
        data-fish-id={fish.id}
        aria-label={label}
        aria-pressed={selected}
        tabIndex={tabIndex}
        onClick={onSelect}
        onKeyDown={onKeyDown}
      >
        <SpecimenCard
          fish={fish}
          caught={caught}
          shiny={shinyCaught}
          isNew={isNew}
        />
        <img className="specimen-selected" src={SPECIMEN_SELECTED} alt="" />
      </button>
    </span>
  );
}
