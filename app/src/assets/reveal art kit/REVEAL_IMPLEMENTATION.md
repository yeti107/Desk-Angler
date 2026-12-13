# Card Reveal: Implementation Brief (for Claude Code)

The post-session reveal in Desk Angler. Every visual is a separate PNG and all motion is done in code (CSS transforms and keyframes, or a small requestAnimationFrame loop). You don't need any baked animation videos.

## Pixel scale (two densities, both whole-number)
- **Table**: 200×150 native shown at **4×**, which is 800×600 (`table_backdrop_200x150.png` is already 4×).
- **Cards and everything that sits on a card** (backs, flip frames, glows, flash, sparkles, dust, rays): 100×140 native shown at **2×**, which is 200×280 on screen. That's about half the window height, like Hearthstone. Those PNGs are shipped at 2×, and `native/` has the 1× copies.
- **Shockwave** is a full-screen effect, so it ships at 4×.
- While a card flips it pops up to **3×** (300×420) so the art can be read, then slams back down to 2×. The in-between sizes (2.25, 2.5, 2.75) only appear for one frame each during motion. If you'd rather keep every frame pixel-perfect, skip the pop and flip at 2×.
- Render with `image-rendering: pixelated`. Snap card positions to multiples of 2 px.
- Pile centre on screen: (400, 300).

## Layers (back to front)
1. Table backdrop.
2. Pile cards (card back, rotated), each with a hard drop-shadow: `filter: drop-shadow(4px 6px 0 rgba(5,3,4,.45))`.
3. Rays behind the active card (scaled with the card).
4. Glow around the active card. It's hollow and centred on the card, at the same scale.
5. The active card: the back, a flip frame, or the front built from the card template layers. Its shadow grows and fades as it lifts.
6. `card_flash` over the card at the reveal moment.
7. Particles (sparkles at 2×, dust at the card corners) and the full-screen shockwave.

## Messy pile
Cards under the top card get a random but seeded offset and angle, so the same session always looks the same. The top card sits straight and centred so it reads as "click me".
```ts
// per under-card i (screen px, relative to pile centre)
poke = i % 3 === 0 || rand() < 0.3            // every 3rd card, plus a few random ones, get knocked out
if (poke) { a = rand()*2π; d = 46..84;  dx = cos(a)*d*1.2; dy = sin(a)*d*0.75; angle = ±(12..30)° }
else      { dx = ±22; dy = ±16; angle = ±(3..11)° }
snap dx, dy to 2 px
```
- Rotate with CSS `transform: rotate()` on the pixelated image. Pre-rotated backs (`back_tilt_{m20…p20}`) are included if you want them perfectly crisp.
- Even 2 cards show one knocked out underneath. At 8 or more you get a proper messy heap.
- Cap the visible under-cards at about 10. Past that the heap already reads as "a lot".
- When a revealed card lands it stays on top, straight. The next card to reveal is the face-down card directly under it, so pull it to the top after the previous reveal is dismissed (or slide the revealed card off to the side).

## Deal-in (session end)
- Cards fly in from off-screen top-right, centre about (940, −220), one every **4 frames at 15 fps** (about 270 ms).
- Each flight takes **9 frames (about 600 ms)** with ease-out cubic and a 50 px upward arc.
- Each card starts rotated an extra +38° and settles to its pile angle as it lands.
- In flight its shadow is offset further and lighter.
- The first card dealt ends up at the bottom.
- *Alternative ("dumped by the angler"): drop all the cards in quick succession (1–2 frames apart) straight down from above, then one dust puff and a 2 px shake.*

## Hover (top card only)
- Lift 4 px over about 120 ms and push the shadow out.
- `glow_hover` pulses its opacity between 0.3 and 1.0 on a 700 ms sine.
- Use the `cursor: pointer` cursor.

## Flip (all rarities)
1. **Lift and pop**: 4 frames, rising 40 px and growing from 2× to 3×.
2. **Turn away**: `flip_back_0 … flip_back_4`, then `flip_edge`.
3. **Turn in**: the card face at widths 16, 38, 62, 84, 100, centred, darkened by 55, 40, 26, 12 and 0%.
   - Make these at runtime from the front with `transform: scaleX()` and `filter: brightness()`, so every fish card works with no extra art.
   - Or pre-render them with a canvas (`drawImage` with nearest-neighbour smoothing off).
4. **Hold** for 5 frames at 3× so the card can be read, then **slam**: shrink back to 2× and drop onto the pile in 2–3 frames, then impact effects.

At 15 fps the flip itself takes about 0.75 s. On top tiers, frames 3–4 hold for 2 frames each, which makes the turn feel heavier.

