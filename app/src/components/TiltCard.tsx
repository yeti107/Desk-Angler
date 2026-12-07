import { type ReactNode, useRef } from "react";
import "./TiltCard.css";

// Click and drag to tilt a card in 3D, to see the art and the shine: the
// holo foil slides, a glare moves across the face and the shadow shifts.
// Let go and it springs back flat.
//
// Everything is set as CSS variables straight on the element (not React
// state), so dragging doesn't re-render the card on every mouse movement.

// How far the card tilts per pixel dragged, and the most it tilts.
const DEGREES_PER_PIXEL = 0.35;
const MAX_TILT_DEGREES = 30;
// How far the shadow falls at full tilt.
const MAX_SHADOW_PX = 14;

function clamp(value: number) {
  return Math.max(-MAX_TILT_DEGREES, Math.min(MAX_TILT_DEGREES, value));
}

type TiltCardProps = {
  children: ReactNode;
  // A band of light sweeps across now and then (for shiny cards).
  sheen?: boolean;
};

function TiltCard({ children, sheen = false }: TiltCardProps) {
  const box = useRef<HTMLDivElement>(null);
  // Where the drag started, or null when not dragging.
  const dragStart = useRef<{ x: number; y: number } | null>(null);

  // Tilts the card: x leans the top towards or away from you, y turns it
  // left or right. Both in degrees.
  function setTilt(x: number, y: number) {
    const style = box.current!.style;
    // -1 to 1: how far it's turned, as a share of the most it can.
    const across = y / MAX_TILT_DEGREES;
    const down = -x / MAX_TILT_DEGREES;
    style.setProperty("--tilt-x", `${x}deg`);
    style.setProperty("--tilt-y", `${y}deg`);
    // The foil's rainbow slides with the tilt.
    style.setProperty("--holo-x", `${50 + across * 50}%`);
    style.setProperty("--holo-y", `${50 + down * 50}%`);
    // The light catches the side tilted towards it.
    style.setProperty("--glare-x", `${50 - across * 60}%`);
    style.setProperty("--glare-y", `${50 - down * 60}%`);
    style.setProperty("--glare", `${Math.min(1, Math.hypot(across, down))}`);
    style.setProperty("--shadow-x", `${-across * MAX_SHADOW_PX}px`);
    style.setProperty("--shadow-y", `${MAX_SHADOW_PX / 2 - down * MAX_SHADOW_PX}px`);
  }

  function startDrag(event: React.PointerEvent<HTMLDivElement>) {
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    dragStart.current = { x: event.clientX, y: event.clientY };
    event.currentTarget.classList.add("is-dragging");
  }

  function drag(event: React.PointerEvent<HTMLDivElement>) {
    const start = dragStart.current;
    if (!start) return;
    // Dragging right turns the card right; dragging up tips the top back.
    setTilt(
      clamp(-(event.clientY - start.y) * DEGREES_PER_PIXEL),
      clamp((event.clientX - start.x) * DEGREES_PER_PIXEL),
    );
  }

  function endDrag(event: React.PointerEvent<HTMLDivElement>) {
    if (!dragStart.current) return;
    dragStart.current = null;
    event.currentTarget.classList.remove("is-dragging");
    setTilt(0, 0);
  }

  return (
    <div
      ref={box}
      className="tilt-card"
      title="Drag to tilt"
      onPointerDown={startDrag}
      onPointerMove={drag}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
    >
      <div className="tilt-card-inner">
        {children}
        {sheen && <div className="card-sheen" aria-hidden="true" />}
        <div className="tilt-card-glare" aria-hidden="true" />
      </div>
    </div>
  );
}

export default TiltCard;
