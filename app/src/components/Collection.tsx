import { useEffect, useRef, useState } from "react";
import { AREAS, FISH, type Fish } from "../game/fish";
import { describeLength, getPrice, type CaughtFish } from "../game/inventory";
import {
  describeFocusTime,
  pickDuplicateToSell,
  type StatsBook,
} from "../game/speciesStats";
import FishCard from "./FishCard";
import TiltCard from "./TiltCard";
import FishSprite from "./FishSprite";
import { FISH_CARD_ART } from "./cardArt";
import { JournalSpread } from "./Journal";
import { usePageTurn } from "./PageTurn";
import "./Collection.css";

type CollectionProps = {
  inventory: CaughtFish[];
  discoveries: string[];
  // Species the player has ever caught a shiny of.
  shinyDiscoveries: string[];
  stats: StatsBook;
  // Sells one particular fish (for "Sell duplicate").
  onSellOne: (caughtId: string) => void;
};

// The journal's Collection. Left page: one area's tiles, 2 across and 3
// down, turned like a book. Right page: the filters, then the details of the
// selected fish.

// How many tiles fit on a page. An area with more fish runs over several
// pages.
const TILES_PER_PAGE = 6;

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
  onSellOne,
}: CollectionProps) {
  const [filter, setFilter] = useState<Filter>("all");
  // Which page is open, counting from 0.
  const [pageIndex, setPageIndex] = useState(0);
  // The selected fish. If it isn't on the open page, the page's first fish
  // is shown instead.
  const [selectedId, setSelectedId] = useState<string | null>(null);
  // Whether the details show the shiny version of the card. null means the
  // player hasn't picked: show the shiny if they've caught one.
  const [pickedShiny, setPickedShiny] = useState<boolean | null>(null);
  // Whether the full-size card is open.
  const [cardOpen, setCardOpen] = useState(false);
  const turnPage = usePageTurn();

  const isCaught = (fish: Fish) => discoveries.includes(fish.id);
  const hasShiny = (fish: Fish) => shinyDiscoveries.includes(fish.id);
  const matchesFilter = (fish: Fish) =>
    filter === "all" ||
    (filter === "caught" && isCaught(fish)) ||
    (filter === "missing" && !isCaught(fish)) ||
    (filter === "shiny" && hasShiny(fish));

  // The pages: each area in order (then Unsorted), with the filter applied,
  // split into pages of TILES_PER_PAGE.
  const pages: Page[] = [];
  for (const area of [...AREAS, UNSORTED]) {
    const fish = FISH.filter((f) => areaOf(f) === area && matchesFilter(f));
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

  const page = pages[Math.min(pageIndex, pages.length - 1)] as Page | undefined;
  const selected =
    page?.fish.find((fish) => fish.id === selectedId) ?? page?.fish[0];

  // Progress for the open page's whole area, ignoring the filter.
  const areaFish = page ? FISH.filter((fish) => areaOf(fish) === page.area) : [];
  const areaCaught = areaFish.filter(isCaught).length;

  // Until the player picks, the shiny card shows first for any fish they
  // have a shiny of (and Shiny can only be picked once one is found).
  const selectedHasShiny = selected !== undefined && hasShiny(selected);
  const viewShiny = selectedHasShiny && (pickedShiny ?? true);

  function pageLabel(p: Page) {
    return p.parts > 1 ? `${p.area} ${p.part}` : p.area;
  }

  function goToPage(next: number) {
    turnPage(next > pageIndex ? "forward" : "back");
    setPageIndex(next);
    setSelectedId(null);
    setPickedShiny(null);
  }

  function chooseFilter(next: Filter) {
    setFilter(next);
    setPageIndex(0);
    setSelectedId(null);
    setPickedShiny(null);
  }

  function select(fish: Fish) {
    setSelectedId(fish.id);
    setPickedShiny(null);
  }

  function renderTile(fish: Fish) {
    const isSelected = fish === selected;
    if (!isCaught(fish)) {
      // The undiscovered tile already has a "?" drawn in its window.
      return (
        <button
          key={fish.id}
          className={`collection-tile is-undiscovered${
            isSelected ? " is-selected" : ""
          }`}
          aria-label="Undiscovered fish"
          aria-pressed={isSelected}
          onClick={() => select(fish)}
        >
          <span className="collection-tile-frame" />
        </button>
      );
    }

    // Once a shiny of this species has ever been caught, the tile switches
    // to the shiny frame for good (even if the shiny has been sold).
    const shinyFound = hasShiny(fish);
    const art = FISH_CARD_ART[fish.id];
    return (
      // In layers: the fish in the window, the rarity's frame over it, then
      // the holo foil. The name is too small to read at this size, so it's in
      // the details on the right page.
      <button
        key={fish.id}
        className={`collection-tile tile-${fish.rarity}${
          shinyFound ? " is-shiny" : ""
        }${isSelected ? " is-selected" : ""}`}
        aria-label={`${fish.name}, ${shinyFound ? "shiny " : ""}${fish.rarity}`}
        aria-pressed={isSelected}
        title={fish.name}
        onClick={() => select(fish)}
      >
        {art ? (
          <img className="collection-tile-art" src={art} alt="" />
        ) : (
          // No hand-drawn art yet: the placeholder sprite on dark water.
          <span className="collection-tile-art is-placeholder">
            <FishSprite fish={fish} size={56} shiny={shinyFound} />
          </span>
        )}
        <span className="collection-tile-frame" />
        {/* Shinies get rainbow foil. A plain legendary gets gold. */}
        {(shinyFound || fish.rarity === "legendary") && (
          <span
            className={`holo-foil holo-${fish.rarity}${
              shinyFound ? "" : " holo-gold"
            }`}
          />
        )}
      </button>
    );
  }

  const leftPage = page ? (
    <div>
      <div className="collection-area-head">
        <h2>{page.area}</h2>
        <span className="muted">
          {areaCaught} / {areaFish.length} caught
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
          style={{ width: `${(areaCaught / Math.max(areaFish.length, 1)) * 100}%` }}
        />
      </div>
      <div className="collection-grid">{page.fish.map(renderTile)}</div>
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
    </div>
  ) : (
    <div>
      <h2>Collection</h2>
      <p className="muted">No fish match this filter.</p>
    </div>
  );

  return (
    <>
      <JournalSpread
        left={leftPage}
        right={
          <div className="collection-details">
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
            {selected && (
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
            )}
          </div>
        }
      />

      {cardOpen && selected && isCaught(selected) && (
        <CardViewer
          fish={selected}
          shiny={viewShiny}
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

// The right page: one fish's card, info and lifetime stats.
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
          <span className="collection-thumb is-back" aria-hidden="true" />
          <div className="collection-fish-info">
            <h3>???</h3>
            <p className="muted">Not caught yet.</p>
          </div>
        </div>
        <p className="collection-where">Found in: {areaOf(fish)}</p>
      </div>
    );
  }

  const record = stats[fish.id];
  const spare = pickDuplicateToSell(held);

  return (
    <div className="collection-fish">
      <div className="collection-fish-top">
        {/* The card at half size. "View card" opens it full size. */}
        <span className="collection-thumb">
          <span className="collection-thumb-card">
            <FishCard fish={fish} shiny={viewShiny} />
            {viewShiny && <span className="card-sheen" aria-hidden="true" />}
          </span>
        </span>
        <div className="collection-fish-info">
          <h3>{fish.name}</h3>
          <span className={`rarity rarity-${fish.rarity}`}>{fish.rarity}</span>
          {fish.description && (
            <p className="collection-description">{fish.description}</p>
          )}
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

      <p className="collection-where">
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
  onClose: () => void;
};

// The card at full size over the book. Closes with the Close button, Escape
// or a click outside.
function CardViewer({ fish, shiny, onClose }: CardViewerProps) {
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
            <FishCard fish={fish} shiny={shiny} />
          </TiltCard>
        </div>
        <p className="muted collection-viewer-hint">Drag the card to tilt it</p>
        <button ref={closeButton} onClick={onClose}>
          Close
        </button>
      </div>
    </div>
  );
}

export default Collection;
