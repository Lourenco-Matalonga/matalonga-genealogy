import { ID, neighbors, person } from './graph';
import type { Sex } from './kinship';

/** Portuguese names under which historical figures are commonly known. */
const KNOWN_AS: Record<string, string> = {
  [ID.arnulf]: 'Santo Arnulfo de Metz',
  g_33155: 'Pepino II de Herstal',
  [ID.charlesMartel]: 'Carlos Martel',
  g_33162: 'Pepino III, o Breve',
  [ID.charlemagne]: 'Carlos Magno',
  [ID.hughCapet]: 'Hugo Capeto',
  g_33166: 'Pepino de Itália',
  g_42241: 'Bernardo de Itália',
  g_42243: 'Pepino II de Vermandois',
  g_42244: 'Herberto I de Vermandois',
  g_11621: 'Beatriz de Vermandois',
  g_7678: 'Hugo, o Grande',
  g_7: 'Roberto II, o Piedoso',
  g_17: 'Roberto I de Borgonha',
  g_29: 'Henrique da Borgonha',
  g_40: 'Conde D. Henrique',
  g_42: 'D. Teresa de Leão',
  g_30: 'Afonso VI de Leão',
  [ID.fernandoI]: 'Fernando I de Leão',
  [ID.rollo]: 'Rollo da Normandia',
  g_496: 'Guilherme I Longa-Espada',
  g_4: 'Ricardo I da Normandia',
  g_6: 'Ricardo II da Normandia',
  g_10: 'Roberto I da Normandia',
  [ID.guilhermeI]: 'Guilherme I, o Conquistador',
  g_60: 'Henrique I de Inglaterra',
  g_88: 'Matilde de Inglaterra',
  g_112: 'Henrique II de Inglaterra',
  [ID.leonorAquitania]: 'Leonor da Aquitânia',
  g_144: 'Leonor Plantageneta',
  g_169: 'Urraca de Castela',
  [ID.jaimeII]: 'Jaime II de Aragão',
  g_300: 'Pedro III de Aragão',
  [ID.jaimeI]: 'Jaime I, o Conquistador',
  g_161: 'Pedro II de Aragão',
  g_135: 'Afonso II de Aragão',
  g_66: 'Ramón Berenguer IV',
  g_8411: 'Ramón Berenguer III',
  g_8410: 'Ramón Berenguer II',
  g_8408: 'Ramón Berenguer I',
  g_8405: 'Berenguer Ramón I',
  g_8386: 'Ramón Borrell',
  g_8376: 'Borrell II de Barcelona',
  g_8358: 'Suñer I de Barcelona',
  [ID.wifredo]: 'Wifredo, o Cabeludo',
  [ID.sanchoIV]: 'Sancho IV de Castela',
  [ID.afonsoX]: 'Afonso X, o Sábio',
  g_194: 'Fernando III, o Santo',
  g_159: 'Afonso IX de Leão',
  g_117: 'Fernando II de Leão',
  g_89: 'Afonso VII, o Imperador',
  [ID.urraca]: 'D. Urraca de Leão e Castela',
};
export const knownAs = (id: string): string | undefined => KNOWN_AS[id];

/** Foreign spellings that search accepts. Never shown. */
const SEARCH_ALIASES: Record<string, string> = {
  [ID.arnulf]: 'Saint Arnulf Arnoul',
  [ID.charlesMartel]: 'Charles Martel',
  [ID.wifredo]: 'Guifré el Pilós Wilfred the Hairy',
  [ID.rollo]: 'Rollon Hrolfr',
  [ID.jaimeI]: 'James I of Aragon Jaume I',
  [ID.afonsoX]: 'Alfonso el Sabio',
  [ID.leonorAquitania]: 'Eleanor of Aquitaine Aliénor',
  [ID.charlemagne]: 'Charlemagne Karl der Grosse',
  [ID.hughCapet]: 'Hugh Capet Hugues Capet',
  [ID.guilhermeI]: 'William the Conqueror Guillaume le Conquérant',
  [ID.jaimeII]: 'James II of Aragon Jaume II',
  g_144: 'Eleanor of England',
  g_88: 'Matilda Maud',
};
export const searchNames = (id: string): string =>
  `${person(id).name} ${KNOWN_AS[id] ?? ''} ${SEARCH_ALIASES[id] ?? ''}`;

const PARTICLES = new Set(['de', 'da', 'do', 'das', 'dos', 'e', 'y', 'o', 'a']);

/** Name without titles after a comma, parentheses or ordinals: "D. Dinis, rei de Portugal" → "D. Dinis". */
export const baseName = (name: string): string =>
  name.replace(/\s*\([^)]*\)/g, '').split(',')[0]!.trim();

