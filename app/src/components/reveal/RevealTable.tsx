import { memo, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { getFish } from "../../game/fish";
import { describeSize, type CaughtFish } from "../../game/inventory";
import { getCardProps, templateLayer, type CardProps } from "../cardArt";
import FishCard from "../FishCard";
import { ALL_ART_URLS, ART, SHEET, SIZE, type PipName } from "./revealArt";
import {
  FPS,
  PILE_X,
  PILE_Y,
  RevealEngine,
  moteFrame,
  sparkleFrame,
  type CardDraw,
  type FxSprite,
  type RevealCard,
} from "./revealEngine";
import "./RevealTable.css";

// The end-of-session reveal: a full-window table (800x600) the session's
// cards are dealt onto. Click the top card to flip it, or "reveal all".
// Revealed cards line up in a haul row, then fan out over a summary plaque.
//
// The table is drawn at 4x (200x150 art) and the cards at 2x, popping up to
// 3x while they flip. The animation itself is in revealEngine.ts; this just
// steps it 15 times a second and draws what it says.

type RevealTableProps = {
  // This session's catches, in the order they were caught (the first is on
  // top of the pile). Must not be empty.
  catches: CaughtFish[];
  // Catch ids that were the first-ever catch of their species.
  newIds: string[];
  // Lays the messy pile out the same way every time for this session.
  seed: string;
  // The player clicked past the summary.
  onDone: () => void;
};

const MS_PER_FRAME = 1000 / FPS;
const PIP_ORDER: PipName[] = ["common", "uncommon", "rare", "epic", "legendary", "shiny", "new"];

// Rounds to the card's 2 px grid, as the art kit's previews do.
const snap2 = (n: number) => Math.round(n / 2) * 2;
// Rounds to the table's 4 px grid.
const snap4 = (n: number) => Math.round(n / 4) * 4;

// One frame of a sprite sheet (2x or 4x file) as a div's background.
// `w`/`h` are the frame's native size; `scale` is screen px per native px.
function sheetStyle(
  url: string,
  sheet: { w: number; h: number; frames: number },
  frame: number,
  scale: number,
): CSSProperties {
  const w = sheet.w * scale;
  const h = sheet.h * scale;
  return {
    width: w,
    height: h,
    backgroundImage: `url("${url}")`,
    backgroundSize: `${w * sheet.frames}px ${h}px`,
    backgroundPosition: `${-frame * w}px 0`,
  };
}

function RevealTable({ catches, newIds, seed, onDone }: RevealTableProps) {
  // The cards, and each one's front (built once, so FishCard doesn't
  // re-measure its text every frame).
  const { cards, fronts } = useMemo(() => {
    const fronts = new Map<string, CardProps | null>();
    const cards: RevealCard[] = catches.map((caught) => {
      const fish = getFish(caught.fishId);
      const shiny = caught.isShiny ?? false;
      fronts.set(caught.id, fish ? getCardProps(fish, { shiny }) : null);
      return {
        catch: caught,
        rarity: fish?.rarity ?? "common",
        shiny,
        isNew: newIds.includes(caught.id),
      };
    });
    return { cards, fronts };
    // Only the first render's catches matter: the session is over.
  }, []);

  const [reducedMotion] = useState(
    () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false,
  );
  const [engine] = useState(() => new RevealEngine(cards, seed, reducedMotion));
  // Bumped every tick to redraw.
  const [, setFrame] = useState(0);
  // The fanned card being looked at close up, if any.
  const [detail, setDetail] = useState<RevealCard | null>(null);
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;

  // Load every sprite and card front first, so nothing flickers in mid-flip,
  // then deal and run the 15 fps loop.
  useEffect(() => {
    let cancelled = false;
    let raf = 0;
    const urls = [...ALL_ART_URLS];
    for (const front of fronts.values()) {
      if (front) {
        if (front.artSrc) {
          urls.push(front.artSrc);
        }
        for (const layer of ["frame", "banner", "box"] as const) {
          urls.push(templateLayer(front.kind, layer, front.rarity, front.shiny));
        }
      }
    }
    const loads = urls.map((url) => {
      const img = new Image();
      img.src = url;
      return img.decode().catch(() => undefined);
    });

    Promise.all(loads).then(() => {
      if (cancelled) {
        return;
      }
      engine.start();
      let last = performance.now();
      let carry = 0;
      const loop = (now: number) => {
        carry += now - last;
        last = now;
        // Catch up at most a few frames after a stall, rather than racing.
        let steps = 0;
        while (carry >= MS_PER_FRAME && steps < 3) {
          engine.tick();
          carry -= MS_PER_FRAME;
          steps += 1;
        }
        if (steps === 3) {
          carry = 0;
        }
        if (steps > 0) {
          setFrame((n) => n + 1);
        }
        raf = requestAnimationFrame(loop);
      };
      raf = requestAnimationFrame(loop);
    });

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
    };
  }, [engine, fronts]);

  const inSummary = engine.phase === "summary";
  const [shakeX, shakeY] = engine.shakeOffset;
  const lanternFrame = Math.floor(engine.t / 2) % 8;
  const front = (card: RevealCard) => fronts.get(card.catch.id) ?? null;

  function finish() {
    if (inSummary && !detail) {
      onDoneRef.current();
    }
  }

  const counts: Record<PipName, number> = {
    common: 0,
    uncommon: 0,
    rare: 0,
    epic: 0,
    legendary: 0,
    shiny: 0,
    new: 0,
  };
  for (const card of cards) {
    counts[card.rarity] += 1;
    if (card.shiny) {
      counts.shiny += 1;
    }
    if (card.isNew) {
      counts.new += 1;
    }
  }

  const plaqueW = SIZE.plaque.w * 2;
  const plaqueH = SIZE.plaque.h * 2;
  const plaqueLeft = 400 - plaqueW / 2;
  const plaqueTop = 520 - plaqueH / 2;

  return (
    <div
      className="rv-window"
      onClick={finish}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          if (detail) {
            setDetail(null);
          } else {
            finish();
          }
        }
      }}
    >
      {/* Shaking moves the whole scene, not just the card. */}
      <div className="rv-scene" style={{ transform: `translate(${shakeX}px, ${shakeY}px)` }}>
        <img className="rv-full" src={ART.table} alt="" />

        {/* The lantern's flickering light pool, over the table and under
            the cards. All 8 frames stay loaded; one shows at a time. */}
        {!reducedMotion &&
          ART.lantern.map((src, i) => (
            <img
              key={src}
              className="rv-full"
              src={src}
              alt=""
              style={{ visibility: i === lanternFrame ? "visible" : "hidden" }}
            />
          ))}

        {engine.motes.map((mote, i) => {
          const frame = moteFrame(mote);
          if (frame === null) {
            return null;
          }
          const size = SHEET.dustMotes.w * 4;
          return (
            <span
              key={i}
              className="rv-sprite"
              style={{
                ...sheetStyle(ART.dustMotes, SHEET.dustMotes, frame, 4),
                left: snap4(mote.x - size / 2),
                top: snap4(mote.y - size / 2),
              }}
            />
          );
        })}

        {/* The haul row, then (after the last card) the fan. */}
        {engine.haul.map((h) => (
          <CardView
            key={h.card.catch.id}
            front={front(h.card)}
            t={engine.t}
            d={{
              card: h.card,
              face: { kind: "front", width: 1, dark: 0 },
              x: h.x,
              y: h.y,
              scale: 1,
              lift: 0,
              angle: h.angle,
              glow: [],
              rays: [],
              glint: null,
              flash: 0,
              seal: h.card.isNew ? 1 : null,
            }}
            onClick={inSummary ? () => setDetail(h.card) : undefined}
          />
        ))}

        {/* The face-down pile, deepest first. */}
        {engine.visiblePile.map((entry) => (
          <span
            key={entry.card.catch.id}
            className="rv-pile-card"
            style={{
              left: snap2(PILE_X + entry.dx - 100),
              top: snap2(PILE_Y + entry.dy - 140),
            }}
          >
            <img
              src={ART.back}
              alt=""
              style={entry.angle ? { transform: `rotate(${entry.angle}deg)` } : undefined}
            />
          </span>
        ))}

        {engine.summaryAlpha !== null && (
          <div
            className="rv-plaque"
            style={{
              left: plaqueLeft,
              top: plaqueTop,
              width: plaqueW,
              height: plaqueH,
              opacity: engine.summaryAlpha,
            }}
          >
            <img className="rv-full" src={ART.plaque} alt="" />
            {PIP_ORDER.map((pip, i) => (
              <span
                key={pip}
                className="rv-pip"
                style={{ left: (12 + i * 24) * 2 - SIZE.pip.w, top: 13 * 2 - SIZE.pip.h }}
                title={pip}
              >
                <img src={ART.pip[pip]} alt={pip} />
                <span className="rv-pip-count">{counts[pip]}</span>
              </span>
            ))}
          </div>
        )}

        {/* The cards being animated: dealt, hovered, flipping, gliding. */}
        {engine.actives.map((d) => (
          <CardView key={d.card.catch.id} d={d} front={front(d.card)} t={engine.t} />
        ))}

        {engine.fx.map((fx, i) => (
          <FxView key={i} fx={fx} />
        ))}

        {engine.sparkles.map((s, i) =>
          s.age < 0 ? null : (
            <span
              key={i}
              className="rv-sprite"
              style={{
                ...sheetStyle(ART.sparkle[s.colour], SHEET.sparkle, sparkleFrame(s), 2),
                left: snap2(s.x - SHEET.sparkle.w),
                top: snap2(s.y - SHEET.sparkle.h),
              }}
            />
          ),
        )}
      </div>

      {/* The top card's click target. It stays put while the card is busy,
          so hovering carries straight on to the next card. */}
      {engine.phase === "ready" && engine.pile.length > 0 && (
        <button
          className="rv-top-hit"
          style={{ left: PILE_X - 100, top: PILE_Y - 140 }}
          aria-disabled={!engine.canClickTop}
          aria-label={`Face-down card, ${engine.pile.length} left. Flip it`}
          onPointerEnter={() => engine.setHover(true)}
          onPointerLeave={() => engine.setHover(false)}
          onFocus={() => engine.setHover(true)}
          onBlur={() => engine.setHover(false)}
          onClick={(event) => {
            event.stopPropagation();
            engine.revealTop();
          }}
        />
      )}

      {engine.showRevealAll && (
        <button
          className="rv-reveal-all"
          style={{
            left: 60 - SIZE.button.w,
            top: 552 - SIZE.button.h,
            width: SIZE.button.w * 2,
            height: SIZE.button.h * 2,
          }}
          aria-label="Reveal all"
          title="Reveal all"
          disabled={!engine.canRevealAll}
          onClick={(event) => {
            event.stopPropagation();
            engine.revealAll();
          }}
        />
      )}

      {inSummary && !detail && (
        <button className="rv-continue" onClick={finish}>
          Click a card to look closer · Continue
        </button>
      )}

      {detail && (
        <div
          className="rv-detail"
          onClick={(event) => {
            event.stopPropagation();
            setDetail(null);
          }}
        >
          {front(detail) ? (
            <FishCard {...front(detail)!} scale={3} />
          ) : (
            <p>Unknown fish</p>
          )}
          <p className="rv-detail-size">{describeSize(detail.catch)}</p>
        </div>
      )}
    </div>
  );
}

