import { useCallback, useEffect, useRef, useState } from "react";
import "./App.css";
import Collection from "./components/Collection";
import DistractionSettings from "./components/DistractionSettings";
import Fisherman from "./components/Fisherman";
import {
  JournalSpread,
  JournalTabs,
  DESIGN_SCALE,
  JOURNAL_ZOOM,
  type JournalTab,
} from "./components/Journal";
import {
  PageTurn,
  PageTurnContext,
  type PageTurnState,
  type TurnDirection,
} from "./components/PageTurn";
import Market from "./components/Market";
import SessionReveal from "./components/SessionReveal";
import Shop from "./components/Shop";
import TitleToJournal, { type MenuPhase } from "./components/TitleToJournal";
import {
  loadDistractions,
  onTick,
  saveDistractions,
  startCamera,
  stopCamera,
  type AppInfo,
} from "./detection";
import { rollCatchGap, rollFish } from "./game/fishing";
import {
  createCatch,
  getPrice,
  marketGroupKey,
  loadInventory,
  saveInventory,
  type CaughtFish,
} from "./game/inventory";
import {
  loadDiscoveries,
  loadShinyDiscoveries,
  saveDiscoveries,
  saveShinyDiscoveries,
} from "./game/discoveries";
import {
  loadGold,
  saveGold,
} from "./game/gold";
import {
  buyItem,
  getCosmetic,
  isOwned,
  loadEquipped,
  loadOwnedCosmetics,
  saveEquipped,
  saveOwnedCosmetics,
  type Cosmetic,
  type Equipped,
  type Slot,
} from "./game/cosmetics";
import {
  loadSpeciesStats,
  recordCatch,
  recordSessionFocus,
  saveSpeciesStats,
  type StatsBook,
} from "./game/speciesStats";
import { INITIAL_PRESENCE, updatePresence } from "./presence";
import { onTogglePauseRequest, publishSessionInfo } from "./widgetBridge";
import {
  onEquipRequest,
  openCustomiseWindow,
  publishCosmetics,
} from "./customiseBridge";
import { useCameraWhileVisible } from "./useCameraWhileVisible";

type SessionState = "idle" | "running" | "ended";
// Which screen to show while no session is running.
type Page = "home" | "collection" | "market" | "shop" | "settings";

// The journal's coloured tabs, from the left: red, green, blue, yellow,
// purple. The labels are short to fit the tabs; the title is the full name.
const TABS: JournalTab<Page>[] = [
  { page: "home", label: "Home", title: "Home" },
  { page: "collection", label: "Fish", title: "Collection" },
  { page: "market", label: "Sell", title: "Market" },
  { page: "shop", label: "Shop", title: "Shop" },
  { page: "settings", label: "Gear", title: "Settings" },
];

