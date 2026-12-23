import { Link, useParams } from "react-router-dom";
import { useState } from "react";
import { seriesParts } from "../lib/movieMap";
import { useCollection, useData, detail, image } from "../lib/api";
import { useAccount } from "../lib/account";
import { regions, genres, ids, name, date } from "../lib/engine";
import {
  Result,
  Poster,
  Save,
  Rating,
  Rail,
  Select,
  Notice,
} from "../components/ui";
import { Trailer } from "./Home";
function MapLink({ movie }) {
  const q = useCollection(movie.belongs_to_collection?.id);
  if (!seriesParts(movie, q.data).length) return null;
  return (
    <Link className="btn ghost" to={"/movie-map?id=" + movie.id}>
      3D map
    </Link>
  );
}
function Providers({ m }) {
  const { prefs } = useAccount(),
    [r, set] = useState(""),
    region = r || prefs.region || "IN",
    p = m["watch/providers"]?.results?.[region];
  return (
    <div className="panel">
      <div className="line">
        <h2>Where to watch</h2>
        <Select
          label="Region"
          all={false}
          options={regions}
          value={region}
          onChange={set}
        />
      </div>
      {["flatrate", "free", "ads", "rent", "buy"].map((k) =>
        p?.[k]?.length ? (
          <div key={k} className="my-4">
            <h3>
              {
                {
                  flatrate: "Stream",
                  free: "Free",
                  ads: "With ads",
                  rent: "Rent",
                  buy: "Buy",
                }[k]
              }
            </h3>
            <div className="flex flex-wrap gap-5 my-2">
              {p[k].map((x) => (
                <span className="flex gap-2 items-center" key={x.provider_id}>
                  {x.logo_path && (
                    <img
                      alt=""
                      className="rounded-lg"
                      width="34"
                      src={image(x.logo_path, 92)}
                    />
                  )}
                  {x.provider_name}
                </span>
              ))}
            </div>
          </div>
        ) : null,
      )}
      {p?.link?.startsWith("https://www.themoviedb.org/") ? (
        <a className="accent" href={p.link} target="_blank" rel="noreferrer">
          View regional watch options ↗
        </a>
      ) : (
        <p>
          {m["watch/providers"]
            ? "No listings for this region."
            : "Availability requires live TMDB data."}
        </p>
      )}
      <p className="note">Streaming data by JustWatch via TMDB</p>
    </div>
  );
}
function Actions({ m }) {
  const { group, has, toggle, user } = useAccount(),
    rating = has("ratings", m)?.rating;
  return (
    <>
      <div className="flex flex-wrap gap-3">
        <Trailer m={m} />
        <Save m={m} cls="btn ghost">
          Watchlist
        </Save>
        <Save m={m} cls="btn ghost" table="favorites">
          Favorite
        </Save>
        <Save m={m} cls="btn ghost" table="watched">
          Watched
        </Save>
      </div>
      {user && (
        <div className="chips">
          <label>
            My rating
            <select
              value={rating || ""}
              onChange={(e) => toggle("ratings", m, null, +e.target.value)}
            >
              <option value="">Unrated</option>
              {Array.from({ length: 10 }, (_, i) => (
                <option value={i + 1} key={i}>
                  {i + 1}/10
                </option>
              ))}
            </select>
          </label>
          {group("collections").map((c) => (
            <button
              key={c.id}
              aria-pressed={!!has("collection_items", m, c.id)}
              onClick={() => toggle("collection_items", m, c.id)}
            >
              {c.name}
            </button>
          ))}
          <Link to="/profile">Manage collections</Link>
        </div>
      )}
    </>
  );
}
export default function Details({ type }) {
  const { id } = useParams(),
    q = useData(["details", type, +id], (l) => detail(l, type, id));
  return (
    <Result q={q}>
      {(m) => (
        <>
          <div
            className="detail"
            style={{
              backgroundImage:
                "linear-gradient(90deg,#08090dee,#08090d88),linear-gradient(transparent,#08090d),url(" +
                image(m.backdrop_path, 1280) +
                ")",
            }}
          >
            <Poster m={m} w={500} />
            <div>
              <h1>{name(m)}</h1>
              <div className="meta">
                <Rating m={m} />
                {date(m)}{" "}
                {m.runtime
                  ? m.runtime + " min"
                  : m.number_of_seasons
                    ? m.number_of_seasons +
                      " seasons " +
                      (m.episode_run_time?.[0]
                        ? m.episode_run_time[0] + " min/ep"
                        : "")
                    : ""}{" "}
                {m.original_language?.toUpperCase()}{" "}
                {ids(m).map((g) => (
                  <b key={g}>{genres[g]}</b>
                ))}
              </div>
              <p>{m.overview || "No synopsis available."}</p>
              <p>
                {[
                  ...(m.created_by || []).map((x) => "Creator · " + x.name),
                  ...(m.credits?.crew || [])
                    .filter((x) =>
                      [
                        "Director",
                        "Writer",
                        "Screenplay",
                        "Creator",
                        "Original Music Composer",
                      ].includes(x.job),
                    )
                    .slice(0, 6)
                    .map((x) => x.job + " · " + x.name),
                ].join("  /  ")}
              </p>
              <Actions m={m} />
            </div>
          </div>
          <div className="home">
            <Notice />
            {type === "movie" && (
              <div className="chips">
                <MapLink movie={m} />
                {Object.entries({
                  "movies-like": "Movies like this",

                  compare: "Compare",
                  blend: "Blend",
                  ...(m.belongs_to_collection
                    ? { "watch-order": "Watch order" }
                    : {}),
                }).map(([p, v]) => (
                  <Link
                    className="btn ghost"
                    key={p}
                    to={"/" + p + "?id=" + id}
                  >
                    {v}
                  </Link>
                ))}
              </div>
            )}
            <Providers m={m} />
            {type === "tv" && m.seasons?.length > 0 && (
              <section>
                <h2>
                  Season guide{" "}
                  {m.number_of_episodes > 0 && (
                    <small className="text-sm text-cyan-300">
                      {" "}
                      · {m.number_of_episodes} episodes
                    </small>
                  )}
                </h2>
                <div className="grid md:grid-cols-2 gap-3 my-5">
                  {m.seasons.map((s) => (
                    <details key={s.id} className="rounded-xl bg-white/5 p-4">
                      <summary className="cursor-pointer font-bold">
                        {s.name || "Season " + s.season_number}{" "}
                        {s.air_date && " · " + s.air_date.slice(0, 4)}{" "}
                        <span className="text-sm text-purple-300">
                          {" "}
                          · {s.episode_count ?? "—"} episodes
                        </span>
                      </summary>
                      <p className="mt-3">
                        {s.overview || "Season synopsis unavailable."}
                      </p>
                    </details>
                  ))}
                </div>
              </section>
            )}
            {m.credits?.cast?.length > 0 && (
              <section>
                <h2>Cast</h2>
                <div className="rail py-4">
                  {m.credits.cast.slice(0, 20).map((c, i) => (
                    <div className="w-32 shrink-0" key={i}>
                      {c.profile_path && (
                        <img
                          loading="lazy"
                          width="100"
                          className="rounded-xl mb-3"
                          src={image(c.profile_path, 185)}
                          alt=""
                        />
                      )}
                      {c.name}
                      <small className="block">{c.character}</small>
                    </div>
                  ))}
                </div>
              </section>
            )}
            <Rail title="Similar titles" items={m.similar?.results} />
            <Rail title="Recommended" items={m.recommendations?.results} />
          </div>
        </>
      )}
    </Result>
  );
}
