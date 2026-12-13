# Sell Menu: Implementation Brief for Claude Code

This is the shopkeeper's ledger, which opens over the shop scene when the player picks **Sell fish**. It uses the same dark wood, brass and parchment as the rest of the shop. All text (titles, names, numbers, button labels) is drawn by the app: none of the art contains lettering.

See `PREVIEW_sell_menu.png` and `PREVIEW_rare_warning.png`. The text in those images is a placeholder.

## Scale
- UI art is drawn at **UI-native** size and shipped at **2×**. The `native/` folder has the 1× copies. This is the same trick the reveal cards use: UI pixels are half the size of the shop scene's pixels, which leaves room for a proper inventory grid.
- Fish thumbnails are the existing collection art (`specimen_fish_<id>.png`, 40×44 native). Draw them at the same 2× as the UI so they match the slots exactly.
- Use `image-rendering: pixelated` and whole-pixel positions.
- Every coordinate below is UI-native px. Multiply by 2 for screen px. `sell_ui_layout.json` holds all of them.

## Where it sits in the shop
- **Panel** `panel_sell` is 376×170 native (752×340 on screen) at screen **(24, 246)**. It covers the counter and his chest, and his face stays visible above it, so he keeps blinking and can react.
- **Purse** `purse_plate` with `purse` on it sits at screen **(28, 212)**, just above the panel's top-left: it's the player's money. Text area: `text_rect`.
- **Opening:** the panel slides up from below the screen (about 220 ms, ease-out, whole-pixel steps) and the purse fades in. **Closing** reverses this.
- The dialogue box from the shop scene hides while the menu is open.

## Panel regions (inside `panel_sell`)
| region | rect (x, y, w, h) | contents |
|---|---|---|
| title plaque | `title_text_rect` | app text: "Sell Fish" |
| inventory grid | `grid_rect` = 10, 16, 220, 144 | 5 columns × 3 visible rows of 44×48 slots, no gap; scrolls vertically |
| scrollbar | `scroll_rect` = 232, 16, 8, 148 | `scroll_track`, plus `scroll_thumb_{normal,hover,dragging}`; stretch the thumb's middle rows (4–21) to set its length |
| detail page | `detail_rect` | the selected fish, price, quantity and Sell |
| close | `btn_close_*` at 357, 2 | sits on the frame's top-right corner |

**Detail page layout** (`panel_sell.detail_layout`):
- `specimen_frame` at 252, 20, with the fish art at +4, +4
- name text at 304, 22; rarity gem at 304, 32 with the rarity word beside it
- `coin` and price-each text at 304, 44; "owned N" at 304, 56
- stepper at 260, 84: `btn_minus` (14), 2 px gap, `qty_plate` (30), 2 px gap, `btn_plus` (14)
- `coin_stack` and total text at 262, 108
- `btn_sell` at 262, 140

## Inventory slot (44×48)
- **States:** `slot_normal`, `slot_hover` (brass edge), `slot_selected` (full brass frame), `slot_empty` (pencil hatching, used to fill the last row).
- **Fish art** at +2, +2 (40×44).
- **Rarity gem** `gem_<rarity>` (7×7) at +35, +2. For shiny fish, also put `mark_shiny` at +2, +2.
- **Count badge** `slot_count_badge` at +24, +36, with text "×N" in `count_text_rect`.
- **Data:** each slot is one species in the player's collection with count > 0. Sort by rarity (rarest last, or let the player pick a sort), then by name. Clicking a slot selects it and resets the quantity to 1.
- **Using cards instead:** if you'd rather show caught cards than species, the slot can show the card art cropped to 40×44.

## Quantity stepper
- `btn_minus_*` and `btn_plus_*`, each in normal, hover, pressed and disabled states.
- Minus is disabled at 1, plus is disabled at the number owned.
- **Holding** a button repeats: start after 400 ms, then step every 80 ms.
- **Shift-click** (or a long hold) jumps to the minimum or maximum.
- The quantity text sits centred in `qty_plate` (`plate_text_rect`).
- The **total** is price × quantity and updates live.

## Sell button and flow
`btn_sell_{normal,hover,pressed,disabled}` is 96×20 with brass edges on dark wood. Pressed shifts the label down 1 px. It's disabled when nothing is selected.

```
click Sell
  ├─ rarity is common or uncommon  →  sell now
  └─ rarity is rare / epic / legendary, OR the fish is shiny  →  open the rare warning
         ├─ "Keep it"      → close the warning, nothing changes
         └─ "Sell anyway"  → sell now
sell now:
  1. coin_burst_sheet plays from the Sell button (10 frames @ 20 fps, origin 24,32 in the frame)
  2. a few coins (coin_spin_sheet, 6 frames) fly up to the purse; the purse number counts up over ~400 ms
  3. slot count drops; at 0 the slot is removed and selection moves to the next fish
  4. the shopkeeper says a short line (reuse his talking frames), e.g. a happy line for big sales or a
     "you sure about that one?" line after a rare
```
Consider a **"don't warn me again for this rarity"** setting. Legendary and shiny should always warn.

## Rare warning modal (`modal_warning`, 208×112)
- A torn notice pinned with two nails, with an oxblood wax seal showing a raised "!" at the top.
- **Position:** centred, at screen **(192, 188)**. A dim layer goes behind it: CSS `rgba(8, 5, 6, 0.6)` over the whole scene.
- `gem_<rarity>` at `gem_pos` (27, 33), with the title text beside it in `title_text_rect`.
- Fish art at `art_pos` (20, 48), with the body text in `body_text_rect` on the ruled lines. Example text: "This is a rare catch. Once sold, it's gone from your collection."
- **Buttons** hang off the bottom edge, overlapping the paper slightly: `btn_plain_*` ("Keep it", the default focus) and `btn_danger_*` ("Sell anyway", oxblood). Their positions are listed in the json.
- If the quantity is more than 1, say so, e.g. "Sell 2 Pike?".
- **Entrance:** the notice drops in 8 px and settles with a 1 px bounce over about 160 ms. The wax seal can pulse once.
- **Keyboard:** Escape means Keep it, and Enter does nothing until a button has focus, so nothing gets sold by accident.

## Other pieces
- `panel_plain_9slice` (64×48, 9 px slices on every side) for any other box, such as a tooltip or a "sold out" note.
- `btn_plain_*` for neutral actions like Back or Sort.
- `coin`, `coin_stack` and `purse` work as inline icons next to any price.

## Keyboard and controller
Arrow keys move around the grid (wrapping by row, and scrolling to keep the selection visible). Left and Right on the detail page adjust the quantity. Enter means Sell and Escape closes the menu. Show the focused element with the hover state.

## Files
```
panel_sell.png, panel_plain_9slice.png
slot_{normal,hover,selected,empty}.png, slot_count_badge.png, gem_{common,uncommon,rare,epic,legendary}.png, mark_shiny.png
detail_specimen_frame.png, coin.png, coin_stack.png, coin_spin_sheet.png (6 × 9x9), coin_burst_sheet.png (10 × 48x40)
purse.png, purse_plate.png, qty_plate.png
btn_minus_*, btn_plus_*  (normal/hover/pressed/disabled)
btn_sell_*, btn_danger_*, btn_plain_*  (normal/hover/pressed/disabled)
btn_close_*  (normal/hover/pressed)
scroll_track.png, scroll_thumb_{normal,hover,dragging}.png
modal_warning.png
sell_ui_layout.json   ← every position/size above
native/               ← 1x copies
```
`_source/sell_ui.py` regenerates the art, and `_source/sell_preview.py` rebuilds the previews.
