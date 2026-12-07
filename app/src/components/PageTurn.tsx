import { createContext, useContext, useEffect, useRef } from "react";
import journalUrl from "../assets/menu/journal.png";
import { MENU_ART_HEIGHT, MENU_ART_WIDTH } from "./TitleToJournal";
import "./PageTurn.css";

/**
 * The journal's page turn: a page curls up from its bottom outer corner and
 * folds over the spine.
 *
 * Drawn on a canvas over the journal. The screen underneath has already
 * changed, so the new pages show wherever the page has lifted away. The page
 * itself is cut from the journal art: its front is the page it starts on,
 * and the curled-back part shows the page it lands on (the back of the
 * sheet).
 *
 * The geometry is the classic page-curl trick:
 * - The corner travels in an arc from where it starts, over the spine, to
 *   the matching corner on the other side.
 * - The fold is the line halfway between where the corner started and where
 *   it is now (their perpendicular bisector).
 * - The part of the page past the fold is lifted: it's gone from the page,
 *   and drawn reflected across the fold instead, showing the back.
 *
 * Positions are on the art's 200x150 grid. The canvas is drawn at screen
 * resolution, so the fold moves smoothly, but the art is drawn without
 * smoothing, so its pixels stay sharp.
 */

// "forward" turns the right page over to the left (the next pages). "back"
// turns the left page over to the right.
export type TurnDirection = "forward" | "back";

export type PageTurnState = {
  // A new id for every turn, so a turn started mid-turn restarts cleanly.
  id: number;
  direction: TurnDirection;
};

// Lets any screen on the pages ask for a page turn (the Collection's arrows
// use it). App provides the real function.
export const PageTurnContext = createContext<(direction: TurnDirection) => void>(
  () => {},
);

export function usePageTurn() {
  return useContext(PageTurnContext);
}

// The sheet that turns, on the art grid: hinged on the spine, one page wide.
const SPINE_X = 100;
const PAGE_WIDTH = 84;
const PAGE_TOP = 21;
const PAGE_BOTTOM = 141;
// How long a turn takes.
const TURN_MS = 750;
// How high the corner lifts as it travels over, as a share of the page
// width. Higher means a more upright, rounder curl, but mid-turn the flap's
// top corner then pokes further above the page (to y 11 at 0.25, y 8 at
// 0.35, over the tabs).
const CORNER_LIFT = 0.25;
// The last part of the turn, as a share, in which the page fades out to
// show the new page underneath.
const FADE_FROM = 0.85;

type Point = { x: number; y: number };

// Load the journal art once, for every turn.
let journalImage: Promise<HTMLImageElement> | null = null;
function loadJournal() {
  journalImage ??= new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = journalUrl;
  });
  return journalImage;
}

const easeInOut = (t: number) =>
  t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;

// The part of a polygon on one side of a line: the points where
// side(point) <= 0. (One step of Sutherland-Hodgman clipping.)
function clipPolygon(points: Point[], side: (p: Point) => number): Point[] {
  const out: Point[] = [];
  for (let i = 0; i < points.length; i++) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    const sa = side(a);
    const sb = side(b);
    if (sa <= 0) {
      out.push(a);
    }
    // The edge crosses the line: keep the crossing point too.
    if ((sa <= 0) !== (sb <= 0)) {
      const t = sa / (sa - sb);
      out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
    }
  }
  return out;
}

function tracePolygon(ctx: CanvasRenderingContext2D, points: Point[]) {
  ctx.beginPath();
  points.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.closePath();
}

