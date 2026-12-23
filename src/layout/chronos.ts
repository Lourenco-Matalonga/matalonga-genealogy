import { isPresumedLiving, people, person, related, siblingsOf } from '../domain/graph';
import type { HouseId, Person } from '../domain/schema';
import { HOUSE_IDS } from '../domain/vocabulary';
import { yearToX } from './eraScale';

export interface Point {
  x: number;
  y: number;
}

const GENERATION_YEARS = 30;
const COLUMN_GAP = 84;
const ROW_GAP = 58;
const LANE_PADDING = 42;
const LANE_ORDER: readonly HouseId[] = [
  'abreu_coutinho',
  'silva_sanches',
  'matalonga',
  'sousa_lopes',
  'pollmann_georgi',
];

/** Recorded birth years, plus placement-only estimates for people without one. */
function computePlacementYears(): Map<string, number> {
  const years = new Map<string, number>();
  for (const p of people) if (p.birthYear !== null) years.set(p.id, p.birthYear);
  const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;

  // Between a dated ancestor and a dated descendant, generations are spaced evenly.
  const nearestDated = (id: string, relation: 'parent' | 'child') => {
    let ring = [id];
    for (let steps = 1; ring.length > 0; steps++) {
      ring = ring.flatMap((q) => related(q, relation).map((r) => r.id));
      const dated = ring.flatMap((q) => person(q).birthYear ?? []);
      if (dated.length) return { steps, year: mean(dated) };
    }
    return null;
  };
  for (const p of people) {
    if (p.birthYear !== null) continue;
    const above = nearestDated(p.id, 'parent');
    const below = nearestDated(p.id, 'child');
    if (above && below)
      years.set(p.id, Math.round(above.year + ((below.year - above.year) * above.steps) / (above.steps + below.steps)));
  }

  for (let pass = 0; pass < people.length && years.size < people.length; pass++) {
    const found = new Map<string, number>();
    for (const p of people) {
      if (years.has(p.id)) continue;
      const from = (list: Person[], delta: number) =>
        list.flatMap((q) => (years.has(q.id) ? [years.get(q.id)! + delta] : []));
      const vertical = [
        ...from(related(p.id, 'child'), -GENERATION_YEARS),
        ...from(related(p.id, 'parent'), GENERATION_YEARS),
      ];
      const lateral = [...from(siblingsOf(p.id), 3), ...from(related(p.id, 'spouse'), 3)];
      const heritage = from(related(p.id, 'heritage'), -GENERATION_YEARS);
      const evidence = vertical.length ? vertical : lateral.length ? lateral : heritage;
      if (evidence.length) found.set(p.id, Math.round(mean(evidence)));
    }
    if (found.size === 0) break;
    for (const [id, y] of found) years.set(id, y);
  }
  return years;
}
const placementYears: ReadonlyMap<string, number> = computePlacementYears();
export const placementYear = (id: string): number => {
  const y = placementYears.get(id);
  if (y === undefined) throw new Error(`No placement year for ${id}`);
  return y;
};

interface Lane {
  house: HouseId;
  top: number;
  height: number;
}

function computeChronos() {
  const positions = new Map<string, Point>();
  const lanes: Lane[] = [];
  let top = 0;
  for (const house of LANE_ORDER) {
    const members = people
      .filter((p) => p.house === house)
      .sort((a, b) => placementYear(a.id) - placementYear(b.id) || (a.id < b.id ? -1 : 1));
    const rowEnds: number[] = [];
    const rowOf = new Map<string, number>();
    for (const p of members) {
      const x = yearToX(placementYear(p.id));
      let row = rowEnds.findIndex((end) => x - end >= COLUMN_GAP);
      if (row < 0) row = rowEnds.length;
      rowEnds[row] = x;
      rowOf.set(p.id, row);
    }
    const height = Math.max(rowEnds.length - 1, 0) * ROW_GAP + LANE_PADDING * 2;
    for (const p of members)
      positions.set(p.id, {
        x: yearToX(placementYear(p.id)),
        y: top + LANE_PADDING + rowOf.get(p.id)! * ROW_GAP,
      });
    lanes.push({ house, top, height });
    top += height;
  }
  return { positions, lanes, height: top };
}

if (LANE_ORDER.length !== HOUSE_IDS.length) throw new Error('Every house needs a lane');
export const chronos = computeChronos();

/** End of the life bar, or null when death is unrecorded or the person may be living. */
export const lifeEndX = (id: string): number | null => {
  const p = person(id);
  return p.deathYear !== null && !isPresumedLiving(p) ? yearToX(p.deathYear) : null;
};
