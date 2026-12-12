import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { FISH, type Fish, type Rarity } from "../../game/fish";
import { getPrice, marketGroupKey, type CaughtFish } from "../../game/inventory";
import FishSprite from "../FishSprite";
import { specimenFish } from "../specimenArt";
import PixelButton from "./PixelButton";
import { SELL_ART } from "./shopArt";

// The shopkeeper's ledger: opens over the counter when the player picks
// Sell fish. Every position here is from sell_ui_layout.json, which is in
// UI-native px: x2 for screen px (and CSS px, since the shop isn't zoomed).
//
// One slot per species the player holds, with that species' shinies in a
// slot of their own (marketGroupKey), so shinies are only sold on purpose.

export type SaleInfo = {
  earned: number;
  // A rare/epic/legendary or shiny fish was sold.
  rare: boolean;
};

type SellMenuProps = {
  inventory: CaughtFish[];
  gold: number;
  onSell: (selection: Record<string, number>) => void;
  onSold: (info: SaleInfo) => void;
  // The slide-down has finished.
  onClose: () => void;
};

type Group = {
  key: string;
  fish: Fish;
  shiny: boolean;
  count: number;
  price: number;
};

const RARITY_ORDER: Rarity[] = ["common", "uncommon", "rare", "epic", "legendary"];
const COLS = 5;
const ROWS_VISIBLE = 3;
const SLOT_H = 96;
const GRID_H = SLOT_H * ROWS_VISIBLE; // 288
const TRACK_H = 296;
const THUMB_MIN = 52;

// Screen positions (UI-native x2), relative to the window.
const PANEL = { x: 24, y: 246 };
const PURSE = { x: 28, y: 212 };
const PURSE_ICON_CENTRE = { x: PURSE.x + 2 + 16, y: PURSE.y + 16 };
const SELL_BTN_CENTRE = { x: PANEL.x + 524 + 96, y: PANEL.y + 280 + 20 };

// Hold to repeat on the stepper.
const REPEAT_DELAY = 400;
const REPEAT_EVERY = 80;

// Coin effects (ms).
const BURST_FRAME_MS = 50; // 20 fps, 10 frames
const COIN_COUNT = 5;
const COIN_STAGGER = 60;
const COIN_FLIGHT = 450;
const PURSE_DELAY = 350;
const PURSE_COUNT = 400;

const snap2 = (n: number) => Math.round(n / 2) * 2;
const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

const isRare = (group: Group) =>
  group.shiny || group.fish.rarity === "rare" || group.fish.rarity === "epic" || group.fish.rarity === "legendary";

const rarityWord = (rarity: Rarity) => rarity[0].toUpperCase() + rarity.slice(1);

function groupInventory(inventory: CaughtFish[]): Group[] {
  const byKey = new Map<string, Group>();
  const fishById = new Map(FISH.map((fish) => [fish.id, fish]));
  for (const caught of inventory) {
    const fish = fishById.get(caught.fishId);
    if (!fish) {
      continue;
    }
    const key = marketGroupKey(caught);
    const group = byKey.get(key);
    if (group) {
      group.count += 1;
    } else {
      byKey.set(key, {
        key,
        fish,
        shiny: caught.isShiny === true,
        count: 1,
        price: getPrice(caught),
      });
    }
  }
  // Rarest last, then by name, a species' shinies after it.
  return [...byKey.values()].sort(
    (a, b) =>
      RARITY_ORDER.indexOf(a.fish.rarity) - RARITY_ORDER.indexOf(b.fish.rarity) ||
      a.fish.name.localeCompare(b.fish.name) ||
      Number(a.shiny) - Number(b.shiny),
  );
}

// The fish's specimen sketch (80x88), or its sprite if it isn't drawn yet.
function FishArt({ fish }: { fish: Fish }) {
  const src = specimenFish(fish.id);
  if (src) {
    return <img className="fs-fish-art" src={src} alt="" />;
  }
  return (
    <span className="fs-fish-art fs-fish-fallback">
      <FishSprite fish={fish} size={56} />
    </span>
  );
}

type Effects = {
  start: number;
  from: { x: number; y: number };
};

type PurseAnim = { from: number; to: number; start: number };

