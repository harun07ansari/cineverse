import test from "node:test";
import assert from "node:assert/strict";
import { readMood, shortlist, deck } from "../src/lib/match.js";
test("English, Banglish and Bengali preferences", () => {
  assert.deepEqual(readMood("mon kharap, Hindi comedy under 2 hours"), {
    mood: "Feel good",
    genre: "35",
    lang: "hi",
    max: 120,
  });
  assert.deepEqual(readMood("বাংলা কমেডি ৯০ মিনিট"), {
    genre: "35",
    lang: "bn",
    max: 90,
  });
  assert.deepEqual(readMood("mind bending, no horror"), {
    mood: "Mind bending",
    avoidHorror: true,
  });
});
test("mood, genre, watched and release constraints apply together", () => {
  const a = { id: 1, title: "Film", genre_ids: [35, 18], release_date: "2020" };
  const list = [
    a,
    a,
    { ...a, id: 2, genre_ids: [18] },
    { ...a, id: 3, genre_ids: [35, 18, 27] },
    { ...a, id: 4, release_date: "2099" },
    { ...a, id: 5 },
  ];
  assert.deepEqual(
    shortlist(list, { genre: "18", mood: "Feel good" }, {}, [
      { table: "watched", item: list[5] },
    ]),
    [a],
  );
});
test("shuffled draws preserve all picks once and start in the top eight", () => {
  const items = Array.from({ length: 32 }, (_, i) => i);
  const result = deck(items, () => 0.3);
  assert.equal(new Set(result).size, items.length);
  assert.ok(result.slice(0, 8).every((i) => i < 8));
  assert.equal(items[0], 0);
});
import { seriesIntent } from "../src/lib/series.js";
test("TV genres, series names, air dates and scoped history", () => {
  const f = seriesIntent(readMood("mind bending sci-fi"));
  assert.equal(f.genre, "10765");
  const m = {
    id: 17,
    name: "Series",
    first_air_date: "2020-01-01",
    genre_ids: [10765],
  };
  assert.deepEqual(
    shortlist([m], f, {}, [
      { table: "watched", item: { id: 17, title: "Film" } },
    ]),
    [m],
  );
  assert.deepEqual(shortlist([m], f, {}, [{ table: "watched", item: m }]), []);
});
