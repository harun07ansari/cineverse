import { date, ids, genres, languages, name } from "./engine.js";

const filler =
  /^(sequel|prequel|remake|reboot|franchise|based on .+|duringcreditsstinger|aftercreditsstinger|woman director|independent film|black and white|imax|3d|bollywood|hindi|india|hollywood|action|thriller|drama|suspense|intense|exciting|emotional|dark|tense|dramatic|serious|suspenseful|epic|exhilarated|blockbuster|feel-good|heartfelt|admiring|adoring|enthusiastic|audacious|ambiguous|cheerful|calm|candid|melodramatic|antagonistic|allegorical|tense|teacher|scientist|writer|move|power|destiny)$/i;
const tags = (m) =>
  (m.keywords?.keywords || []).filter((k) => k.name && !filler.test(k.name));
const directors = (m) =>
  (m.credits?.crew || []).filter((p) => p.job === "Director");
const leads = (m) => (m.credits?.cast || []).slice(0, 5);
const common = (a, b) =>
  a.filter((x) =>
    b.some((y) => (x.id && y.id ? x.id === y.id : x.name && x.name === y.name)),
  );
const overlap = (a, b) => ids(a).filter((g) => ids(b).includes(g));
const rec = (a, b) => a.recommendations?.results?.some((x) => x.id === b.id);
const similar = (a, b) => a.similar?.results?.some((x) => x.id === b.id);
const sameLanguage = (a, b) =>
  !!a.original_language && a.original_language === b.original_language;
const sameSeries = (a, b) =>
  !!a.belongs_to_collection?.id &&
  a.belongs_to_collection.id === b.belongs_to_collection?.id;
const eligible = (a, b) =>
  b.id &&
  a.id !== b.id &&
  name(b) &&
  !b.adult &&
  (!b.media_type || b.media_type === "movie") &&
  !/\b(making of|behind the scenes)\b/i.test(name(b));
export function connection(a, b) {
  if (!eligible(a, b)) return null;
  const series = sameSeries(a, b),
    crew = common(directors(a), directors(b)),
    cast = common(leads(a), leads(b)),
    themes = common(tags(a), tags(b)),
    gs = overlap(a, b),
    lang = sameLanguage(a, b);
  const matchesLead =
    common(leads(a).slice(0, 2), leads(b).slice(0, 3)).length > 0;
  const primary = gs.includes(ids(a)[0]),
    specific = gs.some((g) => ![28, 18, 35, 53, 12].includes(g));
  // Two broad genres like Adventure and Drama cannot substitute for the
  // defining genre of a sci-fi, fantasy, horror or mystery film.
  const defining = ids(a).filter((id) =>
    [878, 14, 27, 9648, 99, 16].includes(id),
  );
  const sameStyle = !defining.length || defining.some((id) => gs.includes(id));
  const compatible =
    gs.length >= 2 || specific || (primary && ids(a).length === 1);
  const related = !!rec(a, b),
    both = related && similar(a, b);
  // A global recommendation or a shared generic genre alone is not evidence.
  if (
    !series &&
    !crew.length &&
    (!sameStyle ||
      !(
        (matchesLead &&
          (compatible ||
            (primary && ids(a).length === 2 && lang && ids(a)[0] === 28))) ||
        (cast.length >= 2 && gs.length) ||
        (cast.length && gs.length >= 2 && lang) ||
        (themes.length >= 2 && gs.length > 0) ||
        (themes.length && gs.length >= 2 && specific && related && lang) ||
        (both && lang && gs.length >= 2 && specific)
      ))
  )
    return null;
  const reasons = [],
    types = [];
  if (series) {
    types.push("Franchise");
    reasons.push("Same series · " + (a.belongs_to_collection.name || name(a)));
  }
  if (crew.length) {
    types.push("Director");
    reasons.push("Director · " + crew[0].name);
  }
  if (cast.length) {
    types.push("Cast");
    reasons.push("Cast · " + cast.map((x) => x.name).join(", "));
  }
  if (themes.length) {
    types.push("Themes");
    reasons.push(
      "Themes · " +
        themes
          .slice(0, 4)
          .map((x) => x.name)
          .join(", "),
    );
  }
  if (gs.length) {
    types.push("Genre");
    reasons.push("Genres · " + gs.map((g) => genres[g]).join(", "));
  }
  if (lang && languages[a.original_language])
    reasons.push("Language · " + languages[a.original_language]);
  if (related) reasons.push("Also recommended by TMDB");
  const score =
    (series ? 1000 : 0) +
    (crew.length ? 45 : 0) +
    (matchesLead ? 25 : 0) +
    Math.min(2, cast.length) * 9 +
    Math.min(3, themes.length) * 14 +
    gs.length * 8 +
    (primary ? 9 : 0) +
    (lang ? 10 : 0) +
    (related ? 5 : 0) +
    (both ? 4 : 0);
  return { movie: b, score, types, reasons };
}

