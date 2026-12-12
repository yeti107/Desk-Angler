// The fish shop's clock and animation state, stepped 30 times a second by
// FishShop.tsx. No React in here: FishShop reads this and draws it.
//
// Timings are from SHOP_IMPLEMENTATION.md (30 fps reference). Everything is
// counted in frames.

import type { ShopLine } from "./shopLines";

export const FPS = 30;

// ---------- Entrance (frames from the click on the Sell tab) ----------

const JOURNAL_FADE = 15; // 0.5 s: journal fades to black
const HOLD_BLACK = 6; // 0.2 s
const DOOR_FADE = 18; // 0.6 s: door fades in from black
const DOOR_HOLD = 15; // 0.5 s
// Each door leaf/spill frame's hold: it slows as it swings wide.
const SWING_HOLDS = [3, 3, 4, 4, 5, 6];
const SWING_END_HOLD = 8; // 0.25 s
const ZOOM = 24; // 0.8 s: zoom into the doorway under a warm wash
const INTO_SHOP = 18; // 0.6 s: warm wash fades off the shop

const DOOR_IN = JOURNAL_FADE + HOLD_BLACK; // 21: door starts fading in
const SWING_START = DOOR_IN + DOOR_FADE + DOOR_HOLD; // 54
const SWING_LENGTH = SWING_HOLDS.reduce((a, b) => a + b, 0); // 25
const ZOOM_START = SWING_START + SWING_LENGTH + SWING_END_HOLD; // 87
const SHOP_IN = ZOOM_START + ZOOM; // 111: shop appears under the wash
const ENTRANCE_END = SHOP_IN + INTO_SHOP; // 129

// Reduced motion: journal fade, hold, then a 0.4 s crossfade into the shop.
const REDUCED_CROSSFADE = 12;
const REDUCED_END = DOOR_IN + REDUCED_CROSSFADE;

// Zoom target: the doorway centre, native (64, 70) from door_layout.json.
export const ZOOM_ORIGIN = { x: 64 * 4, y: 70 * 4 };
const ZOOM_MAX = 3.6;

// ---------- Leaving ----------

const LEAVE_FADE = 15; // 0.5 s: shop fades to black
const LEAVE_HOLD = 6;
const LEAVE_REVEAL = 12; // black fades off the journal
const LEAVE_END = LEAVE_FADE + LEAVE_HOLD + LEAVE_REVEAL;

// ---------- Shopkeeper ----------

const BREATH_CYCLE = 96; // 3.2 s: up for half, down for half (snapped)
const TYPE_FRAMES_PER_CHAR = 2; // 15 characters a second
const MOUTH_CYCLE: Mouth[] = [1, 2, 1, 0];
const BLINK: Eyes[] = ["half", "half", "closed", "closed", "closed", "half", "half"];
const DOUBLE_BLINK_GAP = 4; // open frames between the two blinks
const LAUGH_FRAMES = 12; // 0.4 s

export type Eyes = "open" | "half" | "closed";
export type Mouth = 0 | 1 | 2;
export type Phase = "entering" | "shop" | "leaving" | "done";

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));
const randomInt = (min: number, max: number) =>
  min + Math.floor(Math.random() * (max - min + 1));
const isWordChar = (c: string) => /[\p{L}\p{N}]/u.test(c);

// What the door scene / overlays look like on this frame of the entrance.
export type EntranceView = {
  // Which scene is under the overlays.
  scene: "none" | "door" | "shop";
  doorFrame: number; // leaf + spill frame, 0 (closed) to 5 (open)
  zoom: number; // CSS scale on the door scene
  black: number; // black overlay opacity
  warm: number; // warm #F0B060 overlay opacity
};

export class ShopEngine {
  t = 0;
  phase: Phase = "entering";
  readonly reducedMotion: boolean;

  // Entrance/leave progress in frames. The entrance waits at the black hold
  // until the art has loaded, so the door never pops in half-drawn.
  private enterT = 0;
  private leaveT = 0;
  artLoaded = false;

  // Ambient frames.
  lightFrame = 0;
  flameFrame = 0;

