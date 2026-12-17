import { describe, it, expect } from "vitest";
import { INITIAL_PRESENCE, updatePresence, type Presence } from "../src/presence";

// Feeds the same camera reading in once a second, `seconds` times.
function feed(start: Presence, personVisible: boolean | null, seconds: number): Presence {
  let presence = start;
  for (let i = 0; i < seconds; i++) {
    presence = updatePresence(presence, personVisible);
  }
  return presence;
}

const AWAY: Presence = { isPresent: false, disagreeSeconds: 0 };

describe("updatePresence", () => {
  it("stays present when the camera keeps seeing the player", () => {
    const result = feed(INITIAL_PRESENCE, true, 60);
    expect(result.isPresent).toBe(true);
  });

  it("stays present after 19 seconds unseen", () => {
    const result = feed(INITIAL_PRESENCE, false, 19);
    expect(result.isPresent).toBe(true);
  });

  it("goes away after 20 seconds unseen", () => {
    const result = feed(INITIAL_PRESENCE, false, 20);
    expect(result).toEqual({ isPresent: false, disagreeSeconds: 0 });
  });

  it("is not back after only 2 seconds seen", () => {
    const result = feed(AWAY, true, 2);
    expect(result.isPresent).toBe(false);
  });

  it("comes back after 3 seconds seen", () => {
    const result = feed(AWAY, true, 3);
    expect(result).toEqual({ isPresent: true, disagreeSeconds: 0 });
  });

  it("resets the count when the player reappears for a second", () => {
    let result = feed(INITIAL_PRESENCE, false, 15);
    result = feed(result, true, 1);
    result = feed(result, false, 15);
    expect(result.isPresent).toBe(true);
  });

  it("changes nothing while the camera is off", () => {
    const halfway = feed(INITIAL_PRESENCE, false, 10);
    const result = feed(halfway, null, 60);
    expect(result).toBe(halfway);
  });
});
