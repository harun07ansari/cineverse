import { unique } from "./engine.js";
const dayMs = 86400000;
const indiaOffset = 330 * 60000;
export function indiaDay(now = Date.now()) {
  return new Date(now + indiaOffset).toISOString().slice(0, 10);
}
export function releaseWindow(today, days = 180) {
  const start = Date.parse(today + "T00:00:00Z");
  const plus = (n) => new Date(start + n * dayMs).toISOString().slice(0, 10);
  return { from: plus(1), until: plus(days) };
}
export function upcomingRows(rows, type, today, days = 180) {
  const { from, until } = releaseWindow(today, days);
  const field = type === "movie" ? "release_date" : "first_air_date";
  return unique(
    rows.filter((m) => {
      const d = m[field];
      return (
        m.id &&
        !m.adult &&
        (!m.media_type || m.media_type === type) &&
        /^\d{4}-\d{2}-\d{2}$/.test(d) &&
        d >= from &&
        d <= until &&
        Number.isFinite(Date.parse(d)) &&
        new Date(d).toISOString().startsWith(d)
      );
    }),
  ).sort((a, b) => a[field].localeCompare(b[field]));
}
