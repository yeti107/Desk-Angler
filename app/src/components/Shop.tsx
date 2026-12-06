import { useState } from "react";
import {
  COSMETICS,
  type Cosmetic,
  type Equipped,
  type Slot,
  equippedItem,
  isOwned,
} from "../game/cosmetics";
import Fisherman from "./Fisherman";
import "./Shop.css";

type ShopProps = {
  gold: number;
  owned: string[];
  equipped: Equipped;
  onBuy: (item: Cosmetic) => void;
  // `id` undefined means "back to the default" (or no pet).
  onEquip: (slot: Slot, id: string | undefined) => void;
};

const SLOT_LABELS: Record<Slot, string> = {
  hat: "Hat",
  beard: "Beard",
  coat: "Coat",
  pet: "Pet",
};

const SLOTS: Slot[] = ["hat", "beard", "coat", "pet"];

// The customise screen: the fisherman on his dock. Click a part of him (or a
// slot button) to list every item for that slot, then buy or equip.
function Shop({ gold, owned, equipped, onBuy, onEquip }: ShopProps) {
  const [slot, setSlot] = useState<Slot>("hat");

  const items = COSMETICS.filter((item) => item.slot === slot);
  const worn = equippedItem(equipped, slot);

  return (
    <div className="shop">
      <p className="muted">Click part of the fisherman to change it.</p>

      <Fisherman
        isFishing
        biteCount={0}
        equipped={equipped}
        onPartClick={setSlot}
        selectedSlot={slot}
      />

      <div className="shop-slots" role="tablist">
        {SLOTS.map((s) => (
          <button
            key={s}
            role="tab"
            aria-selected={s === slot}
            className={s === slot ? "active" : undefined}
            onClick={() => setSlot(s)}
          >
            {SLOT_LABELS[s]}
          </button>
        ))}
      </div>

      <ul className="shop-items">
        {/* The pet slot is the only one that can be empty. */}
        {slot === "pet" && (
          <li className="panel shop-item">
            <span className="shop-item-name">No pet</span>
            {worn === undefined ? (
              <span className="shop-item-state">Equipped</span>
            ) : (
              <button onClick={() => onEquip("pet", undefined)}>Equip</button>
            )}
          </li>
        )}

        {items.map((item) => {
          const has = isOwned(item, owned);
          const isWorn = worn?.id === item.id;
          return (
            <li key={item.id} className="panel shop-item">
              <span className="shop-item-name">{item.name}</span>
              {isWorn ? (
                <span className="shop-item-state">Equipped</span>
              ) : has ? (
                <button onClick={() => onEquip(slot, item.id)}>Equip</button>
              ) : (
                <button
                  className="primary"
                  disabled={gold < item.price}
                  title={gold < item.price ? "Not enough gold" : undefined}
                  onClick={() => onBuy(item)}
                >
                  Buy {item.price}g
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export default Shop;
