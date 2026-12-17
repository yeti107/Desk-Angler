import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import { AREAS, FISH, type Fish } from "../game/fish";
import { describeLength, getPrice, type CaughtFish } from "../game/inventory";
import {
  describeFocusTime,
  pickDuplicateToSell,
  type StatsBook,
} from "../game/speciesStats";
import FishCard from "./FishCard";
import { getCardProps, preloadCards } from "./cardArt";
import TiltCard from "./TiltCard";
import { JournalSpread } from "./Journal";
import { usePageTurn } from "./PageTurn";
import { SpecimenCard, SpecimenTile } from "./SpecimenCard";
import "./Collection.css";

type CollectionProps = {
  inventory: CaughtFish[];
  discoveries: string[];
  // Species the player has ever caught a shiny of.
  shinyDiscoveries: string[];
  stats: StatsBook;
  // Species with a fresh catch whose details haven't been opened yet.
  newCatches: string[];
  // Called when a fish's details are opened, to clear its "new" ribbon.
  onSeen: (fishId: string) => void;
  // Sells one particular fish (for "Sell duplicate").
  onSellOne: (caughtId: string) => void;
};

// The journal's Collection. Left page: one area's specimen cards, 4 across
// and 3 down, with the filters above and the page turns below. Right page:
// the selected fish's details.

// The grid is 4 across.
const COLUMNS = 4;
// How many cards fit on a page. An area with more fish runs over several
// pages.
const TILES_PER_PAGE = COLUMNS * 3;

type Filter = "all" | "caught" | "missing" | "shiny";

const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "caught", label: "Caught" },
  { id: "missing", label: "Missing" },
  { id: "shiny", label: "Shiny" },
];

// Fish without an area yet go on their own pages at the end.
const UNSORTED = "Unsorted";

type Page = {
  area: string;
  // Which page of this area it is, and how many it has (1 of 2, ...).
  part: number;
  parts: number;
  fish: Fish[];
};

function areaOf(fish: Fish) {
  return fish.area ?? UNSORTED;
}

function formatDay(iso: string) {
  return new Date(iso).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
  });
}

