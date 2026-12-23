// Only a TMDB collection containing the selected film and another movie
// establishes a connection. Recommendations and shared credits do not.
export function seriesParts(seed, collection) {
  const id = seed.belongs_to_collection?.id;
  if (!id || collection?.id !== id || !Array.isArray(collection.parts))
    return [];
  const films = new Map();
  for (const m of collection.parts) {
    if (
      !m?.id ||
      !m.title ||
      m.adult ||
      (m.media_type && m.media_type !== "movie")
    )
      continue;
    if (m.belongs_to_collection?.id && m.belongs_to_collection.id !== id)
      continue;
    films.set(m.id, m);
  }
  if (!films.has(seed.id) || films.size < 2) return [];
  return [...films.values()].sort(
    (a, b) =>
      (a.release_date || "9999").localeCompare(b.release_date || "9999") ||
      a.id - b.id,
  );
}
