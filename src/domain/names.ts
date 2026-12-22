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
  [ID.barbarossa]: 'Frederico I Barbarossa',
  g_7712: 'Henrique VI do Sacro Império',
  [ID.fredericoII]: 'Frederico II do Sacro Império',
  g_8581: 'Manfredo da Sicília',
  g_8582: 'Constança da Sicília',
  g_7704: 'Filipe da Suábia',
  g_210: 'Beatriz da Suábia',
  g_11756: 'Irene Angelina',
  g_224169: 'Isaac II Ângelo',
  [ID.alexiosI]: 'Aleixo I Comneno',
  g_47: 'Matilde da Escócia',
  g_9421: 'Santa Margarida da Escócia',
  g_9422: 'Malcolm III da Escócia',
  [ID.duncanI]: 'Duncan I da Escócia',
  g_9420: 'Eduardo, o Exilado',
  g_9419: 'Edmundo II, Braço de Ferro',
  g_7683: 'Etelredo II, o Despreparado',
  g_175751: 'Edgar, o Pacífico',
  g_204354: 'Edmundo I de Inglaterra',
  g_283369: 'Eduardo, o Velho',
  [ID.alfredGreat]: 'Alfredo, o Grande',
  g_139: 'Afonso VIII de Castela',
  g_204: 'Branca de Navarra',
  g_7695: 'Garcia IV de Navarra',
  [ID.elCid]: 'El Cid',
  [ID.sanchoIII]: 'Sancho III, o Grande',
  g_64380: 'Guilherme X da Aquitânia',
  [ID.guilhermeIX]: 'Guilherme IX, o Trovador',
  g_97: 'Godofredo V Plantageneta',
  [ID.fulkV]: 'Fulco V de Anjou',
  g_493: 'Branca de Anjou',
  g_384: 'Carlos II de Nápoles',
  g_274: 'Carlos I de Anjou',
  g_171: 'Luís VIII de França',
  [ID.filipeAugusto]: 'Filipe II Augusto',
  g_98: 'Luís VII de França',
  g_54: 'Luís VI de França',
  g_7705: 'Iolanda da Hungria',
  g_7709: 'André II da Hungria',
  g_7706: 'Bela III da Hungria',
  g_10217: 'Mstislav I de Kiev',
  [ID.haroldoII]: 'Haroldo II Godwinson',
  g_12317: 'Santa Matilde',
  [ID.henriquePassarinheiro]: 'Henrique I, o Passarinheiro',
  g_305: 'Constança I da Sicília',
  [ID.rogerioII]: 'Rogério II da Sicília',
  g_57946: 'Roberto Guiscardo',
  g_137: 'Sancha de Castela',
  g_10258: 'Ladislau II da Polónia',
  g_187393: 'Boleslau III da Polónia',
  g_187389: 'Ladislau I Herman',
  g_184346: 'Dobronega de Kiev',
  [ID.vladimirGrande]: 'Vladimir I, o Grande',
  g_298791: 'Swiatopelk II de Kiev',
  g_304739: 'Iziaslav I de Kiev',
  [ID.jaroslavSabio]: 'Jaroslav I, o Sábio',
  g_14692: 'Magno da Saxónia',
  [ID.olavoII]: 'Olavo II da Noruega',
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
  [ID.barbarossa]: 'Barba Ruiva Frederick Friedrich Rotbart Frédéric Barberousse Hohenstaufen',
  g_7712: 'Henry VI Heinrich VI Henri VI Hohenstaufen',
  [ID.fredericoII]: 'Frederick II Friedrich II Frédéric II Stupor Mundi',
  g_8581: 'Manfred of Sicily Manfred von Sizilien Manfredi',
  g_8582: 'Constance of Sicily Konstanze Costanza Hohenstaufen',
  g_7704: 'Philip of Swabia Philipp von Schwaben Philippe de Souabe',
  g_210: 'Elisabeth Beatrice of Swabia Beatrix von Schwaben Beatriz de Suabia',
  g_11756: 'Irene Angelos Eirene Irène Ange',
  g_224169: 'Isaakios II Angelos Isaac II Angelus Isaak II Bizâncio',
  g_306163: 'Andronikos Doukas Angelos',
  g_180873: 'Theodora Komnene Theodora Komnena Théodora Comnène',
  [ID.alexiosI]: 'Alexios I Komnenos Alexius Comnenus Alexis Comnène Aleixo de Bizâncio',
  g_47: 'Matilda of Scotland Edith Mathilde d’Écosse',
  g_9421: 'Saint Margaret of Scotland Margarete von Schottland Marguerite d’Écosse',
  g_9422: 'Malcolm Canmore of Scotland',
  [ID.duncanI]: 'Duncan of Scotland Macbeth',
  g_9420: 'Edward the Exile Aetheling Eduard Édouard',
  g_9419: 'Edmund Ironside Eisenseite',
  g_7683: 'Ethelred Aethelred Æthelred the Unready',
  g_175751: 'Edgar the Peaceful Edgar der Friedfertige',
  g_204354: 'Edmund the Elder of Wessex',
  g_283369: 'Edward the Elder Eduard der Ältere Édouard l’Ancien',
  [ID.alfredGreat]: 'Alfred the Great Alfred der Große Grosse Alfred le Grand Ælfred',
  g_139: 'Alfonso VIII of Castile Las Navas',
  g_204: 'Blanca Blanche of Navarre',
  g_7695: 'García Ramírez the Restorer of Navarre',
  g_79: 'Elvira Cristina Rodrigues de Bivar',
  [ID.elCid]: 'Cid Campeador Rodrigo Diaz de Bivar Le Cid Der Cid',
  [ID.sanchoIII]: 'Sancho Garcés el Mayor the Great of Navarre Sanche',
  g_64380: 'William X of Aquitaine Guillaume X Wilhelm X',
  [ID.guilhermeIX]: 'William IX the Troubadour Guillaume IX le Troubadour Wilhelm IX Aquitaine',
  g_97: 'Geoffrey Plantagenet of Anjou Geoffroy Gottfried',
  [ID.fulkV]: 'Fulk V of Anjou King of Jerusalem Foulques Fulko',
  g_493: 'Blanche of Anjou Naples Blanca de Nápoles Bianca Blanca d’Anjou',
  g_384: 'Charles II of Naples the Lame Charles le Boiteux Carlo lo Zoppo Karl von Neapel',
  g_274: 'Charles of Anjou Charles d’Anjou Carlo d’Angiò Karl von Anjou',
  g_171: 'Louis VIII the Lion of France Louis le Lion Ludwig VIII',
  [ID.filipeAugusto]: 'Philip II Augustus Philip Augustus Philippe Auguste Philipp August',
  g_98: 'Louis VII the Young of France Louis le Jeune Ludwig VII',
  g_54: 'Louis VI the Fat of France Louis le Gros Ludwig VI',
  g_7705: 'Violant Violante Yolanda Yolande of Hungary Jolán Hongrie',
  g_7709: 'Andrew II of Hungary András Andreas André de Hongrie',
  g_7706: 'Bela III Béla of Hungary Ungarn Hongrie',
  g_12190: 'Euphrosyne of Kiev Evfrosinija Mstislavna Kievskaja Eufrozina Kyiv',
  g_10217: 'Mstislav the Great of Kiev Kyiv',
  g_281700: 'Gytha of Wessex Gyda Gita Godwinson',
  [ID.haroldoII]: 'Harold II Godwinson Harold Godwinson King Hastings Harald',
  g_7677: 'Hedwig of Saxony Hedwig von Sachsen Hedwige de Saxe Hadwig Avoia',
  g_12317: 'Saint Matilda of Ringelheim Mathilde Mechthild die Heilige',
  [ID.henriquePassarinheiro]: 'Henry the Fowler Henry I Heinrich der Vogler Henri l’Oiseleur Germany',
  g_305: 'Constance of Sicily Costanza d’Altavilla Konstanze von Sizilien Hauteville',
  [ID.rogerioII]: 'Roger II of Sicily Ruggero II Roger de Hauteville Altavilla',
  g_8490: 'Mahalda di Puglia Matilda Maud of Apulia Mahaut',
  g_57946: 'Robert Guiscard Roberto il Guiscardo Altavilla',
  g_137: 'Sancha of Castile Sancha de Castilla Sigena',
  g_7692: 'Richeza Richza Ryksa of Poland Rica',
  g_10258: 'Wladyslaw Władysław II the Exile Wygnaniec Vladislaus Ladislaus',
  g_187393: 'Boleslaw Bolesław III Wrymouth Krzywousty Boleslaus Boleslas Schiefmund',
  g_187389: 'Wladyslaw Władysław Herman Vladislaus Ladislaus',
  g_184346: 'Dobroniega Maria Vladimirovna Kievskaja Kyiv',
  [ID.vladimirGrande]: 'Vladimir the Great Volodymyr Saint Vladimir São Vladimir Wladimir Valdemar Kyiv',
  g_187394: 'Zbyslava Zbysława of Kiev Kyiv',
  g_298791: 'Sviatopolk Svyatopolk Esviatopolco II Kyiv',
  g_304739: 'Izyaslav Iziaslav Isjaslaw Kyiv',
  [ID.jaroslavSabio]: 'Yaroslav the Wise Iaroslav Jaroslaw der Weise le Sage Kyiv',
  g_45328: 'Ingegerd Olofsdotter of Sweden Ingigerd Irina Anna Schweden',
  g_46168: 'Judith of Bavaria Judith von Bayern Welf',
  g_231472: 'Wulfhilde of Saxony Wulfhild Billung Sachsen Saxe',
  g_14692: 'Magnus of Saxony Magnus Billung Sachsen Saxe',
  g_291272: 'Wulfhild Ulvhild of Norway Olavsdatter Norwegen',
  [ID.olavoII]: 'Olaf II Haraldsson Saint Olaf Olav den Hellige Olave Norway Norwegen',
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
const GIVEN: Record<string, string> = { g_32341: 'Cor. Álvaro', [ID.leonorAquitania]: 'Leonor da Aquitânia', [ID.barbarossa]: 'Barbarossa', g_97: 'Godofredo V', g_496: 'Longa-Espada' };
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

/** "* 1109", "1895 – 1972", "† 1204", or an honest statement that no year is recorded. */
export function lifespan(id: string): string {
  const { birthYear, deathYear } = person(id);
  if (birthYear === null) return deathYear === null ? 'ano não registado' : `† ${deathYear}`;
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
