import { ancestorDepths } from './generation';
import { ID, links, people } from './graph';
import { descentLine } from './pathfinder';

/** Charlemagne → Lourenço and D. Afonso III → Maria Rita, both closing on Benedita. */
export const lourencoLine: readonly string[] = [
  ...descentLine(ID.charlemagne, ID.lourenco),
  ID.benedita,
];
export const mariaRitaLine: readonly string[] = [
  ...descentLine(ID.afonsoIII, ID.mariaRita),
  ID.benedita,
];
export const highwayNodes: ReadonlySet<string> = new Set([...lourencoLine, ...mariaRitaLine]);

const onLine = (line: readonly string[], source: string, target: string): boolean => {
  const i = line.indexOf(source);
  return i >= 0 && line[i + 1] === target;
};
export const highwayLinks: ReadonlySet<string> = new Set(
  links
    .filter(
      (l) =>
        l.type === 'parent_child' &&
        (onLine(lourencoLine, l.source, l.target) || onLine(mariaRitaLine, l.source, l.target)),
    )
    .map((l) => l.id),
);

/** Recorded sovereigns: the founders from whom royal descent is measured. */
const sovereigns = new Set(
  people.filter((p) => /\b(rei|imperador)\b/i.test(p.name)).map((p) => p.id),
);
export const isSovereign = (id: string): boolean => sovereigns.has(id);

/**
 * `recorded`: a chain of parent links in this database reaches a sovereign.
 * `claimed`: the dataset flags royal descent but holds no connecting chain, so no crown is drawn.
 */
export type RoyalStatus = 'none' | 'recorded' | 'claimed';
const statusIndex = new Map(
  people.map((p): [string, RoyalStatus] => {
    const recorded = [...ancestorDepths(p.id).keys()].some(isSovereign);
    return [p.id, recorded ? 'recorded' : p.isRoyal ? 'claimed' : 'none'];
  }),
);
export const royalStatus = (id: string): RoyalStatus => statusIndex.get(id) ?? 'none';
