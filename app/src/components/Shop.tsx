import { useState } from "react";
import {
  COSMETICS,
  SLOT_LABELS,
  type Cosmetic,
  type Slot,
  hasLook,
  isOwned,
} from "../game/cosmetics";
import { JournalSpread } from "./Journal";
import "./Shop.css";

type ShopProps = {
  gold: number;
  owned: string[];
  onBuy: (item: Cosmetic) => void;
};

const SLOTS: Slot[] = ["hat", "beard", "top", "undershirt", "bottoms", "pet"];

// The Shop is for buying only. Wearing things will come with the
// customise scene (parked for now). Items with no art for the new angler
// yet aren't sold.
function Shop({ gold, owned, onBuy }: ShopProps) {
  const [slot, setSlot] = useState<Slot>("hat");

  const items = COSMETICS.filter((item) => item.slot === slot && hasLook(item));

  // Left page: what the shop is and the item types. Right page: the items.
  return (
    <JournalSpread
      left={
        <div className="shop">
          <h2>Shop</h2>
          <p className="muted">Bought items can be worn once customising is added.</p>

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
        </div>
      }
      right={
        <ul className="shop-items">
          {items.map((item) => (
            <li key={item.id} className="panel shop-item">
              <span className="shop-item-name">{item.name}</span>
              {isOwned(item, owned) ? (
                <span className="shop-item-state">Owned</span>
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
          ))}
        </ul>
      }
    />
  );
}

export default Shop;
