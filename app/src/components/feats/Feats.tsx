import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import {
  FEAT_CATEGORIES,
  categoryCount,
  sortFeats,
  type FeatCategory,
  type FeatStatus,
} from "../../game/feats";
import { JournalSpread } from "../Journal";
import { SELL_ART } from "../shop/shopArt";
import { specimenFish } from "../specimenArt";
import { FEATS_ART, sealArt } from "./featsArt";
import "./Feats.css";

// The Feats tab: categories on the left page, the selected category's feats
// on the right, each on a paper slip. Laid out in screen pixels (inside
// .screen-scope), so the art and fonts land on whole pixels.

// Claim animation timings, in ms from the click.
const TEAR_MS = 250; // the ticket tears off; then the stamp thumps down
const COIN_START = 80;
const COIN_COUNT = 5;
const COIN_STAGGER = 60;
const COIN_FLIGHT = 450;
const CLAIM_END = COIN_START + (COIN_COUNT - 1) * COIN_STAGGER + COIN_FLIGHT;
// The gold counter counts up once the first coin lands.
const GOLD_COUNT_DELAY = COIN_START + COIN_FLIGHT;

// The gold counter's centre on the desk (Journal.css .journal-gold), in
// screen pixels.
const GOLD_CENTRE = { x: 56, y: 54 };

type FeatsProps = {
  feats: FeatStatus[];
  // Pays out a feat. Returns false if it was already claimed, so a reward is
  // never paid twice. countDelay: when the gold counter should start counting
  // up, in ms (0 to skip the count).
  onClaim: (featId: string, countDelay: number) => boolean;
};

type ClaimAnim = {
  featId: string;
  start: number;
  // The ticket's centre, in screen pixels over the journal.
  from: { x: number; y: number };
  // The list's order when the claim started, kept until the animation ends.
  order: string[];
};

const reducedMotionQuery = () =>
  window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

