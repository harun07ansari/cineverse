import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { api, catalog, useData, useLive, clean } from "../lib/api";
import { genres, languages, regions, parse, moods } from "../lib/engine";
import { Result, Grid, Notice, SearchBox, Select } from "../components/ui";
import { useAccount } from "../lib/account";
export function Filters({ f, change, t = "movie", tool = false }) {
  const live = useLive().data;
  const config = {
    genre: [
      "Genre",
      Object.fromEntries(
        Object.entries(genres).filter(([g]) =>
          t === "movie"
            ? +g < 10759
            : ![28, 12, 14, 36, 27, 10402, 10749, 878, 53, 10752, 37].includes(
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
            "Runtime",
            {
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
    f = Object.fromEntries(sp),
    t =
      mode === "movies"
        ? "movie"
        : mode === "tv"
          ? "tv"
          : f.type === "tv"
            ? "tv"
            : "movie",
    page = Number(f.page) || 1,
    ott = mode === "ott",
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
    ["catalog", t, f, region],
    (l) => catalog(l, t, { ...f, region }, page),
    !ott || live,
  );
  return (
    <div className="page">
      <h1>
        {
          {
            movies: "Movies",
            tv: "TV shows",
            discover: "Discover",
            ott: "Streaming guide",
          }[mode]
        }
      </h1>
      <Notice />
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
            {t === "movie" ? "Indian movies" : "Indian TV shows"}
          </button>
        </div>
      )}
      {!["movies", "tv"].includes(mode) && (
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
      {ott && !live ? (
        <p className="panel">
          Regional availability requires a TMDB connection.
        </p>
      ) : (
        <>
          <div className="filters">
            {ott && (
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
            <Filters f={f} t={t} change={change} />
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
          {ott && (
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
                <Grid items={d.results} />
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
