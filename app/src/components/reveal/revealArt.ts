// The reveal art kit (assets/reveal art kit), loaded by file name. The single
// sprites ship at 2x; the sheets have 2x and _native (1x) versions, and the
// table, lantern and shockwave are full-screen at 4x.
//
// Every sprite is drawn at (native size x scale) with nearest-neighbour
// scaling. Because each native pixel is a 2x2 block in the 2x files, that
// lands on whole screen pixels at 1x, 2x and 3x alike.

const files = import.meta.glob<string>(
  ["../../assets/reveal art kit/*.png", "../../assets/reveal art kit/sheets/*.png"],
  { eager: true, import: "default", query: "?no-inline" },
);

const byName: Record<string, string> = {};
for (const [path, url] of Object.entries(files)) {
  const name = path.split("/").pop()!.replace(".png", "");
  // The sheets folder's files are named "sheet:<name>", so they can't clash.
  byName[path.includes("/sheets/") ? `sheet:${name}` : name] = url;
}

function art(name: string) {
  const url = byName[name];
  if (!url) {
    throw new Error(`Reveal art kit is missing ${name}.png`);
  }
  return url;
}

export type GlowName = "hover" | "rare" | "epic" | "legendary" | "shiny";
export type RayName = "gold" | "rainbow";
export type GlintName = "rare" | "epic" | "legendary" | "shiny";
export type SparkColour = "white" | "blue" | "pink" | "gold" | "rainbow";
export type PipName =
  | "common"
  | "uncommon"
  | "rare"
  | "epic"
  | "legendary"
  | "shiny"
  | "new";

export const ART = {
  table: art("table_backdrop_200x150"),
  back: art("card_back"),
  flipBack: [0, 1, 2, 3, 4].map((i) => art(`flip_back_${i}`)),
  flipEdge: art("flip_edge"),
  flash: art("card_flash"),
  seal: art("seal_new"),
  plaque: art("summary_plaque"),
  button: {
    normal: art("button_reveal_all_normal"),
    hover: art("button_reveal_all_hover"),
    pressed: art("button_reveal_all_pressed"),
  },
  lantern: [0, 1, 2, 3, 4, 5, 6, 7].map((i) => art(`lantern_light_${i}`)),
  glow: Object.fromEntries(
    (["hover", "rare", "epic", "legendary", "shiny"] as const).map((g) => [
      g,
      art(`glow_${g}`),
    ]),
  ) as Record<GlowName, string>,
  pip: Object.fromEntries(
    (["common", "uncommon", "rare", "epic", "legendary", "shiny", "new"] as const).map(
      (p) => [p, art(`pip_${p}`)],
    ),
  ) as Record<PipName, string>,
  // Sprite sheets (2x), frames left to right.
  rays: {
    gold: art("sheet:rays_gold"),
    rainbow: art("sheet:rays_rainbow"),
  } as Record<RayName, string>,
  glint: Object.fromEntries(
    (["rare", "epic", "legendary", "shiny"] as const).map((g) => [
      g,
      art(`sheet:glint_${g}`),
    ]),
  ) as Record<GlintName, string>,
  sparkle: Object.fromEntries(
    (["white", "blue", "pink", "gold", "rainbow"] as const).map((c) => [
      c,
      art(`sheet:sparkle_${c}`),
    ]),
  ) as Record<SparkColour, string>,
  dustPuff: art("sheet:dust_puff"),
  // These two are 4x (full-screen scale).
  shockwave: art("sheet:shockwave"),
  dustMotes: art("sheet:dust_motes"),
};

// Sizes in native pixels, and frame counts, for the sheets.
export const SHEET = {
  rays: { w: 160, h: 160, frames: 6 },
  glint: { w: 104, h: 144, frames: 12 },
  sparkle: { w: 7, h: 7, frames: 6 },
  dustPuff: { w: 24, h: 16, frames: 6 },
  shockwave: { w: 200, h: 150, frames: 6 },
  dustMotes: { w: 3, h: 3, frames: 9 },
};

// Native sizes of the single sprites.
export const SIZE = {
  card: { w: 100, h: 140 },
  glow: { w: 124, h: 164 },
  seal: { w: 24, h: 24 },
  plaque: { w: 176, h: 26 },
  pip: { w: 9, h: 9 },
  button: { w: 34, h: 22 },
};

// Every URL, so the table can load them all before the deal-in starts
// (otherwise the first flip would flicker while its frames load).
export const ALL_ART_URLS = Object.values(byName);
