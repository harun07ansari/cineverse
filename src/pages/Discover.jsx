import { useState } from "react";
import { excludedFormats } from "../lib/series";
import { Link, useSearchParams } from "react-router-dom";
import Spotlight from "../components/Spotlight";
import { api, catalog, useData, useLive, clean } from "../lib/api";
import { genres, languages, regions, parse, moods } from "../lib/engine";
import { Result, Grid, Notice, SearchBox, Select } from "../components/ui";
import { useAccount } from "../lib/account";
export function Filters({
  f,
  change,
  t = "movie",
  tool = false,
  series = false,
}) {
  const live = useLive().data;
  const config = {
    genre: [
      "Genre",
      Object.fromEntries(
        Object.entries(genres).filter(([g]) =>
          t === "movie"
            ? +g < 10759
            : !(series && excludedFormats.includes(+g)) &&
              ![28, 12, 14, 36, 27, 10402, 10749, 878, 53, 10752, 37].includes(
                +g,
              ),
        ),
      ),
    ],
    lang: ["Language", languages],
    year: [
      "Year",
      Object.fromEntries(
        Array.from({ length: 130 }, (_, i) => {
          let y = new Date().getFullYear() + 2 - i;
          return ["y" + y, y];
        }),
      ),
    ],
    ...(live
      ? { min: ["Rating", { 5: "5+", 6: "6+", 7: "7+", 8: "8+", 9: "9+" }] }
      : {}),
    ...(tool
      ? {
          max: [
            series ? "Episode length" : "Runtime",
            {
              ...(series
                ? {
                    20: "≤ 20 min",
                    30: "≤ 30 min",
                    45: "≤ 45 min",
                    60: "≤ 60 min",
                  }
                : {}),
              90: "≤ 90 min",
              120: "≤ 2 hours",
              150: "≤ 2½ hours",
              180: "≤ 3 hours",
            },
          ],
        }
      : {
          sort: [
            "Sort",
            {
              ...(live
                ? {
                    "popularity.desc": "Popular",
                    "vote_average.desc": "Rating",
                  }
                : {}),
              latest: "Newest",
              oldest: "Oldest",
            },
          ],
        }),
  };
  return Object.entries(config).map(([k, [label, opts]]) => (
    <Select
      key={k}
      label={label}
      options={opts}
      value={k === "year" && f.year ? "y" + f.year : f[k]}
      onChange={(v) => change(k, k === "year" ? v.slice(1) : v)}
    />
  ));
}
export default function Discover({ mode }) {
  const { prefs } = useAccount(),
    [sp, set] = useSearchParams(),
    series = mode === "web-series",
    f = Object.fromEntries(sp),
    t =
      mode === "movies"
        ? "movie"
        : mode === "tv" || series
          ? "tv"
          : f.type === "tv"
            ? "tv"
            : "movie",
    page = Number(f.page) || 1,
    ott = mode === "ott" || series,
    region = ott ? f.region || prefs.region || "IN" : undefined,
    live = useLive().data;
  const [text, write] = useState(""),
    [hint, say] = useState("");
  const change = (k, v) =>
    set(
      clean({
        ...f,
        [k]: v,
        page: null,
        ...(k === "region" ? { provider: null } : {}),
      }),
    );
  const providers = useData(
    ["providers", region, t],
    () => api("watch/providers/" + t, { watch_region: region }),
    !!region && live,
  );
  const q = useData(
    ["catalog", t, f, region, mode],
    (l) =>
      catalog(
        l,
        t,
        {
          ...f,
          broadcast: mode === "tv",
          ...(series ? { q: undefined } : {}),
          series,
          region,
        },
        page,
      ),
    !ott || live || series,
  );
  const params = new URLSearchParams(
    clean({
      type: "tv",
      region,
      lang: f.lang,
      genre: f.genre,
      year: f.year,
      min: f.min,
    }),
  );
  return (
    <div className="page">
      <h1>
        {
          {
            movies: "Movies",
            tv: "TV shows",
            "web-series": "Web Series",
            discover: "Discover",
            ott: "Streaming guide",
          }[mode]
        }
      </h1>
      <Notice />
      {(series || mode === "tv") && <Spotlight series={series} />}
      {mode === "tv" && (
        <p className="my-4">
          Daily serials, reality shows, talk shows and long-running television.{" "}
          <Link className="accent" to="/web-series">
            Explore web series ↗
          </Link>
        </p>
      )}
      {series && (
        <>
          <p className="mt-3">
            Browse seasonal dramas, limited series and streaming originals.
            Filters apply to the titles below.
          </p>
          <div className="chips">
            {Object.entries({
              hi: "Hindi",
              bn: "Bengali",
              en: "English",
              ko: "Korean",
              ta: "Tamil",
              te: "Telugu",
              ml: "Malayalam",
            }).map(([code, label]) => (
              <button
                key={code}
                aria-pressed={f.lang === code}
                onClick={() => change("lang", f.lang === code ? "" : code)}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="flex gap-3 flex-wrap mb-4">
            <Link className="btn ghost" to={"/mood-match?" + params}>
              Match my mood
            </Link>
            <Link className="btn ghost" to={"/pick-for-me?" + params}>
              Pick a series
            </Link>
            <Link className="btn ghost" to="/tv">
              Browse TV shows
            </Link>
          </div>
        </>
      )}
      {live && !f.q && (
        <div className="chips" aria-label="Country of origin">
          <button
            aria-pressed={f.origin !== "IN"}
            onClick={() => change("origin", "")}
          >
            Worldwide
          </button>
          <button
            aria-pressed={f.origin === "IN"}
            onClick={() => change("origin", "IN")}
          >
            {t === "movie"
              ? "Indian movies"
              : series
                ? "Indian series"
                : "Indian TV shows"}
          </button>
        </div>
      )}
      {!["movies", "tv", "web-series"].includes(mode) && (
        <div className="switch my-5">
          {["movie", "tv"].map((k, i) => (
            <button
              aria-pressed={k === t}
              key={k}
              onClick={() =>
                set({
                  type: k,
                  ...(f.origin === "IN" ? { origin: "IN" } : {}),
                  ...(region ? { region } : {}),
                })
              }
            >
              {i ? "TV shows" : "Movies"}
            </button>
          ))}
        </div>
      )}
      {!ott && (
        <SearchBox
          key={f.q || t}
          broadcast={mode === "tv"}
          initial={f.q}
          type={t}
          submit={(v) =>
            set(
              clean({
                type: t,
                q: v,
                origin: v ? undefined : f.origin,
                genre: f.genre,
                year: f.year,
                lang: f.lang,
                min: f.min,
                sort: f.sort,
              }),
            )
          }
        />
      )}
      {mode === "discover" && (
        <form
          className="search mt-3"
          onSubmit={(e) => {
            e.preventDefault();
            const parsed = parse(text);
            if (!Object.keys(parsed).length)
              return say("Try a genre, mood, theme, year or language.");
            say("");
            set({ ...parsed, type: "movie" });
          }}
        >
          <input
            value={text}
            onChange={(e) => write(e.target.value)}
            maxLength={180}
            required
            aria-label="Describe a movie"
            placeholder="Try “a mind-bending sci-fi movie under 2 hours”"
          />
          <button>Match by description</button>
        </form>
      )}
      {hint && <p>{hint}</p>}
      {ott && !live && !series ? (
        <p className="panel">
          Regional availability requires a TMDB connection.
        </p>
      ) : (
        <>
          <div className="filters">
            {ott && live && (
              <>
                <Select
                  label="Region"
                  options={regions}
                  value={region}
                  all={false}
                  onChange={(v) => change("region", v)}
                />
                <Result q={providers}>
                  {(d) => (
                    <Select
                      label="Platform"
                      value={f.provider}
                      options={Object.fromEntries(
                        d.results.map((x) => [x.provider_id, x.provider_name]),
                      )}
                      onChange={(v) => change("provider", v)}
                    />
                  )}
                </Result>
              </>
            )}
            <Filters f={f} t={t} series={series} change={change} />
            <button
              onClick={() => {
                set({ type: t });
                write("");
                say("");
              }}
            >
              Clear
            </button>
          </div>
          {f.q && (
            <p className="note">
              “{f.q}” · Genre, language, rating and sorting apply to each search
              page.
            </p>
          )}
          {ott && live && (
            <p className="note">
              Subscription streaming · Availability by JustWatch. Open a title
              for viewing options.
            </p>
          )}
          {(f.max || f.theme || f.mood) && (
            <p className="note">
              {[
                f.mood,
                f.max && "≤ " + f.max + " min",
                f.theme && (live ? f.theme : "Theme lookup needs TMDB"),
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
          )}
          <Result q={q}>
            {(d) => (
              <>
                {d.partial && (
                  <p className="note">
                    Some formats could not be verified. Showing confirmed
                    matches.
                  </p>
                )}
                {d.results.length === 0 && d.total_pages > page ? (
                  <p className="panel">
                    No matching titles on this page. Try the next page.
                  </p>
                ) : (
                  <Grid items={d.results} />
                )}
                {d.total_pages > 1 && (
                  <div className="flex justify-center items-center gap-4 my-10">
                    <button
                      disabled={page <= 1}
                      onClick={() => {
                        set({ ...f, page: page - 1 });
                        window.scrollTo(0, 0);
                      }}
                    >
                      Previous
                    </button>
                    {page} / {Math.min(500, d.total_pages)}
                    <button
                      disabled={page >= Math.min(500, d.total_pages)}
                      onClick={() => {
                        set({ ...f, page: page + 1 });
                        window.scrollTo(0, 0);
                      }}
                    >
                      Next
                    </button>
                  </div>
                )}
              </>
            )}
          </Result>
        </>
      )}
    </div>
  );
}
