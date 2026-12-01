import { test } from "node:test";
import assert from "node:assert/strict";

import { repairItineraryQuality } from "../src/services/itineraryQuality.js";
import { sanitizeJsonResponse } from "../src/utils/normalizers.js";

const tripInput = { destination: "Tokyo", tripLength: 2, interests: ["Food", "Art"], travelStyle: "Balanced" };

const activity = (placeName) => ({ title: placeName, placeName });
const healthyDay = (dayNumber, places) => ({ dayNumber, theme: "Food", activities: places.map(activity) });

test("empty itinerary is replaced by a full fallback trip", () => {
  const repaired = repairItineraryQuality({ days: [] }, tripInput);
  assert.equal(repaired.days.length, 2);
  for (const day of repaired.days) assert.ok(day.activities.length >= 3);
});

test("a specific, varied day is kept as written", () => {
  const day = healthyDay(1, ["Tsukiji Outer Market", "teamLab Planets", "Senso-ji"]);
  const repaired = repairItineraryQuality({ days: [day] }, tripInput);
  assert.deepEqual(
    repaired.days[0].activities.map((a) => a.placeName),
    ["Tsukiji Outer Market", "teamLab Planets", "Senso-ji"]
  );
});

test("a day with fewer than three activities is rebuilt", () => {
  const day = healthyDay(1, ["Tsukiji Outer Market", "Senso-ji"]);
  const repaired = repairItineraryQuality({ days: [day] }, tripInput);
  assert.ok(repaired.days[0].activities.length >= 3);
});

test("generic placeholders such as 'Central Market' are rebuilt", () => {
  const day = healthyDay(1, ["Central Market", "teamLab Planets", "Senso-ji"]);
  const repaired = repairItineraryQuality({ days: [day] }, tripInput);
  const places = repaired.days[0].activities.map((a) => a.placeName.toLowerCase());
  assert.ok(!places.some((p) => p.includes("central market")));
});

test("a day that is just the city name is rebuilt", () => {
  const day = healthyDay(1, ["Tokyo", "teamLab Planets", "Senso-ji"]);
  const repaired = repairItineraryQuality({ days: [day] }, tripInput);
  assert.ok(!repaired.days[0].activities.some((a) => a.placeName === "Tokyo"));
});

test("a day that repeats the same place is rebuilt", () => {
  const day = healthyDay(1, ["Senso-ji", "Senso-ji", "Senso-ji"]);
  const repaired = repairItineraryQuality({ days: [day] }, tripInput);
  assert.ok(new Set(repaired.days[0].activities.map((a) => a.placeName)).size > 1);
});

test("input itinerary is not mutated", () => {
  const original = { days: [healthyDay(1, ["Central Market", "teamLab Planets", "Senso-ji"])] };
  const snapshot = JSON.stringify(original);
  repairItineraryQuality(original, tripInput);
  assert.equal(JSON.stringify(original), snapshot);
});

test("sanitizeJsonResponse strips markdown code fences from model output", () => {
  assert.deepEqual(sanitizeJsonResponse('```json\n{"days": []}\n```'), { days: [] });
  assert.deepEqual(sanitizeJsonResponse('{"ok": true}'), { ok: true });
  assert.equal(sanitizeJsonResponse(""), null);
});

test("fallback day summaries use 'an' before vowel-led themes", async () => {
  const { buildFallbackItinerary } = await import("../src/services/fallbackData.js");
  const trip = buildFallbackItinerary({ destination: "Tokyo", tripLength: 4, interests: ["Art", "Architecture", "Food"] });
  for (const day of trip.days) {
    assert.doesNotMatch(day.summary, /\bA [aeiou]/i, `bad article in: ${day.summary}`);
  }
});