function formatTime(totalSeconds: number) {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

function App() {
  // The title screen shows on every launch. Play runs the transition into
  // the journal.
  const [menuPhase, setMenuPhase] = useState<MenuPhase>("title");
  // The page turn playing over the journal, if any.
  const [pageTurn, setPageTurn] = useState<PageTurnState | null>(null);
  const turnCount = useRef(0);
  const [session, setSession] = useState<SessionState>("idle");
  const [page, setPage] = useState<Page>("home");
  const [sessionId, setSessionId] = useState("");
  const [focusedSeconds, setFocusedSeconds] = useState(0);
  // The focused-time mark, in seconds, at which the next fish is caught.
  const [nextCatchAt, setNextCatchAt] = useState(0);
  const [inventory, setInventory] = useState<CaughtFish[]>(loadInventory);
  const [gold, setGold] = useState<number>(loadGold);
  // Lifetime stats per species, for the Collection. Kept when fish are sold.
  const [speciesStats, setSpeciesStats] = useState<StatsBook>(() =>
    loadSpeciesStats(inventory),
  );
  const [discoveries, setDiscoveries] = useState<string[]>(() => loadDiscoveries(inventory));
  const [shinyDiscoveries, setShinyDiscoveries] = useState<string[]>(() =>
    loadShinyDiscoveries(inventory),
  );
  const [ownedCosmetics, setOwnedCosmetics] = useState<string[]>(loadOwnedCosmetics);
  const [equipped, setEquipped] = useState<Equipped>(loadEquipped);
  const [distractions, setDistractions] = useState<AppInfo[]>(loadDistractions);
  const [frontmostApp, setFrontmostApp] = useState<AppInfo | null>(null);
  const [presence, setPresence] = useState(INITIAL_PRESENCE);
  const [cameraError, setCameraError] = useState("");
  const [manuallyPaused, setManuallyPaused] = useState(false);

  const sessionCatches = inventory.filter(
    (caught) => caught.sessionId === sessionId,
  );

  // The distraction app currently in front, if there is one.
  const activeDistraction = distractions.find(
    (app) => app.id === frontmostApp?.id,
  );
  const isFishing =
    !manuallyPaused && activeDistraction === undefined && presence.isPresent;

  let pausedReason = "";
  if (manuallyPaused) {
    pausedReason = "you paused the session";
  } else if (activeDistraction) {
    pausedReason = `${activeDistraction.name} is open`;
  } else if (!presence.isPresent) {
    pausedReason = "away from desk";
  }

  useEffect(() => {
    return onTick((tick) => {
      setFrontmostApp(tick.frontmostApp);
      setPresence((previous) => updatePresence(previous, tick.personVisible));
    });
  }, []);

  useEffect(() => {
    if (session !== "running" || !isFishing) {
      return;
    }

    return onTick(() => setFocusedSeconds((seconds) => seconds + 1));
  }, [session, isFishing]);

  useEffect(() => {
    if (session !== "running" || focusedSeconds < nextCatchAt) {
      return;
    }

    // The camera is required for now, so every session is verified.
    const caught = createCatch(rollFish(), sessionId, true);
    setInventory((previous) => [...previous, caught]);
    setSpeciesStats((previous) => recordCatch(previous, caught));
    setDiscoveries((previous) =>
      previous.includes(caught.fishId)
        ? previous
        : [...previous, caught.fishId],
    );
    if (caught.isShiny) {
      setShinyDiscoveries((previous) =>
        previous.includes(caught.fishId)
          ? previous
          : [...previous, caught.fishId],
      );
    }
    setNextCatchAt(focusedSeconds + rollCatchGap());
  }, [session, sessionId, focusedSeconds, nextCatchAt]);

  useEffect(() => {
    saveInventory(inventory);
  }, [inventory]);

  useEffect(() => {
    saveDiscoveries(discoveries);
  }, [discoveries]);

  useEffect(() => {
    saveShinyDiscoveries(shinyDiscoveries);
  }, [shinyDiscoveries]);

  useEffect(() => {
    saveGold(gold);
  }, [gold]);

  useEffect(() => {
    saveSpeciesStats(speciesStats);
  }, [speciesStats]);

  useEffect(() => {
    saveOwnedCosmetics(ownedCosmetics);
  }, [ownedCosmetics]);

  useEffect(() => {
    saveEquipped(equipped);
  }, [equipped]);

  // Keep the Customise window (if it's open) up to date. It's saved first,
  // in the effects above, so a Customise window opened later reads the same.
  useEffect(() => {
    publishCosmetics({ owned: ownedCosmetics, equipped });
  }, [ownedCosmetics, equipped]);

  // The Customise window asks; this window owns the outfit, so it decides.
  // Only items the player owns can be worn.
  useEffect(() => {
    return onEquipRequest(({ slot, id }) => {
      const item = getCosmetic(id);
      if (id !== undefined && (item === undefined || item.slot !== slot)) {
        return;
      }
      if (item !== undefined && !isOwned(item, loadOwnedCosmetics())) {
        return;
      }
      equipCosmetic(slot, id);
    });
  }, []);

  useCameraWhileVisible(session === "running");

  // Keep the widget up to date with what it needs to draw.
  const biteCount = sessionCatches.length;
  useEffect(() => {
    publishSessionInfo({
      active: session === "running",
      isFishing,
      biteCount,
      manuallyPaused,
    });
  }, [session, isFishing, biteCount, manuallyPaused]);

  useEffect(() => {
    return onTogglePauseRequest(() => setManuallyPaused((paused) => !paused));
  }, []);

  useEffect(() => {
    saveDistractions(distractions);
  }, [distractions]);

  async function startSession() {
    try {
      await startCamera();
    } catch (error) {
      setCameraError(String(error));
      return;
    }

    setCameraError("");
    setPresence(INITIAL_PRESENCE);
    setManuallyPaused(false);
    setSessionId(crypto.randomUUID());
    setFocusedSeconds(0);
    setNextCatchAt(rollCatchGap());
    setSession("running");
  }

  function endSession() {
    stopCamera();
    // Every species that bit this session gets the session's focus time.
    setSpeciesStats((previous) =>
      recordSessionFocus(
        previous,
        sessionCatches.map((caught) => caught.fishId),
        focusedSeconds,
      ),
    );
    setSession("ended");
  }

  // Sells one particular fish (the Collection's "Sell duplicate").
  function sellOneFish(caughtId: string) {
    const fish = inventory.find((caught) => caught.id === caughtId);
    if (!fish) {
      return;
    }
    setInventory((previous) =>
      previous.filter((caught) => caught.id !== caughtId),
    );
    setGold((previous) => previous + getPrice(fish));
  }

  // Sells fish and adds their price to the player's gold. `selection` maps a
  // Market card (see marketGroupKey: a species, or a species' shinies) to how
  // many to sell from it. The newest fish of each card are sold first.
  function sellFish(selection: Record<string, number>) {
    const sold: CaughtFish[] = [];

    for (const [groupKey, quantity] of Object.entries(selection)) {
      const held = inventory.filter(
        (caught) => marketGroupKey(caught) === groupKey,
      );
      // New catches are added to the end of the inventory, so the newest fish
      // are at the end of `held`. Math.max stops the start going below 0 if
      // the quantity is more than the player holds.
      const start = Math.max(held.length - quantity, 0);
      sold.push(...held.slice(start));
    }

    const soldIds = new Set(sold.map((caught) => caught.id));
    const earned = sold.reduce((sum, caught) => sum + getPrice(caught), 0);

    setInventory((previous) =>
      previous.filter((caught) => !soldIds.has(caught.id)),
    );
    setGold((previous) => previous + earned);
  }

  // buyItem decides whether the purchase is allowed; null means refused.
  function buyCosmetic(item: Cosmetic) {
    const result = buyItem(item, gold, ownedCosmetics);
    if (result === null) {
      return;
    }
    setGold(result.gold);
    setOwnedCosmetics(result.owned);
  }

  // Copies the equipped object and changes one slot. `[slot]: id` is a
  // computed key: it uses the value of `slot` ("hat", "pet", ...) as the
  // key name, the same trick as the Market's selection.
  function equipCosmetic(slot: Slot, id: string | undefined) {
    setEquipped((previous) => ({ ...previous, [slot]: id }));
  }

  // Plays a page turn over the journal. Wrapped in useCallback so screens
  // that get it from PageTurnContext don't re-render for a new function
  // every time App does.
  const turnPage = useCallback((direction: TurnDirection) => {
    turnCount.current += 1;
    setPageTurn({ id: turnCount.current, direction });
  }, []);

  // Switching screens with the tabs turns the pages: forward to a tab
  // further right, back to one further left.
  function selectTab(next: Page) {
    if (next === page) {
      return;
    }
    const from = TABS.findIndex((tab) => tab.page === page);
    const to = TABS.findIndex((tab) => tab.page === next);
    turnPage(to > from ? "forward" : "back");
    setPage(next);
  }

  // What's on the journal's pages: the current screen, or the session.
  function renderPages() {
    if (session === "running") {
      return (
        <JournalSpread
          left={
            <div className="session">
              <Fisherman
                isFishing={isFishing}
                biteCount={biteCount}
                equipped={equipped}
              />
              <div className="session-status">
                {isFishing ? "Fishing..." : `Paused: ${pausedReason}`}
              </div>
            </div>
          }
          right={
            <div className="session">
              <h2>Session</h2>
              <div className="session-stats">
                <span>Focused {formatTime(focusedSeconds)}</span>
                <span>Bites: {biteCount}</span>
              </div>
              <div className="button-row">
                <button onClick={() => setManuallyPaused(!manuallyPaused)}>
                  {manuallyPaused ? "Resume" : "Pause"}
                </button>
                <button className="primary" onClick={endSession}>
                  End Session
                </button>
              </div>
            </div>
          }
        />
      );
    }

    if (session === "ended") {
      return (
        <JournalSpread
          left={
            <div className="session-over">
              <h2>Session over</h2>
              <p className="muted">
                You focused for {formatTime(focusedSeconds)}.
              </p>
              {sessionCatches.length === 0 && <p>Nothing bit this time.</p>}
              <div className="button-row">
                <button className="primary" onClick={startSession}>
                  New Session
                </button>
                <button
                  onClick={() => {
                    setPage("home");
                    setSession("idle");
                  }}
                >
                  Back to home
                </button>
                <button
                  onClick={() => {
                    setPage("collection");
                    setSession("idle");
                  }}
                >
                  View collection
                </button>
              </div>
            </div>
          }
          right={
            sessionCatches.length > 0 && (
              <SessionReveal catches={sessionCatches} />
            )
          }
        />
      );
    }

    switch (page) {
      case "home":
        return (
          <JournalSpread
            left={
              <div className="home">
                <h2>Desk Angler</h2>
                <p className="muted">
                  Start a session and the fisherman fishes while you focus.
                </p>
                <button className="primary start-button" onClick={startSession}>
                  Start Session
                </button>
                <button onClick={() => openCustomiseWindow()}>Customise</button>
              </div>
            }
          />
        );
      case "collection":
        return (
          <Collection
            inventory={inventory}
            discoveries={discoveries}
            shinyDiscoveries={shinyDiscoveries}
            stats={speciesStats}
            onSellOne={sellOneFish}
          />
        );
      case "market":
        return <Market inventory={inventory} onSell={sellFish} />;
      case "shop":
        return (
          <Shop gold={gold} owned={ownedCosmetics} onBuy={buyCosmetic} />
        );
      case "settings":
        return (
          <DistractionSettings
            distractions={distractions}
            onChange={setDistractions}
          />
        );
    }
  }

  return (
    // The journal is laid out at DESIGN_SCALE and zoomed to the fixed window
    // size (see Journal.tsx).
    <div className="app journal-app">
      <div style={{ zoom: JOURNAL_ZOOM }}>
        <TitleToJournal
          phase={menuPhase}
          scale={DESIGN_SCALE}
          onDone={() => setMenuPhase("journal")}
        >
          {menuPhase === "title" && (
            <div className="title-screen">
              <h1>Desk Angler</h1>
              <button
                className="primary"
                onClick={() => setMenuPhase("transition")}
              >
                Play
              </button>
            </div>
          )}

          {menuPhase === "journal" && (
            <>
              {/* The tabs only switch screens between sessions. */}
              <JournalTabs
                tabs={TABS}
                current={page}
                onSelect={selectTab}
                disabled={session !== "idle"}
              />
              <div className="journal-gold" title="Gold">
                {gold}
                <span aria-hidden="true">g</span>
                <span className="visually-hidden"> gold</span>
              </div>
              {cameraError && (
                <div className="alert journal-alert" role="alert">
                  {cameraError}
                </div>
              )}
              {/* While a page is turning, the pages' content stays hidden
                  and fades in once the turn has settled. */}
              <div className={`journal-pages${pageTurn ? " is-turning" : ""}`}>
                <PageTurnContext.Provider value={turnPage}>
                  {renderPages()}
                </PageTurnContext.Provider>
              </div>
              <PageTurn turn={pageTurn} onDone={() => setPageTurn(null)} />
            </>
          )}
        </TitleToJournal>
      </div>
    </div>
  );
}

export default App;
