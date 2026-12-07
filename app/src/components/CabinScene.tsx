import {
  type Equipped,
  type Slot,
  equippedItem,
  fishermanColours,
} from "../game/cosmetics";
import { drawGrid, drawPet } from "./pixelArt";
import "./CabinScene.css";

type CabinSceneProps = {
  equipped: Equipped;
};

// The Customise window's picture: the fisherman standing in his cabin at
// night, facing the player, lit by one hanging lantern. A 40x36 grid where
// one unit is one "pixel", like the lake scene.

// His body seen from the front, 14 wide. The hat (rows 0-3), beard (6-8)
// and coat (9-16) rows are mostly empty: those come from the items'
// `front` layers, drawn on top. Letters are BASE_COLOURS in cosmetics.ts.
const FRONT_BODY = [
  "..............",
  "..............",
  "..............",
  "..............",
  "...osssssso...",
  "...osesseso...",
  "...ossSSsso...",
  "...oSssssSo...",
  "....oSSSSo....",
  "..............",
  "..............",
  "..............",
  "..............",
  "..............",
  "..............",
  "..............",
  "..............",
  "...oggggggo...",
  "...oggGGggo...",
  "...oggooggo...",
  "...oGgooGgo...",
  "...oGgooGgo...",
  "..okkkookkko..",
  "..okKkookKko..",
  "..oooooooooo..",
];

// Same drawing order as the lake scene: beard over coat, hat over all.
const LAYER_ORDER: Slot[] = ["coat", "beard", "hat"];

// Where things go. His soles (the last body row) land on the rug at y = 31.
const FISHERMAN_X = 9;
const FISHERMAN_Y = 31 - (FRONT_BODY.length - 1);
// The cat sits on the floor to his left (our right), paws on the rug's edge.
const PET_X = 25;
const PET_Y = 23;
const FLOOR_TOP = 27;

// The lantern hangs from the ceiling beam. Its flame is the light source.
const LANTERN_X = 26;
const FLAME = { x: LANTERN_X + 1, y: 6 };

// Stars seen through the window.
const STARS = [
  { x: 4, y: 7 },
  { x: 7, y: 6 },
  { x: 9, y: 9 },
  { x: 5, y: 10 },
];

