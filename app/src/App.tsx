import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import "./App.css";
import Collection from "./components/Collection";
import ComingSoon from "./components/ComingSoon";
import { preloadSpecimenArt } from "./components/specimenArt";
import DistractionSettings from "./components/DistractionSettings";
import Feats from "./components/feats/Feats";
import Fisherman from "./components/Fisherman";
import {
  JournalSpread,
  JournalTabs,
  MusicToggle,
  SettingsCog,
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
import RevealTable from "./components/reveal/RevealTable";
import FishShop from "./components/shop/FishShop";
import SoundSettings from "./components/SoundSettings";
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
  sellGroupKey,
  loadInventory,
  saveInventory,
  type CaughtFish,
} from "./game/inventory";
import {
  loadDiscoveries,
  loadNewCatches,
  loadShinyDiscoveries,
  saveDiscoveries,
  saveNewCatches,
  saveShinyDiscoveries,
} from "./game/discoveries";
import {
  loadGold,
  saveGold,
} from "./game/gold";
import {
  FEATS,
  featStatus,
  loadFeatClaims,
  saveFeatClaims,
  type FeatClaims,
} from "./game/feats";
import {
  isNightCatch,
  loadLifetime,
  recordSale,
  recordSession,
  saveLifetime,
  type LifetimeStats,
} from "./game/lifetime";
import {
  loadSpeciesStats,
  recordCatch,
  recordSessionFocus,
  saveSpeciesStats,
  type StatsBook,
} from "./game/speciesStats";
import { INITIAL_PRESENCE, updatePresence } from "./presence";
import { onTogglePauseRequest, publishSessionInfo } from "./widgetBridge";
import { useCameraWhileVisible } from "./useCameraWhileVisible";
import { useMenuMusic } from "./useMenuMusic";

type SessionState = "idle" | "running" | "ended";
// Which screen to show while no session is running.
type Page =
  | "home"
  | "collection"
  | "achievements"
  | "customise"
  | "trade"
  | "settings";
// What a tab opens: a page, or (the Sell tab) the fish shop scene.
type TabTarget = Page | "fish-shop";

// The journal's coloured tabs, from the left: red, green, blue, yellow,
// purple, teal. The labels are short to fit the tabs; the title is the full
// name. Settings opens from the cog instead. Customise and Trade aren't in
// the early-access build: their tabs open a "coming soon" page.
const TABS: JournalTab<TabTarget>[] = [
  { page: "home", label: "Home", title: "Home" },
  { page: "collection", label: "Fish", title: "Collection" },
  { page: "fish-shop", label: "Sell", title: "Fish shop" },
  { page: "achievements", label: "Feats", title: "Achievements" },
  { page: "customise", label: "Kit", title: "Customise (coming soon)" },
  { page: "trade", label: "Trade", title: "Trading (coming soon)" },
];

// Where a page sits for page turns: the tabs from left to right, then
// Settings (the cog, at the far right).
function pageOrder(page: Page) {
  return page === "settings"
    ? TABS.length
    : TABS.findIndex((tab) => tab.page === page);
}

