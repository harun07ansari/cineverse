export const genres = {
  28: "Action",
  12: "Adventure",
  16: "Animation",
  35: "Comedy",
  80: "Crime",
  99: "Documentary",
  18: "Drama",
  10751: "Family",
  14: "Fantasy",
  36: "History",
  27: "Horror",
  10402: "Music",
  9648: "Mystery",
  10749: "Romance",
  878: "Sci-Fi",
  53: "Thriller",
  10752: "War",
  37: "Western",
  10759: "Action & Adventure",
  10765: "Sci-Fi & Fantasy",
  10764: "Reality",
  10768: "War & Politics",
  10762: "Kids",
  10763: "News",
  10766: "Soap",
  10767: "Talk",
};
export const languages = {
  en: "English",
  hi: "Hindi",
  bn: "Bengali",
  ta: "Tamil",
  te: "Telugu",
  ml: "Malayalam",
  kn: "Kannada",
  mr: "Marathi",
  pa: "Punjabi",
  ur: "Urdu",
  ko: "Korean",
  ja: "Japanese",
  zh: "Chinese",
  fr: "French",
  es: "Spanish",
  de: "German",
  it: "Italian",
  pt: "Portuguese",
  ru: "Russian",
  ar: "Arabic",
  tr: "Turkish",
  th: "Thai",
};
export const regions = {
  IN: "India",
  US: "United States",
  GB: "United Kingdom",
  CA: "Canada",
  AU: "Australia",
  FR: "France",
  DE: "Germany",
  JP: "Japan",
  BR: "Brazil",
  SG: "Singapore",
  AE: "UAE",
  KR: "South Korea",
  ES: "Spain",
  IT: "Italy",
};
export const name = (m) => m.title || m.name,
  date = (m) => m.release_date || m.first_air_date || "",
  kind = (m) => m.media_type || (m.name ? "tv" : "movie"),
  url = (m) => "/" + kind(m) + "/" + m.id,
  ids = (m) => m.genre_ids || m.genres?.map((g) => g.id) || [],
  unique = (a) => [...new Map(a.map((m) => [url(m), m])).values()];
export const moods = {
  "Feel good": [35, 10751, 16],
  Adrenaline: [28, 12, 53],
  "Mind bending": [878, 9648, 53],
  Romantic: [10749, 18],
  Dark: [80, 27, 53],
  Emotional: [18, 10749],
};
export function parse(input) {
  let s = input.toLowerCase(),
    f = {};
  for (const [pattern, key] of [
    [/feel.good|funny|happy|cheer|laugh|cozy|uplift/, "Feel good"],
    [/scary|creepy|dark|terrify/, "Dark"],
    [/adrenaline|exciting|chase/, "Adrenaline"],
    [/mind|twist|puzzle/, "Mind bending"],
    [/heartbreak|cry|sad|emotional/, "Emotional"],
    [/romantic|love story|date night/, "Romantic"],
  ])
    if (pattern.test(s)) f.mood = key;
  const match = (o) =>
    Object.keys(o).find((k) =>
      new RegExp("\\b" + o[k].toLowerCase() + "\\b").test(s),
    );
  f.genre =
    match(genres) ||
    (/science fiction|space|sci.fi|time travel/.test(s)
      ? "878"
      : /scary|ghost/.test(s)
        ? "27"
        : /detective/.test(s)
          ? "9648"
          : "");
  f.lang = match(languages);
  f.year = s.match(/\b(?:19|20)\d\d\b/)?.[0];
  const minutes = s.match(/(?:under|within|less than|up to)\s*(\d+)\s*(h|m)?/);
  if (minutes) f.max = +minutes[1] * (minutes[2] === "h" ? 60 : 1);
  if (/under two hours/.test(s)) f.max = 120;
  if (/\bshort\b/.test(s)) f.max = 90;
  f.min = s.match(/(?:above|rated|at least)\s*([1-9])\b/)?.[1];
  f.theme = [
    "time travel",
    "space",
    "heist",
    "revenge",
    "friendship",
    "superhero",
    "vampire",
    "zombie",
    "robot",
    "artificial intelligence",
    "serial killer",
    "survival",
    "alien",
    "dystopia",
    "ghost",
    "magic",
    "wedding",
    "detective",
  ].find((t) => s.includes(t));
  return Object.fromEntries(Object.entries(f).filter((e) => e[1]));
}
export function rank(list, prefs = {}, rows = [], mood) {
  const weights = {};
  function add(gs, n) {
    for (const g of gs) weights[g] = (weights[g] || 0) + n;
  }
  add(prefs.genres || [], 3);
  add(moods[mood] || [], 4);
  const watched = new Set();
  for (const r of rows) {
    if (!r.item) continue;
    if (r.table === "watched") watched.add(url(r.item));
    add(
      ids(r.item),
      r.table === "ratings"
        ? (r.rating - 5) * 0.5
        : r.table === "favorites"
          ? 2
          : r.table === "watched"
            ? 0.3
            : 0,
    );
  }
  const score = (m) =>
    (m.vote_average || 0) * 0.35 +
    (prefs.language === m.original_language ? 3 : 0) +
    ids(m).reduce((n, g) => n + (weights[g] || 0), 0);
  return unique(list)
    .filter((m) => !watched.has(url(m)))
    .sort((a, b) => score(b) - score(a));
}
export function relations(a, b) {
  const same = (x = [], y = []) => x.filter((i) => y.includes(i)),
    cast = (m) => m.credits?.cast?.slice(0, 10).map((x) => x.name),
    directors = (m) =>
      m.credits?.crew?.filter((x) => x.job === "Director").map((x) => x.name),
    themes = (m) => m.keywords?.keywords?.map((x) => x.name);
  return [
    a.belongs_to_collection?.id &&
    a.belongs_to_collection.id === b.belongs_to_collection?.id
      ? "Franchise"
      : null,
    ...same(directors(a), directors(b)).map((n) => "Director · " + n),
    ...same(cast(a), cast(b)),
    ...same(themes(a), themes(b)),
    ...same(ids(a), ids(b)).map((g) => genres[g]),
    ...["similar", "recommendations"]
      .filter((k) => a[k]?.results.some((t) => t.id === b.id))
      .map((k) => (k === "similar" ? "Similar" : "Recommended")),
  ].filter(Boolean);
}
