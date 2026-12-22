import { ancestorDepths } from './generation';
import { ID, neighbors, person, related, siblingsOf } from './graph';
import type { Sex } from './kinship';
import { sexOf } from './names';
import { isVerified } from './provenance';
import type { Person } from './schema';

export interface Parent {
  person: Person;
  sex: Sex;
}

const opposite = (s: Sex): Sex => (s === 'm' ? 'f' : s === 'f' ? 'm' : undefined);
const SEX_ORDER = (s: Sex): number => (s === 'm' ? 0 : s === 'f' ? 2 : 1);

/** Recorded parents, father first. With one parent's sex on record, the other's follows. */
export function parentsOf(id: string): Parent[] {
  const list = related(id, 'parent');
  return list
    .map((p, i): Parent => {
      const other = list[1 - i];
      return { person: p, sex: sexOf(p.id) ?? (other && opposite(sexOf(other.id))) };
    })
    .sort((a, b) => SEX_ORDER(a.sex) - SEX_ORDER(b.sex));
}

export const parentLabel = (sex: Sex): string => (sex === 'm' ? 'Pai' : sex === 'f' ? 'Mãe' : 'Progenitor');

export interface Partner {
  person: Person;
  /** False when only a child in common is on record, with no marriage. */
  married: boolean;
}

export function partnersOf(id: string): Partner[] {
  const spouses = related(id, 'spouse');
  const out: Partner[] = spouses.map((p) => ({ person: p, married: true }));
  for (const child of related(id, 'child'))
    for (const other of related(child.id, 'parent'))
      if (other.id !== id && !out.some((p) => p.person.id === other.id)) out.push({ person: other, married: false });
  return out;
}

/** Longest recorded ascent above a person, in generations. */
export function recordedDepth(id: string): number {
  return Math.max(...ancestorDepths(id).values());
}

/** The parent whose own line goes furthest back. */
export const deepestParent = (id: string): Person | undefined =>
  parentsOf(id)
    .map((p) => p.person)
    .toSorted((a, b) => recordedDepth(b.id) - recordedDepth(a.id))[0];

const direct = ancestorDepths(ID.benedita);

/** Brothers and sisters of the two pedigrees, keyed by the one who is Benedita's ancestor. */
export const collaterals: ReadonlyMap<string, readonly string[]> = new Map(
  [...direct.keys()]
    .map((id) => [id, siblingsOf(id).map((s) => s.id).filter((s) => !direct.has(s))] as const)
    .filter(([, list]) => list.length > 0),
);
export const isCollateral: ReadonlySet<string> = new Set([...collaterals.values()].flat());

export const heritageOf = (id: string, verifiedOnly: boolean): Person[] =>
  verifiedOnly ? [] : neighbors(id).filter((n) => n.relation === 'heritage').map((n) => person(n.id));
export const isShown = (p: Person, verifiedOnly: boolean): boolean => !verifiedOnly || isVerified(p.verification);
