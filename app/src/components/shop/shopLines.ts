// What the shopkeeper says. Edit freely: the shop picks lines from here at
// random, so nothing in the components needs to change.
//
// A line with `laugh: true` ends in a chuckle (eyes shut, mouth open, for
// about 0.4 s once the text has finished typing).

export type ShopLine = {
  text: string;
  laugh?: boolean;
};

// Said when the player walks in. Each greeting is one or more lines, clicked
// through in order; the Sell fish / Leave choices show after the last one.
export const GREETINGS: ShopLine[][] = [
  [{ text: "Evening. Come in out of that rain." }, { text: "What've you brought me?" }],
  [{ text: "Heh heh. Thought I heard the door.", laugh: true }, { text: "Fish to sell?" }],
  [{ text: "Ah, the angler. Shake off the wet." }, { text: "Let's see that bucket." }],
];

// Back at the counter after closing the sell menu.
export const ANYTHING_ELSE: ShopLine[] = [
  { text: "Anything else?" },
  { text: "Something more for me?" },
];

// After a sale. A sale worth BIG_SALE_GOLD or more gets a BIG_SALE line,
// and selling a rare+ or shiny fish gets an AFTER_RARE line instead.
export const BIG_SALE_GOLD = 100;

export const AFTER_SALE: ShopLine[] = [
  { text: "Pleasure doing business." },
  { text: "Fair price, that." },
  { text: "Into the ice box it goes." },
];

export const BIG_SALE: ShopLine[] = [
  { text: "Now that's a haul!", laugh: true },
  { text: "You'll empty my till at this rate.", laugh: true },
];

export const AFTER_RARE: ShopLine[] = [
  { text: "You sure about that one? ...Fine by me." },
  { text: "Don't see many of these. I'll take good care of it." },
];

// Opening the sell menu with nothing to sell.
export const NOTHING_TO_SELL: ShopLine[] = [
  { text: "Bucket's empty, friend. Come back with a catch." },
];

// Said after Leave, before the fade out.
export const GOODBYES: ShopLine[] = [
  { text: "Mind the step. It's slick out there." },
  { text: "Tight lines." },
  { text: "Off you go, then. Heh.", laugh: true },
];

export function pickLine<T>(lines: T[]): T {
  return lines[Math.floor(Math.random() * lines.length)];
}
