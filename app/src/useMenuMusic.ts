import { useCallback, useEffect, useRef, useState } from "react";
import ambienceUrl from "./assets/sounds/ambience_loop.flac";
import themeUrl from "./assets/sounds/main_theme_menu_loop.flac";
import { loadJson, saveJson } from "./storage";

// The ambience loops the whole time the menus are showing. The theme plays
// on top of it in a cycle: a minute on, a minute and a half off, then again
// from the start.
const THEME_ON_SECONDS = 60;
const THEME_OFF_SECONDS = 90;
// How loud each track is with its slider (Settings) at 100%. The sliders
// scale these down; they start at 100%.
const MAX_VOLUMES: MusicVolumes = { theme: 0.025, ambience: 0.045 };
const DEFAULT_VOLUMES: MusicVolumes = { theme: 1, ambience: 1 };
// Every start and stop fades: the theme coming in and out, leaving or
// coming back to the menus, and muting.
const FADE_SECONDS = 2;
const TICK_MS = 100;
const MUTED_KEY = "menuMusicMuted";
// The sliders, 0-1. (A new key: "menuMusicVolumes" held raw volumes.)
const VOLUMES_KEY = "menuMusicSliders";

// Slider positions, 0-1, or (MAX_VOLUMES) the levels they scale.
export type MusicVolumes = { theme: number; ambience: number };

function makePlayer(url: string) {
  const player = new Audio(url);
  player.loop = true;
  player.volume = 0;
  player.preload = "auto";
  return player;
}

// Plays the menu music while `active` is true (and it isn't muted).
// Leaving the menus fades it out and holds its place in the theme's cycle;
// coming back fades it in from there.
export function useMenuMusic(active: boolean) {
  const [muted, setMuted] = useState<boolean>(() => loadJson(MUTED_KEY, false));
  const audible = active && !muted;
  // The ticking loop below reads this, so it doesn't restart on every change.
  const audibleRef = useRef(audible);
  audibleRef.current = audible;

  const [volumes, setVolumes] = useState<MusicVolumes>(() => ({
    ...DEFAULT_VOLUMES,
    ...loadJson<Partial<MusicVolumes>>(VOLUMES_KEY, {}),
  }));
  const volumesRef = useRef(volumes);
  volumesRef.current = volumes;

  useEffect(() => {
    saveJson(MUTED_KEY, muted);
  }, [muted]);

  useEffect(() => {
    saveJson(VOLUMES_KEY, volumes);
  }, [volumes]);

  useEffect(() => {
    const theme = makePlayer(themeUrl);
    const ambience = makePlayer(ambienceUrl);

    // Seconds into the theme's cycle: on for the first THEME_ON_SECONDS,
    // then off until THEME_ON_SECONDS + THEME_OFF_SECONDS.
    let cycleTime = 0;
    let fade = 0; // 0 silent .. 1 full: fades with `audible`
    // The webview can refuse to start sound until the player has clicked or
    // pressed a key. Then wait for one and try again.
    let blocked = false;

    const unblock = () => {
      blocked = false;
      window.removeEventListener("pointerdown", unblock);
      window.removeEventListener("keydown", unblock);
    };
    const tryPlay = (player: HTMLAudioElement) => {
      if (!player.paused || blocked) return;
      player.play().catch(() => {
        if (blocked) return;
        blocked = true;
        window.addEventListener("pointerdown", unblock);
        window.addEventListener("keydown", unblock);
      });
    };

    const step = TICK_MS / 1000;
    const tick = () => {
      const target = audibleRef.current ? 1 : 0;
      fade =
        target > fade
          ? Math.min(target, fade + step / FADE_SECONDS)
          : Math.max(target, fade - step / FADE_SECONDS);

      if (fade === 0) {
        theme.pause();
        ambience.pause();
        return;
      }

      tryPlay(ambience);
      // Hold the cycle's place until the sound actually starts.
      if (ambience.paused) return;
      const { theme: themeVolume, ambience: ambienceVolume } = volumesRef.current;
      ambience.volume = Math.min(1, Math.max(0, MAX_VOLUMES.ambience * ambienceVolume * fade));

      const themeOn = cycleTime < THEME_ON_SECONDS;
      if (themeOn) {
        tryPlay(theme);
        if (theme.paused) return;
        // Fades in over its first seconds and out over its last.
        const envelope = Math.min(
          1,
          cycleTime / FADE_SECONDS,
          (THEME_ON_SECONDS - cycleTime) / FADE_SECONDS,
        );
        theme.volume = Math.min(1, Math.max(0, MAX_VOLUMES.theme * themeVolume * fade * envelope));
      } else if (!theme.paused) {
        theme.pause();
      }

      cycleTime += step;
      if (cycleTime >= THEME_ON_SECONDS + THEME_OFF_SECONDS) {
        // Back to the theme, from the start.
        cycleTime = 0;
        theme.volume = 0;
        theme.currentTime = 0;
      }
    };

    const interval = window.setInterval(tick, TICK_MS);
    return () => {
      window.clearInterval(interval);
      unblock();
      for (const player of [theme, ambience]) {
        player.pause();
        player.removeAttribute("src");
      }
    };
  }, []);

  const toggleMuted = useCallback(() => setMuted((was) => !was), []);
  return { muted, toggleMuted, volumes, setVolumes };
}