function Collection({
  inventory,
  discoveries,
  shinyDiscoveries,
  stats,
  newCatches,
  onSeen,
  onSellOne,
}: CollectionProps) {
  const [filter, setFilter] = useState<Filter>("all");
  // Which page is open, counting from 0.
  const [pageIndex, setPageIndex] = useState(0);
  // The selected fish. If it isn't on the open page, the page picks one
  // itself (its first caught fish).
  const [selectedId, setSelectedId] = useState<string | null>(null);
  // Whether the details show the shiny version of the card. null means the
  // player hasn't picked: show the shiny if they've caught one.
  const [pickedShiny, setPickedShiny] = useState<boolean | null>(null);
  // Whether the full-size card is open.
  const [cardOpen, setCardOpen] = useState(false);
  const grid = useRef<HTMLDivElement>(null);
  const turnPage = usePageTurn();

  const isCaught = (fish: Fish) => discoveries.includes(fish.id);
  const hasShiny = (fish: Fish) => shinyDiscoveries.includes(fish.id);
  const isNew = (fish: Fish) => newCatches.includes(fish.id);

  // The pages for a filter: each area in catalogue order (then Unsorted),
  // with fish that don't match left out, split into pages of TILES_PER_PAGE.
  function pagesFor(chosen: Filter): Page[] {
    const matches = (fish: Fish) =>
      chosen === "all" ||
      (chosen === "caught" && isCaught(fish)) ||
      (chosen === "missing" && !isCaught(fish)) ||
      (chosen === "shiny" && hasShiny(fish));

    const pages: Page[] = [];
    for (const area of [...AREAS, UNSORTED]) {
      const fish = FISH.filter((f) => areaOf(f) === area && matches(f));
      const parts = Math.ceil(fish.length / TILES_PER_PAGE);
      for (let part = 0; part < parts; part++) {
        pages.push({
          area,
          part: part + 1,
          parts,
          fish: fish.slice(part * TILES_PER_PAGE, (part + 1) * TILES_PER_PAGE),
        });
      }
    }
    return pages;
  }

  const pages = pagesFor(filter);
  const page = pages[Math.min(pageIndex, pages.length - 1)] as Page | undefined;
  const selected =
    page?.fish.find((fish) => fish.id === selectedId) ??
    page?.fish.find(isCaught) ??
    page?.fish[0];

  // Progress for the open page's whole area, ignoring the filter.
  const areaFish = page ? FISH.filter((fish) => areaOf(fish) === page.area) : [];
  const areaCaught = areaFish.filter(isCaught).length;

  // Until the player picks, the shiny card shows first for any fish they
  // have a shiny of (and Shiny can only be picked once one is found).
  const selectedHasShiny = selected !== undefined && hasShiny(selected);
  const viewShiny = selectedHasShiny && (pickedShiny ?? true);

  // Load the open page's cards ahead of "View card": the caught fish only
  // (the others can't be viewed), with shiny layers for owned shinies.
  const pageKey = page ? `${page.area} ${page.part} ${filter}` : "";
  useEffect(() => {
    if (page) {
      preloadCards(page.fish.filter(isCaught), hasShiny);
    }
    // Re-run when the page or what's been caught changes.
  }, [pageKey, discoveries, shinyDiscoveries]);

  function pageLabel(p: Page) {
    return p.parts > 1 ? `${p.area} ${p.part}` : p.area;
  }

  function goToPage(next: number) {
    turnPage(next > pageIndex ? "forward" : "back");
    setPageIndex(next);
    setSelectedId(null);
    setPickedShiny(null);
  }

  // Changing the filter keeps the selected fish (and its page) if it's still
  // shown. Otherwise it goes back to the first page.
  function chooseFilter(next: Filter) {
    const nextPages = pagesFor(next);
    const keep = selected
      ? nextPages.findIndex((p) => p.fish.includes(selected))
      : -1;
    setFilter(next);
    if (keep >= 0) {
      setPageIndex(keep);
      setSelectedId(selected!.id);
    } else {
      setPageIndex(0);
      setSelectedId(null);
      setPickedShiny(null);
    }
  }

  // The player picked this fish (click, Enter/Space or the arrow keys): show
  // its details and clear its "new" ribbon.
  function select(fish: Fish) {
    if (fish.id !== selected?.id) {
      setPickedShiny(null);
    }
    setSelectedId(fish.id);
    if (isNew(fish)) {
      onSeen(fish.id);
    }
  }

  // Arrow keys move round the grid, 4 across.
  function moveSelection(event: ReactKeyboardEvent<HTMLButtonElement>, from: number) {
    if (!page) {
      return;
    }
    const steps: Record<string, number> = {
      ArrowLeft: -1,
      ArrowRight: 1,
      ArrowUp: -COLUMNS,
      ArrowDown: COLUMNS,
    };
    const step = steps[event.key];
    if (step === undefined) {
      return;
    }
    event.preventDefault();
    const to = from + step;
    if (to < 0 || to >= page.fish.length) {
      return;
    }
    const fish = page.fish[to];
    select(fish);
    grid.current
      ?.querySelector<HTMLButtonElement>(`[data-fish-id="${fish.id}"]`)
      ?.focus();
  }

  const leftPage = (
    <div className="collection-left">
      {page ? (
        <>
          <div className="collection-area-head">
            <h2>{page.area}</h2>
            <span className="hand">
              {areaCaught}/{areaFish.length} caught
            </span>
          </div>
          <div
            className="collection-progress"
            role="progressbar"
            aria-label={`${page.area} caught`}
            aria-valuemin={0}
            aria-valuemax={areaFish.length}
            aria-valuenow={areaCaught}
          >
            <span
              style={{
                width: `${(areaCaught / Math.max(areaFish.length, 1)) * 100}%`,
              }}
            />
          </div>
        </>
      ) : (
        <h2>Collection</h2>
      )}

      <div className="collection-filters" role="group" aria-label="Show">
        {FILTERS.map(({ id, label }) => (
          <button
            key={id}
            className={`chip${filter === id ? " active" : ""}`}
            aria-pressed={filter === id}
            onClick={() => chooseFilter(id)}
          >
            {label}
          </button>
        ))}
      </div>

      {page ? (
        <div
          ref={grid}
          className="collection-grid screen-scope"
          role="group"
          aria-label={`${pageLabel(page)} fish`}
        >
          {page.fish.map((fish, index) => (
            <SpecimenTile
              key={fish.id}
              fish={fish}
              caught={isCaught(fish)}
              shinyCaught={hasShiny(fish)}
              isNew={isCaught(fish) && isNew(fish)}
              selected={fish === selected}
              // Tab reaches the selected tile; the arrows move from there.
              tabIndex={fish === selected ? 0 : -1}
              onSelect={() => select(fish)}
              onKeyDown={(event) => moveSelection(event, index)}
            />
          ))}
        </div>
      ) : (
        <p className="muted">No fish match this filter.</p>
      )}

      {page && (
        <div className="collection-page-nav">
          <button
            className="collection-turn"
            disabled={pageIndex === 0}
            onClick={() => goToPage(pageIndex - 1)}
          >
            {pageIndex > 0 && `← ${pageLabel(pages[pageIndex - 1])}`}
          </button>
          <span className="muted">
            Page {pageIndex + 1} of {pages.length}
          </span>
          <button
            className="collection-turn"
            disabled={pageIndex >= pages.length - 1}
            onClick={() => goToPage(pageIndex + 1)}
          >
            {pageIndex < pages.length - 1 &&
              `${pageLabel(pages[pageIndex + 1])} →`}
          </button>
        </div>
      )}
    </div>
  );

  return (
    <>
      <JournalSpread
        left={leftPage}
        right={
          selected && (
            <FishDetails
              fish={selected}
              caught={isCaught(selected)}
              shinyFound={hasShiny(selected)}
              viewShiny={viewShiny}
              onViewShiny={setPickedShiny}
              held={inventory.filter((c) => c.fishId === selected.id)}
              stats={stats}
              onViewCard={() => setCardOpen(true)}
              onSellOne={onSellOne}
            />
          )
        }
      />

      {cardOpen && selected && isCaught(selected) && (
        <CardViewer
          fish={selected}
          shiny={viewShiny}
          shinyFound={hasShiny(selected)}
          onViewShiny={setPickedShiny}
          onClose={() => setCardOpen(false)}
        />
      )}
    </>
  );
}

