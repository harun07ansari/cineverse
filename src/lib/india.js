import { unique } from "./engine.js";
export const indianLanguages = ["hi", "bn", "ta", "te", "ml", "kn"];
// Take one film per language before the next round. Never label a global feed as local.
export function mixCinema(groups) {
  const rows = Object.values(groups);
  const result = [];
  for (let i = 0; i < Math.max(0, ...rows.map((row) => row.length)); i++) {
    for (const row of rows) if (row[i]) result.push(row[i]);
  }
  return unique(result);
}
