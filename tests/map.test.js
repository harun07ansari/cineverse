import test from "node:test";
import assert from "node:assert/strict";
import { seriesParts } from "../src/lib/movieMap.js";

const film = {
  id: 2,
  title: "Second",
  release_date: "2025",
  belongs_to_collection: { id: 7 },
};
const first = { id: 1, title: "First", release_date: "2022" };
const series = { id: 7, parts: [film, first] };

test("standalone films cannot create maps from recommendations", () => {
  assert.deepEqual(
    seriesParts(
      {
        ...film,
        belongs_to_collection: null,
        recommendations: { results: [first] },
      },
      series,
    ),
    [],
  );
});
test("collection must match and include the selected movie", () => {
  assert.deepEqual(seriesParts(film, { ...series, id: 8 }), []);
  assert.deepEqual(
    seriesParts(film, { ...series, parts: [first, { ...first, id: 3 }] }),
    [],
  );
  assert.deepEqual(seriesParts(film, undefined), []);
});
test("singletons, duplicates and unrelated entries do not unlock maps", () => {
  for (const other of [
    film,
    null,
    { ...first, adult: true },
    { ...first, media_type: "tv" },
    { ...first, belongs_to_collection: { id: 9 } },
  ])
    assert.deepEqual(seriesParts(film, { id: 7, parts: [film, other] }), []);
});
test("all series titles are preserved once in release order", () => {
  const parts = [...series.parts, first, { id: 3, title: "Next" }];
  assert.deepEqual(
    seriesParts(film, { id: 7, parts }).map((x) => x.id),
    [1, 2, 3],
  );
});