type FishDetailsProps = {
  fish: Fish;
  caught: boolean;
  shinyFound: boolean;
  viewShiny: boolean;
  onViewShiny: (shiny: boolean) => void;
  // The fish of this species the player holds.
  held: CaughtFish[];
  stats: StatsBook;
  onViewCard: () => void;
  onSellOne: (caughtId: string) => void;
};

// The right page: one fish's specimen card at 2x, its info and lifetime
// stats.
function FishDetails({
  fish,
  caught,
  shinyFound,
  viewShiny,
  onViewShiny,
  held,
  stats,
  onViewCard,
  onSellOne,
}: FishDetailsProps) {
  if (!caught) {
    return (
      <div className="collection-fish">
        <div className="collection-fish-top">
          <span className="collection-big-card screen-scope">
            <SpecimenCard fish={fish} caught={false} scale={2} />
          </span>
          <div className="collection-fish-info">
            <h3>???</h3>
            <p className="hand">Not caught yet.</p>
            {fish.biteHint && (
              <p className="collection-description hand hand-red">{fish.biteHint}</p>
            )}
          </div>
        </div>
        <p className="collection-where hand">
          <PinIcon />
          {areaOf(fish)}
        </p>
      </div>
    );
  }

  const record = stats[fish.id];
  const spare = pickDuplicateToSell(held);

  return (
    <div className="collection-fish">
      <div className="collection-fish-top">
        {/* The specimen card at 2x. "View card" opens the full card. */}
        <span className="collection-big-card screen-scope">
          <SpecimenCard fish={fish} caught shiny={viewShiny} scale={2} />
        </span>
        <div className="collection-fish-info">
          <h3>{fish.name}</h3>
          <span className={`rarity rarity-${fish.rarity}`}>{fish.rarity}</span>
          <div className="collection-variant" role="group" aria-label="Card">
            <button
              className={`chip${!viewShiny ? " active" : ""}`}
              aria-pressed={!viewShiny}
              onClick={() => onViewShiny(false)}
            >
              Normal
            </button>
            <button
              className={`chip${viewShiny ? " active" : ""}${
                shinyFound ? "" : " is-locked"
              }`}
              aria-pressed={viewShiny}
              disabled={!shinyFound}
              title={shinyFound ? undefined : "Catch a shiny to unlock"}
              onClick={() => onViewShiny(true)}
            >
              {!shinyFound && <LockIcon />}
              Shiny
            </button>
          </div>
        </div>
      </div>

      {fish.description && (
        <p className="collection-description hand">{fish.description}</p>
      )}
      {fish.biteHint && (
        <p className="collection-description hand hand-red">
          {fish.biteHint}
        </p>
      )}

      <dl className="collection-stats">
        <div>
          <dt>Times caught</dt>
          <dd>{record?.timesCaught ?? 0}</dd>
        </div>
        <div>
          <dt>Biggest</dt>
          <dd>{record?.biggest === undefined ? "–" : describeLength(record.biggest)}</dd>
        </div>
        <div>
          <dt>First caught</dt>
          <dd>{record ? formatDay(record.firstCaught) : "–"}</dd>
        </div>
        <div>
          <dt>Focus time fished</dt>
          <dd>{describeFocusTime(record?.focusSeconds ?? 0)}</dd>
        </div>
      </dl>

      <p className="collection-where hand">
        <PinIcon />
        {areaOf(fish)}
      </p>

      <div className="collection-actions">
        <button onClick={onViewCard}>View card</button>
        <button
          disabled={!spare}
          title={
            spare
              ? `Sells your smallest spare (${describeLength(spare.length)}), keeping your biggest`
              : "No spare to sell: you only hold your biggest or shinies"
          }
          onClick={() => spare && onSellOne(spare.id)}
        >
          Sell duplicate{spare ? ` ${getPrice(spare)}g` : ""}
        </button>
      </div>
    </div>
  );
}