// ---------- One card ----------

type CardViewProps = {
  d: CardDraw;
  front: CardProps | null;
  // The engine's frame count, for looping the rays.
  t: number;
  // Makes the card a button (the summary fan).
  onClick?: () => void;
};

// A card centred on (x, y - lift), with everything that rides on it: rays
// behind, then its shadow, glow, face, glint, flash and NEW seal.
function CardView({ d, front, t, onClick }: CardViewProps) {
  const s = d.scale;
  const w = Math.round(100 * s);
  const h = Math.round(140 * s);
  const half = (n: number) => Math.round(n / 2);
  const cx = snap2(d.x);
  const cy = snap2(d.y - d.lift);
  const face = d.face;
  const faceSrc =
    face.kind === "back"
      ? ART.back
      : face.kind === "flip"
        ? ART.flipBack[face.frame]
        : face.kind === "edge"
          ? ART.flipEdge
          : null;
  const squash = face.kind === "front" && face.width < 1 ? `scaleX(${face.width})` : undefined;
  const dark = face.kind === "front" ? face.dark : 0;

  // The shadow stays on the table while the card lifts. In flight (deal-in)
  // it's lighter and pushed further out.
  const flight = d.inFlight ?? 0;
  const shadowAlpha = d.inFlight !== undefined ? 0.32 : Math.max(0.18, 0.45 - d.lift / 300);
  const shadowX = 4 + Math.floor(d.lift / 3) + Math.round(14 * flight);
  const shadowY = 6 + Math.floor(d.lift / 4) + d.lift + Math.round(22 * flight);
  const shadowMask = `url("${faceSrc ?? ART.back}")`;

  const glowW = SIZE.glow.w * s;
  const glowH = SIZE.glow.h * s;
  const raysSize = SHEET.rays.w * s;
  const glintW = SHEET.glint.w * s;
  const glintH = SHEET.glint.h * s;

  const faceContent = faceSrc ? (
    <img src={faceSrc} alt="" />
  ) : front ? (
    <CardFront front={front} scale={s} />
  ) : (
    <img src={ART.back} alt="" />
  );
  const faceStyle: CSSProperties = {
    left: -half(w),
    top: -half(h),
    width: w,
    height: h,
    transform: squash,
    filter: dark > 0 ? `brightness(${1 - dark})` : undefined,
  };

  return (
    <div
      className="rv-anchor"
      style={{ left: cx, top: cy, transform: d.angle ? `rotate(${d.angle}deg)` : undefined }}
    >
      {d.rays.map(([name, alpha]) => (
        <span
          key={name}
          className="rv-sprite"
          style={{
            ...sheetStyle(ART.rays[name], SHEET.rays, t % 6, s),
            left: -half(raysSize),
            top: -half(raysSize),
            opacity: alpha,
          }}
        />
      ))}

      <span
        className="rv-shadow"
        style={{
          left: -half(w) + shadowX,
          top: -half(h) + shadowY,
          width: w,
          height: h,
          background: `rgba(5, 3, 4, ${shadowAlpha})`,
          WebkitMaskImage: shadowMask,
          maskImage: shadowMask,
          transform: squash,
        }}
      />

      {d.glow.map(([name, alpha]) => (
        <img
          key={name}
          className="rv-sprite"
          src={ART.glow[name]}
          alt=""
          style={{
            left: -half(glowW),
            top: -half(glowH),
            width: glowW,
            height: glowH,
            opacity: Math.max(0, Math.min(1, alpha)),
          }}
        />
      ))}

      {onClick ? (
        <button
          className="rv-face rv-face-button"
          style={faceStyle}
          aria-label={`${front?.name ?? "Unknown fish"}. Look closer`}
          onClick={(event) => {
            event.stopPropagation();
            onClick();
          }}
        >
          {faceContent}
        </button>
      ) : (
        <span className="rv-face" style={faceStyle}>
          {faceContent}
        </span>
      )}

      {d.glint && (
        <span
          className="rv-sprite"
          style={{
            ...sheetStyle(ART.glint[d.glint[0]], SHEET.glint, d.glint[1], s),
            left: -half(glintW),
            top: -half(glintH),
          }}
        />
      )}

      {d.flash > 0 && (
        <img
          className="rv-sprite"
          src={ART.flash}
          alt=""
          style={{ left: -half(w), top: -half(h), width: w, height: h, opacity: d.flash }}
        />
      )}

      {d.seal !== null && (
        <img
          className="rv-sprite"
          src={ART.seal}
          alt="New"
          style={{
            // The seal's centre sits at card-native (88, 9).
            left: Math.round((88 - 50) * s - (SIZE.seal.w * s * d.seal) / 2),
            top: Math.round((9 - 70) * s - (SIZE.seal.h * s * d.seal) / 2),
            width: Math.round(SIZE.seal.w * s * d.seal),
            height: Math.round(SIZE.seal.h * s * d.seal),
          }}
        />
      )}
    </div>
  );
}

