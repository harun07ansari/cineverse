import { preview } from "vite";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const server = await preview({ preview: { port: 5173, strictPort: true } });
const b = await chromium.launch({
  executablePath: process.env.CHROME_PATH,
  args: process.env.CI_CHROME
    ? [
        "--disable-dev-shm-usage",
        "--no-zygote",
        "--single-process",
        "--no-sandbox",
        "--enable-unsafe-swiftshader",
        "--use-gl=angle",
        "--use-angle=swiftshader",
      ]
    : [],
});
try {
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  p.setDefaultTimeout(10000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.route("https://image.tmdb.org/**", (r) => r.abort());
  async function open(path, s) {
    await p.goto("http://localhost:5173" + path);
    await p.getByText(s, { exact: true }).first().waitFor();
    assert.equal(
      await p.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 1,
      ),
      false,
      path,
    );
    console.log("OK", path);
  }
  await open("/", "Editor’s picks");
  const openingTitle = await p.locator(".hero h1").innerText();
  await p.waitForFunction(
    (title) => document.querySelector(".hero h1")?.textContent !== title,
    openingTitle,
  );
  await p.getByLabel("Pause movie spotlight").click();
  const tapTarget = await p.getByLabel("Feature Interstellar").boundingBox();
  assert.ok(tapTarget.width >= 44 && tapTarget.height >= 44);
  await p.getByLabel("Feature Interstellar").click();
  await p.locator("h1").getByText("Interstellar").waitFor();
  await p.getByLabel("Navigation").click();
  await p.locator("dialog").getByText("Movies", { exact: true }).click();
  await p.locator("h1").getByText("Movies").waitFor();
  await open("/discover", "Match by description");
  await p.getByLabel("Describe a movie").fill("sci-fi under 2 hours");
  await p.getByText("Match by description").click();
  await p.getByText("≤ 120 min").waitFor();
  for (const [path, s] of Object.entries({
    "/movie/693134": "Where to watch",
    "/tv/1396": "Cast",
    "/watchlist": "Sign in",
    "/favorites": "Sign in",
    "/profile": "Sign in",
    "/register": "Create account",
    "/tv": "TV shows",
    "/compare?id=693134&id=157336": "Runtime",
    "/blend?id=693134&id=157336": /Top blend/,
    "/watch-order?id=693134": "Story chronology",
    "/movies-like?id=693134": "Interstellar",
    "/pick-for-me": "Pick for me",
    "/mood-match": "Find matches",
    "/ott": "Streaming guide",
  }))
    await open(path, s);
  await open("/watch-order?id=11", "Story chronology");
  await p.getByText("Story chronology").click();
  assert.match(await p.locator(".entry").first().innerText(), /Phantom Menace/);
  await open("/mood-match", "Find matches");
  await p.getByText("Feel good", { exact: true }).click();
  await p.getByText("Find matches").click();
  await p.locator("article").first().waitFor();
  await open("/pick-for-me", "Pick for me");
  await p.getByRole("button", { name: "Pick for me" }).click();
  const title = p.locator(".spot h2");
  const firstPick = await title.innerText();
  await p.getByText("Pick another").click();
  assert.notEqual(await title.innerText(), firstPick);
  await p.getByText("Previous", { exact: true }).click();
  assert.equal(await title.innerText(), firstPick);
  await open("/mood-match", "Find matches");
  await p.getByLabel("How are you feeling?").fill("mon kharap, Hindi comedy");
  await p.getByText("Find matches").click();
  assert.equal(await title.innerText(), "3 Idiots");
  await p.getByRole("button", { name: "Remove Hindi" }).click();
  assert.equal(await title.count(), 0);
  await open("/web-series", "Pick a series");
  const hero = p.locator(".seriesHero h2");
  assert.equal(await hero.innerText(), "Breaking Bad");
  await hero.filter({ hasText: "Game of Thrones" }).waitFor();
  await p.getByLabel("Pause slideshow").click();
  await p.getByLabel("Previous slide").click();
  assert.equal(await hero.innerText(), "Breaking Bad");
  await p.getByLabel("Previous slide").click();
  assert.equal(await hero.innerText(), "The Last of Us");
  await p.getByLabel("Next slide").click();
  assert.equal(await hero.innerText(), "Breaking Bad");
  await p.getByText("Pick a series").click();
  await p.getByRole("button", { name: "Pick for me" }).click();
  await p.locator(".spot a[href^='/tv/']").first().waitFor();
  await open("/mood-match?type=tv", "Find matches");
  await p.getByText("Dark", { exact: true }).click();
  await p.getByText("Find matches").click();
  await p.locator(".spot a[href^='/tv/']").first().waitFor();
  await open("/movie/157336", "Movies like this");
  assert.equal(
    await p.getByRole("link", { name: "3D map", exact: true }).count(),
    0,
  );
  await open("/movie-map?id=157336", "Find similar movies →");
  assert.equal(await p.locator("canvas").count(), 0);
  await open("/movie-map?id=693134", "Open details ↗");
  console.log("3D canvas", await p.locator("canvas").count());
  if (process.env.REQUIRE_3D) await p.locator("canvas").waitFor();
  await p.setViewportSize({ width: 1280, height: 850 });
  await p.waitForTimeout(700);
  if (process.env.SNAP) await p.screenshot({ path: process.env.SNAP });
  // Exercise configured UI with isolated network responses. No live account needed.
  await p.route("**/api/catalog?*", (r) => {
    const u = new URL(r.request().url()),
      path = u.searchParams.get("path");
    const film = {
      id: 693134,
      title: "Dune: Part Two",
      vote_average: 8.1,
      genre_ids: [878],
      release_date: "2024-03-01",
      poster_path: null,
      backdrop_path: "/art.jpg",
    };
    const lang = u.searchParams.get("with_original_language");
    if (
      path === "discover/movie" &&
      lang &&
      u.searchParams.get("with_origin_country") === "IN"
    ) {
      return r.fulfill({
        json: {
          results: [
            {
              ...film,
              id: lang.charCodeAt(0) * 256 + lang.charCodeAt(1),
              title: lang + " movie",
              original_language: lang,
              poster_path: "/poster.jpg",
            },
          ],
          total_pages: 1,
        },
      });
    }
    const json =
      path === "status"
        ? { live: true }
        : path === "movie/693134"
          ? {
              ...film,
              "watch/providers": {
                results: {
                  IN: {
                    flatrate: [
                      { provider_id: 1, provider_name: "Test provider" },
                    ],
                    link: "https://www.themoviedb.org/movie/693134/watch?locale=IN",
                  },
                },
              },
            }
          : path === "watch/providers/movie"
            ? { results: [{ provider_id: 1, provider_name: "Test provider" }] }
            : { results: [film], total_pages: 2 };
    return r.fulfill({ json });
  });
  await open("/", "Trending now");
  await p.getByRole("button", { name: "7 days", exact: true }).click();
  assert.equal(
    await p
      .getByRole("button", { name: "7 days", exact: true })
      .getAttribute("aria-pressed"),
    "true",
  );
  await p.getByRole("button", { name: "Bengali", exact: true }).click();
  await p.locator(".cinema article").first().waitFor();
  assert.equal(
    await p.locator(".cinema article h3").first().innerText(),
    "bn movie",
  );
  await p.locator(".cinema").getByText("View all ↗").click();
  await p.waitForURL(/origin=IN&lang=bn/);
  await p.getByRole("button", { name: "Indian movies", exact: true }).waitFor();
  await open("/movie/693134", "Test provider");
  await open("/ott", "Next");
  await p.getByText("Next", { exact: true }).click();
  await p.waitForURL(/page=2/);
  assert.deepEqual(errors, []);
} finally {
  await b.close();
  server.httpServer.close();
}
