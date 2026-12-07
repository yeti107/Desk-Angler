import { useEffect, useRef } from "react";
import {
  type Equipped,
  type Look,
  type Slot,
  equippedItem,
  fishermanColours,
} from "../game/cosmetics";
import bodyPng from "../assets/art/angler/body.png";
import undershirtPng from "../assets/art/angler/undershirt.png";
import topPng from "../assets/art/angler/top.png";
import bottomsPng from "../assets/art/angler/bottoms.png";
import beardPng from "../assets/art/angler/beard.png";
import cigarettePng from "../assets/art/angler/cigarette.png";
import hatPng from "../assets/art/angler/hat.png";
import smokePng from "../assets/art/angler/smoke.png";
import { drawPet } from "./pixelArt";
import "./Fisherman.css";
import "./Angler.css";

// The wading angler (assets/art/wading angler final.png), standing in the
// journal's Customise page. His art is split into one layer per part, all on
// the same 64x96 grid (assets/art/angler/). Each slot's layer is drawn as
// his own art, recoloured (look.tint), or replaced by a drawing
// (look.art); see Look in game/cosmetics.ts.
//
// He moves a little: his chest rises and falls, he blinks, his eyes follow
// the mouse, the cigarette smoulders and every so often he takes a drag and
// puffs smoke out.

export const ANGLER_WIDTH = 64;
export const ANGLER_HEIGHT = 96;

type Part = "body" | "cigarette" | "smoke" | Exclude<Slot, "pet">;

// Back to front.
const LAYERS: { part: Part; src: string }[] = [
  { part: "body", src: bodyPng },
  { part: "undershirt", src: undershirtPng },
  { part: "top", src: topPng },
  { part: "bottoms", src: bottomsPng },
  { part: "beard", src: beardPng },
  { part: "cigarette", src: cigarettePng },
  { part: "hat", src: hatPng },
];

// ---------- Where things are on his 64x96 grid ----------

// Breathing lifts everything above this row by 1 pixel (head, shoulders,
// chest); the row itself is repeated to fill the gap.
const BREATH_ROW = 46;
const BREATH_MS = 3600;

// His eyes: three pixels each on row 21. Closing paints them the colour of
// his brow.
const EYES = [
  { x: 27, y: 21, width: 3 },
  { x: 35, y: 21, width: 3 },
];
const EYELID = "#4d3a39";
const BLINK_MS = 140;

// Where he looks: his eyes follow the mouse left and right (they're one
// pixel tall, so not up and down). Each eye is dark, light, dark looking
// ahead; glancing slides the dark pupil to that side.
const EYE_DARK = "#1d181a";
const EYE_LIGHT = "#7d7470";
const GAZE_PIXELS: Record<Gaze, string[]> = {
  [-1]: [EYE_DARK, EYE_LIGHT, EYE_LIGHT],
  [0]: [EYE_DARK, EYE_LIGHT, EYE_DARK],
  [1]: [EYE_LIGHT, EYE_LIGHT, EYE_DARK],
};
// Between his eyes, in his pixels.
const EYES_CENTRE_X = 32.5;
// The mouse has to be this far to one side (in his pixels) before he looks.
const GAZE_DEAD_ZONE = 6;
// After the mouse stops for this long, he looks ahead again.
const GAZE_IDLE_MS = 4000;

// The cigarette's burning tip, and the two pixels of glow above it.
const EMBER = { x: 40, y: 29 };
const EMBER_GLOW = [
  { x: 39, y: 28 },
  { x: 40, y: 28 },
];
// Where smoke leaves: the tip, and his mouth when he breathes it out.
const TIP_SMOKE = { x: 41, y: 27 };
const MOUTH = { x: 33, y: 28 };

// A drag: the tip glows bright, then a moment later he puffs out smoke.
const DRAG_EVERY_MS = 7000;
const DRAG_MS = 900;
const PUFF_DELAY_MS = 700;

// Smoke colours, from the wisp in his art: newest first.
const SMOKE = ["#9a98a0", "#8c8a92", "#7c7a84", "#6c6a74"];

const FRAME_MS = 100;

// ---------- Loading and recolouring the layers ----------

const images = new Map<string, Promise<HTMLImageElement>>();

function loadImage(src: string) {
  let image = images.get(src);
  if (!image) {
    image = new Promise((resolve, reject) => {
      const element = new Image();
      element.onload = () => resolve(element);
      element.onerror = reject;
      element.src = src;
    });
    images.set(src, image);
  }
  return image;
}

