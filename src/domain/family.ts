import { person, related, siblingsOf } from './graph';
import type { Sex } from './kinship';
import { givenName, sexOf } from './names';
import { isVerified } from './provenance';
import type { Person } from './schema';

export interface Parent {
  person: Person;
  sex: Sex;
}

const opposite = (s: Sex): Sex => (s === 'm' ? 'f' : s === 'f' ? 'm' : undefined);
const sexOrder = (s: Sex): number => (s === 'm' ? 0 : s === 'f' ? 2 : 1);
const bySex = (sex: Sex, m: string, f: string, unknown: string): string => (sex === 'm' ? m : sex === 'f' ? f : unknown);

/** Recorded parents, father first. With one parent's sex on record, the other's follows. */
export function parentsOf(id: string, verifiedOnly = false): Parent[] {
  const list = related(id, 'parent', verifiedOnly);
  return list
    .map((p, i): Parent => {
      const other = list[1 - i];
      return { person: p, sex: sexOf(p.id) ?? (other && opposite(sexOf(other.id))) };
    })
    .sort((a, b) => sexOrder(a.sex) - sexOrder(b.sex));
}

export interface Partner {
  person: Person;
  /** False when only a child in common is on record, with no marriage. */
  married: boolean;
}

export function partnersOf(id: string, verifiedOnly = false): Partner[] {
  const out = related(id, 'spouse').map((p): Partner => ({ person: p, married: true }));
  for (const child of related(id, 'child', verifiedOnly))
    for (const other of related(child.id, 'parent', verifiedOnly))
      if (other.id !== id && !out.some((p) => p.person.id === other.id)) out.push({ person: other, married: false });
  return out;
}

export interface QuickStep {
  id: string;
  /** What the person in the record would call them: "Pai", "Cônjuge". */
  relation: string;
  /** Drawn before the name. */
  mark: '↑' | '⚭' | '+' | '↓' | '↔';
  name: string;
}

/** Everyone one step away, in reading order: parents, partners, children, brothers and sisters. */
export function quickSteps(id: string, verifiedOnly: boolean): QuickStep[] {
  const step = (p: Person, mark: QuickStep['mark'], relation: string): QuickStep => ({
    id: p.id,
    relation,
    mark,
    name: givenName(p.id),
  });
  return [
    ...parentsOf(id, verifiedOnly).map((p) => step(p.person, '↑', bySex(p.sex, 'Pai', 'Mãe', 'Progenitor'))),
    ...partnersOf(id, verifiedOnly).map((p) => step(p.person, p.married ? '⚭' : '+', p.married ? 'Cônjuge' : 'Descendência com')),
    ...related(id, 'child', verifiedOnly).map((p) => step(p, '↓', bySex(sexOf(p.id), 'Filho', 'Filha', 'Filho ou filha'))),
    ...siblingsOf(id, verifiedOnly).map((p) => step(p, '↔', bySex(sexOf(p.id), 'Irmão', 'Irmã', 'Irmão ou irmã'))),
  ].filter((s) => !verifiedOnly || isVerified(person(s.id).verification));
}
