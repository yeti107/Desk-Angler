import type { Cosmetic } from "../game/cosmetics";

// Turns a pixel grid (one character per pixel, see BASE_COLOURS in
// game/cosmetics.ts) into SVG squares. Characters with no colour, like ".",
// are left see-through. Shared by the lake scene, the widget and the (parked)
// Customise page.
export function drawGrid(
  grid: string[],
  colours: Record<string, string>,
  originX: number,
  originY: number,
) {
  const pixels = [];
  for (let y = 0; y < grid.length; y++) {
    for (let x = 0; x < grid[y].length; x++) {
      const fill = colours[grid[y][x]];
      if (fill) {
        pixels.push(
          <rect
            key={`${x}-${y}`}
            x={originX + x}
            y={originY + y}
            width="1"
            height="1"
            style={{ fill }}
          />,
        );
      }
    }
  }
  return pixels;
}

// Draws a pet: its body, then each animated part in its own group so CSS
// (the .pet rules in Fisherman.css) can flip between frames.
export function drawPet(
  pet: Cosmetic,
  colours: Record<string, string>,
  x: number,
  y: number,
) {
  const layer = pet.layer;
  if (!layer) {
    return null;
  }
  return (
    <g className="pet">
      {drawGrid(layer.rows, colours, x, y)}
      {layer.parts?.map((part) => (
        <g key={part.name} className={`pet-part pet-${part.name}`}>
          {drawGrid(part.rows, colours, x, y)}
        </g>
      ))}
    </g>
  );
}