function hexToRgb(hex: string) {
  const value = parseInt(hex.slice(1), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

// The layer recoloured to `tint`, keeping its light and shade: each pixel
// gets the tint, made lighter or darker by how much lighter or darker it is
// than the layer's average.
function tinted(image: HTMLImageElement, tint: string) {
  const canvas = document.createElement("canvas");
  canvas.width = ANGLER_WIDTH;
  canvas.height = ANGLER_HEIGHT;
  const context = canvas.getContext("2d")!;
  context.drawImage(image, 0, 0);
  const data = context.getImageData(0, 0, ANGLER_WIDTH, ANGLER_HEIGHT);
  const pixels = data.data;

  const lightness = (i: number) =>
    0.299 * pixels[i] + 0.587 * pixels[i + 1] + 0.114 * pixels[i + 2];
  let total = 0;
  let count = 0;
  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i + 3] > 0) {
      total += lightness(i);
      count++;
    }
  }
  const average = count > 0 ? total / count : 1;
  const [r, g, b] = hexToRgb(tint);
  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i + 3] === 0) continue;
    const shade = Math.pow(lightness(i) / average, 0.9);
    pixels[i] = Math.min(255, r * shade);
    pixels[i + 1] = Math.min(255, g * shade);
    pixels[i + 2] = Math.min(255, b * shade);
  }
  context.putImageData(data, 0, 0);
  return canvas;
}

// All of him, still, wearing `looks`: one 64x96 picture.
async function composeAngler(looks: Partial<Record<Part, Look>>) {
  const layers = await Promise.all(
    LAYERS.map(async ({ part, src }) => {
      const look = looks[part] ?? {};
      const image = await loadImage(look.art ?? src);
      return look.tint && !look.art ? tinted(image, look.tint) : image;
    }),
  );
  const canvas = document.createElement("canvas");
  canvas.width = ANGLER_WIDTH;
  canvas.height = ANGLER_HEIGHT;
  const context = canvas.getContext("2d")!;
  for (const layer of layers) {
    context.drawImage(layer, 0, 0);
  }
  return canvas;
}

// ---------- Animation ----------

type Gaze = -1 | 0 | 1;

// The mouse, in window coordinates, and when it last moved. null when it's
// outside the window.
type Pointer = { x: number; at: number } | null;

type Puff = {
  x: number;
  y: number;
  driftX: number;
  driftY: number;
  born: number;
  life: number;
};

type Motion = {
  start: number;
  nextBlink: number;
  nextDrag: number;
  lastDrag: number;
  nextWisp: number;
  puffs: Puff[];
  pointer: Pointer;
};

function randomBetween(low: number, high: number) {
  return low + Math.random() * (high - low);
}

// Which way he looks: towards the mouse, if it moved lately and is far
// enough to one side of his face.
function gazeAt(canvas: HTMLCanvasElement, pointer: Pointer, now: number): Gaze {
  if (!pointer || now - pointer.at > GAZE_IDLE_MS) {
    return 0;
  }
  const box = canvas.getBoundingClientRect();
  const scale = box.width / ANGLER_WIDTH;
  const offset = (pointer.x - (box.left + EYES_CENTRE_X * scale)) / scale;
  if (offset > GAZE_DEAD_ZONE) return 1;
  if (offset < -GAZE_DEAD_ZONE) return -1;
  return 0;
}

function drawFrame(
  context: CanvasRenderingContext2D,
  angler: HTMLCanvasElement,
  motion: Motion,
  now: number,
) {
  context.clearRect(0, 0, ANGLER_WIDTH, ANGLER_HEIGHT);

  // Breathing in for the first half of each breath: the top half 1px up.
  const breath = (now - motion.start) % BREATH_MS;
  const lift = breath < BREATH_MS / 2 ? 1 : 0;
  const below = BREATH_ROW - lift;
  context.drawImage(
    angler,
    0, below, ANGLER_WIDTH, ANGLER_HEIGHT - below,
    0, below, ANGLER_WIDTH, ANGLER_HEIGHT - below,
  );
  context.drawImage(
    angler,
    0, 0, ANGLER_WIDTH, BREATH_ROW,
    0, -lift, ANGLER_WIDTH, BREATH_ROW,
  );

  // Looking towards the mouse.
  const gaze = gazeAt(context.canvas, motion.pointer, performance.now());
  if (gaze !== 0) {
    for (const eye of EYES) {
      GAZE_PIXELS[gaze].forEach((colour, i) => {
        context.fillStyle = colour;
        context.fillRect(eye.x + i, eye.y - lift, 1, 1);
      });
    }
  }

  // Blinking.
  if (now >= motion.nextBlink) {
    context.fillStyle = EYELID;
    for (const eye of EYES) {
      context.fillRect(eye.x, eye.y - lift, eye.width, 1);
    }
    if (now >= motion.nextBlink + BLINK_MS) {
      // Now and then a double blink.
      motion.nextBlink =
        Math.random() < 0.2 ? now + 180 : now + randomBetween(2500, 6000);
    }
  }

  // A drag: the tip burns bright, then he breathes out a puff.
  const dragging = now - motion.lastDrag < DRAG_MS;
  // The tip flickers a little the rest of the time.
  const flicker = Math.sin(now / 230) + Math.sin(now / 97) > 1.2;
  context.fillStyle = dragging ? "#ffd27a" : flicker ? "#f08848" : "#e0703a";
  context.fillRect(EMBER.x, EMBER.y - lift, 1, 1);
  if (dragging) {
    context.fillStyle = "#c2552e";
    for (const glow of EMBER_GLOW) {
      context.fillRect(glow.x, glow.y - lift, 1, 1);
    }
  }
  if (now >= motion.nextDrag) {
    motion.lastDrag = now;
    motion.nextDrag = now + randomBetween(DRAG_EVERY_MS * 0.8, DRAG_EVERY_MS * 1.3);
    const puffAt = now + DRAG_MS + PUFF_DELAY_MS;
    for (let i = 0; i < 7; i++) {
      motion.puffs.push({
        x: MOUTH.x + randomBetween(-1, 1),
        y: MOUTH.y,
        driftX: randomBetween(-4, 3),
        driftY: randomBetween(-9, -5),
        born: puffAt + i * 70,
        life: randomBetween(1600, 2400),
      });
    }
  }

  // A thin wisp keeps curling up off the tip.
  if (now >= motion.nextWisp) {
    motion.nextWisp = now + randomBetween(350, 650);
    motion.puffs.push({
      x: TIP_SMOKE.x,
      y: TIP_SMOKE.y,
      driftX: randomBetween(-1, 2),
      driftY: randomBetween(-4, -3),
      born: now,
      life: randomBetween(1800, 2600),
    });
  }

  // The smoke: single pixels that rise, sway, grey out and fade.
  motion.puffs = motion.puffs.filter((puff) => now < puff.born + puff.life);
  for (const puff of motion.puffs) {
    const age = (now - puff.born) / puff.life;
    if (age < 0) continue;
    const seconds = (now - puff.born) / 1000;
    const x = puff.x + puff.driftX * seconds + Math.sin(seconds * 3 + puff.born) * 0.8;
    const y = puff.y + puff.driftY * seconds;
    context.globalAlpha = 0.85 * (1 - age);
    context.fillStyle = SMOKE[Math.min(SMOKE.length - 1, Math.floor(age * SMOKE.length))];
    context.fillRect(Math.round(x), Math.round(y) - lift, 1, 1);
  }
  context.globalAlpha = 1;
}

