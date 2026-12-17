// The Feats tab's art (assets/feats ui), loaded by file name. All of it is
// shown at its exact size (see FEATS_IMPLEMENTATION.md in that folder).

import type { FeatCategory } from "../../game/feats";

const files = import.meta.glob<string>(
  ["../../assets/feats ui/seals/*.png", "../../assets/feats ui/pieces/*.png"],
  { eager: true, import: "default", query: "?no-inline" },
);

// File name without folder or ".png" -> its URL.
const byName: Record<string, string> = {};
for (const [path, url] of Object.entries(files)) {
  byName[path.slice(path.lastIndexOf("/") + 1, -".png".length)] = url;
}

function art(name: string) {
  const url = byName[name];
  if (!url) {
    throw new Error(`Feats art is missing ${name}.png`);
  }
  return url;
}

export function sealArt(category: FeatCategory) {
  return art(`seal_${category}`);
}

export const FEATS_ART = {
  sealLocked: art("seal_locked"),
  pencilBox: art("pencil_box_category_316x72"),
  ticket: art("ticket_section"),
  ticketHover: art("ticket_section_hover"),
  stampDone: art("stamp_done"),
  barFrame: art("bar_frame"),
  barFill: art("bar_fill"),
  barFillDone: art("bar_fill_done"),
  barCap: art("bar_cap"),
  paperSlip: art("paper_slip"),
};
