import { useEffect, useState } from "react";
import {
  COSMETICS,
  type Cosmetic,
  type Equipped,
  type Slot,
  equippedItem,
  fishermanColours,
  isOwned,
  loadEquipped,
  loadOwnedCosmetics,
} from "../game/cosmetics";
import { onCosmetics, requestEquip } from "../customiseBridge";
import CabinScene from "./CabinScene";
import { drawGrid } from "./pixelArt";
// The shared theme. The main window gets it through App.tsx, but this
// window doesn't load App.
import "../App.css";
import "./Customise.css";

const SLOTS: Slot[] = ["hat", "beard", "coat", "pet"];

const SLOT_LABELS: Record<Slot, string> = {
  hat: "Hat",
  beard: "Beard",
  coat: "Coat",
  pet: "Pet",
};

// The pet parts that make up its resting pose (the rest are animation frames).
const ICON_PARTS = ["ears", "tail-a"];

// A small picture of one item on its own, for the slot boxes and lists.
// Uses the front view where there is one.
function ItemIcon({ item }: { item: Cosmetic | undefined }) {
  if (item === undefined) {
    return <span className="item-icon empty" aria-hidden="true" />;
  }
  const layer = item.front ?? item.layer;
  const width = Math.max(...layer.rows.map((row) => row.length));
  const height = layer.rows.length;
  const colours = fishermanColours([item]);
  return (
    <svg
      className="item-icon"
      viewBox={`-1 -1 ${width + 2} ${height + 2}`}
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      {drawGrid(layer.rows, colours, 0, 0)}
      {/* A still pet: just its resting pose, no animation frames */}
      {item.layer.parts
        ?.filter((part) => ICON_PARTS.includes(part.name))
        .map((part) => (
          <g key={part.name}>{drawGrid(part.rows, colours, 0, 0)}</g>
        ))}
    </svg>
  );
}

// The Customise window: the fisherman in his cabin on the left, and a box
// per slot on the right. Click a box to list what you own for that slot,
// then click an item to wear it.
//
// The main window owns the saved outfit (see customiseBridge.ts). This
// window starts from what's saved, asks the main window to equip things,
// and follows along when it says something changed.
function Customise() {
  const [owned, setOwned] = useState<string[]>(loadOwnedCosmetics);
  const [equipped, setEquipped] = useState<Equipped>(loadEquipped);
  const [openSlot, setOpenSlot] = useState<Slot | null>(null);

  useEffect(
    () =>
      onCosmetics((state) => {
        setOwned(state.owned);
        setEquipped(state.equipped);
      }),
    [],
  );

  function equip(slot: Slot, id: string | undefined) {
    // Show it straight away; the main window confirms a moment later.
    setEquipped((previous) => ({ ...previous, [slot]: id }));
    requestEquip({ slot, id });
  }

  function toggleSlot(slot: Slot) {
    setOpenSlot((current) => (current === slot ? null : slot));
  }

  return (
    <div className="app customise">
      <div className="customise-stage">
        <CabinScene equipped={equipped} />
      </div>

      <div className="customise-side">
        <h1>Customise</h1>

        <ul className="customise-slots">
          {SLOTS.map((slot) => {
            const worn = equippedItem(equipped, slot);
            const isOpen = openSlot === slot;
            const choices = COSMETICS.filter(
              (item) => item.slot === slot && isOwned(item, owned),
            );

            return (
              <li key={slot} className={isOpen ? "customise-slot open" : "customise-slot"}>
                <button
                  className="slot-box"
                  aria-expanded={isOpen}
                  onClick={() => toggleSlot(slot)}
                >
                  <ItemIcon item={worn} />
                  <span className="slot-text">
                    <span className="slot-label">{SLOT_LABELS[slot]}</span>
                    <span className="slot-item">{worn?.name ?? "None"}</span>
                  </span>
                  <span className="slot-arrow" aria-hidden="true">
                    {isOpen ? "▴" : "▾"}
                  </span>
                </button>

                {isOpen && (
                  <ul className="slot-options">
                    {/* The pet slot is the only one that can be empty. */}
                    {slot === "pet" && (
                      <li>
                        <button
                          className={worn === undefined ? "slot-option worn" : "slot-option"}
                          aria-pressed={worn === undefined}
                          onClick={() => equip("pet", undefined)}
                        >
                          <ItemIcon item={undefined} />
                          No pet
                        </button>
                      </li>
                    )}

                    {choices.map((item) => {
                      const isWorn = worn?.id === item.id;
                      return (
                        <li key={item.id}>
                          <button
                            className={isWorn ? "slot-option worn" : "slot-option"}
                            aria-pressed={isWorn}
                            onClick={() => equip(slot, item.id)}
                          >
                            <ItemIcon item={item} />
                            {item.name}
                          </button>
                        </li>
                      );
                    })}

                    {slot === "pet" && choices.length === 0 && (
                      <li className="muted slot-hint">Pets can be bought in the Shop.</li>
                    )}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>

        <p className="muted customise-hint">More outfits are in the Shop.</p>
      </div>
    </div>
  );
}

export default Customise;
