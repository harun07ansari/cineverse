import test from "node:test";
import assert from "node:assert/strict";
import { connection, rankConnections, buildMap } from "../src/lib/movieMap.js";
const movie = (id, extras = {}) => ({
  id,
  title: "Movie " + id,
  genre_ids: [28, 53],
  original_language: "hi",
  release_date: "2020-01-01",
  ...extras,
});
const actor = { id: 1, name: "Lead" },
  director = { id: 2, name: "Director", job: "Director" };
const seed = movie(1, {
  credits: { cast: [actor], crew: [director] },
  belongs_to_collection: { id: 4 },
  recommendations: { results: [movie(2)] },
});
test("No self, generic action overlap, same-title or namesake-only matches", () => {
  for (const m of [
    seed,
    movie(2),
    movie(3, { title: seed.title }),
    movie(4, { credits: { cast: [{ ...actor, id: 12 }] } }),
    movie(5, { credits: seed.credits, adult: true }),
  ])
    assert.equal(connection(seed, m), null);
});
test("Franchise outranks shared cast, duplicate recommendations merge and reasons are specific", () => {
  const cast = movie(2, { credits: { cast: [actor] } }),
    both = movie(3, { credits: seed.credits }),
    part = movie(4, { belongs_to_collection: { id: 4 } });
  const edges = rankConnections(seed, [cast, cast, both, part]);
  assert.deepEqual(
    edges.map((x) => x.movie.id),
    [4, 3, 2],
  );
  assert.ok(edges[1].reasons.includes("Director · Director"));
  assert.ok(edges[1].reasons.includes("Cast · Lead"));
});
test("Noisy keywords cannot connect two dramas", () => {
  const drama = (id, words) =>
    movie(id, {
      genre_ids: [18],
      keywords: { keywords: words.map((name) => ({ name })) },
    });
  const a = drama(1, ["teacher", "adoring", "family feud", "flood"]);
  assert.equal(connection(a, drama(2, ["teacher", "adoring", "flood"])), null);
  assert.ok(
    connection(a, drama(3, ["family feud", "flood"])).types.includes("Themes"),
  );
});
test("Fetch beyond the first ten and ignore failed or future candidates", async () => {
  const a = {
    ...seed,
    recommendations: {
      results: Array.from({ length: 15 }, (_, i) => movie(i + 2)),
    },
  };
  const api = async (path) =>
    path.startsWith("collection")
      ? { parts: [movie(44), movie(45, { release_date: "2999-01-01" })] }
      : { results: [] };
  const result = await buildMap(a, true, api, async (l, t, id) => {
    if (id === 2) throw Error("unavailable");
    return id === 44
      ? movie(id, { belongs_to_collection: { id: 4 } })
      : movie(id);
  });
  assert.equal(result.partial, true);
  assert.deepEqual(
    result.edges.map((e) => e.movie.id),
    [44],
  );
});
test("A shared star and broad adventure genres cannot displace sci-fi", () => {
  const a = movie(9, { genre_ids: [12, 18, 878], credits: { cast: [actor] } });
  const b = movie(10, { genre_ids: [12, 18], credits: { cast: [actor] } });
  assert.equal(connection(a, b), null);
});
