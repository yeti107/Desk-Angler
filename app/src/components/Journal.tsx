import type { ReactNode } from "react";
import "./Journal.css";

// The journal is the whole app: the screens are drawn on its two pages and
// its coloured tabs switch between them. Everything is placed on the art's
// 200x150 grid (see Journal.css).

// Every screen is laid out at x3 (600x450). The window is a fixed 800x600,
// which is the art at exactly x4, so the journal is zoomed by 4/3: every art
// pixel ends up exactly 4 screen pixels. The window can't be resized
// (tauri.conf.json), so there are never bars round the journal.
export const DESIGN_SCALE = 3;
const WINDOW_SCALE = 4;
export const JOURNAL_ZOOM = WINDOW_SCALE / DESIGN_SCALE;

export type JournalTab<Page extends string> = {
  page: Page;
  label: string;
  // Spoken by screen readers and shown on hover. The label is shortened to
  // fit the tab.
  title: string;
};

type JournalTabsProps<Page extends string> = {
  // In order from the left: red, green, blue, yellow, purple, teal. Painted
  // tabs with no screen are left empty.
  tabs: JournalTab<Page>[];
  current: Page;
  onSelect: (page: Page) => void;
  // True during a session, when the screens can't be switched.
  disabled?: boolean;
};

export function JournalTabs<Page extends string>({
  tabs,
  current,
  onSelect,
  disabled = false,
}: JournalTabsProps<Page>) {
  return (
    <nav className="journal-tabs" aria-label="Journal">
      {tabs.map((tab, index) => (
        <button
          key={tab.page}
          className={`journal-tab${tab.page === current ? " active" : ""}`}
          style={{ "--tab-index": index } as React.CSSProperties}
          aria-current={tab.page === current ? "page" : undefined}
          aria-label={tab.title}
          title={tab.title}
          disabled={disabled}
          onClick={() => onSelect(tab.page)}
        >
          {tab.label}
        </button>
      ))}
    </nav>
  );
}

type JournalSpreadProps = {
  // Content for each page. Each page scrolls on its own if it's too long.
  left?: ReactNode;
  right?: ReactNode;
};

export function JournalSpread({ left, right }: JournalSpreadProps) {
  return (
    <>
      <div className="journal-page journal-left">{left}</div>
      <div className="journal-page journal-right">{right}</div>
    </>
  );
}

// A pixel cog: 9x9, "#" is ink.
const COG = [
  "....#....",
  ".#.###.#.",
  "..#####..",
  ".##...##.",
  "###...###",
  ".##...##.",
  "..#####..",
  ".#.###.#.",
  "....#....",
];

type SettingsCogProps = {
  // True while the Settings pages are open.
  active: boolean;
  onClick: () => void;
  // True during a session, like the tabs.
  disabled?: boolean;
};

// The cog in the top-right corner of the desk: opens Settings.
export function SettingsCog({ active, onClick, disabled = false }: SettingsCogProps) {
  return (
    <button
      className={`journal-cog${active ? " active" : ""}`}
      aria-label="Settings"
      aria-current={active ? "page" : undefined}
      title="Settings"
      disabled={disabled}
      onClick={onClick}
    >
      <svg viewBox="0 0 9 9" shapeRendering="crispEdges" aria-hidden="true">
        {COG.flatMap((row, y) =>
          [...row].map((pixel, x) =>
            pixel === "#" ? (
              <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" />
            ) : null,
          ),
        )}
      </svg>
    </button>
  );
}

// Pixel speakers, 9x9 like the cog: sound waves when the music is on, a
// cross when it's muted.
const SPEAKER_ON = [
  "....#....",
  "...##..#.",
  "#####...#",
  "#####.#.#",
  "#####.#.#",
  "#####.#.#",
  "#####...#",
  "...##..#.",
  "....#....",
];
const SPEAKER_MUTED = [
  "....#....",
  "...##....",
  "#####....",
  "#####.#.#",
  "#####..#.",
  "#####.#.#",
  "#####....",
  "...##....",
  "....#....",
];

type MusicToggleProps = {
  muted: boolean;
  onClick: () => void;
};

// Next to the cog: mutes or unmutes the menu music.
export function MusicToggle({ muted, onClick }: MusicToggleProps) {
  const label = muted ? "Unmute music" : "Mute music";
  const art = muted ? SPEAKER_MUTED : SPEAKER_ON;
  return (
    <button
      className="journal-cog journal-music"
      aria-label={label}
      aria-pressed={muted}
      title={label}
      onClick={onClick}
    >
      <svg viewBox="0 0 9 9" shapeRendering="crispEdges" aria-hidden="true">
        {art.flatMap((row, y) =>
          [...row].map((pixel, x) =>
            pixel === "#" ? (
              <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" />
            ) : null,
          ),
        )}
      </svg>
    </button>
  );
}
