import { parentsOf } from './family';
import { isPresumedLiving, links, people, person, related } from './graph';
import type { Sex } from './kinship';
import { baseName, knownAs, sexOf } from './names';
import { isVerified, TIER_INFO } from './provenance';
import type { Link, LinkTier, Person } from './schema';
import { fold } from './search';

export const GEDCOM_FILENAME = 'arquivo-matalonga-2025.ged';

/** GEDCOM 5.5.1 allows 255 characters a line. The limit here counts UTF-8 bytes and leaves a margin. */
const MAX_LINE_BYTES = 248;

const utf8Length = (ch: string): number => {
  const c = ch.codePointAt(0)!;
  return c < 0x80 ? 1 : c < 0x800 ? 2 : c < 0x10000 ? 3 : 4;
};

/** Splits by bytes, never inside a character and never beside a space, which some readers trim. */
function chunks(text: string, limit: number): string[] {
  const out: string[] = [];
  let part: string[] = [];
  let bytes = 0;
  // An escaped "@@" is one unit.
  for (const ch of text.match(/@@|[^]/gu) ?? []) {
    const size = ch === '@@' ? 2 : utf8Length(ch);
    if (bytes + size > limit) {
      let cut = part.length;
      while (cut > 1 && (part[cut - 1] === ' ' || (part[cut] ?? ch) === ' ')) cut--;
      out.push(part.slice(0, cut).join(''));
      part = part.slice(cut);
      bytes = part.reduce((sum, c) => sum + (c === '@@' ? 2 : utf8Length(c)), 0);
    }
    part.push(ch);
    bytes += size;
  }
  out.push(part.join(''));
  return out;
}

/** One value as GEDCOM lines: CONT for its own line breaks, CONC where a line would be too long. */
export function gedcomLines(level: number, tag: string, value = ''): string[] {
  const room = MAX_LINE_BYTES - `${level + 1} CONC `.length - tag.length;
  return value
    .replace(/@/g, '@@')
    .split(/\r\n?|\n/)
    .flatMap((line, i) =>
      chunks(line.trim(), room).map((part, j) => {
        const head = i === 0 && j === 0 ? `${level} ${tag}` : `${level + 1} ${j === 0 ? 'CONT' : 'CONC'}`;
        return part ? `${head} ${part}` : head;
      }),
    );
}

const MONTHS = 'janeiro|fevereiro|março|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro';
/** Only years leave the archive: "11 de maio de 1971" → "1971". */
const yearsOnly = (text: string): string =>
  text
    .replace(new RegExp(`(?:\\b\\d{1,2}\\.?º? de )?\\b(?:${MONTHS}) de (?=\\d{4})`, 'gi'), '')
    .replace(new RegExp(`\\b\\d{1,2}\\.?º? de (?:${MONTHS})\\b`, 'gi'), '')
    .replace(/\b\d{1,2}[/.-]\d{1,2}[/.-](\d{4})\b/g, '$1')
    .replace(/\b(\d{4})-\d{2}-\d{2}\b/g, '$1');

/** Given names recorded after the first one. Everything from the next word on is the surname. */
const MORE_GIVEN = new Set(
  ('Adelaide Adelina Ana Antónia António Artur Benedita Cândida Cândido Carolina Elvira Filomena Francisca Francisco ' +
    'Isabel Joaquim João Jorge José Judite Leonor Luís Madalena Manuela Maria Quitéria Rita Roberto Rosa').split(' '),
);
const DEVOTIONAL = /^(?:dos Prazeres|das Dores|da Felicidade)(?= )/;
/** Rulers and their kin are known by name and title, not by surname. */
const REGAL_TITLE = /^(?:\d+\.?[ºª] )?(?:rei|rainha|imperador|grão-príncipe|príncipe|duque|conde|condessa|comte|marquês|infanta|princesa|bispo)(?!\p{L})/iu;
const ORDINAL = / [IVX]+(?: |$)/;

/** "Maria Rita /de Magalhães e Bastos de Abreu Coutinho/"; "D. Dinis" for those without a surname. */
function gedcomName({ name, verification }: Person): string {
  const base = baseName(name);
  const title = name.split(',')[1]?.trim() ?? '';
  // Heritage entries are a house and a couple, not one person.
  if (!isVerified(verification) || REGAL_TITLE.test(title) || ORDINAL.test(base) || /^Sant[oa] /.test(base)) return base;
  const words = base.split(' ');
  let given = words[0] === 'D.' ? 2 : 1;
  while (given < words.length - 1 && MORE_GIVEN.has(words[given]!)) given++;
  let rest = words.slice(given).join(' ');
  let first = words.slice(0, given).join(' ');
  const devotional = DEVOTIONAL.exec(rest)?.[0];
  if (devotional) {
    first += ` ${devotional}`;
    rest = rest.slice(devotional.length + 1);
  }
  return rest ? `${first} /${rest}/` : first;
}

