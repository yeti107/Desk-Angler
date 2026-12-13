# Fish Shop: Entrance and Shopkeeper (Implementation Brief for Claude Code)

This covers the trip from the journal into the fish shop and the shopkeeper's idle and talking animation. The Sell Fish menu and the rare-fish warning are a separate step, and their art comes later. This brief only defines where they plug in.

The reference timing is in `shop_entrance_preview.mp4`. The dialogue box and text in that video are **placeholders**: the app draws its own box and its own font.

## Pixel scale
- Every scene is **200×150 native**, shipped at **4×** (800×600, which fills the window). The `native/` folders hold 1× copies.
- Use `image-rendering: pixelated`. Move layers in whole native pixels, which is 4 px at 4×.
- All layers are full-canvas PNGs with the same size and origin, so stack them at (0, 0). Nothing needs positioning except the breathing offset and the zoom.

## Files
```
shop_background.png        walls, window, lantern, shelves (+ counter, harmlessly, behind him)
shopkeeper.png             the old man, base pose: eyes open, mouth closed
shop_counter.png           the counter, as a FRONT layer (hides the bottom of the shopkeeper)
shop_props.png             scale, weights, coin dish, bell (sit on the counter)
frames/keeper_eyes_half.png    blink overlays: only the changed pixels, full canvas
frames/keeper_eyes_closed.png
frames/keeper_mouth_1.png      talking overlays
frames/keeper_mouth_2.png
ambient/lantern_light_0..7.png   warm flicker overlay (alpha baked in)
ambient/lantern_flame_0..2.png   the flame inside the lantern glass
ambient/window_rain_0..3.png     drops running down the window
door/door_exterior.png           shack front: weatherboards, dripping eave, door frame, front window (warm, shutters,
                                 jars + dried fish inside), carved fish sign, wall lantern, floats + oar, crates,
                                 lobster pot, barrel, porch
door/door_inside_glimpse.png     the real shop scene, scaled down, seen through the doorway (behind the door leaf)
door/rain_0..3.png               rain falling in front of the shack (loop)
door/door_spill_0..5.png         warm light thrown onto the porch as the door opens
door/door_leaf_0..5.png          the door leaf swinging inward (0 = closed, 5 = open)
door/door_layout.json            doorway rect and zoom focus (native px)
```

## Layer order
**Door scene:** `door_exterior` → `door_inside_glimpse` → `door_spill_i` → `door_leaf_i` → `rain_i` (step 15×/s, loop)

**Shop scene:** `shop_background` → `lantern_light_i` → `lantern_flame_i` → `window_rain_i` → **shopkeeper group** (`shopkeeper` + any `keeper_eyes_*` + any `keeper_mouth_*`, all moved together by the breathing offset) → `shop_counter` → `shop_props` → your dialogue UI.

The shopkeeper's body continues 4 native px below the counter's top edge. That's why the counter has to be a front layer: it lets him breathe without a gap opening up.

## Entrance sequence (30 fps reference)
| step | duration | what happens |
|---|---|---|
| 1. Leave the journal | 0.5 s | fade the journal to black |
| 2. Hold black | 0.2 s | |
| 3. Door fades in | 0.6 s | door scene with the leaf and spill at frame 0, fading in from black; then hold 0.5 s |
| 4. Door opens | about 0.85 s | leaf and spill frames 0→5, held for 3, 3, 4, 4, 5 and 6 frames (it slows as it swings wide); then hold 0.25 s |
| 5. Step inside | 0.8 s | zoom toward the doorway centre, native (64, 70), from 1× to 3.6× with ease-in cubic, while a warm overlay `#F0B060` fades from 0 to 1 slightly ahead of the zoom |
| 6. Into the shop | 0.6 s | the shop scene appears under the warm overlay, which fades 1→0 |

**Zoom:** use CSS `transform: scale()` with `transform-origin` at the doorway centre (256 px, 280 px at 4×) and keep `image-rendering: pixelated`. In-between scales are only on screen during fast motion under the wash, so they don't need to be whole numbers.

**Skipping:** let a click skip straight to step 6. Under `prefers-reduced-motion`, replace steps 3–5 with a 0.4 s crossfade.

## Shopkeeper animation
**Breathing:** offset the whole shopkeeper group by **−1 native px** (−4 px at 4×) for half of a **3.2 s** cycle: 1.6 s down, 1.6 s up. Snap between the two positions; don't tween. It's subtle on purpose.

**Blinking:**
- Every **2.5–6 s**, chosen at random, play `eyes_half` for 2 frames, `eyes_closed` for 3 frames, then `eyes_half` for 2 frames (at 30 fps).
- About 1 blink in 6 is a double blink.
- While he's talking, blink in the pauses between lines, not mid-word.

**Talking**, synced to a typewriter text reveal of about 15 characters per second:
- For each revealed character that's a letter or digit, advance the mouth cycle `1, 2, 1, closed` by one step every 2 frames.
- On a space or punctuation (`. , ! ?`), show the closed mouth (no overlay).
- When the line finishes, close the mouth. If the player clicks to finish the line early, show the whole line and close the mouth.

**Optional laugh:** for a chuckle line, combine `eyes_closed` and `mouth_2` for about 0.4 s, then return to idle.

**Ambient loops:**
| element | frames | timing |
|---|---|---|
| `lantern_light_0..7` | 8 | step every 4 frames at 30 fps (7.5 per second), looping. For a less regular flicker, choose the next frame at random, weighted toward its neighbours. |
| `lantern_flame_0..2` | 3 | step 10 times per second, at random |
| `window_rain_0..3` | 4 | step 6 times per second, looping |

Under `prefers-reduced-motion`, switch off breathing, flicker and rain. Keep blinking and talking.

## Where the UI goes (native px; multiply by 4 for screen)
- **Dialogue box:** the dark counter front, **x 4–196, y 104–147**. In the preview that's screen px 24–776 × 432–580. It sits on top of `shop_counter` and `shop_props`.
- **Speech bubble** (if you prefer one to the box): the upper-left wall, **x 6–95, y 36–82**, with its tail pointing right toward his mouth at about native (124, 57).
- **Choices** after the greeting: **Sell fish** and **Leave**, inside the dialogue box.
  - **Sell fish** opens the sell menu over the counter front. The shopkeeper keeps idling and blinking behind it.
  - **Leave** plays the entrance in reverse (warm wash in, a quick cut to black, then back to the journal), or just fades to black.

## Suggested structure
```tsx
<ShopEntrance onDone={() => setScene('shop')} />   // door: fade, swing, zoom + warm wash
<ShopScene>
  <Layer src="shop_background" />
  <Ambient />                                       // lantern light/flame + window rain loops
  <Shopkeeper talking={isTyping} char={currentChar} />   // breathing offset, blink scheduler, mouth cycle
  <Layer src="shop_counter" /><Layer src="shop_props" />
  <DialogueBox lines={greetingLines} choices={['Sell fish', 'Leave']} />
  {menuOpen && <SellMenu />}                        // next step: inventory, + / – buttons, rare+ warning
</ShopScene>
```
Keep the shopkeeper's lines in a data file so they can be changed without touching the component. For example: greetings picked at random, a few lines that react to rare catches, and goodbye lines.

## Regenerating art
`_source/` has the Python that draws everything. Run it from the project root:
- `background.py` draws the shop background and props.
- `keeper.py` draws the shopkeeper. The env vars `EYES=open|half|closed` and `MOUTH=0|1|2` produce the variants, and the overlays are the pixel differences from the base.
- `door.py` draws the door scene. Run it after the shop layers: it builds the doorway glimpse from them.
- `preview.py` renders the video.
