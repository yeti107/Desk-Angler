import { loadJson, saveJson } from "../storage";
import type { CaughtFish } from "./inventory";

// Lifetime stats for each species, shown in the Collection. Unlike the
// inventory, these are kept when fish are sold.
export type SpeciesStats = {
  timesCaught: number;
  // The longest one ever caught, in cm. Missing if none was measured.
  biggest?: number;
  // When the first one was caught (ISO date string).
  firstCaught: string;
  // Total focus time, in seconds, of the sessions in which this species bit.
  focusSeconds: number;
};

// Species id -> its stats. A species that's never been caught isn't in here.
export type StatsBook = Record<string, SpeciesStats>;

const STATS_KEY = "speciesStats";

// Stats started being saved on 2026-12-07. The first time they load, they're
// worked out from the fish the player holds. Fish already sold can't be
// counted, and focus time before then is unknown, so it starts at 0.
export function statsFromInventory(inventory: CaughtFish[]): StatsBook {
  return inventory.reduce(
    (book, caught) => recordCatch(book, caught),
    {} as StatsBook,
  );
}

export function loadSpeciesStats(inventory: CaughtFish[]): StatsBook {
  return loadJson<StatsBook>(STATS_KEY, statsFromInventory(inventory));
}

export function saveSpeciesStats(book: StatsBook) {
  saveJson(STATS_KEY, book);
}

// Adds one catch to the book. Returns a new book; the old one is unchanged.
export function recordCatch(book: StatsBook, caught: CaughtFish): StatsBook {
  const old = book[caught.fishId];
  const biggest =
    caught.length === undefined
      ? old?.biggest
      : Math.max(old?.biggest ?? 0, caught.length);
  const firstCaught =
    old && old.firstCaught < caught.caughtAt ? old.firstCaught : caught.caughtAt;

  return {
    ...book,
    [caught.fishId]: {
      timesCaught: (old?.timesCaught ?? 0) + 1,
      biggest,
      firstCaught,
      focusSeconds: old?.focusSeconds ?? 0,
    },
  };
}

// At the end of a session: adds its focus time to every species that bit
// in it (each species once, however many bit).
export function recordSessionFocus(
  book: StatsBook,
  fishIds: string[],
  focusSeconds: number,
): StatsBook {
  const next = { ...book };
  for (const fishId of new Set(fishIds)) {
    const old = next[fishId];
    if (old) {
      next[fishId] = { ...old, focusSeconds: old.focusSeconds + focusSeconds };
    }
  }
  return next;
}

// The fish "Sell duplicate" would sell, from the ones held of one species:
// the smallest one that isn't the player's biggest and isn't a shiny.
// Undefined if there's no such spare.
export function pickDuplicateToSell(held: CaughtFish[]): CaughtFish | undefined {
  const biggest = held.reduce<CaughtFish | undefined>(
    (best, caught) =>
      !best || (caught.length ?? 0) > (best.length ?? 0) ? caught : best,
    undefined,
  );
  return held
    .filter((caught) => caught !== biggest && !caught.isShiny)
    .reduce<CaughtFish | undefined>(
      (smallest, caught) =>
        !smallest || (caught.length ?? 0) < (smallest.length ?? 0)
          ? caught
          : smallest,
      undefined,
    );
}

// "6 h 40 m", "25 m" or "0 m".
export function describeFocusTime(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  return hours > 0 ? `${hours} h ${minutes % 60} m` : `${minutes} m`;
}
