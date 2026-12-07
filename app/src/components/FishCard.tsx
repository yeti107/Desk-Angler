import type { Fish } from "../game/fish";
import { FISH_CARD_ART } from "./cardArt";
import FishSprite from "./FishSprite";
import "./FishCard.css";

type FishCardProps = {
  fish: Fish;
  // Optional because older saved catches have no shiny flag.
  shiny?: boolean;
};

// The hand-drawn fish card, used by the session reveal and the Collection's
// inspect view. It fills its parent, which should be 200x280 (the artist's
// 100x140 grid at x2).
//
// In layers: the fish picture, the rarity's frame over it (its window shows
// the picture), the holo foil, then live text on the banner and the plaque.
// A fish with no drawn art yet shows its placeholder sprite in the window.
function FishCard({ fish, shiny = false }: FishCardProps) {
  const art = FISH_CARD_ART[fish.id];
  const rarity = fish.rarity;

  return (
    <span className={`card-art card-${rarity}${shiny ? " is-shiny" : ""}`}>
      {art ? (
        <img className="card-art-fish" src={art} alt="" />
      ) : (
        <span className="card-art-fish is-placeholder">
          <FishSprite fish={fish} size={112} shiny={shiny} />
        </span>
      )}
      <span className="card-art-frame" />
      {/* Shinies get rainbow foil. A plain legendary gets gold. */}
      {(shiny || rarity === "legendary") && (
        <span
          className={`holo-foil holo-${rarity}${shiny ? "" : " holo-gold"}`}
        />
      )}
      <span className="card-art-name">{fish.name}</span>
      <span className="card-art-plaque">
        <span className="card-art-rarity">
          {shiny ? `shiny ${rarity}` : rarity} catch
        </span>
        {fish.description && (
          <span className="card-art-description">{fish.description}</span>
        )}
      </span>
    </span>
  );
}

export default FishCard;
