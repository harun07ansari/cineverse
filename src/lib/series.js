// Streaming series can include shows that originally aired on broadcast TV.
export const excludedFormats = [10763, 10764, 10766, 10767];
export const seriesMoods = {
  "Feel good": [35, 10751, 16],
  Adrenaline: [10759, 80],
  "Mind bending": [10765, 9648],
  Romantic: [18, 35],
  Dark: [80, 9648],
  Emotional: [18, 10751],
};
export function seriesIntent(input) {
  const f = { ...input, series: true };
  const map = {
    28: 10759,
    12: 10759,
    14: 10765,
    878: 10765,
    53: 9648,
    10752: 10768,
    10749: 18,
    27: 9648,
    36: 18,
  };
  if (["10402", "37"].includes(f.genre)) {
    f.theme ||= f.genre === "37" ? "western" : "music";
    delete f.genre;
  }
  if (map[f.genre]) {
    if (f.genre === "10749") f.mood ||= "Romantic";
    if (f.genre === "27") f.theme ||= "horror";
    f.genre = String(map[f.genre]);
  }
  return f;
}

// Original networks, distinct from the region's current watch providers.
export const streamingNetworks = [
  2139, // hoichoi
  3919, // Disney+ Hotstar
  2646, // SonyLIV
  2532, // Voot
  4008, // JioCinema
  2590, // ZEE5
  2964, // MX Player
  1024, // Prime Video
  213, // Netflix
  2552, // Apple TV
  453, // Hulu
  2739, // Disney+
];
