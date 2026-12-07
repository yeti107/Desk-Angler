// The main window and the Customise window are separate pages that share no
// variables (like the widget, see widgetBridge.ts). Everything they say to
// each other about the outfit goes through this file.
//
// Who owns what: the main window owns the owned/equipped state and saves
// it. The Customise window asks it to equip things and listens for the
// result, so the two can never disagree for long.

import { invoke } from "@tauri-apps/api/core";
import { emit } from "@tauri-apps/api/event";
import type { Equipped, Slot } from "./game/cosmetics";
import { subscribe } from "./events";

export type CosmeticsState = {
  owned: string[];
  equipped: Equipped;
};

// `id` undefined means "back to the default" (or no pet).
export type EquipRequest = {
  slot: Slot;
  id?: string;
};

// Home button -> Rust: open the Customise window, or bring it to the front.
export function openCustomiseWindow() {
  return invoke<void>("open_customise_window");
}

// Main window -> Customise: what's owned and equipped now. Sent whenever
// either changes (buying in the Shop, or an equip that went through).
export function publishCosmetics(state: CosmeticsState) {
  return emit("cosmetics-changed", state);
}

export function onCosmetics(handler: (state: CosmeticsState) => void) {
  return subscribe<CosmeticsState>("cosmetics-changed", handler);
}

// Customise -> main window: the player picked an item.
export function requestEquip(request: EquipRequest) {
  return emit("equip-cosmetic", request);
}

export function onEquipRequest(handler: (request: EquipRequest) => void) {
  return subscribe<EquipRequest>("equip-cosmetic", handler);
}
