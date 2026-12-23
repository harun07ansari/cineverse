import test from "node:test";
import assert from "node:assert/strict";
import { indiaDay, releaseWindow, upcomingRows } from "../src/lib/releases.js";
test("upcoming rolls over at IST midnight including year changes", () => {
  assert.equal(indiaDay(Date.parse("2026-12-23T18:29:59Z")), "2026-12-23");
  assert.equal(indiaDay(Date.parse("2026-12-23T18:30:00Z")), "2026-12-24");
  assert.equal(releaseWindow("2026-12-31").from, "2027-01-01");
});
test("ignore stale Doomsday, Ramayana, today, malformed dates and duplicates", () => {
  const rows = [
    "2026-12-16",
    "2026-11-05",
    "2026-12-24",
    "2027-01-01",
    "2026-12-25",
    "2027-02-29",
    null,
    "2028-01-01",
  ].map((release_date, id) => ({ id: id + 1, release_date }));
  assert.deepEqual(
    upcomingRows([...rows, rows[3]], "movie", "2026-12-24").map((m) => m.id),
    [5, 4],
  );
});
test("series premieres use only future first-air dates", () => {
  const tv = { id: 1, name: "A", first_air_date: "2026-12-25" };
  assert.deepEqual(
    upcomingRows(
      [tv, { id: 2, first_air_date: "2025-01-01", release_date: "2027-01-01" }],
      "tv",
      "2026-12-24",
    ),
    [tv],
  );
  assert.deepEqual(upcomingRows([tv], "tv", "2026-12-25"), []);
});
