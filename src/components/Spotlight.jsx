import { useState, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import {
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  ArrowUpRight,
} from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import { api, image, useData, useLive } from "../lib/api";
import { shelf } from "../lib/editorial";
import { name, date } from "../lib/engine";
import { Rating } from "./ui";

// Editorial order and verified TMDB backdrop paths keep the first paint stable.
const seriesSlides = [
  [1396, "Breaking Bad", "tsRy63Mu5cu8etL1X7ZLyf7UP1M"],
  [1399, "Game of Thrones", "zZqpAXxVSBtxV9qPBcscfXBcL2w"],
  [66732, "Stranger Things", "9P4IIMYY3HifqeruZq0ZZ9g7YUi"],
  [84105, "Mirzapur", "n5iWhlELwAXEeBqBpJa2cVtrCKS"],
  [71446, "Money Heist", "xGexTKCJDkl12dTW4YCBDXWb1AD"],
  [101352, "Panchayat", "iZ8EtGAqKWZdRJPzWfFseNfVxjh"],
  [93405, "Squid Game", "2meX1nMdScFOoV4370rqHWKmXhY"],
  [100088, "The Last of Us", "lY2DhbA7Hy44fAKddr06UrXWWaQ"],
];
const tvSlides = [
  [15226, "C.I.D.", "1gZrOa2E9DOohEvSLLBJqus2zGu"],
  [8630, "Taarak Mehta Ka Ooltah Chashmah", "ztBJOWaolee4DipbGeSJnCixk4F"],
  [60550, "Mahabharat", "rTJs4h02VzsX8MiHIklyjMhjdsp"],
];
const delay = 6000;
export default function Spotlight({ series }) {
  const live = useLive().data;
  const reduced = useReducedMotion();
  const [index, set] = useState(0),
    [paused, pause] = useState(null),
    [hidden, hide] = useState(document.hidden);
  const swipe = useRef(null);
  const slides = series
    ? live === false
      ? seriesSlides.filter(([id]) => shelf.some((m) => m.id === id))
      : seriesSlides
    : tvSlides;
  const n = slides.length,
    active = index % n,
    [id, title, path] = slides[active];
  const info = useData(["spotlight", id], () => api("tv/" + id), !!live);
  const show = info.data || shelf.find((m) => m.id === id);
  const stopped = paused ?? !!reduced;
  useEffect(() => {
    const onVisibility = () => hide(document.hidden);
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);
  useEffect(() => {
    if (stopped || hidden) return;
    const timer = setTimeout(() => set((active + 1) % n), delay);
    return () => clearTimeout(timer);
  }, [active, n, stopped, hidden]);
  if (!series && live === false) return null;
  const step = (d) => set((active + d + n) % n);
  return (
    <section
      className="seriesHero"
      aria-label={series ? "Series spotlight" : "TV spotlight"}
      aria-roledescription="carousel"
      onTouchStart={(e) => {
        swipe.current = e.touches[0];
      }}
      onTouchEnd={(e) => {
        const start = swipe.current,
          end = e.changedTouches[0];
        swipe.current = null;
        if (!start) return;
        const dx = end.clientX - start.clientX;
        if (
          Math.abs(dx) > 48 &&
          Math.abs(dx) > Math.abs(end.clientY - start.clientY)
        )
          step(dx < 0 ? 1 : -1);
      }}
      onKeyDown={(e) => {
        if (e.key === "ArrowLeft") step(-1);
        if (e.key === "ArrowRight") step(1);
      }}
    >
      <motion.img
        key={id}
        className="spotBackdrop"
        src={image("/" + path + ".jpg", 1280)}
        alt=""
        fetchPriority="high"
        initial={reduced ? false : { x: "4%", opacity: 0.25 }}
        animate={{ x: 0, opacity: 1 }}
        transition={{ duration: 0.65 }}
      />
      <img
        className="hidden"
        alt=""
        fetchPriority="low"
        src={image("/" + slides[(active + 1) % n][2] + ".jpg", 1280)}
      />
      <Link
        className="spotLink"
        to={"/tv/" + id}
        onFocus={(e) => {
          if (e.target.matches(":focus-visible")) pause(true);
        }}
      >
        <span className="eyebrow">
          {series ? "Series spotlight" : "TV spotlight"} ·{" "}
          {String(active + 1).padStart(2, "0")} / {String(n).padStart(2, "0")}
        </span>
        <h2>{show ? name(show) : title}</h2>
        {show && (
          <div className="meta">
            <Rating m={show} />
            {date(show).slice(0, 4)}{" "}
            {show.number_of_seasons > 0 && (
              <span>
                · {show.number_of_seasons}{" "}
                {show.number_of_seasons === 1 ? "season" : "seasons"}
              </span>
            )}
          </div>
        )}
        <span className="line-clamp-2 max-w-lg text-sm text-slate-200">
          {show?.overview}
        </span>
        <span className="accent font-bold inline-flex items-center gap-1">
          {series ? "Explore series" : "Explore show"}{" "}
          <ArrowUpRight size={17} />
        </span>
      </Link>
      <div className="heroControls">
        <div className="slideDots">
          {slides.map(([key, label], i) => (
            <button
              key={key}
              aria-label={"Show " + label}
              aria-pressed={i === active}
              onClick={() => set(i)}
            >
              <span />
            </button>
          ))}
        </div>
        <button aria-label="Previous slide" onClick={() => step(-1)}>
          <ChevronLeft size={18} />
        </button>
        <button
          aria-label={stopped ? "Play slideshow" : "Pause slideshow"}
          onClick={() => pause(!stopped)}
        >
          {stopped ? <Play size={15} /> : <Pause size={15} />}
        </button>
        <button aria-label="Next slide" onClick={() => step(1)}>
          <ChevronRight size={18} />
        </button>
      </div>
    </section>
  );
}
