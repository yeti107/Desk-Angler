import { useEffect, useState } from "react";
import "./App.css";
import Collection from "./components/Collection";
import DistractionSettings from "./components/DistractionSettings";
import Fisherman from "./components/Fisherman";
import Lakeside from "./components/Lakeside";
import Market from "./components/Market";
import SessionReveal from "./components/SessionReveal";
import Shop from "./components/Shop";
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
  loadEquipped,
  loadOwnedCosmetics,
  saveEquipped,
  saveOwnedCosmetics,
  type Cosmetic,
  type Equipped,
  type Slot,
} from "./game/cosmetics";
import { INITIAL_PRESENCE, updatePresence } from "./presence";
import { onTogglePauseRequest, publishSessionInfo } from "./widgetBridge";
import { useCameraWhileVisible } from "./useCameraWhileVisible";

type SessionState = "idle" | "running" | "ended";
// Which screen to show while no session is running.
type Page = "home" | "collection" | "market" | "shop" | "settings";

const TABS: { page: Page; label: string }[] = [
  { page: "home", label: "Home" },
  { page: "collection", label: "Collection" },
  { page: "market", label: "Market" },
  { page: "shop", label: "Shop" },
  { page: "settings", label: "Settings" },
];

function formatTime(totalSeconds: number) {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

function App() {
  const [session, setSession] = useState<SessionState>("idle");
  const [page, setPage] = useState<Page>("home");
  const [sessionId, setSessionId] = useState("");
  const [focusedSeconds, setFocusedSeconds] = useState(0);
  // The focused-time mark, in seconds, at which the next fish is caught.
  const [nextCatchAt, setNextCatchAt] = useState(0);
  const [inventory, setInventory] = useState<CaughtFish[]>(loadInventory);
  const [gold, setGold] = useState<number>(loadGold);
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
    saveOwnedCosmetics(ownedCosmetics);
  }, [ownedCosmetics]);

  useEffect(() => {
    saveEquipped(equipped);
  }, [equipped]);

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
    setSession("ended");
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

  return (
    <div className="app">
      <header className="app-header">
        <h1>Desk Angler</h1>
        <div className="gold">{gold} gold</div>
      </header>

      {session === "idle" && (
        <nav className="tabs">
          {TABS.map((tab) => (
            <button
              key={tab.page}
              className={page === tab.page ? "tab active" : "tab"}
              aria-current={page === tab.page ? "page" : undefined}
              onClick={() => setPage(tab.page)}
            >
              {tab.label}
            </button>
          ))}
        </nav>
      )}

      {cameraError && (
        <div className="alert" role="alert">
          {cameraError}
        </div>
      )}

      {session === "idle" && page === "home" && (
        <div className="home">
          <p className="muted">
            Start a session and the fisherman fishes while you focus.
          </p>
          <button className="primary start-button" onClick={startSession}>
            Start Session
          </button>
          <Lakeside />
        </div>
      )}

      {session === "idle" && page === "collection" && (
        <Collection
          inventory={inventory}
          discoveries={discoveries}
          shinyDiscoveries={shinyDiscoveries}
        />
      )}

      {session === "idle" && page === "market" && (
        <Market inventory={inventory} onSell={sellFish} />
      )}

      {session === "idle" && page === "shop" && (
        <Shop
          gold={gold}
          owned={ownedCosmetics}
          equipped={equipped}
          onBuy={buyCosmetic}
          onEquip={equipCosmetic}
        />
      )}

      {session === "idle" && page === "settings" && (
        <DistractionSettings
          distractions={distractions}
          onChange={setDistractions}
        />
      )}

      {session === "running" && (
        <div className="session">
          <Fisherman
            isFishing={isFishing}
            biteCount={biteCount}
            equipped={equipped}
          />
          <div className="session-status">
            {isFishing ? "Fishing..." : `Paused: ${pausedReason}`}
          </div>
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
      )}

      {session === "ended" && (
        <div className="panel">
          <h2>Session over</h2>
          <p className="muted">You focused for {formatTime(focusedSeconds)}.</p>

          {sessionCatches.length === 0 ? (
            <p>Nothing bit this time.</p>
          ) : (
            <SessionReveal catches={sessionCatches} />
          )}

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
      )}
    </div>
  );
}

export default App;
