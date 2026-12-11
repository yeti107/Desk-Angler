import type { Rarity } from "../../game/fish";
import type { CaughtFish } from "../../game/inventory";
import type { GlintName, GlowName, RayName, SparkColour } from "./revealArt";
import { RARITY_RANK, glintFor, tierFor } from "./revealTiers";

// The reveal's frame-by-frame logic, ported from the art kit's reference
// script (_source/flow.py), which rendered the preview videos.
//
// Everything runs at 15 fps. Each animation is a "script": a generator that
// yields one drawing of its card per frame and returns when it's done, so a
// whole flip reads top to bottom as a list of frames. Every tick the engine
// steps each running script once, plus the effects and particles, and the
// table (RevealTable.tsx) draws the result.
//
// All positions are screen px in the 800x600 window, and a card's x/y is
// its centre.

export const FPS = 15;
// The pile's centre. Left of middle, so the haul row has room on the right.
export const PILE_X = 300;
export const PILE_Y = 300;
// The most face-down cards drawn under the top one. Past this the heap
// already reads as "a lot".
const MAX_UNDER_CARDS = 10;

export type RevealCard = {
  catch: CaughtFish;
  rarity: Rarity;
  shiny: boolean;
  // The first-ever catch of its species: gets the NEW seal.
  isNew: boolean;
};

export type Face =
  | { kind: "back" }
  | { kind: "flip"; frame: number }
  | { kind: "edge" }
  // The fish side, squashed to `width` (0-1) and darkened by `dark` (0-1)
  // while it turns in.
  | { kind: "front"; width: number; dark: number };

const FRONT: Face = { kind: "front", width: 1, dark: 0 };
const BACK: Face = { kind: "back" };

// One card being animated, as drawn this frame.
export type CardDraw = {
  card: RevealCard;
  face: Face;
  x: number;
  y: number;
  // Screen px per native card pixel: 2 on the table, 3 popped up, 1 in the haul.
  scale: number;
  // How far it's raised off the table (its shadow stays put).
  lift: number;
  angle: number;
  glow: [GlowName, number][];
  rays: [RayName, number][];
  glint: [GlintName, number] | null;
  flash: number;
  // The NEW seal's size relative to the card, or null for no seal.
  seal: number | null;
  // Deal-in only: a lighter shadow, pushed further out.
  inFlight?: number;
};

export type PileCard = {
  card: RevealCard;
  dx: number;
  dy: number;
  angle: number;
  // Being drawn by a script instead (dealt in, revealed, ...).
  hidden: boolean;
};

export type HaulCard = {
  card: RevealCard;
  x: number;
  y: number;
  angle: number;
};

export type Sparkle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  colour: SparkColour;
};

export type FxSprite =
  | { kind: "dust"; x: number; y: number; frame: number; flipX: boolean; flipY: boolean }
  | { kind: "shockwave"; x: number; y: number; frame: number }
  | { kind: "fleck"; x: number; y: number; alpha: number };

export type Mote = { x: number; y: number; speed: number; phase: number; shape: number };

export type Phase = "loading" | "dealing" | "ready" | "fanning" | "summary";

type Script = Generator<CardDraw | null, void, unknown>;
type Tag = "deal" | "full" | "quick" | "promote" | "ripple" | "fan";
// `finished` is set once the script returns, so another script can wait on
// it (the running list itself is being rebuilt mid-tick, so it can't be
// searched reliably from inside a script).
type Running = { tag: Tag; script: Script; finished: boolean };
type Effect = Generator<FxSprite[], void, unknown>;

// ---------- Small helpers ----------

const easeOut = (t: number) => 1 - (1 - t) ** 3;
// Python's int() then //2*2: truncate, then floor to an even number.
const even = (n: number) => Math.floor(Math.trunc(n) / 2) * 2;