// Small pixel icons, drawn in the text colour.
function LockIcon() {
  return (
    <svg className="collection-icon" viewBox="0 0 7 8" aria-hidden="true">
      <path d="M2 0h3v1h1v2h1v5H0V3h1V1h1zm0 1v2h3V1zm1 3v2h1V4z" fill="currentColor" fillRule="evenodd" />
    </svg>
  );
}

function PinIcon() {
  return (
    <svg className="collection-icon" viewBox="0 0 7 8" aria-hidden="true">
      <path d="M2 0h3v1h1v1h1v3H6v1H5v1H4v1H3V7H2V6H1V5H0V2h1V1h1zm1 2v2h1V2z" fill="currentColor" fillRule="evenodd" />
    </svg>
  );
}

type CardViewerProps = {
  fish: Fish;
  shiny: boolean;
  // Whether the player has caught this fish's shiny (unlocks the toggle).
  shinyFound: boolean;
  onViewShiny: (shiny: boolean) => void;
  onClose: () => void;
};

// The collectible card over the book, at x4 (400x560 screen px, the biggest
// whole scale that fits the 600px window). The controls sit beside it.
// Closes with the Close button, Escape or a click outside. (It only opens
// between sessions, so the shimmer never runs during one.)
function CardViewer({
  fish,
  shiny,
  shinyFound,
  onViewShiny,
  onClose,
}: CardViewerProps) {
  const closeButton = useRef<HTMLButtonElement>(null);
  // Read through a ref so a new onClose each render doesn't re-run the effect
  // (which would steal focus back to the Close button).
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    // Focus goes back to whatever opened the card ("View card") on close.
    const openedFrom = document.activeElement as HTMLElement | null;
    closeButton.current?.focus();
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        closeRef.current();
      }
    }
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      window.removeEventListener("keydown", closeOnEscape);
      openedFrom?.focus();
    };
  }, []);

  return (
    <div className="collection-viewer journal-ink" onClick={onClose}>
      <div
        className="collection-viewer-body"
        role="dialog"
        aria-modal="true"
        aria-label={`${fish.name} card`}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="collection-viewer-card">
          <TiltCard sheen={shiny}>
            <div className="screen-scope">
              <FishCard {...getCardProps(fish, { shiny })} scale={4} />
            </div>
          </TiltCard>
        </div>
        <div className="collection-viewer-side">
          {shinyFound && (
            <div className="collection-variant" role="group" aria-label="Card">
              <button
                className={`chip${!shiny ? " active" : ""}`}
                aria-pressed={!shiny}
                onClick={() => onViewShiny(false)}
              >
                Normal
              </button>
              <button
                className={`chip${shiny ? " active" : ""}`}
                aria-pressed={shiny}
                onClick={() => onViewShiny(true)}
              >
                Shiny
              </button>
            </div>
          )}
          <p className="hand collection-viewer-hint">Drag the card to tilt it</p>
          <button ref={closeButton} onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

export default Collection;
