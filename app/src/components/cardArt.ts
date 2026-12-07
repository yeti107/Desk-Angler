import minnowArt from "../assets/art/minnow_art.png";

// The hand-drawn picture for each fish's card, by fish id. A fish that isn't
// in here gets the plain card instead.
//
// The art is drawn on a 70-wide grid (the frame's window) and exported at x8.
// It can be a few pixels taller than the window: the frame's banner covers
// the bottom.
export const FISH_CARD_ART: Record<string, string> = {
  minnow: minnowArt,
};