function CabinScene({ equipped }: CabinSceneProps) {
  const layers = LAYER_ORDER.map((slot) => equippedItem(equipped, slot)).filter(
    (item) => item !== undefined,
  );
  const pet = equippedItem(equipped, "pet");
  const colours = fishermanColours(pet ? [...layers, pet] : layers);

  return (
    <svg
      className="cabin-scene"
      viewBox="0 0 40 36"
      shapeRendering="crispEdges"
      role="img"
      aria-label="The fisherman in his cabin, wearing his outfit"
    >
      <defs>
        {/* Warm pool of light around the lantern */}
        <radialGradient
          id="cabin-glow"
          gradientUnits="userSpaceOnUse"
          cx={FLAME.x}
          cy={FLAME.y}
          r="24"
        >
          <stop offset="0" stopColor="#ffc46b" stopOpacity="0.55" />
          <stop offset="0.45" stopColor="#ff9f3d" stopOpacity="0.18" />
          <stop offset="1" stopColor="#ff9f3d" stopOpacity="0" />
        </radialGradient>
        {/* Darkness creeping in from the corners */}
        <radialGradient
          id="cabin-dark"
          gradientUnits="userSpaceOnUse"
          cx="20"
          cy="16"
          r="28"
        >
          <stop offset="0.35" stopColor="#0b0603" stopOpacity="0" />
          <stop offset="1" stopColor="#0b0603" stopOpacity="0.75" />
        </radialGradient>
      </defs>

      {/* Back wall: log planks with dark seams and the odd knot */}
      <rect x="0" y="0" width="40" height={FLOOR_TOP} fill="#4a2f1c" />
      {[3, 7, 11, 15, 19, 23].map((y) => (
        <g key={y}>
          <rect x="0" y={y} width="40" height="1" fill="#2e1c10" />
          <rect x="0" y={y + 1} width="40" height="1" fill="#57381f" />
        </g>
      ))}
      <rect x="15" y="9" width="1" height="1" fill="#3a2414" />
      <rect x="33" y="21" width="1" height="1" fill="#3a2414" />
      <rect x="6" y="17" width="2" height="1" fill="#3a2414" />

      {/* Ceiling beam */}
      <rect x="0" y="0" width="40" height="2" fill="#2e1c10" />
      <rect x="0" y="2" width="40" height="1" fill="#1f130a" />

      {/* Window: a frame, the night outside, a moon and some stars */}
      <rect x="2" y="5" width="10" height="8" fill="#2e1c10" />
      <rect x="3" y="6" width="8" height="6" fill="#16213d" />
      <rect x="3" y="10" width="8" height="2" fill="#1d2b4d" />
      <rect x="8" y="7" width="2" height="2" fill="#e8e4c8" />
      <rect x="9" y="7" width="1" height="1" fill="#c9c4a4" />
      {STARS.map((star) => (
        <rect
          key={`${star.x}-${star.y}`}
          className="cabin-star"
          x={star.x}
          y={star.y}
          width="1"
          height="1"
          fill="#cfd8ff"
        />
      ))}
      <rect x="7" y="6" width="1" height="6" fill="#2e1c10" />
      <rect x="3" y="9" width="8" height="1" fill="#2e1c10" />
      <rect x="1" y="13" width="12" height="1" fill="#6b4626" />

      {/* Shelf with a jar of bait and a few books */}
      <rect x="30" y="14" width="9" height="1" fill="#6b4626" />
      <rect x="30" y="15" width="9" height="1" fill="#3a2414" />
      <rect x="31" y="11" width="3" height="3" fill="#7d9aa6" />
      <rect x="31" y="11" width="3" height="1" fill="#a5bcc5" />
      <rect x="32" y="12" width="1" height="1" fill="#c86a4a" />
      <rect x="35" y="10" width="1" height="4" fill="#8e2f28" />
      <rect x="36" y="11" width="1" height="3" fill="#2f5a7a" />
      <rect x="37" y="10" width="1" height="4" fill="#4f7a3a" />

      {/* A spare rod leaning in the corner */}
      <line x1="38" y1={FLOOR_TOP} x2="34" y2="4" stroke="#5b3a1a" strokeWidth="0.6" />
      <rect x="36" y="21" width="2" height="2" fill="#8a9ba8" />

      {/* Floor planks */}
      <rect x="0" y={FLOOR_TOP} width="40" height={36 - FLOOR_TOP} fill="#3d2615" />
      <rect x="0" y={FLOOR_TOP} width="40" height="1" fill="#24160b" />
      {[4, 13, 22, 31].map((x) => (
        <rect key={x} x={x} y={FLOOR_TOP + 1} width="1" height={36 - FLOOR_TOP} fill="#2e1c10" />
      ))}

      {/* Rag rug under his boots */}
      <rect x="5" y="30" width="22" height="4" fill="#7a2e2a" />
      <rect x="6" y="31" width="20" height="1" fill="#a8463a" />
      <rect x="6" y="33" width="20" height="1" fill="#5a201d" />

      {/* The fisherman: his body, then each item he's wearing on top */}
      <g>{drawGrid(FRONT_BODY, colours, FISHERMAN_X, FISHERMAN_Y)}</g>
      {layers.map((item) => {
        const layer = item.front ?? item.layer;
        return (
          <g key={item.slot}>
            {drawGrid(
              layer.rows,
              colours,
              FISHERMAN_X + (layer.left ?? 0),
              FISHERMAN_Y + layer.top,
            )}
          </g>
        );
      })}

      {pet && drawPet(pet, colours, PET_X, PET_Y)}

      {/* Lighting: the warm glow, then the dark corners over everything.
          Not pixel art, so they're drawn smooth. */}
      <rect
        className="cabin-glow"
        x="0"
        y="0"
        width="40"
        height="36"
        fill="url(#cabin-glow)"
        shapeRendering="auto"
      />
      <rect
        x="0"
        y="0"
        width="40"
        height="36"
        fill="url(#cabin-dark)"
        shapeRendering="auto"
        pointerEvents="none"
      />

      {/* The lantern goes on top of the darkness, so it stays bright */}
      <rect x={LANTERN_X + 1} y="3" width="1" height="1" fill="#1f1f1f" />
      <rect x={LANTERN_X} y="4" width="3" height="1" fill="#2b2b2b" />
      <rect x={LANTERN_X} y="5" width="3" height="3" fill="#e8a33c" />
      <rect className="cabin-flame" x={FLAME.x} y={FLAME.y} width="1" height="1" fill="#fff2b0" />
      <rect x={LANTERN_X} y="5" width="1" height="3" fill="#2b2b2b" opacity="0.6" />
      <rect x={LANTERN_X - 1} y="8" width="5" height="1" fill="#2b2b2b" />
    </svg>
  );
}

export default CabinScene;