const FEMALE_GIVEN = new Set(['Beatrice', 'Beatriz', 'Brites', 'Dulce', 'Inês', 'Isabel', 'Leonor', 'Violante']);
/**
 * GEDCOM 5.5.1 makes every parent a HUSB or a WIFE. Where the record states no sex, the given name picks the
 * slot, so that a mother is not filed as a husband; the SEX line still says U.
 */
function isWife({ id, name }: Person, sex: Sex): boolean {
  const recorded = sex ?? sexOf(id);
  if (recorded) return recorded === 'f';
  const first = name.replace(/^D\. /, '').split(' ')[0]!;
  return first.endsWith('a') || FEMALE_GIVEN.has(first);
}

/** Certain without a recorded year: born, or a parent, long before anyone now living. */
const certainlyDead = (p: Person): boolean =>
  (p.birthYear !== null && p.birthYear < 1905) || related(p.id, 'child').some(certainlyDead);

interface Family {
  xref: string;
  husband: string | null;
  wife: string | null;
  children: string[];
  marriage: Link | null;
  tiers: Set<LinkTier>;
}

/** Couples and parents with their children, rebuilt from the links. One family per distinct set of parents. */
function buildFamilies(among: readonly Person[], kept: readonly Link[], verifiedOnly: boolean): Family[] {
  const included = new Set(among.map((p) => p.id));
  const families = new Map<string, Family>();
  const familyOf = (key: string, spouses: readonly { person: Person; sex?: Sex }[]): Family => {
    const known = families.get(key);
    if (known) return known;
    const mother = spouses.find((s) => isWife(s.person, s.sex))?.person;
    const husband = spouses.find((s) => s.person !== mother)?.person;
    // Neither name settles it: the second takes the other slot, so that no one is left out.
    const wife = mother ?? spouses.find((s) => s.person !== husband)?.person;
    const made: Family = {
      xref: `@F${families.size + 1}@`,
      husband: husband?.id ?? null,
      wife: wife?.id ?? null,
      children: [],
      marriage: null,
      tiers: new Set(),
    };
    families.set(key, made);
    return made;
  };
  const keyOf = (ids: readonly string[]) => [...ids].sort().join('+');

  for (const child of among) {
    const parents = parentsOf(child.id, verifiedOnly).filter((p) => included.has(p.person.id));
    if (!parents.length) continue;
    const family = familyOf(keyOf(parents.map((p) => p.person.id)), parents);
    family.children.push(child.id);
    for (const l of kept) if (l.type === 'parent_child' && l.target === child.id) family.tiers.add(l.verification);
  }
  for (const l of kept) {
    if (l.type !== 'marriage') continue;
    const family = familyOf(keyOf([l.source, l.target]), [{ person: person(l.source) }, { person: person(l.target) }]);
    family.marriage = l;
    family.tiers.add(l.verification);
  }
  // Brothers and sisters whose parents are not on record share a family with no named parents.
  const grouped = new Set([...families.values()].flatMap((f) => f.children));
  const siblingLinks = kept.filter((l) => l.type === 'sibling');
  for (const p of among) {
    if (grouped.has(p.id)) continue;
    const group = new Set([p.id]);
    for (const id of group)
      for (const l of siblingLinks) {
        if (l.source === id) group.add(l.target);
        if (l.target === id) group.add(l.source);
      }
    if (group.size < 2 || [...group].some((id) => grouped.has(id))) continue;
    const family = familyOf(`siblings:${p.id}`, []);
    for (const id of group) {
      family.children.push(id);
      grouped.add(id);
    }
    for (const l of siblingLinks) if (group.has(l.source)) family.tiers.add(l.verification);
  }
  return [...families.values()];
}

export interface GedcomOptions {
  /** Leave out heritage-context entries, their links and contested parentages. */
  verifiedOnly?: boolean;
}

