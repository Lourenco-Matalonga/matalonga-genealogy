import { hierarchy } from 'd3-hierarchy';
import { ID, neighbors, people, person } from '../domain/graph';
import type { Point } from './chronos';

/** Radius of a generation ring: 150 per generation to the fifth, 95 beyond. */
export const ringRadius = (d: number): number => (d <= 5 ? 150 * d : 750 + 95 * (d - 5));
/** Inverse of `ringRadius`, for telemetry. */
export const depthAtRadius = (r: number): number => (r <= 750 ? r / 150 : 5 + (r - 750) / 95);

/** Bearings run clockwise from north, in degrees. */
export function polar(r: number, bearing: number): Point {
  const a = ((bearing - 90) * Math.PI) / 180;
  return { x: r * Math.cos(a), y: r * Math.sin(a) };
}

const SPIRAL = 5;
/** Slower twist for Maria Rita's arm, so both arms meet at D. Afonso III. */
const SPIRAL_MARIA_RITA = 4.4;
const FATHER_FIRST = /father/i;

interface Fan {
  root: string;
  from: number;
  to: number;
  depthOfRoot: number;
  /** Generations laid out as a fan; deeper ones follow the spiral. */
  maxDepth: number;
  /** Which edge of the fan the long royal arm leaves from. */
  armLast: boolean;
}

const parentsOf = (id: string): string[] =>
  neighbors(id)
    .filter((n) => n.relation === 'parent')
    .toSorted((a, b) => Number(FATHER_FIRST.test(b.link.label)) - Number(FATHER_FIRST.test(a.link.label)))
    .map((n) => n.id);

const lineHeight = (id: string): number => {
  const p = parentsOf(id);
  return p.length ? 1 + Math.max(...p.map(lineHeight)) : 0;
};

interface Pedigree {
  id: string;
  parents: Pedigree[];
}

/** Evenly spaced leaves, each descendant centred on its parents. */
function layoutFan(fan: Fan, out: Map<string, { r: number; bearing: number }>): void {
  const build = (id: string, d: number): Pedigree => ({
    id,
    parents:
      d >= fan.maxDepth
        ? []
        : parentsOf(id)
            .toSorted((a, b) => (lineHeight(a) - lineHeight(b)) * (fan.armLast ? 1 : -1))
            .map((p) => build(p, d + 1)),
  });
  const root = hierarchy(build(fan.root, fan.depthOfRoot), (d) => d.parents);
  const leaves = root.leaves();
  const bearing = new Map<string, number>();
  leaves.forEach((leaf, i) =>
    bearing.set(leaf.data.id, fan.from + ((fan.to - fan.from) * (i + 0.5)) / leaves.length),
  );
  root.eachAfter((node) => {
    const kids = node.children;
    if (kids)
      bearing.set(
        node.data.id,
        kids.reduce((sum, k) => sum + bearing.get(k.data.id)!, 0) / kids.length,
      );
    out.set(node.data.id, {
      r: ringRadius(node.depth + fan.depthOfRoot),
      bearing: bearing.get(node.data.id)!,
    });
  });
}

function spiral(
  from: string,
  fromDepth: number,
  twist: number,
  out: Map<string, { r: number; bearing: number }>,
): void {
  const start = out.get(from)!.bearing;
  let current = from;
  for (let d = fromDepth + 1; ; d++) {
    const next = parentsOf(current).toSorted((a, b) => lineHeight(b) - lineHeight(a));
    const main = next.find((id) => !out.has(id));
    if (!main) return;
    out.set(main, { r: ringRadius(d), bearing: start + twist * (d - fromDepth) });
    // A second recorded parent (Teresa de Leão) starts a short parallel arm.
    let side = next.find((id) => id !== main && !out.has(id));
    for (let s = d; side; s++) {
      out.set(side, { r: ringRadius(s), bearing: start + twist * (s - fromDepth) - 6 });
      side = parentsOf(side).find((id) => !out.has(id));
    }
    current = main;
  }
}

/** Relatives outside both pedigrees, and the family core, are placed by hand. */
const FIXED: Record<string, [r: number, bearing: number]> = {
  [ID.lourenco]: [0, 0],
  [ID.mariaRita]: [118, 90],
  [ID.benedita]: [115, 180],
  g_366535: [215, 68],
  g_359937: [215, 112],
  g_371459: [215, 132],
  // Joana's siblings, José Maria's sister
  p_catarina_georgi_sousa_lopes: [190, 232],
  p_dinis_georgi_sousa_lopes: [150, 250],
  p_maria_isabel_matalonga: [150, 292],
  // Maternal line
  [ID.joana]: [150, 206],
  p_karin_pollmann_georgi: [300, 190],
  ctx_johannes_pollmann_georgi: [450, 186],
  p_sousa_lopes_grandfather: [300, 216],
  p_manuel_sousa_lopes: [450, 209],
  p_elvira_nogueira_sousa_lopes: [450, 223],
  p_manuel_artur_sousa_lopes: [300, 235],
  // Matalonga y Planas
  [ID.joseMaria]: [150, 324],
  p_sofia_matalonga: [300, 253],
  p_josefa_matalonga: [300, 268],
  p_nuria_matalonga: [300, 283],
  p_pelegrin_matalonga: [300, 298],
  g_32348: [300, 316],
  ctx_terrassa_matalonga: [450, 304],
  // Silva Sanches collaterals
  g_12287: [300, 368],
  [ID.marceloCaetano]: [450, 318],
};

function computeAstrolabe(): Map<string, Point> {
  const polarPositions = new Map<string, { r: number; bearing: number }>();
  for (const [id, [r, bearing]] of Object.entries(FIXED)) polarPositions.set(id, { r, bearing });

  layoutFan(
    { root: ID.fernanda, depthOfRoot: 2, from: 312, to: 374, maxDepth: 6, armLast: true },
    polarPositions,
  );
  layoutFan(
    { root: 'g_34459', depthOfRoot: 1, from: 24, to: 88, maxDepth: 5, armLast: false },
    polarPositions,
  );
  layoutFan(
    { root: 'g_34460', depthOfRoot: 1, from: 88, to: 152, maxDepth: 4, armLast: false },
    polarPositions,
  );
  spiral('g_32378', 6, SPIRAL, polarPositions);
  spiral('g_35819', 5, SPIRAL_MARIA_RITA, polarPositions);

  const minister = polarPositions.get('g_32376')!;
  polarPositions.set('p_julio_liberal_minister', { r: minister.r, bearing: minister.bearing - 8 });

  return new Map(
    people.map((p) => {
      const at = polarPositions.get(p.id);
      if (!at) throw new Error(`No Astrolabe position for ${person(p.id).name}`);
      return [p.id, polar(at.r, at.bearing)];
    }),
  );
}

export const astrolabe: ReadonlyMap<string, Point> = computeAstrolabe();
