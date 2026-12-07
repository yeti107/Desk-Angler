import { useEffect, useRef, useState, type ReactNode } from "react";
import waterUrl from "../assets/menu/title_underwater.png";
import journalUrl from "../assets/menu/journal.png";

/**
 * Title screen (murky water) -> animated transition -> journal.
 *
 * Draws on a 200x150 canvas (the art's real pixel grid) and lets CSS scale
 * it up with `image-rendering: pixelated`, so every frame stays sharp and
 * cheap. Keep `scale` a whole number.
 *
 * - "title": the water gently wobbles.
 * - "transition" (1.7 s): the water churns and bubbles burst upward, then
 *   the journal dithers in from the centre. `onDone` fires once at the end.
 * - "journal": the journal is drawn once and the animation stops, so a
 *   still page costs nothing while the app runs.
 * - With "reduce motion" on: no wobble or bubbles, just a quick dissolve.
 *
 * Whatever goes in `children` sits on top (title text, the journal's tabs
 * and pages).
 */

export const MENU_ART_WIDTH = 200;
export const MENU_ART_HEIGHT = 150;
const W = MENU_ART_WIDTH;
const H = MENU_ART_HEIGHT;
// How long the transition takes. Change this to make it faster or slower.
const TRANSITION_MS = 1700;
const REDUCED_TRANSITION_MS = 400;

// 8x8 Bayer matrix: the order pixels switch over in the dither dissolve.
const BAYER = [
  0, 32, 8, 40, 2, 34, 10, 42, 48, 16, 56, 24, 50, 18, 58, 26,
  12, 44, 4, 36, 14, 46, 6, 38, 60, 28, 52, 20, 62, 30, 54, 22,
  3, 35, 11, 43, 1, 33, 9, 41, 51, 19, 59, 27, 49, 17, 57, 25,
  15, 47, 7, 39, 13, 45, 5, 37, 63, 31, 55, 23, 61, 29, 53, 21,
].map((v) => (v + 0.5) / 64);

export type MenuPhase = "title" | "transition" | "journal";

type Props = {
  phase: MenuPhase;
  onDone?: () => void;
  scale: number;
  children?: ReactNode;
};

type Art = { water: ImageData; journal: ImageData };

function loadPixels(src: string): Promise<ImageData> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext("2d")!;
      ctx.drawImage(img, 0, 0, W, H);
      resolve(ctx.getImageData(0, 0, W, H));
    };
    img.onerror = reject;
    img.src = src;
  });
}

const easeInOut = (t: number) =>
  t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

function TitleToJournal({ phase, onDone, scale, children }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [art, setArt] = useState<Art | null>(null);
  // Read through a ref so a new onDone each render doesn't restart the
  // animation.
  const doneRef = useRef(onDone);
  doneRef.current = onDone;

  // Load both pictures once.
  useEffect(() => {
    let alive = true;
    Promise.all([loadPixels(waterUrl), loadPixels(journalUrl)]).then(
      ([water, journal]) => {
        if (alive) {
          setArt({ water, journal });
        }
      },
    );
    return () => {
      alive = false;
    };
  }, []);

  // Draws the current phase. Only "title" and "transition" keep an
  // animation loop running; "journal" is drawn once.
  useEffect(() => {
    const ctx = canvasRef.current?.getContext("2d");
    if (!art || !ctx) {
      return;
    }

    if (phase === "journal") {
      ctx.putImageData(art.journal, 0, 0);
      return;
    }

    const reduceMotion = window.matchMedia?.(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const out = ctx.createImageData(W, H);
    const o = out.data;
    const wd = art.water.data;
    const jd = art.journal.data;

    // Bubbles that burst upward during the transition.
    const bubbles = Array.from({ length: 40 }, () => ({
      x: Math.random() * W,
      y: H + Math.random() * 60,
      v: 90 + Math.random() * 120,
      wob: Math.random() * 6.28,
    }));

    let raf = 0;
    let start: number | null = null;
    let finished = false;

    const frame = (now: number) => {
      const t = now / 1000;

      let p = 0; // transition progress, 0 to 1
      if (phase === "transition") {
        if (start === null) {
          start = now;
        }
        p = clamp01(
          (now - start) / (reduceMotion ? REDUCED_TRANSITION_MS : TRANSITION_MS),
        );
      }

      // The churn builds up over the first half.
      const turb = phase === "transition" ? easeInOut(clamp01(p / 0.5)) : 0;
      const amp = reduceMotion ? 0 : 0.6 + turb * 3.5;
      // The journal starts dissolving in at 30%.
      const reveal = clamp01((p - 0.3) / 0.7);

      for (let y = 0; y < H; y++) {
        // Underwater wobble: shift each row a pixel or so.
        const dx = Math.round(
          Math.sin(y * 0.15 + t * 2.2) * amp +
            Math.sin(y * 0.05 - t * 1.3) * amp * 0.5,
        );
        for (let x = 0; x < W; x++) {
          const i = (y * W + x) * 4;
          // Dithered reveal, spreading out from the centre.
          const r =
            Math.hypot((x - W / 2) / (W / 2), (y - H / 2) / (H / 2)) / 1.42;
          const showJournal = reveal * 1.6 - r > BAYER[(y & 7) * 8 + (x & 7)];
          if (showJournal) {
            o[i] = jd[i];
            o[i + 1] = jd[i + 1];
            o[i + 2] = jd[i + 2];
            o[i + 3] = 255;
          } else {
            const sx = Math.min(W - 1, Math.max(0, x + dx));
            const j = (y * W + sx) * 4;
            // The water brightens slightly as it churns.
            const lift = 1 + turb * 0.25;
            o[i] = Math.min(255, wd[j] * lift);
            o[i + 1] = Math.min(255, wd[j + 1] * lift);
            o[i + 2] = Math.min(255, wd[j + 2] * lift);
            o[i + 3] = 255;
          }
        }
      }
      ctx.putImageData(out, 0, 0);

      // Bubble burst.
      if (phase === "transition" && !reduceMotion) {
        const dt = 1 / 60;
        ctx.fillStyle = "#5e7466";
        for (const b of bubbles) {
          b.y -= b.v * dt * (0.4 + turb);
          const bx = Math.round(b.x + Math.sin(b.y * 0.1 + b.wob) * 2);
          const by = Math.round(b.y);
          if (by > 0 && by < H) {
            ctx.fillRect(bx, by, 1, 1);
            if (b.v > 160) {
              ctx.fillRect(bx + 1, by - 1, 1, 1);
            }
          }
        }
      }

      if (phase === "transition" && p >= 1) {
        // Stop here and report once. The parent then switches to "journal".
        if (!finished) {
          finished = true;
          ctx.putImageData(art.journal, 0, 0);
          doneRef.current?.();
        }
        return;
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    return () => cancelAnimationFrame(raf);
  }, [art, phase]);

  return (
    <div
      className="menu-art"
      style={{ width: W * scale, height: H * scale }}
    >
      <canvas
        ref={canvasRef}
        width={W}
        height={H}
        className="menu-art-canvas"
        aria-hidden="true"
      />
      <div className="menu-art-overlay">{children}</div>
    </div>
  );
}

export default TitleToJournal;
