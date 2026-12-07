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
  // In order from the left: red, green, blue, yellow, purple. The 6th (teal)
  // tab is drawn empty until there's a screen for it.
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
      {/* The 6th tab: nothing behind it yet. */}
      <span
        className="journal-tab is-empty"
        style={{ "--tab-index": tabs.length } as React.CSSProperties}
        aria-hidden="true"
      />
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