  // Blinking: when the next blink starts, and the current one, if any.
  private nextBlinkAt = randomInt(75, 180);
  private blinkStart = -1;
  private blinkDouble = false;

  // The lines being said, which one, and when it started typing. Typing is
  // worked out from the clock, so finishing a line early is just moving its
  // start back.
  lines: ShopLine[] = [];
  lineIndex = 0;
  private lineStart = 0;
  private laughStart = -1;
  private laughedLine = -1;

  constructor(reducedMotion: boolean) {
    this.reducedMotion = reducedMotion;
  }

  tick() {
    this.t += 1;

    if (this.phase === "entering") {
      if (this.enterT < DOOR_IN - 1 || this.artLoaded) {
        this.enterT += 1;
      }
      const end = this.reducedMotion ? REDUCED_END : ENTRANCE_END;
      if (this.enterT >= end) {
        this.phase = "shop";
      }
    } else if (this.phase === "leaving") {
      this.leaveT += 1;
      if (this.leaveT >= LEAVE_END) {
        this.phase = "done";
      }
    }

    // Lantern light: every 4 frames, a random step weighted towards the
    // neighbouring frames, so it flickers less regularly than a loop.
    if (this.t % 4 === 0) {
      const r = Math.random();
      const step = r < 0.4 ? 1 : r < 0.8 ? -1 : r < 0.9 ? 2 : -2;
      this.lightFrame = (this.lightFrame + step + 8) % 8;
    }
    // Flame: 10 a second, at random (never the same frame twice).
    if (this.t % 3 === 0) {
      this.flameFrame = (this.flameFrame + randomInt(1, 2)) % 3;
    }

    // Blinks happen in the pauses, not mid-word.
    if (this.blinkStart < 0 && this.t >= this.nextBlinkAt && !this.isTyping) {
      this.blinkStart = this.t;
      this.blinkDouble = Math.random() < 1 / 6;
    }
    if (this.blinkStart >= 0 && this.t - this.blinkStart >= this.blinkLength) {
      this.blinkStart = -1;
      this.nextBlinkAt = this.t + randomInt(75, 180); // 2.5–6 s
    }

    // A chuckle line laughs once it has finished typing.
    const line = this.line;
    if (line?.laugh && !this.isTyping && this.laughedLine !== this.lineIndex) {
      this.laughedLine = this.lineIndex;
      this.laughStart = this.t;
    }
  }

  // ---------- Entrance / leaving ----------

  // A click during the entrance jumps to the shop appearing under the wash.
  skipEntrance() {
    if (this.phase !== "entering" || !this.artLoaded) {
      return;
    }
    const target = this.reducedMotion ? REDUCED_END : SHOP_IN;
    this.enterT = Math.max(this.enterT, target);
  }

  leave() {
    if (this.phase === "shop") {
      this.phase = "leaving";
      this.leaveT = 0;
    }
  }

  get entrance(): EntranceView {
    const e = this.enterT;
    const view: EntranceView = { scene: "none", doorFrame: 0, zoom: 1, black: 0, warm: 0 };

    if (e < JOURNAL_FADE) {
      view.black = e / JOURNAL_FADE;
      return view;
    }
    if (e < DOOR_IN) {
      view.black = 1;
      return view;
    }

    if (this.reducedMotion) {
      view.scene = "shop";
      view.black = 1 - clamp01((e - DOOR_IN) / REDUCED_CROSSFADE);
      return view;
    }

    if (e < SHOP_IN) {
      view.scene = "door";
      view.black = 1 - clamp01((e - DOOR_IN) / DOOR_FADE);

      let swing = e - SWING_START;
      if (swing < 0) {
        view.doorFrame = 0;
      } else {
        view.doorFrame = 5;
        for (let i = 0; i < SWING_HOLDS.length; i += 1) {
          if (swing < SWING_HOLDS[i]) {
            view.doorFrame = i;
            break;
          }
          swing -= SWING_HOLDS[i];
        }
      }

      if (e >= ZOOM_START) {
        const p = (e - ZOOM_START) / ZOOM;
        view.zoom = 1 + (ZOOM_MAX - 1) * p * p * p; // ease-in cubic
        // The wash runs a little ahead of the zoom.
        view.warm = clamp01((p * 1.2) ** 2);
      }
      return view;
    }

    view.scene = "shop";
    view.warm = 1 - clamp01((e - SHOP_IN) / INTO_SHOP);
    return view;
  }

