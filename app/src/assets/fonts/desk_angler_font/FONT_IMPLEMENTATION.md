# Desk Angler Pixel: font implementation

## Why some text was hard to read
Pixelify Sans looks like pixels but isn't built on a pixel grid. Its points sit at odd positions, so at the small sizes the app uses (about 12–16px) the browser has to smear each "pixel" across two screen pixels. That's where the soft grey, fuzzy text came from, especially in bold and in light text on dark panels. The system body font next to it made the mismatch worse.

**Desk Angler Pixel** keeps the same chunky, friendly feel, but every glyph sits on an exact grid. At the sizes below, each font pixel lands on whole screen pixels, so the text stays as sharp as the art.

## What's in the folder
```
desk-angler-fonts.css                     @font-face, CSS variables, size tokens, ready-made classes
fonts/DeskAnglerPixel-Regular.woff2|ttf   7px capitals, 5px lowercase, 2px descenders
fonts/DeskAnglerPixel-Bold.woff2|ttf      same grid, heavier strokes (1px wider per glyph)
fonts/DeskAnglerPixelSmall-Regular.woff2|ttf   5px capitals, fits a 7px band (card names, tight labels)
fonts/DeskAnglerHand-Regular.woff2|ttf    handwritten: slanted, looped l/g/y/j, flicks, crossed 7 (journal notes)
preview/screen_text_before_after.png
preview/cards_before_after.png
preview/handwritten_sample.png
```
Both formats are included. The app needs only the .woff2 files; the .ttf files are for design tools.

## Setup
1. Copy the folder to `src/assets/fonts/desk_angler_font/`, or anywhere your bundler serves from.
2. Import `desk-angler-fonts.css` once, for example in `main.tsx`.
3. It overrides `--font-pixel` and `--font-body`, so every place that already uses those variables switches over. Keep Pixelify Sans installed for now: it's the fallback for any character the new font doesn't have.
4. Change every font-size in the app to the size tokens below. **This step matters most.**

## The one rule: whole-multiple sizes only
1 font pixel = font-size ÷ 10. Use only these sizes:

| Token | Size | Use for |
|---|---|---|
| `--fs-2x` | 20px | body text, buttons, tabs, the gold counter, shop dialogue, Collection labels |
| `--fs-3x` | 30px | headings, panel titles, journal tab headers |
| `--fs-4x` | 40px | big titles (title screen, "New Catch!") |
| `--fs-1x` | 10px | avoid: only for something tiny like a version number |

Sizes such as 14px, 16px, 18px or 1.2em will look soft again. The same applies to anything that moves text: `letter-spacing`, `text-shadow` offsets, padding around text and `transform: scale()` should all be whole font pixels (2px steps at 2×, 3px at 3×).

**Line heights:** use 12 or 14 font pixels, which keeps the baseline on a whole pixel. At 2× that's 24px or 28px; at 3× it's 36px or 42px. The tokens `--lh-*` already have these values.

## Which style where
- **Bold:** headings, button labels, the gold counter, fish names in lists.
- **Regular:** paragraphs, shop dialogue, descriptions, stats. This replaces the system body font too, so the whole app reads as one family. If you'd rather keep a normal font for very long text (settings or help pages), set `--font-body` back to the system stack; nothing else changes.
- **Hand** (`--font-hand`, `.t-hand`, `.t-hand-lg`): anything that should feel written by the angler. Good uses:
  - journal entries and catch notes ("Caught a Pike at Blackwater, 6:14am")
  - the date and place on a specimen page
  - margin scribbles in the Collection
  - the shopkeeper's price tags
  - "new!" marks
  - sticky-note tips

  Use it on parchment or paper colours, in dark ink (`#3a2a1c`), blue-black (`#2a3a5a`) or red-brown (`#8a2a1a`). Avoid it for buttons, numbers people need to read quickly (the gold counter, sell prices in the ledger) and long paragraphs. Its sizes follow the same rule: 20px or 30px, with line heights of 28px or 42px. There is no bold; for emphasis, switch the ink colour or underline with a 2px border.
- **Small:** only where space is tight. Its 5px capitals are less readable than Regular, so use Regular wherever it fits.

## Cards (matches the card template's layout.json)
The card renders at a whole-number `scale` S (default 4).

- **Name band** (x 14, y 73 standard / y 90 full-art, w 72, h 7). Use **Small**, `font-size: 10*S px`, `line-height: 7*S px`, `padding-top: 1*S px` with `box-sizing: border-box`, centred. Then one font pixel = one card pixel, matching the art exactly. "White Cloud Minnow" and "Will-o'-Wisp Eel" both fit in 72px. Text shadow: `0 S px 0`.
- **Flavour text** (the parchment or smoked-glass box). Use **Regular** at half the card scale: `font-size: 5*S px`, `line-height: 5.5*S px` (22px at S=4), `padding-top: S/2 px`. Each font pixel is then 2 screen pixels at S=4: still sharp, and fine enough for 3–4 lines. This needs an **even** S (2, 4, 6). At S=3, use `font-size: 10px` (1×) for flavour text, or keep cards at even scales.
- Don't "reduce the font size one step" to fit a long name any more. If a name still overflows the 72px band, let it ellipsize, or keep the names short.

## Numbers
All digits are exactly the same width, so the gold counter and stepper values won't wobble as they change. Zero has a centre dot so it never looks like O. The shapes of 1, l and I are all different.

## Characters included
- **Regular and Bold:**
  - A–Z, a–z, 0–9
  - `. , : ; ! ? ' " ` - _ + = / \ | ( ) [ ] { } < > % & # @ $ * ^ ~`
  - `° £ € × ÷ • · … – — ‘ ’ “ ” © ♥ ★ ← → ↑ ↓`
  - accented letters: é è ê ë á à â ä å ã ó ò ô ö õ ú ù û ü ñ í ï ç ß ø É Ö Ü Ä Å
- **Small:** A–Z, a–z, 0–9, common punctuation, `× · • … – — ‘ ’ “ ” ° £ ♥ ★`, and é è ê ë á à ä ó ö ú ü ñ ç.

- **Hand:** A–Z, a–z, 0–9, all the punctuation and symbols from Regular (slanted to match), and é è ê ë á à â ä ó ô ö ú û ü ñ.

Anything else falls back to Pixelify Sans. If you need more characters, list them and they can be added.

## Screens with scaling (Windows 125% / 150%)
A pixel font is only perfectly sharp when `font-size × devicePixelRatio` is a multiple of 10 (the same applies to the pixel art). At 100% and 200% everything is perfect. At 125% or 150% text will be very slightly soft, as all pixel art is. If you've already set the webview zoom to a whole-number factor for the art, the fonts follow automatically.

## Checklist
- [ ] `desk-angler-fonts.css` is imported once, and Pixelify Sans is still installed as the fallback.
- [ ] No font-size in the app other than 10/20/30/40px (or 10×S and 5×S on cards).
- [ ] Line heights are 12 or 14 font pixels; shadows and letter-spacing are whole font pixels.
- [ ] Gold counter uses Bold at 20px; digits don't shift as the number changes.
- [ ] Card names use Small at 10×S and fit the 72×7 band; flavour text uses Regular at 5×S.
- [ ] Text in the shop, sell menu, journal tabs, Collection and reveal table looks crisp at 100% zoom, with no grey fringes.
