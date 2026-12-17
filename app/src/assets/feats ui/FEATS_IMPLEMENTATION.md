# Implement the Feats tab (achievements in the journal)

## Context

Desk Angler is a focus app built with **React + Tauri**. The main menu is an open leather **journal** (800×600) with tabs along the top: Home, Fish, Sell, Feats, Kit and Trade. This task builds the **Feats** tab, the achievements screen. Its layout follows Hearthstone's Feats screen:

- **Left page:** the categories, each with its progress.
- **Right page:** the feats in the selected category, each on its own paper slip.

`PREVIEW_feats.png` shows the target. The text in it is placeholder data.

All art is in `feats_ui.zip`. It's pixel art: render every image with `image-rendering: pixelated`, and only at the sizes given here. Never resize it by fractions. None of the art contains lettering: the app draws all text in its own fonts.

**Fonts** are already in the app (`desk-angler-fonts.css`):
- `var(--font-pixel)`, Desk Angler Pixel. Bold for names and headings.
- `var(--font-hand)`, Desk Angler Hand, for descriptions, counts and notes.

Use font sizes of 20px or 30px only. Other sizes blur.

## Assets

Unzip `feats_ui.zip` into `public/feats/` so the files are served at `/feats/seals/...` and `/feats/pieces/...`.

| File | Size | Use |
|---|---|---|
| `seals/seal_<category>.png` | 52×52 | a category's icon, on its category row and on every feat slip in that category |
| `seals/seal_locked.png` | 52×52 | a secret or locked feat (dashed pencil circle) |
| `seals/seal_big_<category>_<bronze/silver/gold>.png` | 124×148 | optional: a seal with ribbon tails in the tier's metal, for a detail view or a "feat earned" popup |
| `seals/seal_big_locked.png` | 124×148 | the same, locked |
| `seals/chip_<category>.png` | 44×44 | optional: small seal for filters or toasts |
| `seals/pip_<bronze/silver/gold/locked>.png` | 12×12 | optional: tier dots |
| `seals/pencil_box_category_316x72.png` | 316×72 | the selection outline round the selected category row |
| `seals/ticket_section.png`, `seals/ticket_section_hover.png` | 48×48, 9-slice | the tear-off reward ticket on a claimable slip |
| `seals/stamp_done.png` | 36×36 | the red tick stamp on a claimed slip |
| `seals/bar_frame.png` | 32×20, 9-slice | progress bar frame |
| `seals/bar_fill.png` | 4×12, repeat-x | progress bar fill, in progress |
| `seals/bar_fill_done.png` | 4×12, repeat-x | progress bar fill when full (green-gold) |
| `seals/bar_cap.png` | 4×12 | bright leading edge at the end of a partial fill |
| `pieces/paper_slip.png` | 64×64, 9-slice | the paper slip each feat sits on |

`<category>` is one of `catching`, `focus`, `collection`, `trade`, `kit` or `secrets`. The seal colours match the journal's tab colours: green, amber, blue, red, teal and purple.

The coin icon comes from the existing UI kit (`/ui/coin.png`), shown at 20×20.

## Data model

Adapt this to the app's existing store:

```ts
type FeatCategory = "catching" | "focus" | "collection" | "trade" | "kit" | "secrets";

interface FeatDef {
  id: string;
  name: string;            // "Pike Hunter"
  description: string;     // "Catch 10 Pike." (short: one line on the slip)
  category: FeatCategory;
  goal: number;            // 10
  reward: number;          // gold, e.g. 40
  fishId?: string;         // if the feat is about one fish, show that fish's sketch instead of the seal
  secret?: boolean;        // show "???" and seal_locked.png until it's complete
}

interface FeatProgress {
  progress: number;        // 0..goal
  claimed: boolean;
  claimedAt?: string;
}
```

Derived state for each feat:
- `complete`: `progress >= goal`
- `claimable`: `complete && !claimed`
- `claimed`

For a category:
- `done`: the number of its feats that are claimed (or complete, whichever the game prefers)
- `total`: the number of its feats

Count secret feats in the totals, but don't reveal their names.

**Icons need no new art per feat.** Each icon is either the category seal or a fish sketch:

```ts
const featIcon = (f: FeatDef, p: FeatProgress) =>
  f.secret && p.progress < f.goal ? "/feats/seals/seal_locked.png"
  : f.fishId ? fishSketchUrl(f.fishId)          // existing collection art
  : `/feats/seals/seal_${f.category}.png`;
```

## Layout (800×600, the journal's coordinates)

Use the existing journal background and tabs, with the Feats tab active. The gold counter, sound and settings icons stay where they are.

### Left page: categories (box at left 76, top 100, width 304)
- **Header row:** "Feats" in pixel bold, 30px, amber (`#f2c060`) with a 3px dark shadow. On the right, the total ("34 of 120") in the handwritten font, 20px (`#d8cdb4`).
- **Category rows:** below the header, one row per category in this order: Catching, Focus, Collection, Trade, Kit, Secrets. Each row is 60px tall:
  - the seal, 52×52
  - the name, pixel bold 20px, `#f0e2c4`
  - the count ("12 / 30") on the right, handwritten 20px
  - a progress bar under the name and count, filling the rest of the row's width