// A small seeded random generator (mulberry32), so the same session always
// lays its pile out the same way.
function seededRandom(seedText: string) {
  let seed = 0;
  for (let i = 0; i < seedText.length; i++) {
    seed = (Math.imul(seed, 31) + seedText.charCodeAt(i)) | 0;
  }
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const uniform = (rand: () => number, a: number, b: number) => a + (b - a) * rand();
const sign = (rand: () => number) => (rand() < 0.5 ? -1 : 1);

// Where each card under the top one sits, relative to the pile centre. Most
// sit loosely round the middle; every third card, plus a few random ones,
// is knocked well out so it pokes from under the stack.
function messyLayout(count: number, rand: () => number) {
  const out: { dx: number; dy: number; angle: number }[] = [];
  for (let i = 0; i < count; i++) {
    const poke = i % 3 === 0 || rand() < 0.3;
    if (poke) {
      const a = uniform(rand, 0, Math.PI * 2);
      const distance = uniform(rand, 46, 84);
      out.push({
        dx: even(Math.cos(a) * distance * 1.2),
        dy: even(Math.sin(a) * distance * 0.75),
        angle: Math.round(uniform(rand, 12, 30) * sign(rand) * 10) / 10,
      });
    } else {
      out.push({
        dx: even(uniform(rand, -22, 22)),
        dy: even(uniform(rand, -16, 16)),
        angle: Math.round(uniform(rand, 3, 11) * sign(rand) * 10) / 10,
      });
    }
  }
  return out;
}

// The haul row: where card i (of `total`) lands, at 1x. The spacing comes
// from the session's total, so slots never move while cards arrive.
const JITTER_Y = [-6, 4, -2, 6, 0, -5, 3, -3];
const JITTER_ANGLE = [-4, 3, -2, 5, -5, 4, -1, 2];

function haulSlot(i: number, total: number) {
  const spacing = Math.min(34, 210 / Math.max(1, total - 1));
  return { x: 540 + i * spacing, y: 300 + JITTER_Y[i % 8], angle: JITTER_ANGLE[i % 8] };
}

// The fish face turning in: widths and darkness, narrowest first.
const TURN_IN = [
  { width: 0.16, dark: 0.55 },
  { width: 0.38, dark: 0.4 },
  { width: 0.62, dark: 0.26 },
  { width: 0.84, dark: 0.12 },
  { width: 1, dark: 0 },
];

function draw(card: RevealCard, fields: Partial<CardDraw>): CardDraw {
  return {
    card,
    face: BACK,
    x: PILE_X,
    y: PILE_Y,
    scale: 2,
    lift: 0,
    angle: 0,
    glow: [],
    rays: [],
    glint: null,
    flash: 0,
    seal: null,
    ...fields,
  };
}

const fade = <T>(layers: [T, number][], by: number): [T, number][] =>
  layers.map(([name, alpha]) => [name, alpha * by]);

// ---------- The engine ----------

export class RevealEngine {
  readonly total: number;
  readonly reducedMotion: boolean;
  t = 0;
  phase: Phase = "loading";
  pile: PileCard[];
  haul: HaulCard[] = [];
  actives: CardDraw[] = [];
  fx: FxSprite[] = [];
  sparkles: Sparkle[] = [];
  motes: Mote[] = [];
  shake = 0;
  shakeOffset: [number, number] = [0, 0];
  // 0-1 while the summary plaque fades in; null before.
  summaryAlpha: number | null = null;
  hovering = false;
  private hoverFrames = 0;
  private hoverTarget: PileCard | undefined;
  private running: Running[] = [];
  private effects: Effect[] = [];
  // Haul slots already promised to cards on their way there.
  private haulReserved = 0;
  // True from a click until the revealed card heads off to the haul.
  private revealing = false;

  constructor(cards: RevealCard[], seed: string, reducedMotion: boolean) {
    this.total = cards.length;
    this.reducedMotion = reducedMotion;
    const layout = messyLayout(Math.max(0, cards.length - 1), seededRandom(seed));
    // The top card sits straight and centred, so it reads as "click me".
    this.pile = cards.map((card, i) => ({
      card,
      ...(i === 0 ? { dx: 0, dy: 0, angle: 0 } : layout[i - 1]),
      hidden: false,
    }));
    if (!reducedMotion) {
      // Dust drifting up through the lantern's light.
      this.motes = Array.from({ length: 14 }, () => ({
        x: uniform(Math.random, 520, 800),
        y: uniform(Math.random, 300, 600),
        speed: uniform(Math.random, 0.15, 0.4),
        phase: uniform(Math.random, 0, 6.3),
        shape: Math.floor(Math.random() * 3),
      }));
    }
  }

  // The pile cards to draw, deepest first.
  get visiblePile() {
    return this.pile
      .slice(0, MAX_UNDER_CARDS + 1)
      .filter((entry, i) => !entry.hidden && !(i === 0 && this.hoverDraw()))
      .reverse();
  }

  get canClickTop() {
    return (
      this.phase === "ready" &&
      !this.revealing &&
      this.pile.length > 0 &&
      !this.pile[0].hidden &&
      !this.running.some((r) => r.tag === "promote" || r.tag === "ripple" || r.tag === "quick")
    );
  }

  get showRevealAll() {
    return this.phase === "ready" && this.pile.length > 0;
  }

  get canRevealAll() {
    return this.canClickTop;
  }

  // ---------- Commands from the table ----------

  start() {
    this.phase = "dealing";
    this.dealIn();
  }

  setHover(on: boolean) {
    if (on !== this.hovering) {
      this.hovering = on;
      // Leaving and coming back plays the glint again.
      this.hoverFrames = 0;
    }
  }

  revealTop() {
    if (!this.canClickTop) {
      return;
    }
    this.hovering = false;
    // Claimed straight away (not when the script first runs, next frame),
    // so a double-click can't start two reveals.
    this.revealing = true;
    this.pile[0].hidden = true;
    this.run("full", this.fullReveal(this.pile[0]));
  }

  revealAll() {
    if (!this.canRevealAll) {
      return;
    }
    this.hovering = false;
    this.run("ripple", this.ripple());
  }

  // ---------- The frame loop ----------

  tick() {
    const actives: CardDraw[] = [];
    // Step a copy: a script can start others, which first step next frame.
    for (const r of [...this.running]) {
      const step = r.script.next();
      if (step.done) {
        r.finished = true;
      } else if (step.value) {
        actives.push(step.value);
      }
    }
    this.running = this.running.filter((r) => !r.finished);

    // A new top card (or one that's just become clickable) starts its hover
    // from the beginning, so its glint plays even if the cursor never left.
    if (this.pile[0] !== this.hoverTarget || !this.canClickTop) {
      this.hoverTarget = this.pile[0];
      this.hoverFrames = 0;
    }
    const hover = this.hoverDraw();
    if (hover) {
      actives.push(hover);
      this.hoverFrames += 1;
    }
    this.actives = actives;

    const fx: FxSprite[] = [];
    this.effects = this.effects.filter((effect) => {
      const step = effect.next();
      if (step.done) {
        return false;
      }
      fx.push(...step.value);
      return true;
    });
    this.fx = fx;

    this.stepSparkles();
    this.stepMotes();
    this.stepShake();
    this.checkPhase();
    this.t += 1;
  }

  private run(tag: Tag, script: Script) {
    const running: Running = { tag, script, finished: false };
    this.running.push(running);
    return running;
  }

  private isRunning(tag: Tag) {
    return this.running.some((r) => r.tag === tag && !r.finished);
  }

  private checkPhase() {
    if (this.phase === "dealing" && !this.isRunning("deal")) {
      this.phase = "ready";
    }
    if (
      this.phase === "ready" &&
      this.pile.length === 0 &&
      this.running.length === 0 &&
      this.haul.length === this.total
    ) {
      this.phase = "fanning";
      this.run("fan", this.fan());
    }
  }

  // ---------- Hover ----------

  // The top card raised and glowing while the cursor is on it, plus the
  // rarity glint once, about 0.2 s in.
  private hoverDraw(): CardDraw | null {
    if (!this.hovering || !this.canClickTop) {
      return null;
    }
    const top = this.pile[0];
    const k = this.hoverFrames;
    // 700 ms sine between 0.3 and 1.
    const pulse = 0.65 + 0.35 * Math.sin((k / (0.7 * FPS)) * Math.PI * 2);
    const glintName = glintFor(top.card.rarity, top.card.shiny);
    const glintFrame = k - 3;
    return draw(top.card, {
      lift: Math.min(k, 2) * 2,
      glow: [["hover", pulse]],
      glint: glintName && glintFrame >= 0 && glintFrame < 12 ? [glintName, glintFrame] : null,
    });
  }

  // ---------- Scripts ----------

  // Cards swoop in from off-screen top-right, one every 4 frames, deepest
  // first, so the first card dealt ends up at the bottom.
  private dealIn() {
    const visible = this.pile.slice(0, MAX_UNDER_CARDS + 1);
    const order = [...visible].reverse();
    order.forEach((entry, i) => {
      entry.hidden = true;
      this.run("deal", this.dealCard(entry, i * 4));
    });
  }

  private *dealCard(entry: PileCard, delay: number): Script {
    for (let i = 0; i < delay; i++) {
      yield null;
    }
    const toX = PILE_X + entry.dx;
    const toY = PILE_Y + entry.dy;
    for (let k = 0; k < 9; k++) {
      const u = easeOut(k / 9);
      yield draw(entry.card, {
        x: 940 + (toX - 940) * u,
        y: -220 + (toY + 220) * u - Math.sin(u * Math.PI) * 50,
        angle: entry.angle + 38 * (1 - u),
        inFlight: 1 - u,
      });
    }
    entry.hidden = false;
  }

  // After the top card leaves, the next one shuffles to the centre and
  // straightens over 4 frames.
  private promoteNext() {
    const entry = this.pile[0];
    if (!entry) {
      return;
    }
    const start = { dx: entry.dx, dy: entry.dy, angle: entry.angle };
    this.run(
      "promote",
      (function* (): Script {
        for (let k = 0; k < 4; k++) {
          const u = easeOut((k + 1) / 4);
          entry.dx = even(start.dx * (1 - u));
          entry.dy = even(start.dy * (1 - u));
          entry.angle = Math.round(start.angle * (1 - u) * 10) / 10;
          yield null;
        }
      })(),
    );
  }

  // The full show: lift and pop to 3x, tremble, flip, hold to read (with
  // the NEW seal stamping down), slam back to 2x with the tier's effects,
  // rest, then glide off to the haul.
  private *fullReveal(entry: PileCard): Script {
    const card = entry.card;
    const tier = tierFor(card.rarity, card.shiny);
    this.revealing = true;
    entry.hidden = true;
    const reduced = this.reducedMotion;
    const glows: [GlowName, number][] = tier.glow.map((g, i) => [g, i === 0 ? 1 : 0.6]);
    const rays: [RayName, number][] = reduced
      ? []
      : tier.rays.map((r, i) => [r, i === 0 ? 1 : 0.7]);
    const at = (fields: Partial<CardDraw>) => draw(card, fields);

    // 1. Lift and pop.
    for (const [scale, lift] of [
      [2.25, 10],
      [2.5, 22],
      [2.75, 34],
      [3, 40],
    ]) {
      yield at({ scale, lift });
    }
    const popped = { scale: 3, lift: 40 };

    // 2. Anticipation: tremble while the glow and rays bloom.
    for (let k = 0; k < tier.tremble; k++) {
      const frac = (k + 1) / (tier.tremble + 1);
      yield at({
        ...popped,
        x: PILE_X + (reduced ? 0 : 2 * (k % 2 === 0 ? 1 : -1)),
        glow: fade(glows, 0.3 + 0.4 * frac),
        rays: fade(rays, frac),
      });
    }

    // 3. Turn away, edge on, then the fish turns in.
    for (let i = 0; i < 5; i++) {
      for (let h = 0; h < (i >= 3 ? tier.hold : 1); h++) {
        yield at({ ...popped, face: { kind: "flip", frame: i }, glow: fade(glows, 0.5), rays });
      }
    }
    yield at({ ...popped, face: { kind: "edge" }, glow: fade(glows, 0.5), rays });
    for (let i = 0; i < TURN_IN.length; i++) {
      const last = i === TURN_IN.length - 1;
      for (let h = 0; h < (i <= 1 ? tier.hold : 1); h++) {
        yield at({
          ...popped,
          face: { kind: "front", ...TURN_IN[i] },
          glow: fade(glows, 0.5 + 0.12 * i),
          rays,
          flash: last && tier.flash > 0 ? 0.85 : 0,
        });
      }
    }
    for (let k = 0; k < tier.flash - 1; k++) {
      yield at({ ...popped, face: FRONT, glow: glows, rays, flash: 0.55 - 0.2 * k });
    }

    // 4. Hold to read. The NEW seal stamps down two frames in.
    const sealSteps = card.isNew ? [2.2, 1.6, 1.0, 0.9, 1.0] : [];
    for (let k = 0; k < 6 + sealSteps.length; k++) {
      const j = k - 2;
      if (card.isNew && j === 2) {
        this.addShake(4);
        this.effects.push(this.waxFlecks());
      }
      yield at({
        ...popped,
        face: FRONT,
        glow: glows,
        rays,
        seal: card.isNew && j >= 0 ? (sealSteps[j] ?? 1) : null,
      });
    }

    // 5. Slam back down onto the pile.
    const sealed = card.isNew ? 1 : null;
    const slam =
      tier.shake >= 4
        ? [
            [2.5, 20],
            [2, 0],
          ]
        : [
            [2.66, 26],
            [2.33, 12],
            [2, 0],
          ];
    for (const [scale, lift] of slam) {
      yield at({ face: FRONT, scale, lift, glow: glows, rays: fade(rays, 0.8), seal: sealed });
    }
    this.pile = this.pile.filter((e) => e !== entry);
    this.addShake(tier.shake);
    this.effects.push(this.dust(tier.dustCorners));
    if (tier.sparkles > 0) {
      this.burst(tier.sparkles, tier.sparkleColours);
    }
    if (!reduced) {
      for (let i = 0; i < tier.shockwaves; i++) {
        this.effects.push(this.shockwave(i * 3));
      }
    }
    if (tier.trailingSparkles) {
      this.effects.push(this.trailingSparkles());
    }
    this.promoteNext();

    // 6. Rest on the pile: the glow pulses, the rays fade over ~1 s.
    for (let k = 0; k < tier.settle; k++) {
      const pulse = 0.75 + 0.25 * Math.sin(k / 4);
      yield at({
        face: FRONT,
        glow: fade(glows, pulse),
        rays: fade(rays, Math.max(0, 1 - k / 10)),
        seal: sealed,
      });
    }

    // 7. Off to the haul. The next card can be clicked from here.
    this.revealing = false;
    yield* this.toHaul(card, PILE_X, PILE_Y, 0);
  }

  // Reveal-all for commons and uncommons: no pop, a quick flip where the
  // card lies (keeping its angle), then straight to the haul.
  private *quickReveal(entry: PileCard): Script {
    const card = entry.card;
    entry.hidden = true;
    const x = PILE_X + entry.dx;
    const y = PILE_Y + entry.dy;
    const at = (fields: Partial<CardDraw>) => draw(card, { x, y, angle: entry.angle, ...fields });
    for (const lift of [6, 12]) {
      yield at({ lift });
    }
    const faces: Face[] = [
      { kind: "flip", frame: 0 },
      { kind: "flip", frame: 2 },
      { kind: "flip", frame: 4 },
      { kind: "edge" },
      { kind: "front", ...TURN_IN[0] },
      { kind: "front", ...TURN_IN[2] },
      FRONT,
    ];
    for (const face of faces) {
      yield at({ face, lift: 12 });
    }
    if (card.isNew) {
      for (const seal of [1.8, 1.2, 1.0]) {
        yield at({ face: FRONT, lift: 12, seal });
      }
    }
    this.pile = this.pile.filter((e) => e !== entry);
    yield* this.toHaul(card, x, y - 12, entry.angle);
  }

  // The revealed card glides to its haul slot over 6 frames: shrinking from
  // 2x to 1x in 0.25 steps, arcing up 24 px and turning to the slot's angle.
  private *toHaul(card: RevealCard, fromX: number, fromY: number, fromAngle: number): Script {
    const slot = haulSlot(this.haulReserved, this.total);
    this.haulReserved += 1;
    const frames = 6;
    for (let k = 0; k < frames; k++) {
      const u = easeOut((k + 1) / frames);
      yield draw(card, {
        face: FRONT,
        scale: Math.round((2 + (1 - 2) * u) * 4) / 4,
        x: fromX + (slot.x - fromX) * u,
        y: fromY + (slot.y - fromY) * u - Math.sin(u * Math.PI) * 24,
        angle: fromAngle + (slot.angle - fromAngle) * u,
        seal: card.isNew ? 1 : null,
      });
    }
    this.haul.push({ card, ...slot });
  }

  // Reveal-all: quick reveals ripple down the pile, one every few frames,
  // overlapping. Anything rare or better (or shiny) stops the ripple and
  // gets its full show, then the ripple carries on.
  private *ripple(): Script {
    while (this.pile.length > 0) {
      const top = this.pile[0];
      const special = RARITY_RANK.indexOf(top.card.rarity) >= 2 || top.card.shiny;
      if (special) {
        // Let the quick reveals ahead of it finish, and it straighten up.
        while (this.isRunning("quick") || this.isRunning("promote")) {
          yield null;
        }
        if (top.dx !== 0 || top.dy !== 0 || top.angle !== 0) {
          this.promoteNext();
          while (this.isRunning("promote")) {
            yield null;
          }
        }
        const show = this.run("full", this.fullReveal(top));
        while (!show.finished) {
          yield null;
        }
        continue;
      }
      this.run("quick", this.quickReveal(top));
      // Wait until this card has left the pile before starting the next.
      for (let i = 0; i < 3; i++) {
        yield null;
      }
      while (this.pile.includes(top)) {
        yield null;
      }
    }
  }

  // After the last card: the haul gathers into a fan in the middle, and the
  // summary plaque fades in under it.
  private *fan(): Script {
    const n = this.haul.length;
    const mid = (n - 1) / 2;
    const spacing = Math.min(62, 520 / Math.max(1, n - 1));
    // The brief's curve (2.5 px x i^2, 4.5 degrees x i) is tuned for ~7
    // cards; for bigger hauls it's flattened so the ends stay on screen.
    const drop = mid > 0 ? Math.min(2.5, 40 / (mid * mid)) : 0;
    const turn = mid > 0 ? Math.min(4.5, 30 / mid) : 0;
    const from = this.haul.map((h) => ({ ...h }));
    const to = this.haul.map((_, i) => ({
      x: 400 + (i - mid) * spacing,
      y: 250 + (i - mid) ** 2 * drop,
      angle: (i - mid) * turn,
    }));
    for (let k = 0; k < 10; k++) {
      const u = easeOut((k + 1) / 10);
      this.haul.forEach((h, i) => {
        h.x = from[i].x + (to[i].x - from[i].x) * u;
        h.y = from[i].y + (to[i].y - from[i].y) * u;
        h.angle = Math.round(from[i].angle + (to[i].angle - from[i].angle) * u);
      });
      this.summaryAlpha = k < 4 ? null : (k - 3) / 6;
      yield null;
    }
    this.summaryAlpha = 1;
    this.phase = "summary";
  }

  // ---------- Effects ----------

  private addShake(amount: number) {
    if (!this.reducedMotion) {
      this.shake = Math.max(this.shake, amount);
    }
  }

  // The whole scene shakes: x flips every frame, y every 2, decaying fast.
  private stepShake() {
    if (this.shake < 1) {
      this.shake = 0;
      this.shakeOffset = [0, 0];
      return;
    }
    const amp = Math.floor(Math.round(this.shake) / 2) * 2;
    const dx = amp * (this.t % 2 ? 1 : -1);
    const dy = Math.floor(Math.floor(amp / 2) / 2) * 2 * (Math.floor(this.t / 2) % 2 ? 1 : -1);
    this.shakeOffset = [dx, dy];
    this.shake *= 0.7;
  }

  // Dust puffs from the card's corners as it lands (bottom two, or all four).
  private *dust(corners: 2 | 4): Effect {
    const all = [
      { ox: -100, oy: 140, flipX: false, flipY: false },
      { ox: 100, oy: 140, flipX: true, flipY: false },
      { ox: -100, oy: -140, flipX: false, flipY: true },
      { ox: 100, oy: -140, flipX: true, flipY: true },
    ].slice(0, corners);
    for (let frame = 0; frame < 6; frame++) {
      yield all.map((c) => ({
        kind: "dust" as const,
        x: PILE_X + c.ox + (c.flipX ? 14 : -14),
        y: PILE_Y + c.oy + (c.flipY ? 6 : -6),
        frame,
        flipX: c.flipX,
        flipY: c.flipY,
      }));
    }
  }

  private *shockwave(delay: number): Effect {
    for (let i = 0; i < delay; i++) {
      yield [];
    }
    for (let frame = 0; frame < 6; frame++) {
      yield [{ kind: "shockwave", x: PILE_X, y: PILE_Y, frame }];
    }
  }

  // Wax flecks thrown off as the NEW seal hits (the card is popped up at 3x).
  private *waxFlecks(): Effect {
    const flecks = Array.from({ length: 7 }, () => ({
      vx: uniform(Math.random, -3, 3),
      vy: uniform(Math.random, -3, 1),
    }));
    const sealX = PILE_X + (88 - 50) * 3;
    const sealY = PILE_Y - 40 + (9 - 70) * 3;
    for (let k = 0; k < 8; k++) {
      yield flecks.map((f) => ({
        kind: "fleck" as const,
        x: Math.round(sealX + f.vx * k * 2),
        y: Math.round(sealY + f.vy * k * 2 + 0.3 * k * k),
        alpha: (230 - k * 25) / 255,
      }));
    }
  }

  // Shiny legendary: 4 more sparkles every 4 frames for ~1.2 s.
  private *trailingSparkles(): Effect {
    for (let k = 0; k < 18; k++) {
      if (k % 4 === 0) {
        this.burst(4, ["rainbow", "gold"], [0.4, 1.2], [8, 12]);
      }
      yield [];
    }
  }

  // Sparkles spawn round the card's edge (2x, on the pile) and fly outward.
  private burst(
    count: number,
    colours: SparkColour[],
    speed: [number, number] = [1.2, 3.6],
    life: [number, number] = [10, 18],
  ) {
    const halfW = 100;
    const halfH = 140;
    for (let i = 0; i < count; i++) {
      const t = uniform(Math.random, 0, 4);
      const side = Math.floor(t);
      const u = t - side;
      const [x, y] = [
        [-halfW + 2 * halfW * u, -halfH],
        [-halfW + 2 * halfW * u, halfH],
        [-halfW, -halfH + 2 * halfH * u],
        [halfW, -halfH + 2 * halfH * u],
      ][side];
      const length = Math.hypot(x, y) + 1e-9;
      const v = uniform(Math.random, speed[0], speed[1]);
      this.sparkles.push({
        x: PILE_X + x,
        y: PILE_Y + y,
        vx: (x / length) * v,
        vy: (y / length) * v - 0.4,
        age: -Math.floor(Math.random() * 5),
        life: Math.floor(uniform(Math.random, life[0], life[1])),
        colour: colours[Math.floor(Math.random() * colours.length)],
      });
    }
  }

  private stepSparkles() {
    for (const s of this.sparkles) {
      s.age += 1;
      if (s.age < 0) {
        continue;
      }
      s.x += s.vx;
      s.y += s.vy;
      s.vx *= 0.94;
      s.vy *= 0.94;
    }
    this.sparkles = this.sparkles.filter((s) => s.age < s.life);
  }

  private stepMotes() {
    for (const m of this.motes) {
      m.y -= m.speed;
      m.x += Math.sin(this.t * 0.05 + m.phase) * 0.3;
      if (m.y < 280) {
        m.y = 600;
        m.x = uniform(Math.random, 520, 800);
      }
    }
  }
}

// The sparkle's frame (0-5) for how far through its life it is.
export function sparkleFrame(s: Sparkle) {
  return Math.min(5, Math.floor((s.age / s.life) * 6));
}

// A mote's frame in the dust_motes sheet (shape x 3 + brightness), or null
// when it's too far from the lantern to see.
export function moteFrame(m: Mote) {
  const distance = Math.hypot(m.x - 776, (m.y - 600) * 1.15);
  if (distance >= 300) {
    return null;
  }
  return m.shape * 3 + (distance < 160 ? 1 : 0);
}