/** Compact label for canvas and chips. */
export function shortName(id: string): string {
  const alias = KNOWN_AS[id];
  if (alias) return alias;
  const words = baseName(person(id).name).split(/\s+/);
  const significant = words.filter((w) => !PARTICLES.has(w));
  if (significant.length <= 4 || words.join(' ').length <= 34) return words.join(' ');
  return [...significant.slice(0, 2), ...significant.slice(-2)].join(' ');
}

/** Set by hand where the first words alone would mislead. */
const GIVEN: Record<string, string> = { g_32341: 'Cor. Álvaro', [ID.leonorAquitania]: 'Leonor da Aquitânia', g_496: 'Longa-Espada' };
/** First names that open a compound ("José Maria"), and the second names recorded after them. */
const COMPOUND_FIRST = new Set(['Ana', 'António', 'João', 'José', 'Luís', 'Manuel', 'Mara', 'Maria']);
const COMPOUND_SECOND = new Set(
  ('Adelaide Adelina Antónia António Artur Cândido Elvira Filomena Francisco Isabel Joaquim José Judite Leonor ' +
    'Madalena Manuela Maria Quitéria Rita Roberto Rosa').split(' '),
);

/** The shortest name that still tells people apart on the mesh: "José Maria", "D. Dinis", "Guilherme I". */
export function givenName(id: string): string {
  const set = GIVEN[id];
  if (set) return set;
  // "Guilherme I, o Conquistador" → "Guilherme I"; "Jaime II de Aragão" → "Jaime II".
  const alias = KNOWN_AS[id]?.split(/,| d[aeo] /)[0];
  if (alias) return alias;
  const [first = '', second = '', third = ''] = baseName(person(id).name).split(/\s+/);
  const joined = (a: string, b: string) => (b && !PARTICLES.has(b) ? `${a} ${b}` : a);
  if (first === 'D.') return joined(`${first} ${second}`, third);
  if (first === 'Casa') return joined(first, second);
  return COMPOUND_FIRST.has(first) && COMPOUND_SECOND.has(second) ? `${first} ${second}` : first;
}

export function initials(id: string): string {
  const words = shortName(id)
    .split(/\s+/)
    .filter((w) => !PARTICLES.has(w) && w !== 'D.' && /^\p{Lu}/u.test(w));
  const first = words[0]?.[0] ?? '';
  const last = words.length > 1 ? (words[words.length - 1]?.[0] ?? '') : '';
  return first + last;
}

export const specimenId = (id: string): string => id.toUpperCase();

/** "* 1109", "1895 – 1972", or an honest statement that no year is recorded. */
export function lifespan(id: string): string {
  const { birthYear, deathYear } = person(id);
  if (birthYear === null) return 'ano não registado';
  return deathYear === null ? `* ${birthYear}` : `${birthYear} – ${deathYear}`;
}

const MALE = /^(?:nascido|filho|irmão|pai|avô|bisavô|tio|rei|conde|bispo|mordomo)(?!\p{L})/iu;
const FEMALE = /^(?:nascida|filha|irmã|mãe|avó|bisavó|tia|rainha|condessa|infanta|princesa)(?!\p{L})/iu;
/** "Irmão ou irmã de…", "Tio-avô / Tia-avó": the record itself leaves it open. */
const UNDECIDED = / ou irmã|\/\s*(?:irmã|tia)/iu;
const MALE_TITLE = /^(?:rei|imperador|conde|comte|visconde|duque|marquês|bispo|senhor|mestre|alcaide-mor)(?!\p{L})/iu;
const FEMALE_TITLE = /^(?:rainha|condessa|infanta|princesa|senhora)(?!\p{L})/iu;

/**
 * Grammatical gender from the words the record itself uses: a "Pai"/"Mãe" link, a title after the
 * name, or a role or biography that opens "Nascida…", "Filho de…". Given names are never evidence.
 */
export function sexOf(id: string): Sex {
  for (const { relation, link } of neighbors(id)) {
    if (relation !== 'child') continue;
    if (link.label === 'Pai') return 'm';
    if (link.label.startsWith('Mãe')) return 'f';
  }
  const withoutOrdinal = (t: string) => t.trim().replace(/^\d+\.?[ºª]\s*/u, '');
  const { name, role, bio } = person(id);
  const title = withoutOrdinal(name.split(',')[1] ?? '');
  if (MALE_TITLE.test(title)) return 'm';
  if (FEMALE_TITLE.test(title)) return 'f';
  const opening = [role, bio].filter((t) => !UNDECIDED.test(t)).map(withoutOrdinal);
  if (opening.some((t) => MALE.test(t))) return 'm';
  if (opening.some((t) => FEMALE.test(t))) return 'f';
  return undefined;
}
