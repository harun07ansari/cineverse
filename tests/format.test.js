import test from "node:test";
import assert from "node:assert/strict";
import { classify } from "../src/lib/format.js";
import { filterPage } from "../server/formats.js";
test("TV and series follow viewing format even with mixed networks", async () => {
  const rows = [15226, 1396, 1399, 218559, 84105, 101352, 8630].map((id) => ({
    id,
  }));
  for (const [format, expected] of [
    ["broadcast", [15226, 218559, 8630]],
    ["series", [1396, 1399, 84105, 101352]],
  ]) {
    const page = await filterPage({ results: rows }, format, {});
    assert.deepEqual(
      page.results.map((m) => m.id),
      expected,
    );
  }
});
test("long serials, reality and limited series separate correctly", () => {
  assert.equal(
    classify({
      type: "Scripted",
      number_of_episodes: 300,
      number_of_seasons: 2,
    }),
    "broadcast",
  );
  assert.equal(classify({ genre_ids: [10764] }), "broadcast");
  assert.equal(classify({ type: "Miniseries" }), "series");
  assert.equal(
    classify({
      type: "Scripted",
      number_of_episodes: 30,
      number_of_seasons: 3,
    }),
    "series",
  );
  assert.equal(classify({}), null);
});
