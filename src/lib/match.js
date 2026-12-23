import { seriesMoods } from "./series.js";
import {
  name,
  parse,
  genres,
  languages,
  ids,
  moods,
  date,
  rank,
} from "./engine.js";

export function readMood(input) {
  const raw = input
    .toLowerCase()
    .replace(/[০-৯]/g, (c) => String(c.charCodeAt(0) - 2534));
  const s = raw.replace(
    /no horror|nothing scary|not scary|without horror|ভয় নয়|ভয় চাই না|bhoy chai na/g,
    " ",
  );
  const f = parse(s);
  if (raw !== s) f.avoidHorror = true;
  if (/বাংলা|\bbangla\b/.test(s)) f.lang = "bn";
  if (/হিন্দি/.test(s)) f.lang = "hi";
  if (/ইংরেজি/.test(s)) f.lang = "en";
  for (const [pattern, mood] of [
    [
      /মন খারাপ|mon kharap|মজা|হাস|হালকা|moja|hashi|hasi|মন ভালো|mon bhalo|relax|stress|tired|comfort/,
      "Feel good",
    ],
    [/রোমান্টিক|প্রেম|ভালোবাসা|prem|bhalobasha/, "Romantic"],
    [/রহস্য|টুইস্ট|মাথা ঘুর|rohos[s]?o|suspense/, "Mind bending"],
    [/অ্যাকশন|মারামারি|ধুন্ধুমার/, "Adrenaline"],
    [/ভয়|ভয়|ভূত|bhoy|bhut|horror/, "Dark"],
    [/কান্না|কাঁদ|kanna|কষ্ট/, "Emotional"],
  ])
    if (pattern.test(s)) f.mood = mood;
  for (const [pattern, genre] of [
    [/কমেডি|হাসির|hashir|hasir/, 35],
    [/থ্রিলার/, 53],
    [/ভূত|হরর|bhut/, 27],
    [/অ্যাকশন/, 28],
    [/রহস্য/, 9648],
    [/রোমান্টিক/, 10749],
  ])
    if (pattern.test(s)) f.genre = String(genre);
  const t = s.match(
    /(\d+(?:\.\d+)?)\s*(hours?|hrs?|ঘণ্টা|ঘন্টা|ghonta|minutes?|mins?|মিনিট)/,
  );
  if (t) f.max = Math.round(Number(t[1]) * (/^(m|ম)/.test(t[2]) ? 1 : 60));
  return f;
}
export function criteria(f) {
  return [
    f.mood,
    languages[f.lang],
    genres[f.genre],
    f.theme,
    f.year,
    f.max && "≤ " + f.max + " min",
    f.min && f.min + "+ rating",
    f.avoidHorror && "No horror",
  ].filter(Boolean);
}
export function shortlist(
  list,
  f,
  prefs,
  rows,
  today = new Date().toISOString().slice(0, 10),
) {
  return rank(
    list.filter((m) => {
      const g = ids(m);
      return (
        m.id &&
        name(m) &&
        !m.adult &&
        date(m) &&
        date(m) <= today &&
        (!f.mood ||
          g.some((x) =>
            (f.series ? seriesMoods : moods)[f.mood].includes(x),
          )) &&
        (!(f.avoidHorror || f.mood === "Feel good") || !g.includes(27)) &&
        (!f.genre || g.includes(+f.genre)) &&
        (!f.lang || m.original_language === f.lang) &&
        (!f.year || date(m).startsWith(f.year)) &&
        (!f.min || m.vote_average >= +f.min) &&
        (!f.max || m.runtime == null || m.runtime <= +f.max)
      );
    }),
    prefs,
    rows,
    f.mood,
  );
}
// Shuffle a high-ranked group first, then draw the rest without replacement.
export function deck(items, random = Math.random) {
  function shuffle(a) {
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
  return [...shuffle(items.slice(0, 8)), ...shuffle(items.slice(8))];
}
