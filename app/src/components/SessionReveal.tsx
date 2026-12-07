import { useRef, useState } from "react";
import { getFish } from "../game/fish";
import { describeSize, getPrice, type CaughtFish } from "../game/inventory";
import FishSprite from "./FishSprite";
import { FISH_CARD_ART } from "./cardArt";
import FishCard from "./FishCard";
import "./SessionReveal.css";

// The most face-down cards drawn in the pile. More catches than this still
// work; the pile just stops growing.
const MAX_PILE_LAYERS = 6;
// Dragging a face-up card tilts it: this many degrees per pixel dragged, up
// to the most it tilts. A press that moves less than DRAG_START_PX is still a
// tap (flip / next card).
const DEGREES_PER_PIXEL = 0.35;
const MAX_TILT_DEGREES = 30;
const DRAG_START_PX = 4;
// How many pixel sparkles burst out when a shiny is flipped.
const BURST_SPARKLES = 14;

type SessionRevealProps = {
  // This session's catches, in the order they were caught. Must not be empty:
  // App shows "Nothing bit this time" instead.
  catches: CaughtFish[];
};

// The end-of-session reveal: one big face-down card at a time. Tap to flip
// it, tap again to move on to the next one. Good catches (rare, legendary,
// shiny) glow or shake while still face-down, as a hint.
function SessionReveal({ catches }: SessionRevealProps) {
  // [1] Which catch the big card is showing, counting from 0.
  const [index, setIndex] = useState(0);
  // [2] Whether that card has been flipped face-up yet.
  const [flipped, setFlipped] = useState(false);
  // Whether the flipped card has finished landing, so it can be tilted
  // without fighting the flip and slam animations.
  const [canTilt, setCanTilt] = useState(false);
  // Whether the card is being dragged to tilt it.
  const [tilting, setTilting] = useState(false);
  // Where a press on the card started, and whether it has moved far enough
  // to be a drag (then letting go doesn't count as a tap).
  const press = useRef<{ x: number; y: number; dragged: boolean } | null>(null);
  const skipNextTap = useRef(false);

  // [3] Worked out from the state above, not stored: once the index has gone
  // past the last catch, every card has been seen.
  const done = index >= catches.length;
  const current = catches[index];

  // [4] Tapping the big card: flip it if it's face-down, otherwise move on to
  // the next catch (which starts face-down).
  function tapCard() {
    if (skipNextTap.current) {
      skipNextTap.current = false;
      return;
    }
    if (!flipped) {
      setFlipped(true);
    } else {
      setIndex(index + 1);
      setFlipped(false);
      setCanTilt(false);
      setTilting(false);
    }
  }

  // The big slam is the last part of a holo card's flip (only shinies and
  // legendaries get it). Once it ends, the card is free to tilt.
  // The target check ignores animations on the elements inside the card.
  function finishLanding(event: React.AnimationEvent<HTMLButtonElement>) {
    if (
      event.target === event.currentTarget &&
      event.animationName === "reveal-slam-big"
    ) {
      setCanTilt(true);
    }
  }

  // Other cards are free once the flip itself has finished turning.
  function finishFlip(event: React.TransitionEvent<HTMLButtonElement>) {
    const isHolo = current.isShiny || getFish(current.fishId)?.rarity === "legendary";
    if (
      flipped &&
      !isHolo &&
      event.propertyName === "transform" &&
      (event.target as HTMLElement).classList.contains("reveal-card-inner")
    ) {
      setCanTilt(true);
    }
  }

  // Tilts the card: x tips the top towards or away from you, y turns it
  // left or right (degrees). The foil and glare move with it. Setting the
  // variables directly avoids a React re-render on every mouse movement.
  function setTilt(element: HTMLElement, x: number, y: number) {
    const style = element.style;
    style.setProperty("--tilt-x", `${x}deg`);
    style.setProperty("--tilt-y", `${y}deg`);
    style.setProperty("--holo-x", `${50 + (y / MAX_TILT_DEGREES) * 50}%`);
    style.setProperty("--holo-y", `${50 - (x / MAX_TILT_DEGREES) * 50}%`);
  }

  function clampTilt(degrees: number) {
    return Math.max(-MAX_TILT_DEGREES, Math.min(MAX_TILT_DEGREES, degrees));
  }

  // Pressing on a face-up card that has landed starts a possible drag.
  function startPress(event: React.PointerEvent<HTMLButtonElement>) {
    skipNextTap.current = false;
    if (!canTilt || event.button !== 0) {
      return;
    }
    event.currentTarget.setPointerCapture(event.pointerId);
    press.current = { x: event.clientX, y: event.clientY, dragged: false };
  }

  // Dragging right turns the card right; dragging up tips the top back.
  function dragCard(event: React.PointerEvent<HTMLButtonElement>) {
    const start = press.current;
    if (!start) {
      return;
    }
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (!start.dragged && Math.hypot(dx, dy) < DRAG_START_PX) {
      return;
    }
    start.dragged = true;
    setTilting(true);
    setTilt(
      event.currentTarget,
      clampTilt(-dy * DEGREES_PER_PIXEL),
      clampTilt(dx * DEGREES_PER_PIXEL),
    );
  }

  // Letting go: the card settles back to facing forward. If it was dragged,
  // the click that follows isn't a tap.
  function endPress(event: React.PointerEvent<HTMLButtonElement>) {
    const start = press.current;
    press.current = null;
    if (!start?.dragged) {
      return;
    }
    skipNextTap.current = event.type === "pointerup";
    const style = event.currentTarget.style;
    style.removeProperty("--holo-x");
    style.removeProperty("--holo-y");
    style.removeProperty("--tilt-x");
    style.removeProperty("--tilt-y");
    setTilting(false);
  }

  // [5] Skip to the end. Jumping the index past the last catch makes `done`
  // true, so the summary shows.
  function revealAll() {
    setIndex(catches.length);
    setFlipped(false);
  }

  if (done) {
    const total = catches.reduce((sum, caught) => sum + getPrice(caught), 0);
    return (
      <div className="reveal-summary">
        <p className="reveal-summary-total">
          {catches.length} fish · worth {total} gold
        </p>
        <ul className="catch-list">
          {catches.map((caught) => (
            <CatchRow key={caught.id} caught={caught} />
          ))}
        </ul>
      </div>
    );
  }

  // [6] The cards already flipped, for the little row under the big card.
  const seen = catches.slice(0, flipped ? index + 1 : index);

  const fish = getFish(current.fishId);
  const rarity = fish?.rarity ?? "common";
  // The fish's hand-drawn card art, if it has any yet.
  const art = fish ? FISH_CARD_ART[fish.id] : undefined;
  const cardClasses = [
    "reveal-card",
    `reveal-${rarity}`,
    current.isShiny ? "reveal-shiny" : "",
    current.isShiny || rarity === "legendary" ? "reveal-holo" : "",
    flipped ? "is-flipped" : "",
    canTilt ? "can-tilt" : "",
    tilting ? "is-tilting" : "",
  ].join(" ");

  // [7] How many face-down cards are still waiting under the top one. The
  // pile only draws a few, so a huge haul doesn't fill the screen.
  const underneath = catches.length - index - 1;
  const isLastCard = underneath === 0;
  const pileLayers = Math.min(underneath, MAX_PILE_LAYERS);

  // [8] Good fish get slammed down onto the pile when flipped, which makes
  // the cards underneath jolt. A legendary slams harder.
  const isLegendary = rarity === "legendary";
  const isGood = current.isShiny || rarity === "rare" || isLegendary;
  const stackClasses = [
    "reveal-stack",
    flipped && isGood ? "is-slammed" : "",
    isLegendary || current.isShiny ? "slam-big" : "",
  ].join(" ");

  return (
    <div className="reveal">
      <p className="reveal-count muted">
        {index + 1} of {catches.length}
      </p>

      <div className={stackClasses}>
        {/* The face-down cards still to come, drawn behind the top card. */}
        <span className="reveal-pile" aria-hidden="true">
          {/* Deepest card first, so each card is drawn over the one below. */}
          {Array.from({ length: pileLayers }, (_, i) => (
            <span
              key={i}
              className="reveal-pile-card"
              style={{ "--layer": pileLayers - i } as React.CSSProperties}
            />
          ))}
        </span>

        {/* The key gives each catch a fresh card, so a new card starts
            face-down instead of animating back from face-up. */}
        <button
          key={current.id}
          className={cardClasses}
          onClick={tapCard}
          onAnimationEnd={finishLanding}
          onTransitionEnd={finishFlip}
          onPointerDown={startPress}
          onPointerMove={dragCard}
          onPointerUp={endPress}
          onPointerCancel={endPress}
          aria-label={flipped ? `${fish?.name ?? "Unknown fish"}. ${isLastCard ? "Finish" : "Next card"}` : "Face-down card. Flip it"}
        >
          <span className="reveal-card-inner">
            <span className="reveal-face reveal-back" aria-hidden="true" />
            <span className={`reveal-face reveal-front${art ? " has-art" : ""}`}>
              {fish && art ? (
                <FishCard fish={fish} shiny={current.isShiny} />
              ) : (
                <>
                  {fish && (
                    <FishSprite fish={fish} size={112} shiny={current.isShiny} />
                  )}
                  <span className="reveal-name">{fish?.name ?? "Unknown fish"}</span>
                  <span className="pill-row">
                    <span className={`rarity rarity-${rarity}`}>{rarity}</span>
                    {current.isShiny && (
                      <span className="rarity rarity-shiny">shiny</span>
                    )}
                  </span>
                  <span className="fish-size">{describeSize(current)}</span>
                </>
              )}
            </span>
          </span>

          {/* The flash and sparkles when a shiny turns over. */}
          {current.isShiny && flipped && (
            <span className="reveal-burst" aria-hidden="true">
              {Array.from({ length: BURST_SPARKLES }, (_, i) => (
                <span
                  key={i}
                  style={
                    {
                      "--angle": `${(360 / BURST_SPARKLES) * i}deg`,
                      "--distance": `${130 + (i % 3) * 28}px`,
                    } as React.CSSProperties
                  }
                />
              ))}
            </span>
          )}
        </button>

        {/* The golden shockwave as a legendary hits the pile. */}
        {isLegendary && flipped && (
          <span
            key={`${current.id}-shockwave`}
            className="reveal-shockwave"
            aria-hidden="true"
          >
            <span />
            <span />
            <span />
          </span>
        )}
      </div>

      {/* The art card has no room for the size, so it goes under the card.
          The line is always there, so the prompt doesn't jump on the flip. */}
      <p className="reveal-size muted">
        {flipped && art ? describeSize(current) : ""}
      </p>

      <p className="reveal-prompt muted">
        {flipped ? (isLastCard ? "Tap to finish" : "Tap for the next one") : "Tap to flip"}
      </p>

      {seen.length > 0 && (
        <ul className="reveal-seen" aria-label="Already revealed">
          {seen.map((caught) => {
            const seenFish = getFish(caught.fishId);
            return (
              <li key={caught.id} title={seenFish?.name}>
                {seenFish && (
                  <FishSprite fish={seenFish} size={28} shiny={caught.isShiny} />
                )}
              </li>
            );
          })}
        </ul>
      )}

      <button className="reveal-skip" onClick={revealAll}>
        Reveal all
      </button>
    </div>
  );
}

// One line of the summary list. The same layout the end screen used before
// the reveal existed.
function CatchRow({ caught }: { caught: CaughtFish }) {
  const fish = getFish(caught.fishId);
  return (
    <li className={caught.isShiny ? "shiny-row" : undefined}>
      <span className="fish-line">
        {fish && <FishSprite fish={fish} size={32} shiny={caught.isShiny} />}
        {fish ? fish.name : "Unknown fish"}
        <span className="fish-size">{describeSize(caught)}</span>
      </span>
      <span className="pill-row">
        {fish && (
          <span className={`rarity rarity-${fish.rarity}`}>{fish.rarity}</span>
        )}
        {caught.isShiny && <span className="rarity rarity-shiny">shiny</span>}
      </span>
    </li>
  );
}

export default SessionReveal;