// How long the gold counter takes to count up after a feat is claimed.
const GOLD_COUNT_MS = 400;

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
  // Species with a fresh catch the player hasn't looked at in the Collection
  // yet (the "new" ribbon).
  const [newCatches, setNewCatches] = useState<string[]>(loadNewCatches);
  // Player-wide stats for the Feats tab, and which feats have been claimed.
  const [lifetime, setLifetime] = useState<LifetimeStats>(() =>
    loadLifetime(inventory, gold),
  );
  const [featClaims, setFeatClaims] = useState<FeatClaims>(loadFeatClaims);
  // Mirrors featClaims, so a double click can't pay a feat out twice before
  // the state updates.
  const claimedRef = useRef(featClaims);
  // The gold counter counting up after a feat is claimed: from, to, and when
  // it starts (performance.now() time).
  const [goldCount, setGoldCount] = useState<{ from: number; to: number; start: number } | null>(
    null,
  );
  const [goldCountNow, setGoldCountNow] = useState(0);
  const [distractions, setDistractions] = useState<AppInfo[]>(loadDistractions);
  const [frontmostApp, setFrontmostApp] = useState<AppInfo | null>(null);
  const [presence, setPresence] = useState(INITIAL_PRESENCE);
  const [cameraError, setCameraError] = useState("");
  const [manuallyPaused, setManuallyPaused] = useState(false);
  // This session's catches that were a species' first-ever catch (the NEW
  // seal on the reveal), and whether the player has clicked past the reveal.
  const [sessionNewIds, setSessionNewIds] = useState<string[]>([]);
  const [revealDone, setRevealDone] = useState(false);
  // The fish shop scene (door, shopkeeper, sell menu) is showing over the
  // journal.
  const [shopOpen, setShopOpen] = useState(false);
  // The menu music plays on the title screen and the journal between
  // sessions. Sessions (and their reveal) and the fish shop are quiet.
  const music = useMenuMusic(session === "idle" && !shopOpen);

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
    // The "new" ribbon is only for a species' first-ever catch.
    if (!discoveries.includes(caught.fishId)) {
      setSessionNewIds((previous) => [...previous, caught.id]);
      setNewCatches((previous) =>
        previous.includes(caught.fishId)
          ? previous
          : [...previous, caught.fishId],
      );
    }
    if (isNightCatch(caught)) {
      setLifetime((previous) => ({
        ...previous,
        nightCatches: previous.nightCatches + 1,
      }));
    }
    if (caught.isShiny) {
      setShinyDiscoveries((previous) =>
        previous.includes(caught.fishId)
          ? previous
          : [...previous, caught.fishId],
      );
    }
    setNextCatchAt(focusedSeconds + rollCatchGap());
    // discoveries is read for the ribbon. When the catch adds to it, this
    // runs again, but nextCatchAt has moved on by then, so nothing repeats.
  }, [session, sessionId, focusedSeconds, nextCatchAt, discoveries]);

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
    saveNewCatches(newCatches);
  }, [newCatches]);

  // The Collection's specimen cards load with the app, so its tiles don't
  // flicker in the first time it's opened.
  useEffect(() => {
    preloadSpecimenArt();
  }, []);

  useEffect(() => {
    saveGold(gold);
  }, [gold]);

  useEffect(() => {
    saveSpeciesStats(speciesStats);
  }, [speciesStats]);

  // The most gold ever held, for the Kit feats.
  useEffect(() => {
    setLifetime((previous) =>
      gold > previous.peakGold ? { ...previous, peakGold: gold } : previous,
    );
  }, [gold]);

  useEffect(() => {
    saveLifetime(lifetime);
  }, [lifetime]);

  useEffect(() => {
    saveFeatClaims(featClaims);
  }, [featClaims]);

  // Every feat's progress, worked out from the stats.
  const feats = useMemo(() => {
    const sources = { speciesStats, discoveries, shinyDiscoveries, lifetime, gold };
    return FEATS.map((def) => featStatus(def, sources, featClaims));
  }, [speciesStats, discoveries, shinyDiscoveries, lifetime, gold, featClaims]);

  // Pays out a feat's reward, once. Returns false if it was already claimed
  // or isn't complete. countDelay: ms until the gold counter counts up (0:
  // no count, the new total shows at once).
  function claimFeat(featId: string, countDelay: number) {
    const status = feats.find((f) => f.def.id === featId);
    if (!status || status.state !== "claimable" || featId in claimedRef.current) {
      return false;
    }
    const claims = { ...claimedRef.current, [featId]: new Date().toISOString() };
    claimedRef.current = claims;
    setFeatClaims(claims);
    setGold((previous) => previous + status.def.reward);
    if (countDelay > 0) {
      const start = performance.now() + countDelay;
      setGoldCountNow(performance.now());
      setGoldCount({ from: gold, to: gold + status.def.reward, start });
    }
    return true;
  }

  // Runs the gold counter's count-up, only while it's playing.
  useEffect(() => {
    if (!goldCount) {
      return;
    }
    let raf = 0;
    const loop = (t: number) => {
      if (t >= goldCount.start + GOLD_COUNT_MS) {
        setGoldCount(null);
        return;
      }
      setGoldCountNow(t);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [goldCount]);

  let goldShown = gold;
  if (goldCount) {
    const p = Math.min(Math.max((goldCountNow - goldCount.start) / GOLD_COUNT_MS, 0), 1);
    goldShown = Math.round(goldCount.from + (goldCount.to - goldCount.from) * p);
  }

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
    setSessionNewIds([]);
    setRevealDone(false);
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
    setLifetime((previous) =>
      recordSession(previous, focusedSeconds, sessionCatches.length),
    );
    setSession("ended");
  }

  // The player opened this species' details in the Collection: its "new"
  // ribbon goes.
  function markCatchSeen(fishId: string) {
    setNewCatches((previous) =>
      previous.includes(fishId)
        ? previous.filter((id) => id !== fishId)
        : previous,
    );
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
    setLifetime((previous) => recordSale(previous, 1, getPrice(fish)));
  }

  // Sells fish and adds their price to the player's gold. `selection` maps a
  // sell group (see sellGroupKey: a species, or a species' shinies) to how
  // many to sell from it. The newest fish of each card are sold first.
  function sellFish(selection: Record<string, number>) {
    const sold: CaughtFish[] = [];

    for (const [groupKey, quantity] of Object.entries(selection)) {
      const held = inventory.filter(
        (caught) => sellGroupKey(caught) === groupKey,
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
    setLifetime((previous) => recordSale(previous, sold.length, earned));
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
  function selectTab(next: TabTarget) {
    // The Sell tab walks into the fish shop instead of turning the page.
    if (next === "fish-shop") {
      setShopOpen(true);
      return;
    }
    if (next === page) {
      return;
    }
    const from = pageOrder(page);
    const to = pageOrder(next);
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
                <p className="hand">
                  Start a session and the fisherman fishes while you focus.
                </p>
                <button className="primary start-button" onClick={startSession}>
                  Start Session
                </button>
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
            newCatches={newCatches}
            onSeen={markCatchSeen}
            onSellOne={sellOneFish}
          />
        );
      case "achievements":
        return <Feats feats={feats} onClaim={claimFeat} />;
      case "customise":
        return (
          <ComingSoon
            title="Customise"
            blurb="Dress your angler in new kit. Coming in a later update."
          />
        );
      case "trade":
        return (
          <ComingSoon
            title="Trading"
            blurb="Swap fish with other anglers. Coming in a later update."
          />
        );
      case "settings":
        return (
          <DistractionSettings
            distractions={distractions}
            onChange={setDistractions}
          >
            <SoundSettings volumes={music.volumes} onChange={music.setVolumes} />
          </DistractionSettings>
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
              <SettingsCog
                active={page === "settings"}
                onClick={() => selectTab("settings")}
                disabled={session !== "idle"}
              />
              <MusicToggle muted={music.muted} onClick={music.toggleMuted} />
              <div className="journal-gold" title="Gold">
                {goldShown}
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

      {/* The reveal table covers the whole window, outside the journal's
          zoom. Once the player clicks past its summary, the journal's
          "Session over" page shows underneath. */}
      {session === "ended" && sessionCatches.length > 0 && !revealDone && (
        <RevealTable
          catches={sessionCatches}
          newIds={sessionNewIds}
          seed={sessionId}
          onDone={() => setRevealDone(true)}
        />
      )}

      {/* The fish shop also covers the whole window. Leaving fades back to
          the journal page the player was on. */}
      {shopOpen && (
        <FishShop
          inventory={inventory}
          gold={gold}
          onSell={sellFish}
          onClose={() => setShopOpen(false)}
        />
      )}
    </div>
  );
}

export default App;
