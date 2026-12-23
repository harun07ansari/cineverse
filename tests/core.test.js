import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { parse, rank, relations } from "../src/lib/engine.js";
import { shelf } from "../src/lib/editorial.js";
import handler from "../api/catalog.js";
test("interprets English filters and ranks unseen movies", () => {
  assert.deepEqual(parse("Hindi comedy under 2 hours from 2018"), {
    lang: "hi",
    genre: "35",
    max: 120,
    year: "2018",
  });
  assert.ok(
    relations(shelf[1], shelf[3]).includes("Director · Christopher Nolan"),
  );
  assert.equal(
    rank(shelf, { genres: [35] }, [{ table: "watched", item: shelf[0] }])[0].id,
    533535,
  );
  assert.ok(
    !rank(shelf, {}, [{ table: "watched", item: shelf[0] }]).includes(shelf[0]),
  );
});
test("reject paths and invalid parameters before network access", async () => {
  for (const url of [
    "?path=../secret",
    "?path=movie/1&api_key=no",
    "?path=discover/movie&page=501",
    "?path=search/movie&query=a&query=b",
  ]) {
    const res = { setHeader() {}, end() {} };
    await handler({ method: "GET", url: "/" + url }, res);
    assert.equal(res.statusCode, 400);
  }
});
test("PostgreSQL migration and two-account isolation", async () => {
  const db = new PGlite();
  try {
    const a = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
      b = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb";
    await db.exec(
      `create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key);insert into auth.users values('${a}'),('${b}');create function auth.uid() returns uuid language sql stable as $$ select current_setting('app.uid')::uuid $$;grant usage on schema auth to authenticated;`,
    );
    await db.exec(await readFile("supabase/schema.sql", "utf8"));
    await db.exec(
      `set role authenticated;set app.uid='${a}';insert into collections(user_id,id,name) values('${a}','${a}','Mine');insert into favorites(user_id,media_type,tmdb_id,item) values('${a}','movie',1,'{"id":1}'); set app.uid='${b}'`,
    );
    assert.equal((await db.query("select * from favorites")).rows.length, 0);
    await assert.rejects(
      db.exec(`insert into profiles values('${a}','forged')`),
      /row-level security/,
    );
    await assert.rejects(
      db.exec(
        `insert into collection_items(user_id,media_type,tmdb_id,item,collection_id) values('${b}','movie',1,'{"id":1}','${a}')`,
      ),
      /foreign key/,
    );
    await db.exec(`delete from favorites; set app.uid='${a}'`);
    assert.equal((await db.query("select * from favorites")).rows.length, 1);
  } finally {
    await db.close();
  }
});
test("catalog forwards only supported filters and authenticates on the server", async (t) => {
  const previous = process.env.TMDB_READ_TOKEN;
  t.after(() => {
    if (previous === undefined) delete process.env.TMDB_READ_TOKEN;
    else process.env.TMDB_READ_TOKEN = previous;
  });
  process.env.TMDB_READ_TOKEN = "local-test-value";
  const calls = [];
  t.mock.method(globalThis, "fetch", async (url, init) => {
    calls.push([new URL(url), init.headers.Authorization]);
    return Response.json({ results: [] });
  });
  for (const params of [
    {
      path: "discover/movie",
      with_genres: "28|12",
      watch_region: "IN",
      with_watch_providers: 8,
      "vote_average.gte": 7,
    },
    {
      path: "tv/1396",
      append_to_response:
        "credits,videos,similar,recommendations,watch/providers,keywords",
    },
    { path: "search/movie", query: "A & B" },
    { path: "discover/tv", with_networks: "2139|213|1024", without_genres: "10763,10764" },
  ]) {
    const res = {
      setHeader() {},
      end(body) {
        assert.deepEqual(JSON.parse(body), { results: [] });
      },
    };
    await handler(
      { method: "GET", url: "/api/catalog?" + new URLSearchParams(params) },
      res,
    );
    assert.equal(res.statusCode, 200);
    const [url, auth] = calls.at(-1);
    assert.equal(auth, "Bearer local-test-value");
    assert.equal(url.pathname, "/3/" + params.path);
    assert.equal(url.searchParams.get("include_adult"), "false");
    assert.ok(!url.href.includes("local-test-value"));
  }
});
import { mixCinema } from "../src/lib/india.js";
test("Indian cinema rotates languages and handles sparse feeds", () => {
  const film = (id) => ({ media_type: "movie", id });
  assert.deepEqual(
    mixCinema({
      hi: [film(1), film(2)],
      bn: [film(3)],
      ta: [],
      te: [film(4), film(1)],
    }).map((m) => m.id),
    [1, 3, 4, 2],
  );
  assert.deepEqual(mixCinema({}), []);
});
