import { useState, useEffect, useRef } from "react";
import { seriesIntent, seriesMoods } from "../lib/series";
import { Link, useSearchParams } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import {
  Sun,
  Heart,
  BrainCircuit,
  Zap,
  Moon,
  CloudRain,
  Dices,
  Sparkles,
  Shuffle,
  SlidersHorizontal,
  Check,
  ArrowLeft,
  ArrowRight,
  Clock,
} from "lucide-react";
import { Filters } from "./Discover";
import { Trailer } from "./Home";
import { Result, Grid, Poster, Save, Rating } from "../components/ui";
import { useData, detail, catalog, image } from "../lib/api";
import { useAccount } from "../lib/account";
import {
  kind,
  name,
  url,
  ids,
  genres,
  regions,
  languages,
  date,
  moods,
} from "../lib/engine";
import { criteria, readMood, shortlist, deck } from "../lib/match";
import "./match.css";

const options = [
  ["Feel good", Sun, "#ffc16b", "Light & funny"],
  ["Romantic", Heart, "#ff8ead", "Love stories"],
  ["Mind bending", BrainCircuit, "#b595ff", "Twists & puzzles"],
  ["Adrenaline", Zap, "#60e8ff", "Fast & intense"],
  ["Dark", Moon, "#859bff", "Crime & chills"],
  ["Emotional", CloudRain, "#66e4bc", "A good cry"],
];
const presets = [
  ["Hindi cinema", { lang: "hi" }],
  ["Bengali cinema", { lang: "bn" }],
  ["Quick watch", { max: "90" }],
  ["Date night", { mood: "Romantic", genre: "10749" }],
  ["Family night", { genre: "10751", avoidHorror: true }],
];
function Spotlight({ m, filters, random, position, total, move }) {
  const info = useData(["featureFilm", kind(m), m.id], (l) =>
    detail(l, kind(m), m.id),
  );
  const film = info.data || m,
    reduced = useReducedMotion();
  const shared = ids(m)
    .filter((x) =>
      (filters.series ? seriesMoods : moods)[filters.mood]?.includes(x),
    )
    .map((g) => genres[g]);
  return (
    <motion.article
      className="spot"
      initial={reduced ? false : { opacity: 0, rotateY: -9, y: 8 }}
      animate={{ opacity: 1, rotateY: 0, y: 0 }}
      transition={{ duration: 0.32 }}
      style={{
        backgroundImage: m.backdrop_path
          ? "linear-gradient(100deg,#0d0c17fa 8%,#100d1dec 50%,#100d1dbd),url(" +
            image(m.backdrop_path, 780) +
            ")"
          : undefined,
      }}
    >
      <Link to={url(m)} aria-label={"Details for " + name(m)}>
        <Poster m={m} />
      </Link>
      <div className="spotCopy">
        <div className="eyebrow">
          {random ? "Your pick" : position ? "Mood match" : "Top match"} ·{" "}
          {position + 1} / {total}
        </div>
        <h2>{name(m)}</h2>
        <div className="meta">
          <Rating m={film} />
          {date(m).slice(0, 4)} ·{" "}
          {languages[m.original_language] || m.original_language?.toUpperCase()}{" "}
          {film.number_of_seasons > 0 && (
            <span>
              {film.number_of_seasons} seasons · {film.number_of_episodes}{" "}
              episodes
            </span>
          )}
          {film.episode_run_time?.[0] > 0 && (
            <span>{film.episode_run_time[0]} min / episode</span>
          )}
          {film.runtime > 0 && (
            <span className="inline-flex gap-1 items-center">
              <Clock size={14} />
              {film.runtime} min{filters.series ? " / episode" : ""}
            </span>
          )}
        </div>
        <p className="spotReason">
          {shared.length
            ? filters.mood + " · " + shared.join(" + ")
            : ids(m)
                .map((g) => genres[g])
                .filter(Boolean)
                .join(" · ")}
        </p>
      </div>
      <div className="spotBody">
        <p className="line-clamp-3">
          {m.overview || film.overview || "Synopsis unavailable."}
        </p>
        <div className="spotActions">
          {random && position + 1 < total && (
            <button className="btn" onClick={() => move(position + 1)}>
              <Shuffle size={16} />
              Pick another
            </button>
          )}
          {!random && position + 1 < total && (
            <button className="btn" onClick={() => move(position + 1)}>
              Next match <ArrowRight size={16} />
            </button>
          )}
          {position > 0 && (
            <button className="btn ghost" onClick={() => move(position - 1)}>
              <ArrowLeft size={16} />
              Previous
            </button>
          )}
          <Link className="btn ghost" to={url(m)}>
            Details & streaming
          </Link>
          <Save m={film} cls="btn ghost">
            Watchlist
          </Save>
          <Trailer m={film} />
        </div>
        {position + 1 === total && (
          <p className="mt-3 text-sm">
            End of this selection. Change your filters for more titles.
          </p>
        )}
      </div>
    </motion.article>
  );
}
function Results({ items, filters, random, reset }) {
  const [order] = useState(() => (random ? deck(items) : items));
  const [index, move] = useState(0);
  const available = order.filter((m) => items.some((x) => x.id === m.id));
  const position = Math.min(index, available.length - 1);
  if (!available.length)
    return (
      <div className="panel" role="status">
        <h2>No matches in this selection</h2>
        <p className="my-3">
          Try removing a filter or changing the mood. Watched titles stay
          hidden.
        </p>
        <button className="accent" onClick={reset}>
          Clear preferences
        </button>
      </div>
    );
  const m = available[position];
  return (
    <>
      <div aria-live="polite" className="sr-only">
        {name(m)}, {position + 1} of {available.length}
      </div>
      <Spotlight
        key={m.id}
        {...{ m, filters, random, position, move }}
        total={available.length}
      />
      {!random && available.length > 1 && (
        <>
          <h2 className="my-5">More matches</h2>
          <Grid items={available.filter((x) => x.id !== m.id)} />
        </>
      )}
    </>
  );
}
export default function Match({ random }) {
  const [sp, setSp] = useSearchParams(),
    series = sp.get("type") === "tv";
  return (
    <>
      <div className="switch mt-4" aria-label="Format">
        {["Movies", "Web Series"].map((v, i) => (
          <button
            key={v}
            aria-pressed={series === !!i}
            onClick={() => setSp(i ? { type: "tv" } : {})}
          >
            {v}
          </button>
        ))}
      </div>
      <MatchForm
        key={sp.toString()}
        query={sp}
        random={random}
        series={series}
      />
    </>
  );
}
function MatchForm({ random, series, query }) {
  const type = series ? "tv" : "movie";
  const shortcuts = series
    ? [
        ["Hindi series", { lang: "hi" }],
        ["Bengali series", { lang: "bn" }],
        ["Short episodes", { max: "30" }],
        ["Crime", { genre: "80" }],
        ["Sci-fi & fantasy", { genre: "10765" }],
      ]
    : presets;
  const { prefs, rows } = useAccount();
  const initial = series
    ? Object.fromEntries(
        ["genre", "year", "lang", "min"]
          .filter((k) => query.get(k))
          .map((k) => [k, query.get(k)]),
      )
    : {};
  const region = Object.hasOwn(regions, query.get("region"))
    ? query.get("region")
    : prefs.region || "IN";
  const [f, set] = useState(initial),
    [text, write] = useState(""),
    [run, go] = useState(null),
    [error, warn] = useState("");
  const target = useRef(null),
    form = useRef(null);
  const inferred = series ? seriesIntent(readMood(text)) : readMood(text);
  const filters = { ...inferred, ...f };
  const labels = criteria(filters);
  const q = useData(
    ["matchV2", run],
    async (live) => {
      const first = await catalog(live, type, run);
      if (first.total_pages > 1) {
        const second = await catalog(live, type, run, 2).catch(() => null);
        if (second) return [...first.results, ...second.results];
      }
      return first.results;
    },
    !!run,
  );
  function edit(next) {
    set(next);
    go(null);
    warn("");
  }
  function reset() {
    edit({});
    write("");
    form.current?.scrollIntoView({ block: "start" });
  }
  function submit(e) {
    e.preventDefault();
    if (!random && !labels.length) {
      warn("Choose a mood or try a phrase like ‘Hindi comedy under 2 hours’.");
      return;
    }
    if (
      filters.max !== undefined &&
      filters.max !== "" &&
      (filters.max > 999 || filters.max < 1)
    ) {
      warn("Choose a runtime between 1 and 999 minutes.");
      return;
    }
    if (run) {
      target.current?.scrollIntoView({ block: "start" });
      return;
    }
    go(series ? { ...filters, region } : filters);
  }
  useEffect(() => {
    if (run) {
      target.current?.focus({ preventScroll: true });
      target.current?.scrollIntoView({ block: "start" });
    }
  }, [run]);
  return (
    <div className="matchStudio">
      <form onSubmit={submit} ref={form}>
        {series && (
          <div className="eyebrow mb-3">Web Series · {regions[region]}</div>
        )}
        <div className="studioLead">
          <div>
            <h2>
              {random
                ? series
                  ? "One series for tonight"
                  : "One film for tonight"
                : "How do you want to feel?"}
            </h2>
            <p>
              {random
                ? "Pick instantly, or narrow it down with a shortcut."
                : "Choose a mood or describe your evening in English, Bengali or Banglish."}
            </p>
          </div>
          {(labels.length > 0 || text) && (
            <button className="accent" type="button" onClick={reset}>
              Reset
            </button>
          )}
        </div>
        {random ? (
          <div className="chips shortcuts">
            {shortcuts.map(([label, p]) => {
              const active = Object.entries(p).every(([k, v]) => f[k] === v);
              return (
                <button
                  key={label}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    const next = { ...f };
                    if (active) Object.keys(p).forEach((k) => delete next[k]);
                    else {
                      if (p.genre) {
                        delete next.mood;
                        delete next.avoidHorror;
                      }
                      Object.assign(next, p);
                    }
                    edit(next);
                  }}
                >
                  {label}
                </button>
              );
            })}
          </div>
        ) : (
          <>
            <div className="moodTiles">
              {options.map(([m, Icon, color, sub]) => (
                <button
                  type="button"
                  key={m}
                  style={{ "--tone": color }}
                  aria-pressed={filters.mood === m}
                  onClick={() =>
                    edit({ ...f, mood: filters.mood === m ? "" : m })
                  }
                >
                  <Icon size={23} />
                  <span>
                    <strong>{m}</strong>
                    <small>{sub}</small>
                  </span>
                  {filters.mood === m && <Check size={16} />}
                </button>
              ))}
            </div>
            <label className="moodText">
              <span className="sr-only">How are you feeling?</span>
              <Sparkles size={18} />
              <input
                value={text}
                onChange={(e) => {
                  write(e.target.value);
                  const next = Object.fromEntries(
                    Object.entries(f).filter(([, v]) => v),
                  );
                  delete next.mood;
                  edit(next);
                }}
                placeholder={
                  series
                    ? "Try “Hindi crime series”"
                    : "Try “mon kharap, Hindi comedy”"
                }
                maxLength={150}
              />
            </label>
          </>
        )}
        <details>
          <summary>
            <SlidersHorizontal size={16} />
            Fine-tune preferences
          </summary>
          <div className="filters">
            <Filters
              t={type}
              series={series}
              tool
              f={f}
              change={(k, v) => {
                const next = { ...f };
                if (v) next[k] = v;
                else delete next[k];
                edit(next);
              }}
            />
          </div>
        </details>
        {labels.length > 0 && (
          <div className="matchTags" aria-label="Active preferences">
            {labels.map((label) => (
              <button
                type="button"
                key={label}
                aria-label={"Remove " + label}
                onClick={() => {
                  const key = Object.keys(filters).find((k) =>
                    criteria({ [k]: filters[k] }).includes(label),
                  );
                  edit({ ...f, [key]: "" });
                }}
              >
                {label} ×
              </button>
            ))}
          </div>
        )}
        {error && (
          <p role="alert" className="text-amber-300 mb-3">
            {error}
          </p>
        )}
        <div className="studioFoot">
          <button className="btn" disabled={!!run && q.isPending}>
            {random ? <Dices size={20} /> : <Sparkles size={18} />}
            {run ? "View selection" : random ? "Pick for me" : "Find matches"}
          </button>
          <small>
            {random
              ? "No repeats in this selection"
              : "Ranked by mood, taste and ratings"}{" "}
            · Watched titles excluded
          </small>
        </div>
      </form>
      {run && (
        <div ref={target} tabIndex={-1} className="matchOutput">
          <div className="line mb-4">
            <span>{criteria(run).join(" · ") || "Surprise pick"}</span>
            <button
              className="accent"
              onClick={() => form.current?.scrollIntoView()}
            >
              Edit preferences
            </button>
          </div>
          <Result q={q}>
            {(list) => (
              <Results
                items={shortlist(list, run, prefs, rows)}
                filters={run}
                random={random}
                reset={reset}
              />
            )}
          </Result>
        </div>
      )}
    </div>
  );
}