// Keeps motion.pointer up to date with the mouse. Returns a function that
// stops.
function followPointer(motion: Motion) {
  function move(event: PointerEvent) {
    motion.pointer = { x: event.clientX, at: performance.now() };
  }
  function leave() {
    motion.pointer = null;
  }
  window.addEventListener("pointermove", move);
  document.documentElement.addEventListener("mouseleave", leave);
  return () => {
    window.removeEventListener("pointermove", move);
    document.documentElement.removeEventListener("mouseleave", leave);
  };
}

function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

// ---------- The component ----------

type AnglerProps = {
  equipped: Equipped;
};

function Angler({ equipped }: AnglerProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // What he's wearing, as one string, so a new `equipped` object with the
  // same items doesn't rebuild him.
  const items = (["hat", "beard", "top", "undershirt", "bottoms"] as const).map(
    (slot) => [slot, equippedItem(equipped, slot)] as const,
  );
  const looks: Partial<Record<Part, Look>> = {};
  for (const [slot, item] of items) {
    // An item with no art for him yet (bought before he was drawn) shows
    // his own art.
    looks[slot] = item?.look ?? {};
  }
  const looksKey = JSON.stringify(looks);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;

    let cancelled = false;
    let timer: number | undefined;
    let removePointer = () => {};

    composeAngler(JSON.parse(looksKey)).then(async (angler) => {
      if (cancelled) return;

      if (prefersReducedMotion()) {
        // Still: just him, with the smoke from his art.
        context.clearRect(0, 0, ANGLER_WIDTH, ANGLER_HEIGHT);
        context.drawImage(angler, 0, 0);
        context.drawImage(await loadImage(smokePng), 0, 0);
        return;
      }

      const now = performance.now();
      const motion: Motion = {
        start: now,
        nextBlink: now + randomBetween(1500, 3500),
        nextDrag: now + randomBetween(2500, 4500),
        lastDrag: -Infinity,
        nextWisp: now,
        puffs: [],
        pointer: null,
      };
      removePointer = followPointer(motion);
      drawFrame(context, angler, motion, now);
      timer = window.setInterval(
        () => drawFrame(context, angler, motion, performance.now()),
        FRAME_MS,
      );
    });

    return () => {
      cancelled = true;
      window.clearInterval(timer);
      removePointer();
    };
  }, [looksKey]);

  const pet = equippedItem(equipped, "pet");

  return (
    <div className="angler">
      <canvas
        ref={canvasRef}
        className="angler-canvas"
        width={ANGLER_WIDTH}
        height={ANGLER_HEIGHT}
        role="img"
        aria-label="The angler in his outfit"
      />
      {pet?.layer && (
        <svg
          className="angler-pet"
          viewBox="0 0 7 8"
          shapeRendering="crispEdges"
          aria-label={pet.name}
          role="img"
        >
          {drawPet(pet, fishermanColours([pet]), 0, 0)}
        </svg>
      )}
    </div>
  );
}

export default Angler;
