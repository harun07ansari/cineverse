import { useEffect, useState } from "react";
import { api, useData } from "../lib/api";
import { indiaDay, releaseWindow, upcomingRows } from "../lib/releases";
import { Rail, Result } from "./ui";
import { CalendarDays } from "lucide-react";

function UpcomingRail({ type, today }) {
  const movie = type === "movie";
  const field = movie ? "primary_release_date" : "first_air_date";
  const { from, until } = releaseWindow(today);
  const q = useData(
    ["premieres", type, today],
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
        const items = upcomingRows(rows, type, today);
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
    <>
      <UpcomingRail type="movie" today={today} />
      <UpcomingRail type="tv" today={today} />
    </>
  );
}
