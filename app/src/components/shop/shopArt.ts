// The fish shop's art (assets/shop scene and assets/sell menu ui), loaded by
// file name.
//
// Shop scene: every layer is a full-window 800x600 PNG (200x150 native at
// 4x), all lined up, so they're stacked at (0, 0). The out/ and native/
// copies aren't loaded.
//
// Sell menu: UI art at 2x (UI pixels are half the size of the shop's), so
// sizes in the brief and sell_ui_layout.json are UI-native: x2 for screen.

const shopFiles = import.meta.glob<string>(
  [
    "../../assets/shop scene/*.png",
    "../../assets/shop scene/frames/*.png",
    "../../assets/shop scene/ambient/*.png",
    "../../assets/shop scene/door/*.png",
  ],
  { eager: true, import: "default", query: "?no-inline" },
);

const sellFiles = import.meta.glob<string>("../../assets/sell menu ui/*.png", {
  eager: true,
  import: "default",
  query: "?no-inline",
});

// "<folder>/<name>" -> URL, e.g. "door/door_leaf_0". Files in the kit's top
// folder are just "<name>".
const byName: Record<string, string> = {};
for (const [path, url] of Object.entries(shopFiles)) {
  const after = path.split("/shop scene/")[1].replace(".png", "");
  byName[after] = url;
}
for (const [path, url] of Object.entries(sellFiles)) {
  const name = path.split("/").pop()!.replace(".png", "");
  byName[`sell/${name}`] = url;
}

function art(name: string) {
  const url = byName[name];
  if (!url) {
    throw new Error(`Shop art is missing ${name}.png`);
  }
  return url;
}

const range = (n: number) => Array.from({ length: n }, (_, i) => i);

export type ButtonArt = {
  normal: string;
  hover: string;
  pressed: string;
  disabled?: string;
};

function button(name: string, withDisabled = true): ButtonArt {
  return {
    normal: art(`sell/btn_${name}_normal`),
    hover: art(`sell/btn_${name}_hover`),
    pressed: art(`sell/btn_${name}_pressed`),
    disabled: withDisabled ? art(`sell/btn_${name}_disabled`) : undefined,
  };
}

export const SHOP_ART = {
  background: art("shop_background"),
  keeper: art("shopkeeper"),
  counter: art("shop_counter"),
  props: art("shop_props"),
  eyesHalf: art("frames/keeper_eyes_half"),
  eyesClosed: art("frames/keeper_eyes_closed"),
  mouth1: art("frames/keeper_mouth_1"),
  mouth2: art("frames/keeper_mouth_2"),
  lanternLight: range(8).map((i) => art(`ambient/lantern_light_${i}`)),
  lanternFlame: range(3).map((i) => art(`ambient/lantern_flame_${i}`)),
  windowRain: range(4).map((i) => art(`ambient/window_rain_${i}`)),
};

export const DOOR_ART = {
  exterior: art("door/door_exterior"),
  glimpse: art("door/door_inside_glimpse"),
  spill: range(6).map((i) => art(`door/door_spill_${i}`)),
  leaf: range(6).map((i) => art(`door/door_leaf_${i}`)),
  rain: range(4).map((i) => art(`door/rain_${i}`)),
};

export type GemName = "common" | "uncommon" | "rare" | "epic" | "legendary";

export const SELL_ART = {
  panel: art("sell/panel_sell"),
  purse: art("sell/purse"),
  pursePlate: art("sell/purse_plate"),
  slot: {
    normal: art("sell/slot_normal"),
    hover: art("sell/slot_hover"),
    selected: art("sell/slot_selected"),
    empty: art("sell/slot_empty"),
  },
  countBadge: art("sell/slot_count_badge"),
  gem: Object.fromEntries(
    (["common", "uncommon", "rare", "epic", "legendary"] as const).map((g) => [
      g,
      art(`sell/gem_${g}`),
    ]),
  ) as Record<GemName, string>,
  shinyMark: art("sell/mark_shiny"),
  specimenFrame: art("sell/detail_specimen_frame"),
  coin: art("sell/coin"),
  coinStack: art("sell/coin_stack"),
  coinSpin: art("sell/coin_spin_sheet"),
  coinBurst: art("sell/coin_burst_sheet"),
  qtyPlate: art("sell/qty_plate"),
  scrollTrack: art("sell/scroll_track"),
  scrollThumb: {
    normal: art("sell/scroll_thumb_normal"),
    hover: art("sell/scroll_thumb_hover"),
    dragging: art("sell/scroll_thumb_dragging"),
  },
  modal: art("sell/modal_warning"),
  btnMinus: button("minus"),
  btnPlus: button("plus"),
  btnSell: button("sell"),
  btnPlain: button("plain"),
  btnDanger: button("danger"),
  btnClose: button("close", false),
};

// Every URL, so the shop can load them all before the door appears.
export const ALL_SHOP_URLS = Object.values(byName);