## Tier table
| tier | tremble before flip | rays | glow | flash frames | shake (screen px, decays over 6 frames) | sparkles | shockwave | dust |
|---|---|---|---|---|---|---|---|---|
| common / uncommon | none | none | none | 0 | 0 | 0 | none | bottom corners |
| rare | none | none | `glow_rare` (silver-blue) | 0 | 2 | 8 blue and white | none | bottom corners |
| epic | none | none | `glow_epic` (pink) | 1 | 4 | 18 pink and white | none | all 4 corners |
| legendary | 4 frames, ±2 px | `rays_gold` | `glow_legendary` | 2 | 8 | 28 gold and white | 1 ring | all 4 corners |
| shiny (any) | +2 frames | `rays_rainbow` | `glow_shiny` | +1 | +2 | rainbow mixed in | as tier | as tier |
| **shiny legendary** | 6 frames | `rays_rainbow` with `rays_gold` at 0.7 opacity on top | `glow_shiny` with `glow_legendary` at 0.6 opacity on top | 3 | 10 | 42 burst, plus 4 more every 4 frames for about 1.2 s | **2 rings** (3 frames apart) | all 4 corners |

During the anticipation stage, the glow and rays bloom from 0 to full. After the slam, the rays fade over about 1 s while the glow keeps pulsing (0.75 ± 0.25) until the next card is clicked.

**Shake** means translating the whole scene container, not just the card. The amplitude decays to 0 over 6 frames: x alternates sign every frame and y every 2 frames.

## Sprite sheets (frames are equal-width, left to right)
| sheet | frame size (native) | frames | use |
|---|---|---|---|
| `sparkle_{white,blue,pink,gold,rainbow}` | 7×7 | 6 | twinkle; spawn on the card edges, move outward at 1.2–3.6 screen px/frame with 0.94 drag, life 10–18 frames |
| `dust_puff` | 24×16 | 6 | place at the card's bottom-left corner; mirror for bottom-right; flip vertically for the top corners |
| `shockwave` | 200×150 | 6 | full-screen overlay, centred on the card |
| `rays_{gold,rainbow}` | 160×160 | 6 | loop them; centre on the card's centre; or rotate one frame slowly with CSS instead |

## Card fronts
Build fronts exactly as in `CARD_TEMPLATE_IMPLEMENTATION.md`: art, then frame, banner and box for the rarity (plus the `_shiny` set). Full-art cards use the full-art template. For the active shiny card, the existing `ShinyFrame` shimmer can keep running after it lands.

## Suggested component shape
```tsx
<RevealTable cards={sessionCatch}>          // table + pile + deal-in
  <PileCard  index={i} tilt dx dy />        // static backs
  <ActiveCard card onReveal={next} />       // hover → flip → tier FX → settle
  <FxLayer   />                             // sparkles / dust / shockwave (canvas or absolutely-positioned divs)
</RevealTable>
```
Keep the tier config as data (the table above), so tuning feel doesn't touch component logic. Respect `prefers-reduced-motion`: skip shake, rays and the shockwave, and keep the glow and flip.

## Files
- `table_backdrop_200x150.png`
- `card_back.png`, `back_tilt_{m20,m16,m12,m8,m5,m2,p2,p5,p8,p12,p16,p20}.png`
- `flip_back_0..4.png`, `flip_edge.png`, `card_flash.png`
- `shadow_{rest,hover,lifted}.png` (optional; the CSS drop-shadow above is simpler for rotated cards)
- `glow_{hover,rare,epic,legendary,shiny}.png`
- `sheets/sparkle_*.png`, `sheets/dust_puff.png`, `sheets/shockwave.png`, `sheets/rays_{gold,rainbow}.png` (each also has a `_native` version)
- `native/`: 1× copies of every single sprite
- `../previews/*.gif`: reference animations at real window size (800×600), rendered from these exact sprites

---

# Additions: glint, haul row, NEW seal, reveal-all, ambience

The full flow is shown in `previews/8_full_session.mp4`. Pixel positions are in `extras_layout.json`.

**Layout change:** the pile centre moves to **(300, 300)** so the haul row has room on the right.

## 1. Rarity glint on hover
- `sheets/glint_{rare,epic,legendary,shiny}`: 12 frames, each 104×144 native, placed at card −2, −2 at card scale.
- A spark of light runs once clockwise around the face-down card's edge and fades out.
- Play it once, about 0.2 s after the hover starts, then stop. If the cursor leaves and comes back, play it again.
- Default: epic, legendary and any shiny get the glint. A `glint_rare` sheet exists if you want rares to hint too.
- Make this a setting, `hintRarity: 'off' | 'epic+' | 'rare+'`, because some players prefer no spoilers.

