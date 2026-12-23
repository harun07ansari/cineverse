import { classify } from "../src/lib/format.js";
const cache = new Map();
async function lookup(row, headers) {
  const known = classify(row);
  if (known) return known;
  if (!Number.isSafeInteger(row.id) || row.id <= 0) return null;
  const prior = cache.get(row.id);
  if (prior?.until > Date.now()) return prior.value;
  const value = (async () => {
    try {
      const res = await fetch(
        "https://api.themoviedb.org/3/tv/" + row.id + "?language=en-US",
        { headers, signal: AbortSignal.timeout(2400) },
      );
      if (!res.ok) return null;
      return classify(await res.json());
    } catch {
      return null;
    }
  })();
  if (cache.size >= 1500) cache.delete(cache.keys().next().value);
  cache.set(row.id, { value, until: Date.now() + 6 * 3600000 });
  const result = await value;
  if (!result) cache.delete(row.id);
  return result;
}
// Keep order and upstream pagination. Skip unverified rows on partial failure.
export async function filterPage(page, format, headers) {
  const rows = page.results.slice(0, 20),
    matches = [];
  let next = 0;
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      while (next < rows.length) {
        const i = next++;
        matches[i] = await lookup(rows[i], headers);
      }
    }),
  );
  return {
    ...page,
    results: rows.filter((_, i) => matches[i] === format),
    partial: matches.includes(null),
  };
}
