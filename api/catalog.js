import { filterPage } from "../server/formats.js";
const route =
  /^(?:(?:discover|search|watch\/providers)\/(?:movie|tv)|trending\/(?:movie|tv)\/(?:day|week)|(?:movie|tv)\/(?:[1-9]\d{0,8}|popular|top_rated)|movie\/upcoming|collection\/[1-9]\d{0,8}|search\/(?:collection|keyword))$/;
const allowed = {
  with_type: /^2\|4$/,
  format: /^(broadcast|series)$/,
  with_networks: /^\d{1,7}(\|\d{1,7}){0,23}$/,
  page: /^(?:[1-9]\d?|[1-4]\d\d|500)$/,
  query: /^[^\x00-\x1f]{1,120}$/u,
  sort_by:
    /^(popularity|vote_average|primary_release_date|first_air_date|vote_count)\.(asc|desc)$/,
  with_origin_country: /^IN$/,
  with_original_language: /^[a-z]{2}$/,
  watch_region: /^[A-Z]{2}$/,
  region: /^[A-Z]{2}$/,
  with_watch_monetization_types: /^(flatrate|free|ads|buy|rent)$/,
  append_to_response:
    /^credits,videos,similar,recommendations,watch\/providers,keywords$/,
};
for (const k of [
  "with_genres",
  "without_genres",
  "with_watch_providers",
  "with_keywords",
  "with_people",
])
  allowed[k] = /^\d{1,8}([,|]\d{1,8}){0,7}$/;
for (const k of [
  "primary_release_year",
  "first_air_date_year",
  "with_runtime.lte",
  "vote_count.gte",
  "vote_average.gte",
])
  allowed[k] = /^\d{1,5}$/;
for (const k of [
  "primary_release_date.lte",
  "primary_release_date.gte",
  "first_air_date.lte",
  "first_air_date.gte",
])
  allowed[k] = /^\d{4}-\d\d-\d\d$/;
export default async function handler(req, res) {
  const send = (s, data) => {
    res.statusCode = s;
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify(data));
  };
  if (req.method !== "GET") return send(405, { error: "GET only" });
  const params = new URL(req.url, "http://local").searchParams,
    path = params.get("path"),
    token = process.env.TMDB_READ_TOKEN;
  if (path === "status") return send(200, { live: !!token });
  params.delete("path");
  if (!route.test(path) || params.size > 18)
    return send(400, { error: "Invalid endpoint" });
  for (const [k, v] of params)
    if (
      !Object.hasOwn(allowed, k) ||
      !allowed[k].test(v) ||
      params.getAll(k).length !== 1
    )
      return send(400, { error: "Invalid filter" });
  const format = params.get("format");
  if (
    format &&
    !["discover/tv", "search/tv", "trending/tv/week"].includes(path)
  )
    return send(400, { error: "Invalid format" });
  params.delete("format");
  if (!token) return send(503, { error: "TMDB is not configured." });
  params.set("language", "en-US");
  params.set("include_adult", "false");
  try {
    const r = await fetch(
      "https://api.themoviedb.org/3/" + path + "?" + params,
      {
        headers: { Authorization: "Bearer " + token },
        signal: AbortSignal.timeout(8500),
      },
    );
    if (!r.ok)
      return send(r.status, {
        error:
          r.status === 401
            ? "Check the server TMDB token."
            : r.status === 404
              ? "Title not found."
              : r.status === 429
                ? "Too many requests. Try again shortly."
                : "Catalog unavailable.",
      });
    let json = await r.json();
    if (format) {
      json = await filterPage(json, format, {
        Authorization: "Bearer " + token,
      });
      if (json.partial) {
        if (!json.results.length)
          return send(503, {
            error: "Could not verify these shows. Please retry.",
          });
        return send(200, json);
      }
    }
    res.setHeader(
      "Cache-Control",
      "public, max-age=120, s-maxage=900, stale-while-revalidate=1800",
    );
    send(200, json);
  } catch {
    return send(502, { error: "Cannot reach TMDB. Please retry." });
  }
}
