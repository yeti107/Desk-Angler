import { useCallback, useEffect, useRef, useState } from "react";
import type { CaughtFish } from "../../game/inventory";
import { ALL_SHOP_URLS, DOOR_ART, SELL_ART, SHOP_ART } from "./shopArt";
import { FPS, ShopEngine, ZOOM_ORIGIN, type EntranceView } from "./shopEngine";
import {
  AFTER_RARE,
  AFTER_SALE,
  ANYTHING_ELSE,
  BIG_SALE,
  BIG_SALE_GOLD,
  GOODBYES,
  GREETINGS,
  NOTHING_TO_SELL,
  pickLine,
} from "./shopLines";
import PixelButton from "./PixelButton";
import SellMenu, { type SaleInfo } from "./SellMenu";
import "./FishShop.css";

// The fish shop, opened from the journal's Sell tab. Covers the whole
// 800x600 window, outside the journal's zoom (1 CSS px = 1 screen px).
//
//   entering: journal fades to black, the shack door opens, zoom through it
//   shop:     the shopkeeper greets you; Sell fish opens the ledger
//   leaving:  a goodbye line, fade to black, back to the journal
//
// See assets/shop scene/SHOP_IMPLEMENTATION.md and
// assets/sell menu ui/SELL_MENU_IMPLEMENTATION.md.

type FishShopProps = {
  inventory: CaughtFish[];
  gold: number;
  // Card key (see marketGroupKey) -> how many to sell. Same as the Market.
  onSell: (selection: Record<string, number>) => void;
  // The fade back to the journal has finished.
  onClose: () => void;
};

// At the counter (dialogue box), in the sell menu, or saying goodbye.
type Mode = "counter" | "menu" | "goodbye";

const MS_PER_FRAME = 1000 / FPS;
// How long the goodbye line stays up once typed, before the fade (frames).
const GOODBYE_HOLD = 24;

