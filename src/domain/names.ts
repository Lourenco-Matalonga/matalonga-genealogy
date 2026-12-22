import { ID, person } from './graph';

/** English names under which historical figures are commonly searched and captioned. */
const KNOWN_AS: Record<string, string> = {
  [ID.charlemagne]: 'Charlemagne',
  [ID.hughCapet]: 'Hugh Capet',
  g_33166: 'Pepin of Italy',
  g_42241: 'Bernard of Italy',
  g_42243: 'Pepin II of Vermandois',
  g_42244: 'Herbert I of Vermandois',
  g_7678: 'Hugh the Great',
  g_7: 'Robert II the Pious',
  g_17: 'Robert I of Burgundy',
  g_29: 'Henry of Burgundy',
  g_40: 'Count Henrique',
  g_42: 'Teresa of León',
  g_30: 'Alfonso VI of León',
  g_16: 'Ferdinand I of León',
};
export const knownAs = (id: string): string | undefined => KNOWN_AS[id];

const PARTICLES = new Set(['de', 'da', 'do', 'das', 'dos', 'e', 'y', 'o', 'a']);

/** Name without titles after a comma, parentheses or ordinals: "D. Dinis, rei de Portugal" → "D. Dinis". */
export const baseName = (name: string): string =>
  name.replace(/\s*\(.*\)\s*/g, '').split(',')[0]!.trim();

/** Compact label for canvas and chips. */
export function shortName(id: string): string {
  const alias = KNOWN_AS[id];
  if (alias) return alias;
  const words = baseName(person(id).name).split(/\s+/);
  const significant = words.filter((w) => !PARTICLES.has(w));
  if (significant.length <= 4 || words.join(' ').length <= 34) return words.join(' ');
  return [...significant.slice(0, 2), ...significant.slice(-2)].join(' ');
}

export function initials(id: string): string {
  const words = shortName(id)
    .split(/\s+/)
    .filter((w) => !PARTICLES.has(w) && w !== 'D.' && /^\p{Lu}/u.test(w));
  const first = words[0]?.[0] ?? '';
  const last = words.length > 1 ? (words.at(-1)?.[0] ?? '') : '';
  return first + last;
}

export const specimenId = (id: string): string => id.toUpperCase();

/** "1109", "1895 – 1972", or an honest statement that no year is recorded. */
export function lifespan(id: string): string {
  const { birthYear, deathYear } = person(id);
  if (birthYear === null) return 'year not recorded';
  return deathYear === null ? `* ${birthYear}` : `${birthYear} – ${deathYear}`;
}
