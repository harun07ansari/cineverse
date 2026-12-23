import { classify } from "./format.js";
import { excludedFormats, seriesMoods, streamingNetworks } from "./series";
import { useQuery } from "@tanstack/react-query";
import { shelf } from "./editorial";
import { kind, date, name, ids, moods, relations, rank } from "./engine";
export const image = (p, w = 342) =>
  p ? "https://image.tmdb.org/t/p/w" + w + p : "";
export const clean = (o) =>
  Object.fromEntries(
    Object.entries(o).filter(
      ([, v]) => v !== undefined && v !== null && v !== "",
    ),
  );
export async function api(path, params = {}) {
  const r = await fetch(
    "/api/catalog?" + new URLSearchParams({ path, ...clean(params) }),
    { signal: AbortSignal.timeout(12000) },
  );
  if (!r.headers.get("content-type")?.includes("application/json"))
    throw Error("Catalog server missing. Use npm run dev or Vercel.");
  const data = await r.json();
  if (!r.ok) throw Error(data.error || "Catalog unavailable");
  return data;
}
export function useLive() {
  return useQuery({
    queryKey: ["status"],
    queryFn: () => api("status").then((d) => d.live),
  });
}
export function useData(key, fn, enabled = true, options = {}) {
  const status = useLive();
  const q = useQuery({
    ...options,
    queryKey: [status.data, ...key],
    queryFn: () => fn(status.data),
    enabled: enabled && status.isSuccess,
  });
  return status.isError ? status : q;
}
const cache = new Map();
export async function detail(live, type, id) {
  if (!live) {
    const a = shelf.find((m) => kind(m) === type && m.id == id);
    if (!a)
      throw Error(
        "Outside the editorial selection. Configure TMDB to open this title.",
      );
    return {
      ...a,
      similar: {
        results: shelf
          .filter((b) => kind(b) === type && b !== a && relations(a, b).length)
          .sort((x, y) => relations(a, y).length - relations(a, x).length),
      },
    };
  }
  const path = type + "/" + id;
  if (cache.get(path)?.expires > Date.now()) return cache.get(path).value;
  if (cache.size > 80) cache.delete(cache.keys().next().value);
  const value = api(path, {
    append_to_response:
      "credits,videos,similar,recommendations,watch/providers,keywords",
  }).catch((e) => {
    cache.delete(path);
    throw e;
  });
  cache.set(path, { value, expires: Date.now() + 300000 });
  return value;
}
export async function catalog(live, t = "movie", f = {}, page = 1) {
  const {
    q,
    year,
    genre,
    lang,
    max,
    min,
    sort,
    provider,
    region,
    theme,
    mood,
  } = f;
  const series = t === "tv" && f.series === true;
  const format = series
    ? "series"
    : t === "tv" && f.broadcast === true
      ? "broadcast"
      : undefined;
  const moodIds = (series ? seriesMoods : moods)[mood];
  const match = (m) =>
    (!genre || ids(m).includes(+genre)) &&
    (!lang || m.original_language === lang) &&
    (!year || date(m).startsWith(year)) &&
    (!min || m.vote_average >= +min) &&
    (!max || (m.runtime && m.runtime <= +max));
  const compare = (a, b) =>
    sort === "vote_average.desc"
      ? b.vote_average - a.vote_average
      : sort === "latest"
        ? date(b).localeCompare(date(a))
        : sort === "oldest"
          ? date(a).localeCompare(date(b))
          : sort === "popularity.desc"
            ? b.popularity - a.popularity
            : 0;
  if (!live) {
    const results = shelf
      .filter(
        (m) =>
          kind(m) === t &&
          (!format || classify(m) === format) &&
          match(m) &&
          (!q || name(m).toLowerCase().includes(q.toLowerCase())) &&
          (!mood || genre || ids(m).some((g) => moodIds?.includes(g))),
      )
      .sort(compare);
    return {
      results: mood ? rank(results, {}, [], mood) : results,
      total_pages: 1,
    };
  }
  const movie = t === "movie",
    field = movie ? "primary_release_date" : "first_air_date",
    y = movie ? "primary_release_year" : "first_air_date_year";
  if (q) {
    const data = await api("search/" + t, {
      query: q,
      page,
      [y]: year,
      format,
    });
    return { ...data, results: data.results.filter(match).sort(compare) };
  }
  let keyword;
  if (theme) {
    const options = await api("search/keyword", { query: theme });
    keyword =
      options.results.find((x) => x.name === theme)?.id ||
      options.results[0]?.id;
  }
  const result = await api("discover/" + t, {
    page,
    format,
    [y]: year,
    with_genres: genre || moodIds?.join("|"),
    without_genres: series ? excludedFormats.join(",") : undefined,
    with_networks: series ? streamingNetworks.join("|") : undefined,
    with_origin_country: f.origin === "IN" ? "IN" : undefined,
    with_original_language: lang,
    "with_runtime.lte": max,
    "vote_average.gte": min,
    "vote_count.gte": min || sort === "vote_average.desc" ? 50 : undefined,
    sort_by:
      sort === "latest"
        ? field + ".desc"
        : sort === "oldest"
          ? field + ".asc"
          : sort || "popularity.desc",
    with_keywords: keyword,
    watch_region: region,
    with_watch_providers: provider,
    with_watch_monetization_types: region ? "flatrate" : undefined,
    [field + ".lte"]: year ? undefined : new Date().toISOString().slice(0, 10),
  });
  return mood
    ? { ...result, results: rank(result.results, {}, [], mood) }
    : result;
}

export function useCollection(id) {
  return useData(
    ["collection", id],
    (live) =>
      live
        ? api("collection/" + id)
        : {
            id,
            parts: shelf.filter((m) => m.belongs_to_collection?.id === id),
          },
    !!id,
  );
}
