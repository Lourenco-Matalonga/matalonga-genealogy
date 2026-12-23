import { ID, neighbors, person } from './graph';

const memo = new Map<string, ReadonlyMap<string, number>>();

/** BFS distance from a person to each recorded ancestor (self = 0), parent links only. */
export function ancestorDepths(id: string, verifiedOnly = false): ReadonlyMap<string, number> {
  const key = verifiedOnly ? `${id}|verified` : id;
  const known = memo.get(key);
  if (known) return known;
  const depth = new Map([[id, 0]]);
  const queue = [id];
  for (let i = 0; i < queue.length; i++) {
    const current = queue[i]!;
    const d = depth.get(current)!;
    for (const n of neighbors(current)) {
      if (n.relation === 'parent' && !depth.has(n.id) && !(verifiedOnly && n.link.verification === 'disputed')) {
        depth.set(n.id, d + 1);
        queue.push(n.id);
      }
    }
  }
  memo.set(key, depth);
  return depth;
}

export const depthsFromLourenco = ancestorDepths(ID.lourenco);
export const depthsFromMariaRita = ancestorDepths(ID.mariaRita);

/**
 * Generations from Lourenço's or Maria Rita's own, whichever pedigree the person belongs to
 * (Lourenço first). The stored value follows the longer line for three shared ancestors.
 */
export const generationsBack = (id: string): number =>
  depthsFromLourenco.get(id) ?? depthsFromMariaRita.get(id) ?? -person(id).generation;

/** "G0" is Lourenço's generation, "G2" his grandparents', "G+1" his daughter's. */
export const generationCode = (id: string): string => {
  const back = generationsBack(id);
  return back < 0 ? `G+${-back}` : `G${back}`;
};

/** 1 → "50%", 3 → "12,5%", 25 → "2^-25". Beyond ten generations a percentage stops being readable. */
export function formatShare(generations: number): string {
  if (generations <= 10) return `${String(Number((100 / 2 ** generations).toPrecision(4))).replace('.', ',')}%`;
  return `2^-${generations}`;
}

export interface AncestralShare {
  descendant: 'Lourenço' | 'Maria Rita';
  generations: number;
  share: number;
  label: string;
}

/** Expected share of a descendant's genealogy attributable to each ancestor: 2^-generations. */
export function ancestralShares(id: string, verifiedOnly = false): AncestralShare[] {
  const out: AncestralShare[] = [];
  for (const [descendant, depths] of [
    ['Lourenço', ancestorDepths(ID.lourenco, verifiedOnly)],
    ['Maria Rita', ancestorDepths(ID.mariaRita, verifiedOnly)],
  ] as const) {
    const g = depths.get(id);
    if (g !== undefined && g > 0)
      out.push({ descendant, generations: g, share: 2 ** -g, label: formatShare(g) });
  }
  return out;
}