/** The archive as GEDCOM 5.5.1. The same data always gives the same file, and dates are years only. */
export function exportGedcom({ verifiedOnly = false }: GedcomOptions = {}): string {
  const among = people.filter((p) => !verifiedOnly || isVerified(p.verification));
  const included = new Set(among.map((p) => p.id));
  const kept = links.filter(
    (l) => included.has(l.source) && included.has(l.target) && (!verifiedOnly || isVerified(l.verification)),
  );
  const families = buildFamilies(among, kept, verifiedOnly);

  // Geneall numbers make stable pointers; the rest are numbered in the order of the whole archive.
  const others = people.filter((p) => !p.id.startsWith('g_'));
  const xref = (id: string): string => (id.startsWith('g_') ? `@I${id.slice(2)}@` : `@IP${others.indexOf(person(id)) + 1}@`);

  const sexes = new Map<string, Sex>(among.map((p) => [p.id, sexOf(p.id)]));
  for (const p of among) for (const parent of parentsOf(p.id)) if (parent.sex) sexes.set(parent.person.id, parent.sex);

  const sources = new Map<string, { xref: string; titles: Set<string>; people: string[] }>();
  for (const p of among)
    for (const s of p.sources) {
      const entry = sources.get(s.url) ?? { xref: `@S${sources.size + 1}@`, titles: new Set(), people: [] };
      entry.titles.add(yearsOnly(s.label));
      entry.people.push(baseName(p.name));
      sources.set(s.url, entry);
    }

  const out: string[] = [];
  const raw = (line: string) => out.push(line);
  const put = (level: number, tag: string, value?: string) => out.push(...gedcomLines(level, tag, value));

  raw('0 HEAD');
  raw('1 SOUR MATALONGA_ARCHIVE');
  raw('2 VERS 1.0');
  put(2, 'NAME', 'Arquivo Matalonga');
  raw('1 SUBM @SUBM1@');
  raw(`1 FILE ${GEDCOM_FILENAME}`);
  raw('1 GEDC');
  raw('2 VERS 5.5.1');
  raw('2 FORM LINEAGE-LINKED');
  raw('1 CHAR UTF-8');
  raw('1 LANG Portuguese');
  put(
    1,
    'NOTE',
    `${among.length} pessoas. Por privacidade, só se indicam anos. O lugar de cada ficha é o da vida da pessoa, não necessariamente o do nascimento.`,
  );
  raw('0 @SUBM1@ SUBM');
  put(1, 'NAME', 'Arquivo Matalonga');

  for (const p of among) {
    raw(`0 ${xref(p.id)} INDI`);
    put(1, 'NAME', gedcomName(p));
    const alias = knownAs(p.id);
    if (alias && fold(alias) !== fold(baseName(p.name))) {
      put(1, 'NAME', alias);
      raw('2 TYPE aka');
    }
    raw(`1 SEX ${sexes.get(p.id)?.toUpperCase() ?? 'U'}`);
    if (p.birthYear !== null) {
      raw('1 BIRT');
      raw(`2 DATE ${p.birthYear}`);
    }
    if (p.deathYear !== null) {
      raw('1 DEAT');
      raw(`2 DATE ${p.deathYear}`);
    } else if (!isPresumedLiving(p) && certainlyDead(p)) raw('1 DEAT Y');
    if (p.location) {
      raw('1 RESI');
      put(2, 'PLAC', p.location);
    }
    if (p.name.includes(',')) put(1, 'TITL', p.name.slice(p.name.indexOf(',') + 1));
    for (const f of families) if (f.children.includes(p.id)) raw(`1 FAMC ${f.xref}`);
    for (const f of families) if (f.husband === p.id || f.wife === p.id) raw(`1 FAMS ${f.xref}`);
    for (const l of kept) {
      if (l.type !== 'heritage_branch' || (l.source !== p.id && l.target !== p.id)) continue;
      raw(`1 ASSO ${xref(l.source === p.id ? l.target : l.source)}`);
      put(2, 'RELA', 'contexto histórico');
      put(2, 'NOTE', `${yearsOnly(l.label)}. Filiação não provada.`);
    }
    const tier = `Verificação: ${TIER_INFO[p.verification].label}`;
    put(1, 'NOTE', p.role ? `${yearsOnly(p.role)}\n${tier}` : tier);
    for (const s of p.sources) raw(`1 SOUR ${sources.get(s.url)!.xref}`);
  }

  for (const f of families) {
    raw(`0 ${f.xref} FAM`);
    if (f.husband) raw(`1 HUSB ${xref(f.husband)}`);
    if (f.wife) raw(`1 WIFE ${xref(f.wife)}`);
    for (const id of f.children) raw(`1 CHIL ${xref(id)}`);
    if (f.marriage) raw('1 MARR Y');
    const missing = f.husband || f.wife ? '' : 'Irmãos registados sem indicação dos pais.\n';
    put(1, 'NOTE', `${missing}Verificação das ligações: ${[...f.tiers].map((t) => TIER_INFO[t].label).sort().join(', ')}`);
  }

  for (const [url, { xref: id, titles, people: cited }] of sources) {
    raw(`0 ${id} SOUR`);
    put(1, 'TITL', cited.length === 1 ? `${[...titles].join(' · ')}: ${cited[0]}` : [...titles].join(' · '));
    put(1, 'PUBL', url);
  }
  raw('0 TRLR');
  return `${out.join('\n')}\n`;
}
