import Upcoming from "../components/Upcoming";
import { useState, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import {
  Play,
  Pause,
  Info,
  Flame,
  TrendingUp,
  Sparkles,
  Orbit,
  Clapperboard,
  ArrowUpRight,
} from "lucide-react";
import { Rail, Save, Modal, Rating, Notice, Result } from "../components/ui";
import { api, useData, image, detail, catalog } from "../lib/api";
import { shelf } from "../lib/editorial";
import { indianLanguages, mixCinema } from "../lib/india";
import {
  languages,
  unique,
  kind,
  date,
  name,
  url,
  genres,
  ids,
  rank,
} from "../lib/engine";
import { useAccount } from "../lib/account";
export function Trailer({ m }) {
  const [open, set] = useState(false);
  const v = m.videos?.results?.find(
    (x) =>
      x.site === "YouTube" && x.type === "Trailer" && /^[\w-]{11}$/.test(x.key),
  );
  if (!v) return null;
  return (
    <>
      <button className="btn" onClick={() => set(true)}>
        <Play size={18} fill="white" />
        Watch trailer
      </button>
      {open && (
        <Modal title={name(m)} close={() => set(false)}>
          <iframe
            allowFullScreen
            title="Trailer"
            className="w-full aspect-video"
            src={
              "https://www.youtube-nocookie.com/embed/" + v.key + "?autoplay=1"
            }
            allow="autoplay; encrypted-media"
          />
          <a
            className="accent"
            target="_blank"
            rel="noreferrer"
            href={"https://www.youtube.com/watch?v=" + v.key}
          >
            Open on YouTube ↗
          </a>
        </Modal>
      )}
    </>
  );
}
function Hero({ slides }) {
  const reduced = useReducedMotion();
  const [paused, pause] = useState(null),
    touch = useRef(null);
  const stopped = paused ?? !!reduced;
  const [idx, set] = useState(0),
    a = slides[idx] || slides[0];
  const count = slides.length;
  useEffect(() => {
    if (stopped || count < 2) return;
    const timer = setInterval(() => {
      if (!document.hidden && !document.querySelector("dialog[open]"))
        set((i) => (i + 1) % count);
    }, 6000);
    return () => clearInterval(timer);
  }, [idx, count, stopped]);
  const d = useData(["details", "movie", a.id], (l) =>
      detail(l, "movie", a.id),
    ),
    m = d.data || a;
  return (
    <div
      className="hero"
      role="region"
      aria-label="Movie spotlight"
      aria-roledescription="carousel"
      onTouchStart={(e) => {
        touch.current = e.touches[0];
      }}
      onTouchEnd={(e) => {
        const s = touch.current,
          t = e.changedTouches[0];
        touch.current = null;
        if (!s) return;
        const dx = t.clientX - s.clientX;
        if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(t.clientY - s.clientY))
          set((i) => (i + (dx < 0 ? 1 : -1) + count) % count);
      }}
      onFocus={(e) => {
        if (
          e.target.matches(":focus-visible") &&
          !e.target.closest(".homePause")
        )
          pause(true);
      }}
      onPointerMove={(e) => {
        e.currentTarget.style.setProperty(
          "--shift",
          (e.clientX / window.innerWidth - 0.5) * 14 + "px",
        );
      }}
    >
      <div
        className="back"
        key={idx}
        style={{ backgroundImage: "url(" + image(m.backdrop_path, 1280) + ")" }}
      />
      <motion.div
        className="copy"
        key={m.id}
        initial={reduced ? false : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <div className="eyebrow">
          <Flame size={16} fill="currentColor" /> Spotlight{" "}
          {languages[m.original_language] &&
            " · " + languages[m.original_language]}
        </div>
        <h1>{name(m)}</h1>
        <div className="meta">
          <Rating m={m} />
          <span>{date(m).slice(0, 4)}</span>
          {m.runtime > 0 && (
            <span>
              {Math.floor(m.runtime / 60)}h {m.runtime % 60}m
            </span>
          )}
          {ids(m)
            .slice(0, 2)
            .map((g) => (
              <b key={g}>{genres[g]}</b>
            ))}
        </div>
        <p>{m.overview}</p>
        <div className="flex gap-3 items-center">
          <Trailer m={m} />
          <Link className="btn ghost" to={url(m)}>
            <Info size={18} />
            More info
          </Link>
          <Save m={m} cls="btn ghost square" />
        </div>
      </motion.div>
      <div className="slides">
        {count > 1 && (
          <button
            className="homePause"
            aria-label={
              stopped ? "Play movie spotlight" : "Pause movie spotlight"
            }
            onClick={() => pause(!stopped)}
          >
            {stopped ? <Play size={16} /> : <Pause size={16} />}
          </button>
        )}
        {slides.map((s, i) => (
          <button
            aria-label={"Feature " + name(s)}
            aria-pressed={idx === i}
            key={s.id}
            onClick={() => set(i)}
            style={{
              backgroundImage: "url(" + image(s.backdrop_path, 300) + ")",
            }}
          />
        ))}
      </div>
    </div>
  );
}
function Row({ title, path }) {
  const q = useData([path], () => api(path));
  return (
    <Result q={q}>{(d) => <Rail title={title} items={d.results} />}</Result>
  );
}
function Personal({ items }) {
  const { prefs, rows } = useAccount();
  const q = useData(["personal", prefs], (l) =>
    catalog(l, "movie", {
      genre: prefs.genres?.slice(0, 5).join("|"),
      lang: prefs.language,
    }),
  );
  return (
    <Rail
      icon={<Sparkles />}
      title={
        rows.length || prefs.language || prefs.genres?.length
          ? "For you"
          : "More to explore"
      }
      items={rank([...(q.data?.results || []), ...items], prefs, rows)}
    />
  );
}
async function indianMovies() {
  const feeds = await Promise.allSettled(
    indianLanguages.map(async (lang) => {
      const data = await api("discover/movie", {
        with_origin_country: "IN",
        with_original_language: lang,
        sort_by: "popularity.desc",
        "vote_count.gte": 3,
        "primary_release_date.lte": new Date().toISOString().slice(0, 10),
      });
      return [
        lang,
        data.results.filter(
          (m) => m.poster_path && m.original_language === lang,
        ),
      ];
    }),
  );
  if (feeds.every((f) => f.status === "rejected")) throw feeds[0].reason;
  return Object.fromEntries(
    feeds.filter((f) => f.status === "fulfilled").map((f) => f.value),
  );
}

function SeriesRail() {
  const { prefs } = useAccount();
  const region = prefs.region || "IN";
  const q = useData(["series-home", region], (live) =>
    catalog(live, "tv", { series: true, region, origin: "IN" }),
  );
  return (
    <Result q={q}>
      {(d) => (
        <Rail title="Indian web series" items={d.results}>
          <Link
            className="accent text-sm"
            to={"/web-series?origin=IN&region=" + region}
          >
            View all ↗
          </Link>
        </Rail>
      )}
    </Result>
  );
}
function BroadcastRow() {
  const q = useData(["tv-formats"], () =>
    catalog(true, "tv", { broadcast: true, genre: "10764|10767|10766" }),
  );
  return (
    <Result q={q}>
      {(d) => <Rail title="Reality, talk & daily shows" items={d.results} />}
    </Result>
  );
}
function IndianShows() {
  const q = useData(["india", "tv"], () =>
    catalog(true, "tv", { origin: "IN", broadcast: true }),
  );
  return (
    <Result q={q}>
      {(d) => (
        <Rail title="Indian TV shows" items={d.results}>
          <Link className="accent text-sm" to="/tv?origin=IN">
            View all ↗
          </Link>
        </Rail>
      )}
    </Result>
  );
}

function Cinema({ groups }) {
  const [lang, setLang] = useState("");
  const items = lang ? groups[lang] : mixCinema(groups).slice(0, 24);
  return (
    <div className="cinema">
      <div className="line">
        <h2>
          <Clapperboard />
          Indian cinema
        </h2>
        <Link
          className="accent text-sm"
          to={"/movies?origin=IN" + (lang ? "&lang=" + lang : "")}
        >
          View all ↗
        </Link>
      </div>
      <div className="chips">
        {["", ...indianLanguages].map((k) =>
          !k || groups[k]?.length ? (
            <button
              key={k}
              aria-pressed={k === lang}
              onClick={() => setLang(k)}
            >
              {languages[k] || "All"}
            </button>
          ) : (
            <Link
              className="accent text-sm"
              key={k}
              to={"/movies?origin=IN&lang=" + k}
            >
              {languages[k]} ↗
            </Link>
          ),
        )}
      </div>
      {items?.length ? (
        <Rail
          key={lang}
          compact
          title={languages[lang] || "Indian cinema"}
          items={items}
        />
      ) : (
        <p className="note">Open View all to browse Indian releases.</p>
      )}
    </div>
  );
}

// Editorial spotlight: King (Hindi), starring Shah Rukh Khan.
const spotlightId = 1145110;
export default function Home() {
  const featured = useData(["details", "movie", spotlightId], (live) =>
    live ? detail(true, "movie", spotlightId) : null,
  );
  const king =
    featured.data?.id === spotlightId &&
    featured.data.original_language === "hi"
      ? featured.data
      : null;
  const local = useData(["india", "movies"], (live) =>
    live ? indianMovies() : {},
  );

  const [period, set] = useState("day");
  const q = useData(["home", period], async (live) => ({
    live,
    movies: live
      ? (await api("trending/movie/" + period)).results
      : shelf.filter((m) => kind(m) === "movie"),
  }));
  return (
    <Result q={q}>
      {({ live, movies }) => {
        const globalSlides = movies.filter((m) => m.backdrop_path);
        const regional = mixCinema(local.data || {}).filter(
          (m) => m.backdrop_path && m.overview,
        );
        const slides = unique([
          ...(king?.backdrop_path ? [king] : []),
          ...regional.slice(0, king?.backdrop_path ? 2 : 3),
          ...globalSlides,
          ...regional,
        ]).slice(0, 4);
        return (
          <>
            {live && (local.isPending || featured.isPending) ? (
              <div
                className="hero animate-pulse"
                role="status"
                aria-label="Loading spotlight"
              />
            ) : (
              slides.length > 0 && <Hero key={slides[0].id} slides={slides} />
            )}
            <div className="home">
              {live && (
                <Result q={local}>
                  {(groups) => (
                    <Cinema
                      groups={
                        king?.poster_path
                          ? {
                              ...groups,
                              hi: unique([king, ...(groups.hi || [])]),
                            }
                          : groups
                      }
                    />
                  )}
                </Result>
              )}
              <Rail
                title={live ? "Trending now" : "Editor’s picks"}
                icon={<TrendingUp />}
                items={live ? movies : [...movies.slice(1), movies[0]]}
              >
                {live && (
                  <div className="switch">
                    {["day", "week"].map((k, i) => (
                      <button
                        key={k}
                        aria-pressed={period === k}
                        onClick={() => set(k)}
                      >
                        {i ? "This week" : "Today"}
                      </button>
                    ))}
                  </div>
                )}
              </Rail>
              <Notice />
              {live && <SeriesRail />}
              <div className="features">
                {[
                  [Sparkles, "Mood Match AI", "mood-match"],
                  [Orbit, "3D Movie Map", "movie-map"],
                  [Clapperboard, "Pick For Me", "pick-for-me"],
                ].map(([I, label, path]) => (
                  <Link key={path} to={"/" + path}>
                    <I />
                    {label}
                    <ArrowUpRight size={17} />
                  </Link>
                ))}
              </div>
              <Rail
                title="Indian cinema"
                items={
                  live ? [] : shelf.filter((m) => m.original_language !== "en")
                }
              />
              {live && <IndianShows />}
              {live ? (
                <BroadcastRow />
              ) : (
                <Rail
                  title="Series essentials"
                  items={shelf.filter((m) => kind(m) === "tv")}
                />
              )}
              <Personal items={movies} />
              {live && (
                <>
                  <Row path="movie/popular" title="Popular movies" />
                  <Row path="movie/top_rated" title="Top rated" />
                  <Upcoming />
                </>
              )}
              <h2>Explore genres</h2>
              <div className="flex flex-wrap gap-3 my-5">
                {[28, 35, 878, 18, 10749, 53, 27, 16, 80, 12].map((g) => (
                  <Link
                    key={g}
                    className="btn ghost"
                    to={"/discover?genre=" + g}
                  >
                    {genres[g]}
                  </Link>
                ))}
              </div>
            </div>
          </>
        );
      }}
    </Result>
  );
}
