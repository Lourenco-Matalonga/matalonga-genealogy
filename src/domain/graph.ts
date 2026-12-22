import auditJson from '../../data/geneall-parentage-audit.json';
import raw from '../../data/verified-genealogy.json';
import { auditSchema, datasetSchema, type Link, type Person } from './schema';

const dataset = datasetSchema.parse(raw);
export const people: readonly Person[] = dataset.people;
export const links: readonly Link[] = dataset.links;

const audit = auditSchema.parse(auditJson);
export const auditDate = audit.checkedOn;
/** Parent → child links whose parentage was re-read on the live Geneall record. */
export const recheckedLinks: ReadonlySet<string> = new Set(audit.confirmedLinkIds);

export const ID = {
  lourenco: 'g_4140463',
  mariaRita: 'g_371951',
  benedita: 'g_4943085',
  joseMaria: 'p_jose_maria_matalonga',
  joana: 'p_joana_georgi_sousa_lopes',
  fernanda: 'g_32345',
  charlemagne: 'g_33165',
  hughCapet: 'g_5',
  afonsoHenriques: 'g_1',
  afonsoIII: 'g_221',
  dinis: 'g_409',
  martimChichorro: 'g_373',
  marceloCaetano: 'g_32342',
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
export const related = (id: string, relation: Relation): Person[] =>
  neighbors(id)
    .filter((n) => n.relation === relation)
    .map((n) => person(n.id));

/** Siblings from explicit sibling links and from shared recorded parents. */
export function siblingsOf(id: string): Person[] {
  const out = new Map(related(id, 'sibling').map((p) => [p.id, p]));
  for (const parent of related(id, 'parent'))
    for (const child of related(parent.id, 'child')) if (child.id !== id) out.set(child.id, child);
  return [...out.values()];
}

/** No recorded death and recent enough that privacy must assume the person is living. */
export const isPresumedLiving = (p: Person): boolean =>
  p.deathYear === null &&
  p.verification !== 'heritage_context' &&
  (p.birthYear !== null ? p.birthYear >= 1925 : p.generation >= -2);