function Feats({ feats, onClaim }: FeatsProps) {
  const [selected, setSelected] = useState<FeatCategory>("catching");
  const [anim, setAnim] = useState<ClaimAnim | null>(null);
  const [now, setNow] = useState(0);
  const fxRef = useRef<HTMLDivElement>(null);
  const rowRefs = useRef<Partial<Record<FeatCategory, HTMLButtonElement>>>({});

  // The animation runs on its own clock, only while it's playing.
  useEffect(() => {
    if (!anim) {
      return;
    }
    let raf = 0;
    const loop = (t: number) => {
      if (t - anim.start >= CLAIM_END) {
        setAnim(null);
        return;
      }
      setNow(t);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [anim]);

  const totalDone = feats.filter((f) => f.claimed).length;
  const category = FEAT_CATEGORIES.find((c) => c.id === selected)!;
  const count = categoryCount(feats, selected);

  let list = sortFeats(feats.filter((f) => f.def.category === selected));
  // Don't reorder mid-animation: keep the order from when the claim started.
  if (anim) {
    const order = anim.order;
    list = [...list].sort((a, b) => order.indexOf(a.def.id) - order.indexOf(b.def.id));
  }
  const elapsed = anim ? Math.max(0, now - anim.start) : 0;

  function claim(status: FeatStatus, ticket: HTMLElement) {
    if (anim) {
      // One claim animates at a time; the next click goes through once it's
      // done.
      return;
    }
    if (reducedMotionQuery()) {
      onClaim(status.def.id, 0);
      return;
    }
    if (!onClaim(status.def.id, GOLD_COUNT_DELAY)) {
      return;
    }
    const fx = fxRef.current?.getBoundingClientRect();
    const box = ticket.getBoundingClientRect();
    const from = fx
      ? { x: box.left + box.width / 2 - fx.left, y: box.top + box.height / 2 - fx.top }
      : GOLD_CENTRE;
    const start = performance.now();
    setNow(start);
    setAnim({ featId: status.def.id, start, from, order: list.map((f) => f.def.id) });
  }

  function onCategoryKey(event: KeyboardEvent) {
    const step = event.key === "ArrowDown" ? 1 : event.key === "ArrowUp" ? -1 : 0;
    if (step === 0) {
      return;
    }
    event.preventDefault();
    const index = FEAT_CATEGORIES.findIndex((c) => c.id === selected);
    const next = FEAT_CATEGORIES[(index + step + FEAT_CATEGORIES.length) % FEAT_CATEGORIES.length];
    setSelected(next.id);
    rowRefs.current[next.id]?.focus();
  }

  // The art is set as CSS variables, so the stylesheet can use it in
  // border-image and backgrounds.
  const artVars = {
    "--feats-slip": `url("${FEATS_ART.paperSlip}")`,
    "--feats-ticket": `url("${FEATS_ART.ticket}")`,
    "--feats-ticket-hover": `url("${FEATS_ART.ticketHover}")`,
    "--feats-bar-frame": `url("${FEATS_ART.barFrame}")`,
    "--feats-bar-fill": `url("${FEATS_ART.barFill}")`,
    "--feats-bar-fill-done": `url("${FEATS_ART.barFillDone}")`,
    "--feats-bar-cap": `url("${FEATS_ART.barCap}")`,
  } as CSSProperties;

  return (
    <>
      <JournalSpread
        left={
          <div className="screen-scope feats-page" style={artVars}>
            <div className="feats-header">
              <h2 className="feats-title">Feats</h2>
              <span className="feats-count">
                {totalDone} of {feats.length}
              </span>
            </div>
            <div
              className="feats-categories"
              role="tablist"
              aria-orientation="vertical"
              aria-label="Feat categories"
              onKeyDown={onCategoryKey}
            >
              {FEAT_CATEGORIES.map((c) => {
                const { done, total } = categoryCount(feats, c.id);
                const isSelected = c.id === selected;
                return (
                  <button
                    key={c.id}
                    ref={(el) => {
                      rowRefs.current[c.id] = el ?? undefined;
                    }}
                    className={`feats-category${isSelected ? " selected" : ""}`}
                    role="tab"
                    aria-selected={isSelected}
                    tabIndex={isSelected ? 0 : -1}
                    onClick={() => setSelected(c.id)}
                  >
                    {isSelected && (
                      <img className="feats-pencil-box" src={FEATS_ART.pencilBox} alt="" />
                    )}
                    <img className="feats-seal" src={sealArt(c.id)} alt="" />
                    <span className="feats-category-text">
                      <span className="feats-category-line">
                        <span className="feats-category-name">{c.name}</span>
                        <span className="feats-category-count">
                          {done} / {total}
                        </span>
                      </span>
                      <ProgressBar value={done} goal={total} />
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        }
        right={
          <div className="screen-scope feats-page" style={artVars} role="tabpanel">
            <div className="feats-header">
              <h2 className="feats-title">{category.name}</h2>
              <span className="feats-count">
                {count.done} of {count.total}
              </span>
            </div>
            <ul className="feats-list">
              {list.map((status) => {
                const animating = anim?.featId === status.def.id;
                return (
                  <FeatSlip
                    key={status.def.id}
                    status={status}
                    // Until the ticket has torn off, the slip still shows it.
                    tearing={animating && elapsed < TEAR_MS}
                    stamping={animating && elapsed >= TEAR_MS}
                    onClaim={claim}
                  />
                );
              })}
            </ul>
          </div>
        }
      />
      <div className="screen-scope feats-fx" ref={fxRef} aria-hidden="true">
        {anim && <FlyingCoins from={anim.from} elapsed={elapsed} />}
      </div>
    </>
  );
}

function ProgressBar({ value, goal }: { value: number; goal: number }) {
  const percent = goal > 0 ? Math.min(100, (value / goal) * 100) : 0;
  const full = percent >= 100;
  return (
    <span className="feats-bar">
      <span
        className={`feats-bar-fill${full ? " done" : ""}`}
        // The groove is 8px wider than the frame's content box (4px each
        // side). Whole pixels, so the fill's edge stays sharp.
        style={{ width: `round(down, calc((100% + 8px) * ${percent / 100}), 1px)` }}
      >
        {percent > 0 && !full && <span className="feats-bar-cap" />}
      </span>
    </span>
  );
}

type FeatSlipProps = {
  status: FeatStatus;
  tearing: boolean;
  stamping: boolean;
  onClaim: (status: FeatStatus, ticket: HTMLElement) => void;
};

function FeatSlip({ status, tearing, stamping, onClaim }: FeatSlipProps) {
  const { def, progress, hidden } = status;
  // While the ticket tears off, the slip is drawn as it was (claimable).
  const state = tearing ? "claimable" : status.state;
  const claimable = state === "claimable";
  const claimed = state === "claimed";

  const fishArt = def.fishId ? specimenFish(def.fishId) : undefined;
  const icon = hidden ? (
    <img className="feats-slip-seal" src={FEATS_ART.sealLocked} alt="" />
  ) : fishArt ? (
    <img className="feats-slip-fish" src={fishArt} alt="" />
  ) : (
    <img className="feats-slip-seal" src={sealArt(def.category)} alt="" />
  );

  const name = hidden ? "???" : def.name;
  const description = hidden ? "Keep fishing..." : def.description;

  return (
    <li className={`feats-slip ${state}`}>
      <span className="feats-slip-icon">{icon}</span>
      <span className="feats-slip-text">
        <span className="feats-slip-line">
          <span className="feats-slip-name" title={name}>
            {name}
          </span>
          {claimed && (
            <img
              className={`feats-stamp${stamping ? " thump" : ""}`}
              src={FEATS_ART.stampDone}
              alt="Claimed"
            />
          )}
          {!claimed && !claimable && !hidden && <Reward amount={def.reward} />}
        </span>
        <span className="feats-slip-desc" title={description}>
          {description}
        </span>
        {claimable ? (
          <span className="feats-slip-complete">complete!</span>
        ) : (
          <span className="feats-slip-progress">
            <ProgressBar value={hidden ? 0 : progress} goal={def.goal} />
            <span className="feats-slip-count">
              {hidden ? "? / ?" : `${progress} / ${def.goal}`}
            </span>
          </span>
        )}
      </span>
      {claimable && (
        <button
          className={`feats-ticket${tearing ? " tearing" : ""}`}
          aria-label={`Claim ${def.reward} gold`}
          disabled={tearing}
          onClick={(event) => onClaim(status, event.currentTarget)}
        >
          <span className="feats-ticket-claim">claim</span>
          <Reward amount={def.reward} />
        </button>
      )}
    </li>
  );
}

function Reward({ amount }: { amount: number }) {
  return (
    <span className="feats-reward">
      <img className="feats-coin" src={SELL_ART.coin} alt="" />
      {amount}
    </span>
  );
}

// Coins spinning from the ticket to the gold counter, in an arc.
function FlyingCoins({ from, elapsed }: { from: { x: number; y: number }; elapsed: number }) {
  const coins = [];
  for (let i = 0; i < COIN_COUNT; i += 1) {
    const p = (elapsed - COIN_START - i * COIN_STAGGER) / COIN_FLIGHT;
    if (p < 0 || p >= 1) {
      continue;
    }
    const x = from.x + (GOLD_CENTRE.x - from.x) * p;
    const y = from.y + (GOLD_CENTRE.y - from.y) * p - Math.sin(Math.PI * p) * 80;
    const frame = Math.floor(elapsed / 50 + i) % 6;
    coins.push(
      <span
        key={i}
        className="feats-flying-coin"
        style={{
          // Even pixels: the coin's art is at x2.
          left: Math.round((x - 9) / 2) * 2,
          top: Math.round((y - 9) / 2) * 2,
          backgroundImage: `url("${SELL_ART.coinSpin}")`,
          backgroundPosition: `${-frame * 18}px 0`,
        }}
      />,
    );
  }
  return <>{coins}</>;
}

export default Feats;