- **Selected category:** its name turns amber, and `pencil_box_category_316x72.png` is drawn round the row, absolutely positioned 6px left of and 4px above the row and shown at its exact size. **Do not stretch it**, or the hand-drawn wobble is lost. Give the row a 4px top and bottom margin so the outline doesn't touch its neighbours.
- **Interaction:** clicking a row selects it. Up/Down arrows move the selection, and Enter or click shows that category on the right page.

### Right page: feats in the selected category (box at left 416, top 100, width 308, height 452)
- **Header row:** the category name, pixel bold 30px amber, with its count on the right in the handwritten font.
- **The list:** below the header, a vertical stack of feat slips with 6px gaps. It **scrolls** inside the box (`overflow-y: auto`). Hide the scrollbar or style it thinly in the journal's brown.
- **Sort order:**
  1. claimable
  2. in progress, highest percentage first
  3. not started
  4. claimed (at the bottom)

### The feat slip
- **The slip:** `paper_slip.png` as a 9-slice: `border: 16px solid transparent; border-image: url(paper_slip.png) 16 fill / 16px stretch;`. Give it `position: relative`. All text on it is dark ink (`#2a1e16`).
- **Inside**, a row:
  - **The icon:** 52px wide, centred vertically.
  - **The text column**, filling the rest:
    - Line 1: the name (pixel bold 20px). On the right, the reward: the coin, 20px, then the amount (pixel bold).
    - Line 2: the description, in the handwritten font, on one line. Shorten long text with an ellipsis.
    - Line 3: the progress bar (flex 1) followed by the count ("7 / 10"), handwritten.

| State | Changes from the base slip |
|---|---|
| **In progress** | the base slip as described above |
| **Claimable** | The right end of the slip becomes the **reward ticket** (see below). Remove the reward from line 1. Replace line 3 with a handwritten "complete!" in olive ink (`#6a6a2e`). Give the text column `margin-right: 88px` so nothing runs under the ticket. The description may wrap to two lines on this slip only |
| **Claimed** | The slip at `opacity: 0.8`. `stamp_done.png` (28×28) replaces the reward on line 1. The progress bar is full, using the done fill |
| **Secret, not complete** | The name shows "???" and the description shows "Keep fishing...". The icon is `seal_locked.png`. No reward is shown |

### The reward ticket (claimable slips)
- It's a `<button>` absolutely positioned inside the slip at `right: 0; top: 0; bottom: 0; width: 92px`, so it always matches the slip's height and never hangs over its edges.
- **Art:** `border-style: solid; border-color: transparent; border-width: 12px 12px 12px 16px; border-image: url(ticket_section.png) 12 12 12 16 fill / 12px 12px 12px 16px stretch;`. The perforated line is on its left edge.
- **Content**, centred in a column:
  - "claim" in the handwritten font, 20px
  - the coin (20px) followed by the amount, in pixel bold 20px
  - text colour `#f6e6c8`
- **Hover:** swap to `ticket_section_hover.png`.
- `aria-label="Claim {reward} gold"`. Keyboard: the button is focusable, and Enter or Space claims.

### Progress bars (on category rows and slips)
- **Frame:** `height: 20px; box-sizing: border-box; border: 8px solid transparent; border-image: url(bar_frame.png) 8 fill / 8px stretch;`.
- **Fill:** a child 12px tall, pulled up 4px into the frame's groove, with `width: <percent>%` and `background: url(bar_fill.png) repeat-x 0 0 / 4px 12px`.
  - At 100%, use `bar_fill_done.png` instead.
  - For a partial fill, put `bar_cap.png` (4×12) at its right end. Leave it off at 0% and 100%.

## Claiming a reward

1. Click the ticket.
2. The ticket **tears off** along the perforation. It shifts 4px right, then drops and fades out over about 250ms. Play a short paper-tear sound if the app has sound.
3. **Coins fly** from the ticket to the gold counter, reusing the sell menu's `coin_spin_sheet` (6 frames). The gold counter counts up over about 400ms.
4. The slip turns **claimed**: it fades to 0.8 and `stamp_done.png` thumps onto line 1, scaling from 1.4 to 1 over 120ms with steps().
5. The slip moves to its new place at the bottom of the sorted list on the next render. A short slide is fine, but don't reorder mid-animation.
6. Update the category counts and the total.

With reduced motion on, skip the tear and the flying coins. Swap the slip straight to claimed and update the numbers.

Claiming must be safe to repeat: guard against double clicks so a reward is never paid twice.

## Checklist
- [ ] The journal background, tabs, gold counter and icons are unchanged, and the Feats tab shows as active.
- [ ] Six category rows with their seals, counts and pixel progress bars. The selected one has the pencil outline at its exact size, unstretched, and an amber name.
- [ ] Clicking a category, or using the arrow keys, switches the right page's list.
- [ ] Slips are sorted claimable first and claimed last, and the list scrolls inside the page without overlapping the bottom of the book.
- [ ] Icons come from the category seal, or the fish sketch when `fishId` is set. Secret feats show "???" until they're complete.
- [ ] A claimable slip shows the ticket inside its edges, nothing on it is cut off or hidden under the ticket, and it reads "complete!" instead of a bar.
- [ ] Claiming tears the ticket off, flies coins to the counter, stamps the slip, updates the counts and pays out only once.
- [ ] All art is crisp: pixelated rendering, no fractional scaling, and fonts only at 20px or 30px.