export function rankConnections(seed, pool) {
  const seen = new Map();
  for (const m of pool) {
    const edge = connection(seed, m);
    if (edge && edge.score > (seen.get(m.id)?.score || 0)) seen.set(m.id, edge);
  }
  return [...seen.values()].sort(
    (a, b) =>
      b.score - a.score ||
      (b.movie.vote_count || 0) - (a.movie.vote_count || 0),
  );
}

export async function buildMap(seed, live, api, detail) {
  const collection = seed.belongs_to_collection?.id;
  const pool = new Map(),
    today = new Date().toISOString().slice(0, 10);
  function add(m, source) {
    if (!eligible(seed, m) || !date(m) || date(m) > today) return;
    const item = pool.get(m.id) || { m, sources: new Set() };
    item.sources.add(source);
    pool.set(m.id, item);
  }
  for (const k of ["recommendations", "similar"])
    for (const m of seed[k]?.results || []) add(m, k);
  let failed = 0;
  if (live) {
    const requests = [];
    function discover(source, filter) {
      requests.push(
        api("discover/movie", {
          ...filter,
          "primary_release_date.lte": today,
          sort_by: "popularity.desc",
        }).then((d) => d.results.forEach((m) => add(m, source))),
      );
    }
    const genre = ids(seed).slice(0, 3).join("|");
    const director = directors(seed)[0]?.id;
    const actor = leads(seed)[0]?.id;
    if (director)
      discover("director", {
        with_people: director,
        with_original_language: seed.original_language,
      });
    if (actor) discover("actor", { with_people: actor, with_genres: genre });
    const keywords = tags(seed)
      .filter((k) => k.id)
      .slice(0, 6)
      .map((k) => k.id)
      .join("|");
    if (keywords)
      discover("themes", { with_keywords: keywords, with_genres: genre });
    if (collection)
      requests.push(
        api("collection/" + collection).then((d) =>
          d.parts.forEach((m) => add(m, "series")),
        ),
      );
    failed = (await Promise.allSettled(requests)).filter(
      (r) => r.status === "rejected",
    ).length;
  }
  // Reserve room for different sources before verifying credits and keywords.
  const candidates = [...pool.values()]
    .map(({ m, sources }) => {
      const gs = overlap(seed, m);
      return {
        m,
        sources,
        priority:
          gs.length * 8 +
          (gs.includes(ids(seed)[0]) ? 7 : 0) +
          (sameLanguage(seed, m) ? 10 : 0) +
          sources.size * 6 +
          Math.log1p(m.vote_count || 0),
      };
    })
    .sort((a, b) => b.priority - a.priority);
  const chosen = new Set();
  for (const [source, n] of [
    ["series", 4],
    ["director", 4],
    ["actor", 3],
    ["themes", 2],
    ["recommendations", 2],
  ]) {
    for (const x of candidates.filter((x) => x.sources.has(source)).slice(0, n))
      chosen.add(x.m);
  }
  for (const x of candidates) {
    if (chosen.size >= 12) break;
    chosen.add(x.m);
  }
  const movies = [...chosen].slice(0, 12),
    verified = [];
  for (let i = 0; i < movies.length; i += 6) {
    const results = await Promise.allSettled(
      movies.slice(i, i + 6).map((m) => detail(live, "movie", m.id)),
    );
    for (const r of results)
      if (r.status === "fulfilled") verified.push(r.value);
      else failed++;
  }
  if (failed && !verified.length)
    throw Error("Movie connections could not load. Please retry.");
  return { edges: rankConnections(seed, verified), partial: failed > 0 };
}