  // Black over everything while leaving: the shop fades to black, then the
  // black fades off the journal (the shop is no longer drawn by then).
  get leaving(): { black: number; showShop: boolean } {
    const l = this.leaveT;
    if (l < LEAVE_FADE) {
      return { black: l / LEAVE_FADE, showShop: true };
    }
    if (l < LEAVE_FADE + LEAVE_HOLD) {
      return { black: 1, showShop: false };
    }
    return {
      black: 1 - clamp01((l - LEAVE_FADE - LEAVE_HOLD) / LEAVE_REVEAL),
      showShop: false,
    };
  }

  // ---------- Ambient ----------

  get windowRainFrame() {
    return Math.floor(this.t / 5) % 4; // 6 a second
  }

  get doorRainFrame() {
    return Math.floor(this.t / 2) % 4; // 15 a second
  }

  // ---------- Shopkeeper ----------

  // Native px the shopkeeper is lifted by (0 or 1).
  get breathLift() {
    if (this.reducedMotion) {
      return 0;
    }
    return this.t % BREATH_CYCLE < BREATH_CYCLE / 2 ? 1 : 0;
  }

  private get blinkLength() {
    return this.blinkDouble ? BLINK.length * 2 + DOUBLE_BLINK_GAP : BLINK.length;
  }

  get eyes(): Eyes {
    if (this.isLaughing) {
      return "closed";
    }
    if (this.blinkStart < 0) {
      return "open";
    }
    let b = this.t - this.blinkStart;
    if (b < BLINK.length) {
      return BLINK[b];
    }
    b -= BLINK.length + DOUBLE_BLINK_GAP;
    return b >= 0 && b < BLINK.length ? BLINK[b] : "open";
  }

  get mouth(): Mouth {
    if (this.isLaughing) {
      return 2;
    }
    const line = this.line;
    if (!line || !this.isTyping) {
      return 0;
    }
    const shown = this.shownChars;
    if (shown === 0 || !isWordChar(line.text[shown - 1])) {
      return 0;
    }
    // One step of the 1, 2, 1, closed cycle per letter shown.
    let letters = 0;
    for (let i = 0; i < shown; i += 1) {
      if (isWordChar(line.text[i])) {
        letters += 1;
      }
    }
    return MOUTH_CYCLE[(letters - 1) % MOUTH_CYCLE.length];
  }

  private get isLaughing() {
    return this.laughStart >= 0 && this.t - this.laughStart < LAUGH_FRAMES;
  }

  // ---------- Speech ----------

  get line(): ShopLine | undefined {
    return this.lines[this.lineIndex];
  }

  get shownChars() {
    const line = this.line;
    if (!line) {
      return 0;
    }
    const n = Math.floor((this.t - this.lineStart) / TYPE_FRAMES_PER_CHAR);
    return Math.min(Math.max(n, 0), line.text.length);
  }

  get isTyping() {
    const line = this.line;
    return line !== undefined && this.shownChars < line.text.length;
  }

  // The last line has been said in full.
  get speechDone() {
    return !this.isTyping && this.lineIndex >= this.lines.length - 1;
  }

  // Starts saying these lines, from the first.
  say(lines: ShopLine[]) {
    this.lines = lines;
    this.lineIndex = 0;
    this.lineStart = this.t;
    this.laughedLine = -1;
    this.laughStart = -1;
  }

  // A click on the dialogue: finish the line if it's still typing,
  // otherwise move on to the next. Returns false if there was nothing left.
  advance(): boolean {
    const line = this.line;
    if (!line) {
      return false;
    }
    if (this.isTyping) {
      this.lineStart = this.t - line.text.length * TYPE_FRAMES_PER_CHAR;
      return true;
    }
    if (this.lineIndex < this.lines.length - 1) {
      this.lineIndex += 1;
      this.lineStart = this.t;
      return true;
    }
    return false;
  }
}
