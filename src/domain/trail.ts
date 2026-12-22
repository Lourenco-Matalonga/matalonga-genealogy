import { ID, neighbors } from './graph';
import { closestBond } from './pathfinder';

const START: readonly string[] = [ID.lourenco];

const adjacent = (a: string, b: string): boolean => neighbors(a).some((n) => n.id === b);

/**
 * The breadcrumb after moving to `id`. Someone already on it cuts it short, a relative of the last
 * person extends it, and anyone else restarts it as the shortest way from Lourenço.
 */
export function nextTrail(trail: readonly string[], id: string): string[] {
  const seen = trail.indexOf(id);
  if (seen >= 0) return trail.slice(0, seen + 1);
  const last = trail.at(-1);
  if (last !== undefined && adjacent(last, id)) return [...trail, id];
  return closestBond(ID.lourenco, id)?.steps.map((s) => s.id) ?? [...START];
}
