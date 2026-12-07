import { useState } from "react";
import {
  COSMETICS,
  type Equipped,
  type Slot,
  SLOT_LABELS,
  equippedItem,
  hasLook,
  isOwned,
} from "../game/cosmetics";
import Angler from "./Angler";
import { JournalSpread } from "./Journal";
import "./Customise.css";

const SLOTS: Slot[] = ["hat", "beard", "top", "undershirt", "bottoms", "pet"];

type CustomiseProps = {
  owned: string[];
  equipped: Equipped;
  // `id` undefined means back to the default (or no pet).
  onEquip: (slot: Slot, id: string | undefined) => void;
};

// PARKED: not reachable from the app (no tab opens it). Customising will be
// its own scene later. This was the journal's Customise page. Left page: pick a slot, then
// one of the items you own for it. Right page: the angler wearing it all.
function Customise({ owned, equipped, onEquip }: CustomiseProps) {
  const [slot, setSlot] = useState<Slot>("hat");

  const worn = equippedItem(equipped, slot);
  const choices = COSMETICS.filter(
    (item) => item.slot === slot && hasLook(item) && isOwned(item, owned),
  );

  return (
    <JournalSpread
      left={
        <div className="customise">
          <h2>Customise</h2>

          <div className="customise-slots" role="tablist" aria-label="Part">
            {SLOTS.map((s) => (
              <button
                key={s}
                role="tab"
                aria-selected={s === slot}
                className={s === slot ? "chip active" : "chip"}
                onClick={() => setSlot(s)}
              >
                {SLOT_LABELS[s]}
              </button>
            ))}
          </div>

          <ul className="customise-items" role="tabpanel" aria-label={SLOT_LABELS[slot]}>
            {/* The pet slot is the only one that can be empty. */}
            {slot === "pet" && (
              <li>
                <button
                  className={worn === undefined ? "customise-item worn" : "customise-item"}
                  aria-pressed={worn === undefined}
                  onClick={() => onEquip("pet", undefined)}
                >
                  No pet
                </button>
              </li>
            )}
            {choices.map((item) => {
              const isWorn = worn?.id === item.id;
              return (
                <li key={item.id}>
                  <button
                    className={isWorn ? "customise-item worn" : "customise-item"}
                    aria-pressed={isWorn}
                    onClick={() => onEquip(slot, item.id)}
                  >
                    {item.name}
                  </button>
                </li>
              );
            })}
          </ul>

          <p className="muted customise-hint">
            {slot === "pet" && choices.length === 0
              ? "Pets can be bought in the Shop."
              : "More in the Shop."}
          </p>
        </div>
      }
      right={
        <div className="customise-stage">
          <Angler equipped={equipped} />
        </div>
      }
    />
  );
}

export default Customise;