function SellMenu({ inventory, gold, onSell, onSold, onClose }: SellMenuProps) {
  const groups = useMemo(() => groupInventory(inventory), [inventory]);
  const [selectedKey, setSelectedKey] = useState<string | null>(groups[0]?.key ?? null);
  const [qty, setQty] = useState(1);
  const [closing, setClosing] = useState(false);
  const [warning, setWarning] = useState(false);
  const [effects, setEffects] = useState<Effects | null>(null);
  const [purseAnim, setPurseAnim] = useState<PurseAnim | null>(null);
  const [now, setNow] = useState(() => performance.now());
  const lastIndex = useRef(0);

  const selectedIndex = groups.findIndex((group) => group.key === selectedKey);
  const selected = selectedIndex >= 0 ? groups[selectedIndex] : undefined;
  if (selectedIndex >= 0) {
    lastIndex.current = selectedIndex;
  }

  // A slot that sold out is gone: select the fish that took its place.
  useEffect(() => {
    if (selectedKey !== null && selectedIndex < 0) {
      const next = groups[Math.min(lastIndex.current, groups.length - 1)];
      setSelectedKey(next?.key ?? null);
      setQty(1);
    } else if (selected && qty > selected.count) {
      setQty(selected.count);
    }
  }, [groups, selectedKey, selectedIndex, selected, qty]);

  function select(key: string) {
    setSelectedKey(key);
    setQty(1);
  }

  // ---------- Scrolling ----------

  const gridRef = useRef<HTMLDivElement>(null);
  const [scroll, setScroll] = useState({ top: 0, height: GRID_H });
  const [dragging, setDragging] = useState(false);
  const rows = Math.max(ROWS_VISIBLE, Math.ceil(groups.length / COLS));
  const slotCount = rows * COLS;

  useLayoutEffect(() => {
    const grid = gridRef.current;
    if (grid) {
      setScroll({ top: grid.scrollTop, height: grid.scrollHeight });
    }
  }, [rows]);

  const scrollable = scroll.height > GRID_H;
  const thumbH = scrollable
    ? Math.max(THUMB_MIN, snap2((TRACK_H * GRID_H) / scroll.height))
    : TRACK_H;
  const thumbTop = scrollable
    ? snap2(((TRACK_H - thumbH) * scroll.top) / (scroll.height - GRID_H))
    : 0;

  function dragThumb(event: React.PointerEvent<HTMLDivElement>) {
    const grid = gridRef.current;
    if (!grid || !scrollable) {
      return;
    }
    event.preventDefault();
    const thumb = event.currentTarget;
    thumb.setPointerCapture(event.pointerId);
    setDragging(true);
    const startY = event.clientY;
    const startTop = grid.scrollTop;
    const perPx = (scroll.height - GRID_H) / (TRACK_H - thumbH);
    const move = (e: PointerEvent) => {
      grid.scrollTop = startTop + (e.clientY - startY) * perPx;
    };
    const up = () => {
      setDragging(false);
      thumb.removeEventListener("pointermove", move);
      thumb.removeEventListener("pointerup", up);
      thumb.removeEventListener("pointercancel", up);
    };
    thumb.addEventListener("pointermove", move);
    thumb.addEventListener("pointerup", up);
    thumb.addEventListener("pointercancel", up);
  }

  // Arrow keys move round the grid, wrapping by row.
  function gridKeys(event: React.KeyboardEvent) {
    if (groups.length === 0) {
      return;
    }
    const steps: Record<string, number> = {
      ArrowLeft: -1,
      ArrowRight: 1,
      ArrowUp: -COLS,
      ArrowDown: COLS,
    };
    const step = steps[event.key];
    if (step === undefined) {
      return;
    }
    event.preventDefault();
    const from = selectedIndex < 0 ? 0 : selectedIndex;
    const to = Math.min(Math.max(from + step, 0), groups.length - 1);
    select(groups[to].key);
    gridRef.current
      ?.querySelector(`[data-index="${to}"]`)
      ?.scrollIntoView({ block: "nearest" });
  }

  // ---------- Quantity ----------

  const repeat = useRef<{ timeout: number; interval: number } | null>(null);

  function stepQty(delta: number, jump: boolean) {
    if (!selected) {
      return;
    }
    setQty((previous) => {
      const next = jump ? (delta < 0 ? 1 : selected.count) : previous + delta;
      return Math.min(Math.max(next, 1), selected.count);
    });
  }

  function stopRepeat() {
    if (repeat.current) {
      clearTimeout(repeat.current.timeout);
      clearInterval(repeat.current.interval);
      repeat.current = null;
    }
  }

  // Press: one step now, then repeating after a moment. Shift jumps to the
  // minimum or maximum.
  function startRepeat(delta: number, event: React.PointerEvent) {
    if (event.button !== 0) {
      return;
    }
    stopRepeat();
    stepQty(delta, event.shiftKey);
    if (event.shiftKey) {
      return;
    }
    const timeout = window.setTimeout(() => {
      const interval = window.setInterval(() => stepQty(delta, false), REPEAT_EVERY);
      if (repeat.current) {
        repeat.current.interval = interval;
      }
    }, REPEAT_DELAY);
    repeat.current = { timeout, interval: 0 };
  }

  useEffect(() => stopRepeat, []);

  // ---------- Selling ----------

  function trySell() {
    if (!selected || effects) {
      return;
    }
    if (isRare(selected)) {
      setWarning(true);
    } else {
      sellNow();
    }
  }

  function sellNow() {
    if (!selected) {
      return;
    }
    setWarning(false);
    const earned = selected.price * qty;
    const start = performance.now();
    onSell({ [selected.key]: qty });
    setEffects({ start, from: SELL_BTN_CENTRE });
    setPurseAnim({ from: gold, to: gold + earned, start: start + PURSE_DELAY });
    onSold({ earned, rare: isRare(selected) });
  }

  // The coin burst, flying coins and purse count run on their own clock,
  // only while they're playing.
  const effectsEnd = effects
    ? effects.start + Math.max(10 * BURST_FRAME_MS, (COIN_COUNT - 1) * COIN_STAGGER + COIN_FLIGHT)
    : 0;
  const purseEnd = purseAnim ? purseAnim.start + PURSE_COUNT : 0;
  const animating = effects !== null || purseAnim !== null;

  useEffect(() => {
    if (!animating) {
      return;
    }
    let raf = 0;
    const loop = (t: number) => {
      setNow(t);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [animating]);

  useEffect(() => {
    if (effects && now >= effectsEnd) {
      setEffects(null);
    }
    if (purseAnim && now >= purseEnd) {
      setPurseAnim(null);
    }
  }, [now, effects, effectsEnd, purseAnim, purseEnd]);

  const purseShown = purseAnim
    ? Math.round(
        purseAnim.from + (purseAnim.to - purseAnim.from) * clamp01((now - purseAnim.start) / PURSE_COUNT),
      )
    : gold;

  // ---------- Opening / closing ----------

  function close() {
    if (!closing) {
      setWarning(false);
      setClosing(true);
    }
  }

  function menuKeys(event: React.KeyboardEvent) {
    if (warning) {
      if (event.key === "Escape") {
        event.preventDefault();
        setWarning(false);
      }
      return;
    }
    if (event.key === "Escape") {
      event.preventDefault();
      close();
    } else if (event.key === "Enter" && (event.target as HTMLElement).tagName !== "BUTTON") {
      event.preventDefault();
      trySell();
    }
  }

  const total = selected ? selected.price * qty : 0;

  return (
    <div
      className={`fs-sell${closing ? " is-closing" : ""}`}
      onKeyDown={menuKeys}
      onClick={(event) => event.stopPropagation()}
    >
      <div className="fs-purse" style={{ left: PURSE.x, top: PURSE.y }} title="Your gold">
        <img src={SELL_ART.pursePlate} alt="" />
        <img className="fs-purse-icon" src={SELL_ART.purse} alt="" />
        <span className="fs-purse-text">{purseShown.toLocaleString()}</span>
      </div>

      <div
        className="fs-panel"
        style={{ left: PANEL.x, top: PANEL.y }}
        onAnimationEnd={(event) => {
          if (closing && event.target === event.currentTarget) {
            onClose();
          }
        }}
      >
        <img src={SELL_ART.panel} alt="" />
        <div className="fs-panel-title">Sell Fish</div>

        <PixelButton
          art={SELL_ART.btnClose}
          width={28}
          height={28}
          ariaLabel="Close"
          className="fs-close"
          onClick={close}
        />

        {/* The inventory grid: 5 columns, 3 rows showing. */}
        <div
          ref={gridRef}
          className="fs-grid"
          role="listbox"
          aria-label="Your fish"
          tabIndex={0}
          autoFocus
          onKeyDown={gridKeys}
          style={
            {
              "--slot-normal": `url("${SELL_ART.slot.normal}")`,
              "--slot-hover": `url("${SELL_ART.slot.hover}")`,
              "--slot-selected": `url("${SELL_ART.slot.selected}")`,
              "--slot-empty": `url("${SELL_ART.slot.empty}")`,
            } as CSSProperties
          }
          onScroll={(event) =>
            setScroll({
              top: event.currentTarget.scrollTop,
              height: event.currentTarget.scrollHeight,
            })
          }
        >
          {Array.from({ length: slotCount }, (_, i) => {
            const group = groups[i];
            if (!group) {
              return <div key={`empty-${i}`} className="fs-slot is-empty" />;
            }
            const isSelected = group.key === selectedKey;
            return (
              <div
                key={group.key}
                data-index={i}
                role="option"
                aria-selected={isSelected}
                aria-label={`${group.shiny ? "Shiny " : ""}${group.fish.name}, ${group.count}`}
                className={`fs-slot${isSelected ? " is-selected" : ""}`}
                onClick={() => select(group.key)}
              >
                <FishArt fish={group.fish} />
                <img className="fs-slot-gem" src={SELL_ART.gem[group.fish.rarity]} alt="" />
                {group.shiny && <img className="fs-slot-shiny" src={SELL_ART.shinyMark} alt="" />}
                <img className="fs-slot-badge" src={SELL_ART.countBadge} alt="" />
                <span className="fs-slot-count">×{group.count}</span>
              </div>
            );
          })}
        </div>

        <div className="fs-scroll">
          <img src={SELL_ART.scrollTrack} alt="" />
          <div
            className={`fs-thumb${dragging ? " is-dragging" : ""}`}
            style={
              {
                top: thumbTop,
                height: thumbH,
                "--thumb-normal": `url("${SELL_ART.scrollThumb.normal}")`,
                "--thumb-hover": `url("${SELL_ART.scrollThumb.hover}")`,
                "--thumb-dragging": `url("${SELL_ART.scrollThumb.dragging}")`,
              } as CSSProperties
            }
            onPointerDown={dragThumb}
          />
        </div>

        {/* The detail page: the selected fish, its price and the Sell button. */}
        {selected && (
          <div className="fs-detail">
            <div className="fs-detail-frame">
              <img src={SELL_ART.specimenFrame} alt="" />
              <FishArt fish={selected.fish} />
            </div>
            <div className="fs-detail-name">
              {selected.shiny ? "Shiny " : ""}
              {selected.fish.name}
            </div>
            <img className="fs-detail-gem" src={SELL_ART.gem[selected.fish.rarity]} alt="" />
            <div className="fs-detail-rarity">{rarityWord(selected.fish.rarity)}</div>
            <img className="fs-detail-coin" src={SELL_ART.coin} alt="" />
            <div className="fs-detail-price">{selected.price} each</div>
            <div className="fs-detail-owned">Owned {selected.count}</div>

            <div className="fs-stepper">
              <PixelButton
                art={SELL_ART.btnMinus}
                width={28}
                height={28}
                ariaLabel="One fewer"
                disabled={qty <= 1}
                onPointerDown={(event) => startRepeat(-1, event)}
                onPointerUp={stopRepeat}
                onPointerLeave={stopRepeat}
                onClick={(event) => event.detail === 0 && stepQty(-1, event.shiftKey)}
              />
              <div
                className="fs-qty"
                tabIndex={0}
                role="spinbutton"
                aria-label="How many to sell"
                aria-valuenow={qty}
                aria-valuemin={1}
                aria-valuemax={selected.count}
                onKeyDown={(event) => {
                  if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
                    event.preventDefault();
                    stepQty(event.key === "ArrowLeft" ? -1 : 1, event.shiftKey);
                  }
                }}
              >
                <img src={SELL_ART.qtyPlate} alt="" />
                <span className="fs-qty-text">{qty}</span>
              </div>
              <PixelButton
                art={SELL_ART.btnPlus}
                width={28}
                height={28}
                ariaLabel="One more"
                disabled={qty >= selected.count}
                onPointerDown={(event) => startRepeat(1, event)}
                onPointerUp={stopRepeat}
                onPointerLeave={stopRepeat}
                onClick={(event) => event.detail === 0 && stepQty(1, event.shiftKey)}
              />
            </div>

            <img className="fs-detail-stack" src={SELL_ART.coinStack} alt="" />
            <div className="fs-detail-total">Total {total}</div>
          </div>
        )}

        <PixelButton
          art={SELL_ART.btnSell}
          width={192}
          height={40}
          label="Sell"
          className="fs-sell-btn"
          disabled={!selected || effects !== null}
          onClick={trySell}
        />
      </div>

      {effects && <CoinEffects effects={effects} now={now} />}

      {warning && selected && (
        <RareWarning
          group={selected}
          qty={qty}
          onKeep={() => setWarning(false)}
          onSell={sellNow}
        />
      )}
    </div>
  );
}

// The burst from the Sell button, then a few spinning coins arcing up to
// the purse.
function CoinEffects({ effects, now }: { effects: Effects; now: number }) {
  const elapsed = now - effects.start;
  const burstFrame = Math.floor(elapsed / BURST_FRAME_MS);
  const coins = [];
  for (let i = 0; i < COIN_COUNT; i += 1) {
    const p = (elapsed - i * COIN_STAGGER) / COIN_FLIGHT;
    if (p < 0 || p >= 1) {
      continue;
    }
    const x = effects.from.x + (PURSE_ICON_CENTRE.x - effects.from.x) * p;
    const y =
      effects.from.y + (PURSE_ICON_CENTRE.y - effects.from.y) * p - Math.sin(Math.PI * p) * 90;
    const frame = Math.floor(elapsed / 50 + i) % 6;
    coins.push(
      <span
        key={i}
        className="fs-sprite"
        style={{
          left: snap2(x - 9),
          top: snap2(y - 9),
          width: 18,
          height: 18,
          backgroundImage: `url("${SELL_ART.coinSpin}")`,
          backgroundSize: "108px 18px",
          backgroundPosition: `${-frame * 18}px 0`,
        }}
      />,
    );
  }

  return (
    <>
      {burstFrame < 10 && (
        <span
          className="fs-sprite"
          style={{
            // The burst's origin is (24, 32) in its 48x40 frame.
            left: effects.from.x - 48,
            top: effects.from.y - 64,
            width: 96,
            height: 80,
            backgroundImage: `url("${SELL_ART.coinBurst}")`,
            backgroundSize: "960px 80px",
            backgroundPosition: `${-burstFrame * 96}px 0`,
          }}
        />
      )}
      {coins}
    </>
  );
}

type RareWarningProps = {
  group: Group;
  qty: number;
  onKeep: () => void;
  onSell: () => void;
};

// The torn notice: rare+ and shiny fish ask before selling. "Keep it" has
// focus first, so Enter can't sell by accident.
function RareWarning({ group, qty, onKeep, onSell }: RareWarningProps) {
  const { fish, shiny } = group;
  const name = shiny ? `shiny ${fish.name}` : fish.name;
  const title =
    qty > 1
      ? `Sell ${qty} ${name}?`
      : shiny
        ? `Sell a shiny fish?`
        : `Sell ${fish.rarity === "epic" ? "an" : "a"} ${fish.rarity} fish?`;
  const body = shiny
    ? "Shinies hardly ever bite. Once sold, it's gone for good."
    : `This is ${fish.rarity === "epic" ? "an" : "a"} ${fish.rarity} catch. Once sold, it's gone for good.`;

  return (
    <div className="fs-dim">
      <div className="fs-modal" role="alertdialog" aria-modal="true" aria-label={title}>
        <img src={SELL_ART.modal} alt="" />
        <img className="fs-modal-gem" src={SELL_ART.gem[fish.rarity]} alt="" />
        <div className="fs-modal-title">{title}</div>
        <span className="fs-modal-art">
          <FishArt fish={fish} />
        </span>
        <p className="fs-modal-body">{body}</p>
        <PixelButton
          art={SELL_ART.btnPlain}
          width={160}
          height={40}
          label="Keep it"
          className="fs-modal-keep"
          autoFocus
          onClick={onKeep}
        />
        <PixelButton
          art={SELL_ART.btnDanger}
          width={160}
          height={40}
          label="Sell anyway"
          className="fs-modal-sell"
          onClick={onSell}
        />
      </div>
    </div>
  );
}

export default memo(SellMenu);
