import { useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Play,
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
import { kind, date, name, url, genres, ids, rank } from "../lib/engine";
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
  const [idx, set] = useState(0),
    a = slides[idx] || slides[0];
  const d = useData(["details", "movie", a.id], (l) =>
      detail(l, "movie", a.id),
    ),
    m = d.data || a;
  return (
    <div
      className="hero"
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
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <div className="eyebrow">
          <Flame size={16} fill="currentColor" /> Spotlight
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
export default function Home() {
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
        const slides = movies.filter((m) => m.backdrop_path).slice(0, 4);
        return (
          <>
            {slides.length > 0 && <Hero slides={slides} />}
            <div className="home">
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
              {live ? (
                <Row path="trending/tv/week" title="Trending TV shows" />
              ) : (
                <Rail
                  title="TV essentials"
                  items={shelf.filter((m) => kind(m) === "tv")}
                />
              )}
              <Personal items={movies} />
              {live && (
                <>
                  <Row path="movie/popular" title="Popular movies" />
                  <Row path="movie/top_rated" title="Top rated" />
                  <Row path="movie/upcoming" title="Upcoming releases" />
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