function FishShop({ inventory, gold, onSell, onClose }: FishShopProps) {
  const [reducedMotion] = useState(
    () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false,
  );
  const [engine] = useState(() => new ShopEngine(reducedMotion));
  const [, setFrame] = useState(0);
  const [mode, setMode] = useState<Mode>("counter");
  const greeted = useRef(false);
  const goodbyeDoneAt = useRef(-1);
  const modeRef = useRef(mode);
  modeRef.current = mode;
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  // The shop takes keyboard focus (from the journal's Sell tab), so Enter
  // and Space reach the dialogue.
  const rootRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    rootRef.current?.focus();
  }, []);

  // Load every layer, then let the entrance past the black hold. The 30 fps
  // loop starts straight away so the journal fades out on the click.
  useEffect(() => {
    let cancelled = false;
    Promise.all(
      ALL_SHOP_URLS.map((url) => {
        const img = new Image();
        img.src = url;
        return img.decode().catch(() => undefined);
      }),
    ).then(() => {
      if (!cancelled) {
        engine.artLoaded = true;
      }
    });

    let raf = 0;
    let last = performance.now();
    let carry = 0;
    let closed = false;
    const loop = (now: number) => {
      carry += now - last;
      last = now;
      let steps = 0;
      while (carry >= MS_PER_FRAME && steps < 3) {
        engine.tick();
        carry -= MS_PER_FRAME;
        steps += 1;

        // He greets you once the shop is in view.
        if (engine.phase === "shop" && !greeted.current) {
          greeted.current = true;
          engine.say(pickLine(GREETINGS));
        }
        // After the goodbye line has been up a moment, fade out.
        if (modeRef.current === "goodbye" && engine.phase === "shop" && engine.speechDone) {
          if (goodbyeDoneAt.current < 0) {
            goodbyeDoneAt.current = engine.t;
          } else if (engine.t - goodbyeDoneAt.current >= GOODBYE_HOLD) {
            engine.leave();
          }
        }
        if (engine.phase === "done" && !closed) {
          closed = true;
          onCloseRef.current();
        }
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

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
    };
  }, [engine]);

  // ---------- Choices and the sell menu ----------

  function sellFish() {
    setMode("menu");
    engine.say(inventory.length === 0 ? [pickLine(NOTHING_TO_SELL)] : []);
  }

  function leave() {
    setMode("goodbye");
    goodbyeDoneAt.current = -1;
    engine.say([pickLine(GOODBYES)]);
  }

  // Stable for SellMenu's memo, so it doesn't redraw 30 times a second.
  const closeMenu = useCallback(() => {
    setMode("counter");
    engine.say([pickLine(ANYTHING_ELSE)]);
    rootRef.current?.focus();
  }, [engine]);

  const onSold = useCallback(
    ({ earned, rare }: SaleInfo) => {
      const lines = rare ? AFTER_RARE : earned >= BIG_SALE_GOLD ? BIG_SALE : AFTER_SALE;
      engine.say([pickLine(lines)]);
    },
    [engine],
  );

  // Click or Enter on the dialogue: finish the line, or the next line. During
  // the goodbye, a click skips straight to the fade.
  function advanceDialogue() {
    if (mode === "goodbye" && engine.speechDone) {
      engine.leave();
      return;
    }
    engine.advance();
  }

  // ---------- Drawing ----------

  const entering = engine.phase === "entering";
  const view: EntranceView = entering
    ? engine.entrance
    : { scene: "shop", doorFrame: 5, zoom: 1, black: 0, warm: 0 };
  let black = view.black;
  let showShop = view.scene === "shop";
  if (engine.phase === "leaving" || engine.phase === "done") {
    const leaving = engine.leaving;
    black = leaving.black;
    showShop = leaving.showShop;
  }

  const line = engine.line;
  const text = line ? line.text.slice(0, engine.shownChars) : "";
  const interactive = engine.phase === "shop";
  const showBox = showShop && mode !== "menu" && line !== undefined;
  const showChoices = interactive && mode === "counter" && engine.speechDone;

  return (
    <div
      ref={rootRef}
      className={`fs-window${engine.phase === "leaving" && !showShop ? " is-revealing" : ""}`}
      onClick={entering ? () => engine.skipEntrance() : undefined}
      onKeyDown={(event) => {
        if (!interactive || mode === "menu") {
          return;
        }
        if (event.key === "Enter" || event.key === " ") {
          // A focused choice button handles its own Enter/Space.
          if ((event.target as HTMLElement).tagName !== "BUTTON") {
            event.preventDefault();
            advanceDialogue();
          }
        }
      }}
      tabIndex={-1}
    >
      {view.scene === "door" && <DoorScene engine={engine} view={view} />}

      {showShop && (
        <div className="fs-scene">
          <img className="fs-layer" src={SHOP_ART.background} alt="" />
          {!reducedMotion && (
            <>
              <img className="fs-layer" src={SHOP_ART.lanternLight[engine.lightFrame]} alt="" />
              <img className="fs-layer" src={SHOP_ART.lanternFlame[engine.flameFrame]} alt="" />
              <img className="fs-layer" src={SHOP_ART.windowRain[engine.windowRainFrame]} alt="" />
            </>
          )}
          {reducedMotion && (
            <>
              <img className="fs-layer" src={SHOP_ART.lanternLight[0]} alt="" />
              <img className="fs-layer" src={SHOP_ART.lanternFlame[0]} alt="" />
            </>
          )}

          {/* The shopkeeper and his face overlays move together. */}
          <div
            className="fs-keeper"
            style={{ transform: `translateY(${-4 * engine.breathLift}px)` }}
          >
            <img className="fs-layer" src={SHOP_ART.keeper} alt="" />
            {engine.eyes === "half" && <img className="fs-layer" src={SHOP_ART.eyesHalf} alt="" />}
            {engine.eyes === "closed" && (
              <img className="fs-layer" src={SHOP_ART.eyesClosed} alt="" />
            )}
            {engine.mouth === 1 && <img className="fs-layer" src={SHOP_ART.mouth1} alt="" />}
            {engine.mouth === 2 && <img className="fs-layer" src={SHOP_ART.mouth2} alt="" />}
          </div>

          <img className="fs-layer" src={SHOP_ART.counter} alt="" />
          <img className="fs-layer" src={SHOP_ART.props} alt="" />

          {showBox && (
            <div
              className="fs-dialogue"
              onClick={interactive ? advanceDialogue : undefined}
              aria-live="polite"
            >
              <p className="fs-dialogue-text">
                {text}
                {/* The rest of the line, invisible, so the words don't jump
                    to the next line as they type. */}
                <span className="fs-dialogue-rest" aria-hidden="true">
                  {line.text.slice(text.length)}
                </span>
              </p>
              {interactive && !engine.isTyping && !engine.speechDone && (
                <span className="fs-dialogue-next" aria-hidden="true">
                  ▼
                </span>
              )}
              {showChoices && (
                <div className="fs-choices" onClick={(event) => event.stopPropagation()}>
                  <PixelButton
                    art={SELL_ART.btnPlain}
                    width={160}
                    height={40}
                    label="Sell fish"
                    autoFocus
                    onClick={sellFish}
                  />
                  <PixelButton
                    art={SELL_ART.btnPlain}
                    width={160}
                    height={40}
                    label="Leave"
                    onClick={leave}
                  />
                </div>
              )}
            </div>
          )}

          {/* While the ledger is open, he talks in a bubble on the wall. */}
          {mode === "menu" && line && (
            <div className="fs-bubble" aria-live="polite">
              {text}
              <span className="fs-dialogue-rest" aria-hidden="true">
                {line.text.slice(text.length)}
              </span>
            </div>
          )}

          {mode === "menu" && (
            <SellMenu
              inventory={inventory}
              gold={gold}
              onSell={onSell}
              onSold={onSold}
              onClose={closeMenu}
            />
          )}
        </div>
      )}

      {view.warm > 0 && <div className="fs-wash fs-wash-warm" style={{ opacity: view.warm }} />}
      {black > 0 && <div className="fs-wash fs-wash-black" style={{ opacity: black }} />}
    </div>
  );
}

// The shack front in the rain, its door swinging open, then the zoom
// through the doorway.
function DoorScene({ engine, view }: { engine: ShopEngine; view: EntranceView }) {
  return (
    <div
      className="fs-scene"
      style={{
        transform: view.zoom === 1 ? undefined : `scale(${view.zoom})`,
        transformOrigin: `${ZOOM_ORIGIN.x}px ${ZOOM_ORIGIN.y}px`,
      }}
    >
      <img className="fs-layer" src={DOOR_ART.exterior} alt="" />
      <img className="fs-layer" src={DOOR_ART.glimpse} alt="" />
      <img className="fs-layer" src={DOOR_ART.spill[view.doorFrame]} alt="" />
      <img className="fs-layer" src={DOOR_ART.leaf[view.doorFrame]} alt="" />
      {!engine.reducedMotion && (
        <img className="fs-layer" src={DOOR_ART.rain[engine.doorRainFrame]} alt="" />
      )}
    </div>
  );
}

export default FishShop;