## 2. Haul row and summary
**After each reveal:**
- The card settles on the pile for about 0.5 s (about 1 s for legendary and up).
- Then it glides to the haul row in 6 frames: shrinking from 2× to 1× in 0.25 steps, with a 24 px upward arc, and rotating to its slot angle.
- The next face-down card shuffles to the centre and straightens over 4 frames.

**Haul slots (screen px, 1× cards):**
```ts
sp = Math.min(34, 210 / Math.max(1, total - 1))
x  = 540 + i * sp
y  = 300 + jitterY[i % 8]      // [-6,4,-2,6,0,-5,3,-3]
angle = jitterA[i % 8]         // [-4,3,-2,5,-5,4,-1,2]°
```
Spacing is worked out from the session total, so slots never move while cards are still arriving.

**Summary (after the last card):**
- The haul gathers into a fan centred at (400, 250) over 10 frames: `sp = min(62, 520/(n-1))`, `y += (i-mid)² × 2.5`, `angle = (i-mid) × 4.5°`.
- `summary_plaque` (176×26 native, shown at 2×) fades in centred at (400, 520).
- Draw pips `pip_{common,uncommon,rare,epic,legendary,shiny,new}` at the plaque's `pip_slots_native`, with the app's own text for the counts just to the right of each pip.
- Clicking a fanned card opens its detail or full-card view. A click anywhere else (or a timeout) continues to the journal.

## 3. NEW seal
- `seal_new` is 24×24 native, at card scale.
- Its centre sits at card-native (88, 9), overlapping the top-right corner of the frame.
- **Full reveal:** two frames after the face lands (while the card is still popped up at 3×), stamp the seal over 5 frames at scale ×2.2, 1.6, 1.0, 0.9, 1.0 relative to card scale. On the 1.0 frame, shake 4 px and burst a few wax flecks (3×3 oxblood pixels, short ballistic fall).
- **Quick reveal:** a 3-frame stamp at ×1.8, 1.2, 1.0.
- The seal stays on the card in the haul and the summary. Composite it into the front, or keep it as a child element.

## 4. Reveal-all
- `button_reveal_all_{normal,hover,pressed}` is 34×22 native at 2×, centred at (60, 552) bottom-left. The pressed state shifts down 1 px.
- Show it once the deal-in finishes, and hide it when the pile is empty.
- **Ripple logic:**
```ts
while (pile.length) {
  const top = pile[0]
  if (rank(top) >= RARE || top.shiny) {
    await quickRevealsInFlight()        // let the ripple ahead of it finish
    await fullReveal(top)               // full tier animation, unchanged
  } else {
    startQuickReveal(top)               // no pop: lift 2 frames, 7-frame flip at 2x, (seal), glide to haul
    await wait(3 frames); await leftPile(top)
  }
}
```
- A quick reveal flips the card where it lies in the messy pile, at its offset, without straightening first.
- A run of commons goes by in about 0.6 s each, overlapping. Anything rare or better stops the ripple and gets its full show.

## 5. Ambience
- `lantern_light_0..7` (200×150 native, shipped at 4×): warm light-pool overlays. They're banded and dithered, so they stay pixel art.
  - Draw them over the table, under the cards, at normal blend and full opacity (the alpha is baked in).
  - Step every 2 frames at 15 fps in the order 0→7 and loop. For a less regular flicker, pick a random next frame each step, weighted toward neighbours.
- `sheets/dust_motes`: 9 frames of 3×3 native, shown at 4×. That's 3 shapes (dot, pair, plus) × 3 brightness levels, in that order.
  - Keep about 14 motes alive in the lantern's area: x 520–800, y 280–600.
  - Each drifts up 0.15–0.4 px per frame with a gentle sideways sine, and wraps back to the bottom.
  - Use the brighter frame within 160 px of the lantern (776, 600) and the dim one out to 300 px. Don't draw them beyond that.
- Turn both off under `prefers-reduced-motion`. The table art already has the light baked in, so nothing looks missing.

## New files
- `sheets/glint_{rare,epic,legendary,shiny}(.png|_native.png)`
- `seal_new.png`
- `pip_{common,uncommon,rare,epic,legendary,shiny,new}.png`, `summary_plaque.png`
- `button_reveal_all_{normal,hover,pressed}.png`
- `lantern_light_0..7.png`, `sheets/dust_motes(.png|_native.png)`
- `extras_layout.json`
