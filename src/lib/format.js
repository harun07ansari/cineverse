// CINEVERSE shelves reflect viewing format. Network lists can include both
// broadcast and streaming services for the same title.
const serials = new Set([
  15226, 8630, 60550, 218559, 218555, 204891, 225901, 155448, 203769, 18486,
  76791, 15246, 46935, 60580, 40522, 85047, 41933, 72522, 240637, 240293,
  281153, 154505, 216289, 103553, 215103, 65701, 502,
]);
const boxSets = new Set([
  1396, 1399, 100088, 66732, 71446, 93405, 84105, 101352, 108978, 107113, 44217,
  84773, 130853, 84958, 76479, 95480, 125988, 97546, 63174, 65494, 85930,
  203531,
]);
export const tvFormats = [10763, 10764, 10766, 10767];
export function classify(show) {
  if (serials.has(show.id)) return "broadcast";
  if (boxSets.has(show.id)) return "series";
  const genres = show.genre_ids || show.genres?.map((g) => g.id) || [];
  if (genres.some((g) => tvFormats.includes(g))) return "broadcast";
  if (!show.type) return null;
  if (["News", "Reality", "Talk Show", "Video"].includes(show.type))
    return "broadcast";
  if (show.type === "Miniseries") return "series";
  const episodes = show.number_of_episodes,
    seasons = show.number_of_seasons;
  if (!episodes || !seasons) return null;
  if (episodes > 180 || episodes / seasons > 36) return "broadcast";
  if (show.type === "Scripted" || show.type === "Documentary") return "series";
  return "broadcast";
}