// Draws one frame of the turn. `progress` runs from 0 to 1, and `unit` is
// how many canvas pixels one art pixel is.
function drawTurn(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  direction: TurnDirection,
  progress: number,
  unit: number,
) {
  // +1: the sheet is to the right of the spine. -1: to the left.
  const dir = direction === "forward" ? 1 : -1;
  const outerX = SPINE_X + dir * PAGE_WIDTH;
  const sheet: Point[] = [
    { x: SPINE_X, y: PAGE_TOP },
    { x: outerX, y: PAGE_TOP },
    { x: outerX, y: PAGE_BOTTOM },
    { x: SPINE_X, y: PAGE_BOTTOM },
  ];

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.imageSmoothingEnabled = false;
  ctx.globalAlpha =
    progress < FADE_FROM ? 1 : 1 - (progress - FADE_FROM) / (1 - FADE_FROM);

  // Where the corner is now. It swings round the bottom of the spine in a
  // flattened arc, so it never pulls further from the spine than the page is
  // wide (paper doesn't stretch).
  const angle = Math.PI * easeInOut(progress);
  const start: Point = { x: outerX, y: PAGE_BOTTOM };
  const corner: Point = {
    x: SPINE_X + dir * PAGE_WIDTH * Math.cos(angle),
    y: PAGE_BOTTOM - PAGE_WIDTH * CORNER_LIFT * Math.sin(angle),
  };

  const dx = start.x - corner.x;
  const dy = start.y - corner.y;
  const length = Math.hypot(dx, dy);

  // Draws the journal art through a transform from art pixels to wherever
  // they appear, clipped to `area` (in art pixels on screen).
  function drawArt(
    area: Point[],
    toScreen: [number, number, number, number, number, number],
  ) {
    const [a, b, c, d, e, f] = toScreen;
    ctx.save();
    ctx.setTransform(unit, 0, 0, unit, 0, 0);
    tracePolygon(ctx, area);
    ctx.clip();
    ctx.setTransform(a * unit, b * unit, c * unit, d * unit, e * unit, f * unit);
    ctx.drawImage(img, 0, 0);
    ctx.restore();
  }

  // Hardly started: the page is still flat.
  if (length < 0.5) {
    drawArt(sheet, [1, 0, 0, 1, 0, 0]);
    return;
  }

  // The fold line: through the midpoint, at right angles to start -> corner.
  // `normal` points towards where the corner started, so the lifted part of
  // the page is where side(p) > 0.
  const normal = { x: dx / length, y: dy / length };
  const mid = { x: (start.x + corner.x) / 2, y: (start.y + corner.y) / 2 };
  const side = (p: Point) => (p.x - mid.x) * normal.x + (p.y - mid.y) * normal.y;
  const reflect = (p: Point): Point => {
    const s = 2 * side(p);
    return { x: p.x - s * normal.x, y: p.y - s * normal.y };
  };

  const flat = clipPolygon(sheet, side);
  const lifted = clipPolygon(sheet, (p) => -side(p));
  const flap = lifted.map(reflect);

  // 1. The part of the page still lying flat: the front of the sheet.
  if (flat.length > 2) {
    drawArt(flat, [1, 0, 0, 1, 0, 0]);
  }

  // 2. A shadow on the new page, just under the fold, where the page has
  //    lifted away.
  if (lifted.length > 2) {
    ctx.save();
    ctx.setTransform(unit, 0, 0, unit, 0, 0);
    tracePolygon(ctx, lifted);
    ctx.clip();
    const shadow = ctx.createLinearGradient(
      mid.x,
      mid.y,
      mid.x + normal.x * 14,
      mid.y + normal.y * 14,
    );
    shadow.addColorStop(0, "rgba(0, 0, 0, 0.45)");
    shadow.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = shadow;
    ctx.fillRect(0, 0, MENU_ART_WIDTH, MENU_ART_HEIGHT);
    ctx.restore();
  }

  // 3. The curled-back flap: the back of the sheet, reflected across the
  //    fold. A point on the sheet's back shows the art from the other page,
  //    mirrored across the spine, so the page reads the right way round once
  //    it lands. Both steps are reflections, so together they are one
  //    transform: mirror across the spine, then reflect across the fold.
  if (flap.length > 2) {
    // Reflect across the fold: p -> p - 2 * (side(p)) * normal.
    const nx = normal.x;
    const ny = normal.y;
    const k = 2 * (mid.x * nx + mid.y * ny);
    const fold = {
      a: 1 - 2 * nx * nx,
      b: -2 * nx * ny,
      c: -2 * nx * ny,
      d: 1 - 2 * ny * ny,
      e: k * nx,
      f: k * ny,
    };
    // Mirror across the spine: x -> 2 * SPINE_X - x. Applied first.
    drawArt(flap, [
      -fold.a,
      -fold.b,
      fold.c,
      fold.d,
      fold.a * 2 * SPINE_X + fold.e,
      fold.b * 2 * SPINE_X + fold.f,
    ]);

    // Shading on the flap: a light catch along the fold where the paper
    // bends, then darker further round the curl.
    ctx.save();
    ctx.setTransform(unit, 0, 0, unit, 0, 0);
    tracePolygon(ctx, flap);
    ctx.clip();
    const curl = ctx.createLinearGradient(
      mid.x,
      mid.y,
      mid.x - normal.x * 30,
      mid.y - normal.y * 30,
    );
    curl.addColorStop(0, "rgba(255, 245, 220, 0.22)");
    curl.addColorStop(0.15, "rgba(0, 0, 0, 0.05)");
    curl.addColorStop(1, "rgba(0, 0, 0, 0.3)");
    ctx.fillStyle = curl;
    ctx.fillRect(0, 0, MENU_ART_WIDTH, MENU_ART_HEIGHT);
    ctx.restore();

    // The flap's edge, so it stands off the page.
    ctx.save();
    ctx.setTransform(unit, 0, 0, unit, 0, 0);
    tracePolygon(ctx, flap);
    ctx.strokeStyle = "rgba(0, 0, 0, 0.35)";
    ctx.lineWidth = 1 / unit;
    ctx.stroke();
    ctx.restore();
  }
}

type PageTurnProps = {
  turn: PageTurnState | null;
  onDone: () => void;
};

// The canvas the turn is drawn on, over the whole journal art.
export function PageTurn({ turn, onDone }: PageTurnProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  // Read through a ref so a new onDone each render doesn't restart the turn.
  const doneRef = useRef(onDone);
  doneRef.current = onDone;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!turn || !canvas) {
      return;
    }

    // Reduced motion: no turn, the screen just changes.
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      doneRef.current();
      return;
    }

    let raf = 0;
    let alive = true;

    loadJournal().then((img) => {
      if (!alive) {
        return;
      }
      // Match the canvas to its size on screen (and the screen's pixel
      // density), so the fold edge is drawn smoothly.
      const box = canvas.getBoundingClientRect();
      const density = window.devicePixelRatio || 1;
      canvas.width = Math.round(box.width * density);
      canvas.height = Math.round(box.height * density);
      const unit = canvas.width / MENU_ART_WIDTH;
      const ctx = canvas.getContext("2d")!;

      let start: number | null = null;
      const frame = (now: number) => {
        if (!alive) {
          return;
        }
        start ??= now;
        const progress = Math.min(1, (now - start) / TURN_MS);
        drawTurn(ctx, img, turn.direction, progress, unit);
        if (progress < 1) {
          raf = requestAnimationFrame(frame);
        } else {
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          doneRef.current();
        }
      };
      raf = requestAnimationFrame(frame);
    });

    return () => {
      alive = false;
      cancelAnimationFrame(raf);
    };
  }, [turn]);

  if (!turn) {
    return null;
  }
  return <canvas ref={canvasRef} className="page-turn" aria-hidden="true" />;
}