// The fish side of a card. Memoised: it only redraws when the scale changes.
const CardFront = memo(function CardFront({
  front,
  scale,
}: {
  front: CardProps;
  scale: number;
}) {
  return <FishCard {...front} scale={scale} />;
});

// ---------- Effects ----------

function FxView({ fx }: { fx: FxSprite }) {
  if (fx.kind === "fleck") {
    return (
      <span
        className="rv-fleck"
        style={{ left: fx.x, top: fx.y, opacity: fx.alpha }}
      />
    );
  }
  if (fx.kind === "shockwave") {
    // Full-screen, at 4x, centred on the card.
    const w = SHEET.shockwave.w * 4;
    const h = SHEET.shockwave.h * 4;
    return (
      <span
        className="rv-sprite"
        style={{
          ...sheetStyle(ART.shockwave, SHEET.shockwave, fx.frame, 4),
          left: fx.x - w / 2,
          top: fx.y - h / 2,
        }}
      />
    );
  }
  const w = SHEET.dustPuff.w * 2;
  const h = SHEET.dustPuff.h * 2;
  return (
    <span
      className="rv-sprite"
      style={{
        ...sheetStyle(ART.dustPuff, SHEET.dustPuff, fx.frame, 2),
        left: snap2(fx.x - w / 2),
        top: snap2(fx.y - h / 2),
        transform:
          fx.flipX || fx.flipY
            ? `scale(${fx.flipX ? -1 : 1}, ${fx.flipY ? -1 : 1})`
            : undefined,
      }}
    />
  );
}

export default RevealTable;
