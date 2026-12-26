import { useEffect, useState } from "react";
import { api, useData } from "../lib/api";
import { indiaDay, releaseWindow, upcomingRows } from "../lib/releases";
import { Rail, Result } from "./ui";
import { CalendarDays } from "lucide-react";

function UpcomingRail({ type, today, days }) {
  const movie = type === "movie";
  const field = movie ? "primary_release_date" : "first_air_date";
  const { from, until } = releaseWindow(today, days);
  const q = useData(
    ["premieres", type, today, days],
    async () => {
      const request = (india) =>
        api("discover/" + type, {
          [field + ".gte"]: from,
          [field + ".lte"]: until,
          sort_by: "popularity.desc",
          with_origin_country: india ? "IN" : undefined,
          without_genres: movie ? undefined : "10763,10764,10766,10767",
          with_type: movie ? undefined : "2|4",
        });
      const feeds = await Promise.allSettled([request(true), request(false)]);
      if (feeds.every((r) => r.status === "rejected")) throw feeds[0].reason;
      return feeds.flatMap((r) =>
        r.status === "fulfilled" ? r.value.results : [],
      );
    },
    true,
    { refetchInterval: 15 * 60 * 1000, refetchOnWindowFocus: true },
  );
  const title = movie ? "Upcoming movies" : "Upcoming series";
  return (
    <Result q={q}>
      {(rows) => {
        const items = upcomingRows(rows, type, today, days);
        return items.length ? (
          <Rail icon={<CalendarDays />} title={title} items={items} premiere />
        ) : (
          <p className="note">
            {title} · No confirmed dates in this selection.
          </p>
        );
      }}
    </Result>
  );
}
export default function Upcoming() {
  const [days, selectDays] = useState(30);
  const [today, setDay] = useState(() => indiaDay());
  useEffect(() => {
    let timer;
    function update() {
      clearTimeout(timer);
      const now = Date.now();
      const day = indiaDay(now);
      setDay(day);
      const next = Date.parse(releaseWindow(day).from + "T00:00:00+05:30");
      timer = setTimeout(update, Math.max(100, next - now + 50));
    }
    update();
    document.addEventListener("visibilitychange", update);
    window.addEventListener("pageshow", update);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", update);
      window.removeEventListener("pageshow", update);
    };
  }, []);
  return (
    <div id="release-calendar">
      <div className="releasePicker">
        <div>
          <div className="eyebrow">Release calendar</div>
          <p className="text-sm text-slate-300 mt-2" aria-live="polite">
            {Object.values(releaseWindow(today, days))
              .map((d) =>
                new Date(d).toLocaleDateString("en-GB", {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                  timeZone: "UTC",
                }),
              )
              .join(" – ")}{" "}
            · IST
          </p>
        </div>
        <div
          className="switch"
          role="group"
          aria-label="Upcoming release window"
        >
          {[7, 30, 180].map((n) => (
            <button
              key={n}
              aria-pressed={n === days}
              onClick={() => selectDays(n)}
            >
              {n} days
            </button>
          ))}
        </div>
      </div>
      <UpcomingRail
        key={"movie" + days}
        type="movie"
        today={today}
        days={days}
      />
      <UpcomingRail key={"tv" + days} type="tv" today={today} days={days} />
    </div>
  );
}
