import auditJson from '../../data/geneall-parentage-audit.json';
import raw from '../../data/verified-genealogy.json';
import type { Link, LinkTier, Person } from './schema';
import { linkTier } from './vocabulary';

// Not parsed here: `domain.test.ts` checks both files against `schema.ts` on every run.
export const people = raw.people as readonly Person[];
export const links = raw.links.map((l) => ({ ...l, verification: linkTier(l.verification as LinkTier | 'verified') })) as readonly Link[];

export const auditDate = auditJson.checkedOn;
/** Parent → child links whose parentage was re-read on the live Geneall record. */
export const recheckedLinks: ReadonlySet<string> = new Set(auditJson.confirmedLinkIds);

export const ID = {
  lourenco: 'g_4140463',
  mariaRita: 'g_371951',
  benedita: 'g_4943085',
  joseMaria: 'p_jose_maria_matalonga',
  joana: 'p_joana_georgi_sousa_lopes',
  luisFrancisco: 'g_32348',
  fernanda: 'g_32345',
  manuelFrancisco: 'p_sousa_lopes_grandfather',
  karin: 'p_karin_pollmann_georgi',
  arnulf: 'g_33152',
  charlesMartel: 'g_33161',
  charlemagne: 'g_33165',
  hughCapet: 'g_5',
  afonsoHenriques: 'g_1',
  afonsoIII: 'g_221',
  dinis: 'g_409',
  albuquerque: 'g_689',
  /** Geneall itself advises caution about the parents of these two. */
  pedroGil: 'g_19337',
  juanaPrades: 'g_19339',
  guilhermeI: 'g_24',
  jaimeII: 'g_411',
  sanchoIV: 'g_396',
  afonsoX: 'g_259',
  urraca: 'g_56',
  fernandoI: 'g_16',
  jaimeI: 'g_216',
  wifredo: 'g_8347',
  rollo: 'g_453',
  leonorAquitania: 'g_103',
  marceloCaetano: 'g_32342',
  barbarossa: 'g_7703',
  fredericoII: 'g_7713',
  alexiosI: 'g_180874',
  alfredGreat: 'g_294329',
  duncanI: 'g_9427',
  elCid: 'g_7950',
  sanchoIII: 'g_9',
  guilhermeIX: 'g_14457',
  fulkV: 'g_8624',
  vladimirGrande: 'g_298691',
  jaroslavSabio: 'g_12145',
  olavoII: 'g_299669',
  haroldoII: 'g_500673',
  henriquePassarinheiro: 'g_12039',
  rogerioII: 'g_9148',
  filipeAugusto: 'g_145',
} as const;

const personIndex = new Map(people.map((p) => [p.id, p]));
export const hasPerson = (id: string): boolean => personIndex.has(id);
export function person(id: string): Person {
  const p = personIndex.get(id);
  if (!p) throw new Error(`Unknown person: ${id}`);
  return p;
}

export type Relation = 'parent' | 'child' | 'spouse' | 'sibling' | 'heritage';
export interface Neighbor {
  id: string;
  relation: Relation;
  link: Link;
}

const adjacency = new Map<string, Neighbor[]>(people.map((p) => [p.id, []]));
for (const link of links) {
  const [fromSource, fromTarget]: [Relation, Relation] =
    link.type === 'parent_child'
      ? ['child', 'parent']
      : link.type === 'marriage'
        ? ['spouse', 'spouse']
        : link.type === 'sibling'
          ? ['sibling', 'sibling']
          : ['heritage', 'heritage'];
  adjacency.get(link.source)?.push({ id: link.target, relation: fromSource, link });
  adjacency.get(link.target)?.push({ id: link.source, relation: fromTarget, link });
}

/** Neighbours of a person; `relation` reads "neighbour is my …". */
export const neighbors = (id: string): readonly Neighbor[] => adjacency.get(id) ?? [];
export const related = (id: string, relation: Relation, verifiedOnly = false): Person[] =>
  neighbors(id)
    .filter((n) => n.relation === relation && !(verifiedOnly && n.link.verification === 'disputed'))
    .map((n) => person(n.id));

/** Siblings from explicit sibling links, followed from one to the next, and from shared recorded parents. */
export function siblingsOf(id: string, verifiedOnly = false): Person[] {
  const out = new Map<string, Person>();
  const queue = [id];
  for (const current of queue)
    for (const p of related(current, 'sibling'))
      if (p.id !== id && !out.has(p.id)) {
        out.set(p.id, p);
        queue.push(p.id);
      }
  for (const parent of related(id, 'parent', verifiedOnly))
    for (const child of related(parent.id, 'child', verifiedOnly)) if (child.id !== id) out.set(child.id, child);
  return [...out.values()];
}

/** No recorded death and recent enough that privacy must assume the person is living. */
export const isPresumedLiving = (p: Person): boolean =>
  p.deathYear === null &&
  p.verification !== 'heritage_context' &&
  (p.birthYear !== null ? p.birthYear >= 1925 : p.generation >= -2);
