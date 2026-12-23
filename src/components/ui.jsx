import { useState, useRef, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ChevronLeft,
  ChevronRight,
  Bookmark,
  Search,
  X,
  Star,
  Film,
  Check,
} from "lucide-react";
import { image, catalog, useData, useLive } from "../lib/api";
import { name, date, url, kind } from "../lib/engine";
import { useAccount } from "../lib/account";
export function Modal({ title, close, children }) {
  const ref = useRef();
  useEffect(() => {
    const d = ref.current;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      ref={ref}
      onCancel={close}
      onClick={(e) => e.target === ref.current && close()}
    >
      <div className="p-6">
        <div className="line mb-5">
          <h2>{title}</h2>
          <button onClick={close} aria-label="Close">
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
export function Loading() {
  return (
    <div role="status" className="grid grid-cols-3 md:grid-cols-6 gap-4 py-6">
      <span className="sr-only">Loading</span>
      {Array.from({ length: 6 }, (_, i) => (
        <div
          className="aspect-[2/3] bg-white/10 animate-pulse rounded-xl"
          key={i}
        />
      ))}
    </div>
  );
}
export function Result({ q, children }) {
  return q.isError ? (
    <div role="alert" className="panel">
      {q.error.message} <button onClick={() => q.refetch()}>Retry</button>
    </div>
  ) : q.isPending ? (
    <Loading />
  ) : (
    children(q.data)
  );
}
export function Poster({ m, w = 342 }) {
  const [error, set] = useState(false);
  return error || !m.poster_path ? (
    <div className="placeholder">
      <Film />
      {name(m)}
    </div>
  ) : (
    <img
      loading="lazy"
      alt=""
      className="poster"
      src={image(m.poster_path, w)}
      onError={() => set(true)}
    />
  );
}
export function Rating({ m }) {
  return m.vote_average > 0 && +m.vote_average ? (
    <span className="rating">
      <Star size={15} fill="currentColor" />
      {m.vote_average.toFixed(1)}
    </span>
  ) : null;
}
export function Save({ m, table = "watchlist", children, cls = "" }) {
  const { has, toggle } = useAccount(),
    on = has(table, m);
  return (
    <button
      className={cls}
      aria-label={(on ? "Remove from " : "Add to ") + table}
      aria-pressed={on}
      onClick={() => toggle(table, m)}
    >
      {on ? <Check size={18} /> : <Bookmark size={18} />} {children}
    </button>
  );
}
export function Card({ m, premiere = false }) {
  return (
    <article
      className="card"
      onPointerMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        e.currentTarget.style.setProperty(
          "--angle",
          ((e.clientX - r.x) / r.width - 0.5) * 17 + "deg",
        );
      }}
    >
      <Link to={url(m)}>
        <div className="cover">
          <Poster m={m} />
          <Rating m={m} />
        </div>
        <h3>{name(m)}</h3>
        <small>
          {premiere ? (
            <time className="text-cyan-300" dateTime={date(m)}>
              {new Date(date(m)).toLocaleDateString("en-GB", {
                day: "numeric",
                month: "short",
                year: "numeric",
                timeZone: "UTC",
              })}
            </time>
          ) : (
            date(m).slice(0, 4) || "TBA"
          )}{" "}
          · {kind(m) === "movie" ? "Movie" : "TV series"}
        </small>
      </Link>
      <Save cls="pin" m={m} />
    </article>
  );
}
export function Grid({ items }) {
  return items?.length ? (
    <div className="cards">
      {items.map((m) => (
        <Card key={url(m)} m={m} />
      ))}
    </div>
  ) : (
    <p className="panel">No titles here yet. Try another selection.</p>
  );
}
export function Rail({
  title,
  items,
  children,
  icon,
  compact = false,
  premiere = false,
}) {
  const ref = useRef();
  if (!items?.length) return null;
  return (
    <section className={compact ? "compact-rail" : undefined}>
      <div className="line mb-5">
        <div className="flex items-center gap-3 flex-wrap">
          <h2>
            {icon}
            {title}
          </h2>
          {children}
        </div>
        <div className="flex gap-2">
          {[ChevronLeft, ChevronRight].map((I, i) => (
            <button
              className="circle"
              key={i}
              aria-label={(i ? "Next " : "Previous ") + title}
              onClick={() => {
                let a = ref.current;
                a.scrollTo({
                  left: i
                    ? a.scrollLeft + a.clientWidth >= a.scrollWidth - 2
                      ? 0
                      : a.scrollLeft + a.clientWidth * 0.84
                    : a.scrollLeft < 2
                      ? a.scrollWidth
                      : a.scrollLeft - a.clientWidth * 0.84,
                  behavior: "smooth",
                });
              }}
            >
              <I size={18} />
            </button>
          ))}
        </div>
      </div>
      <div ref={ref} className="rail">
        {items.map((m) => (
          <Card key={url(m)} m={m} premiere={premiere} />
        ))}
      </div>
    </section>
  );
}
export function useDelay(v) {
  const [d, set] = useState(v);
  useEffect(() => {
    let id = setTimeout(() => set(v), 350);
    return () => clearTimeout(id);
  }, [v]);
  return d;
}
export function SearchBox({
  pick,
  initial = "",
  submit,
  type,
  broadcast = false,
}) {
  const [v, set] = useState(initial),
    q = useDelay(v.trim()),
    nav = useNavigate(),
    [open, show] = useState(false);
  const data = useData(
    ["suggest", q, type, broadcast],
    async (l) =>
      (
        await Promise.all(
          (type ? [type] : ["movie", "tv"]).map((t) =>
            catalog(l, t, { q, broadcast }),
          ),
        )
      ).flatMap((d) => d.results.slice(0, 4)),
    !!q && open,
  );
  return (
    <div className="relative">
      <form
        className="search"
        onSubmit={(e) => {
          e.preventDefault();
          show(false);
          if (pick) {
            if (q === v.trim() && data.data?.length) {
              pick(data.data[0]);
              set("");
            } else show(true);
          } else if (submit) submit(v.trim());
          else nav("/discover?q=" + encodeURIComponent(v.trim()));
        }}
      >
        <Search size={19} />
        <input
          aria-label="Search titles"
          maxLength={120}
          placeholder={pick ? "Search for a movie…" : "Search titles…"}
          value={v}
          onChange={(e) => {
            set(e.target.value);
            show(true);
          }}
          onFocus={() => show(true)}
          onKeyDown={(e) => {
            if (e.key === "Escape") show(false);
          }}
        />
        {!pick && <button>Search</button>}
      </form>
      {open && v.trim() && (
        <div className="suggest">
          <button
            className="float-right"
            aria-label="Dismiss suggestions"
            onClick={() => show(false)}
          >
            <X size={18} />
          </button>
          {data.isError
            ? data.error.message
            : data.data?.length === 0
              ? "No matches"
              : data.data?.map((m) => (
                  <button
                    key={url(m)}
                    onClick={() => {
                      show(false);
                      if (pick) {
                        pick(m);
                        set("");
                      } else nav(url(m));
                    }}
                  >
                    <Poster m={m} w={92} />
                    {name(m)} · {date(m).slice(0, 4)} ({kind(m)})
                  </button>
                )) || "Searching…"}
        </div>
      )}
    </div>
  );
}
export function Select({ label, options, value, onChange, all = true }) {
  return (
    <label>
      {label}
      <select value={value || ""} onChange={(e) => onChange(e.target.value)}>
        {all && <option value="">Any</option>}
        {Object.entries(options).map(([k, v]) => (
          <option value={k} key={k}>
            {v}
          </option>
        ))}
      </select>
    </label>
  );
}
export function Notice() {
  return useLive().data === false ? (
    <p className="note">
      Editorial selection · Connect TMDB for the full catalog, live rankings and
      streaming data.
    </p>
  ) : null;
}
