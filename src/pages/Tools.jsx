import { useState, lazy, Suspense } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import { Filters } from "./Discover";
import {
  Grid,
  Card,
  Result,
  Poster,
  Notice,
  SearchBox,
  Loading,
} from "../components/ui";
import { useLive, useCollection, useData, catalog, detail } from "../lib/api";
import { seriesParts } from "../lib/movieMap";
import { useAccount } from "../lib/account";
import {
  rank,
  moods,
  parse,
  unique,
  genres,
  ids,
  url,
  date,
  name,
  relations,
} from "../lib/engine";
const MapView = lazy(() => import("./MapView"));
function Match({ random }) {
  const { prefs, rows } = useAccount(),
    [f, set] = useState({}),
    [text, write] = useState(""),
    [run, go] = useState(null),
    [n, spin] = useState(0);
  const q = useData(["match", run], (l) => catalog(l, "movie", run), !!run);
  const items = rank(q.data?.results || [], prefs, rows, run?.mood);
  return (
    <>
      <form
        className="panel"
        onSubmit={(e) => {
          e.preventDefault();
          go({
            ...parse(text),
            ...Object.fromEntries(Object.entries(f).filter(([, v]) => v)),
          });
          spin(Math.floor(Math.random() * 10000));
        }}
      >
        {!random && (
          <>
            <label>
              How are you feeling?
              <input
                placeholder="I want to laugh after a long day…"
                maxLength={150}
                value={text}
                onChange={(e) => write(e.target.value)}
              />
            </label>
            <div className="chips">
              {Object.keys(moods).map((m) => (
                <button
                  type="button"
                  key={m}
                  aria-pressed={f.mood === m}
                  onClick={() => set({ ...f, mood: f.mood === m ? "" : m })}
                >
                  {m}
                </button>
              ))}
            </div>
          </>
        )}
        <div className="filters">
          <Filters tool f={f} change={(k, v) => set({ ...f, [k]: v })} />
        </div>
        <button className="btn">
          {random ? "Pick for me" : "Find matches"}
        </button>
      </form>
      {run && (
        <Result q={q}>
          {() =>
            !items.length ? (
              <Grid items={[]} />
            ) : random ? (
              <div className="max-w-xs mx-auto">
                <motion.div
                  key={n}
                  initial={{ rotateY: 90 }}
                  animate={{ rotateY: 0 }}
                >
                  <Card m={items[n % items.length]} />
                </motion.div>
                {items.length > 1 && (
                  <button className="btn mt-4" onClick={() => spin(n + 1)}>
                    Pick another
                  </button>
                )}
              </div>
            ) : (
              <>
                <p className="note">
                  {run.mood || "Recommendations"} · Ranked by genre fit,
                  personal signals and audience rating. Watched titles excluded.
                </p>
                <Grid items={items} />
              </>
            )
          }
        </Result>
      )}
    </>
  );
}
function Compare({ list }) {
  const metrics = {
    Rating: (m) => m.vote_average?.toFixed(1),
    Runtime: (m) => m.runtime && m.runtime + " min",
    Release: date,
    Genres: (m) =>
      ids(m)
        .map((g) => genres[g])
        .join(", "),
    Popularity: (m) => m.popularity?.toFixed(1),
    Cast: (m) =>
      m.credits?.cast
        .slice(0, 5)
        .map((c) => c.name)
        .join(", "),
  };
  return (
    <div className="overflow-auto">
      <table>
        <thead>
          <tr>
            <th>Movie</th>
            {list.map((m) => (
              <th key={m.id}>
                <Link to={url(m)}>{name(m)}</Link>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {Object.entries(metrics).map(([k, fn]) => (
            <tr key={k}>
              <th>{k}</th>
              {list.map((m) => (
                <td key={m.id}>{fn(m) || "—"}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
const chronology = {
  10: [1893, 1894, 1895, 11, 1891, 1892, 140607, 181808, 181812],
  119: [120, 121, 122],
  2344: [603, 604, 605, 624860],
  263: [272, 155, 49026],
  726871: [438631, 693134],
  87096: [19995, 76600, 83533],
  1241: [12445, 12444, 767, 675, 674, 673, 672, 671].reverse(),
};
function Order({ m }) {
  const c = m.belongs_to_collection?.id,
    [story, set] = useState(false);
  const q = useCollection(c);
  if (!c) return <p>No TMDB collection linked. Try Dune or The Dark Knight.</p>;
  return (
    <Result q={q}>
      {(d) => {
        const order = chronology[c],
          parts = [...d.parts].sort((a, b) =>
            (date(a) || "9999").localeCompare(date(b) || "9999"),
          );
        const visible = story
          ? order.map((id) => parts.find((m) => m.id === id)).filter(Boolean)
          : parts;
        return (
          <>
            <h2>{d.name || "Franchise timeline"}</h2>
            <div className="chips">
              <button aria-pressed={!story} onClick={() => set(false)}>
                Release order
              </button>
              {order && (
                <button aria-pressed={story} onClick={() => set(true)}>
                  Story chronology
                </button>
              )}
            </div>
            <p className="note">
              {!order
                ? "Story chronology has not been curated for this franchise."
                : story
                  ? "Curated story order for known entries only. Other entries remain in release order."
                  : "Release dates supplied by the catalog."}
            </p>
            {visible.map((x, i) => (
              <Link key={x.id} className="entry" to={url(x)}>
                {i + 1}
                <Poster m={x} w={92} />
                {name(x)} · {date(x) || "TBA"}
              </Link>
            ))}
          </>
        );
      }}
    </Result>
  );
}
const nearby = (m) => [
  ...(m.recommendations?.results || []),
  ...(m.similar?.results || []),
];
function SeriesMap({ seed }) {
  const id = seed.belongs_to_collection?.id;
  const q = useCollection(id);
  const empty = (
    <div className="panel">
      <p role="status">
        No other films are linked to {name(seed)} in this collection. Maps are
        available for film series only.
      </p>
      <Link className="accent" to={"/movies-like?id=" + seed.id}>
        Find similar movies →
      </Link>
    </div>
  );
  if (!id) return empty;
  return (
    <Result q={q}>
      {(collection) => {
        const parts = seriesParts(seed, collection);
        if (!parts.length) return empty;
        return (
          <Suspense fallback={<Loading />}>
            <MapView
              key={seed.id}
              seed={seed}
              parts={parts}
              title={collection.name || "Film series"}
            />
          </Suspense>
        );
      }}
    </Result>
  );
}
function Explore({ list, mode }) {
  const [a, b] = list,
    blend = mode === "blend";
  const q = useData(["related", mode, a.id, b?.id], async (l) => {
    let pool = unique(list.flatMap(nearby)).filter(
      (m) => !list.some((x) => x.id === m.id),
    );
    if (blend && l) {
      const g = ids(a).find((x) => !ids(b).includes(x)) || ids(a)[0],
        h = ids(b).find((x) => x !== g) || ids(b)[0];
      const joint = await catalog(l, "movie", {
        genre: [g, h].filter(Boolean).join(","),
      });
      pool = unique([...joint.results.slice(0, 4), ...pool]).filter(
        (m) => ![a.id, b.id].includes(m.id),
      );
    }
    if (blend) {
      const candidates = pool.slice(0, 10);
      for (let i = 0; i < candidates.length; i += 3) {
        const batch = await Promise.all(
          candidates
            .slice(i, i + 3)
            .map((m) => detail(l, "movie", m.id).catch(() => m)),
        );
        pool.splice(i, batch.length, ...batch);
      }
    }
    if (blend) {
      const score = (m) => {
        const x = relations(a, m).length,
          y = relations(b, m).length;
        return 3 * Math.min(x, y) + x + y;
      };
      pool = pool
        .filter((m) => relations(a, m).length && relations(b, m).length)
        .sort((x, y) => score(y) - score(x));
    }
    return pool;
  });
  return (
    <Result q={q}>
      {(pool) => (
        <>
          {blend && pool.length > 0 && (
            <p className="panel">
              Top blend · {name(pool[0])}
              <br />
              {name(a)} → {relations(a, pool[0]).join(", ")}
              <br />
              {name(b)} → {relations(b, pool[0]).join(", ")}
            </p>
          )}
          <Grid items={pool} />
        </>
      )}
    </Result>
  );
}
export default function Tools({ mode, title }) {
  const live = useLive().data;
  const [sp, set] = useSearchParams(),
    selected = [
      ...new Set(sp.getAll("id").filter((x) => /^\d{1,9}$/.test(x))),
    ].slice(0, 4),
    limit = mode === "compare" ? 4 : mode === "blend" ? 2 : 1;
  const q = useData(["selected", selected], (l) =>
    Promise.all(selected.map((id) => detail(l, "movie", id))),
  );
  const update = (a) => set(a.map((x) => ["id", String(x)]));
  return (
    <div
      className={
        mode === "movie-map" && selected.length ? "page map-page" : "page"
      }
    >
      <div className="eyebrow">Cine tools</div>
      <h1>{title}</h1>
      <Notice />
      {["pick-for-me", "mood-match"].includes(mode) ? (
        <Match random={mode === "pick-for-me"} />
      ) : (
        <>
          {!selected.length && (
            <p className="mb-5">
              {mode === "movie-map"
                ? "Choose a movie in a series to see the other films in release order."
                : limit === 1
                  ? "Choose a movie to start."
                  : limit === 2
                    ? "Choose two different movies to blend."
                    : "Select two to four different movies."}
            </p>
          )}
          {selected.length < limit && (
            <SearchBox
              type="movie"
              pick={(m) => update([...new Set([...selected, String(m.id)])])}
            />
          )}
          {!selected.length && (
            <div className="chips">
              {(mode === "watch-order"
                ? [
                    [11, "Star Wars"],
                    [693134, "Dune: Part Two"],
                  ]
                : mode === "movie-map"
                  ? [
                      ...(live
                        ? [
                            [5801, "Pather Panchali"],
                            [155, "The Dark Knight"],
                            [603, "The Matrix"],
                          ]
                        : []),
                      [693134, "Dune: Part Two"],
                      [11, "Star Wars"],
                    ]
                  : [
                      [693134, "Dune: Part Two"],
                      [157336, "Interstellar"],
                      [155, "The Dark Knight"],
                      [603, "The Matrix"],
                    ]
              ).map(([id, n]) => (
                <button key={id} onClick={() => update([id])}>
                  {n}
                </button>
              ))}
            </div>
          )}
          {!!selected.length && (
            <button className="accent mt-4" onClick={() => update([])}>
              Clear selection
            </button>
          )}
          <Result q={q}>
            {(list) => (
              <>
                <div className="chips">
                  {list.map((m) => (
                    <button
                      key={m.id}
                      onClick={() =>
                        update(selected.filter((id) => id != m.id))
                      }
                    >
                      <Poster m={m} w={92} />
                      {name(m)} ×
                    </button>
                  ))}
                </div>
                {list.length >= Math.min(limit, 2) &&
                  (mode === "movie-map" ? (
                    <SeriesMap seed={list[0]} />
                  ) : mode === "compare" ? (
                    <Compare list={list} />
                  ) : mode === "watch-order" ? (
                    <Order key={list[0].id} m={list[0]} />
                  ) : (
                    <Explore list={list} mode={mode} />
                  ))}
              </>
            )}
          </Result>
        </>
      )}
    </div>
  );
}
