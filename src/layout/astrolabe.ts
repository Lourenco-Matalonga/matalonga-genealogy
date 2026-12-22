import { hierarchy } from 'd3-hierarchy';
import { depthsFromLourenco } from '../domain/generation';
import { ID, people, person, related } from '../domain/graph';
import { descentLine } from '../domain/pathfinder';
import type { Point } from './chronos';

/** Width of a generation: widest in the family core, narrower in the fans, narrowest along the arms. */
const CORE = 190;
const FAN = 150;
const ARM = 95;
const CORE_DEPTH = 3;
const FAN_DEPTH = 5;
const CORE_RADIUS = CORE * CORE_DEPTH;
const FAN_RADIUS = CORE_RADIUS + FAN * (FAN_DEPTH - CORE_DEPTH);

/** Radius of a generation ring. */
export const ringRadius = (d: number): number =>
  d <= CORE_DEPTH
    ? CORE * d
    : d <= FAN_DEPTH
      ? CORE_RADIUS + FAN * (d - CORE_DEPTH)
      : FAN_RADIUS + ARM * (d - FAN_DEPTH);
/** The furthest recorded generation. */
export const LAST_RING = Math.max(...depthsFromLourenco.values());
/** Inverse of `ringRadius`, for telemetry. */
export const depthAtRadius = (r: number): number =>
  r <= CORE_RADIUS
    ? r / CORE
    : r <= FAN_RADIUS
      ? CORE_DEPTH + (r - CORE_RADIUS) / FAN
      : FAN_DEPTH + (r - FAN_RADIUS) / ARM;

/** Bearings run clockwise from north, in degrees. */
export function polar(r: number, bearing: number): Point {
  const a = ((bearing - 90) * Math.PI) / 180;
  return { x: r * Math.cos(a), y: r * Math.sin(a) };
}

interface Polar {
  r: number;
  bearing: number;
}
type Placed = Map<string, Polar>;

const parentsOf = (id: string): string[] => related(id, 'parent').map((p) => p.id);

/** Degrees the trunk to Santo Arnulfo turns per generation. */
const TRUNK_TWIST = 5;

/**
 * People laid out before (anticlockwise of) their co-parent. This order lines Maria Rita's five
 * arms up with the places where they rejoin the royal trunk, so they cross as little as possible.
 */
const ANTICLOCKWISE = new Set([
  'g_32340', // Arminda, so that Coronel Álvaro's arm leaves from the clockwise edge
  'g_32382',
  'g_32383',
  'g_32381',
  'g_32379',
  'g_21605', // Maria Judite
  'g_35177',
  'g_139720',
  'g_34457',
  'g_34710',
  'g_40464',
  'g_35282', // Isabel
  'g_44886',
  'g_44884',
]);
/** Within Álvaro's own parents the long arm must come last. */
const CLOCKWISE = new Set(['g_32382', 'g_32378', 'g_32380']);
const sideRank = (id: string): number => (CLOCKWISE.has(id) ? 1 : ANTICLOCKWISE.has(id) ? -1 : 0);

interface Fan {
  root: string;
  depth: number;
  /** Generations laid out as a fan; deeper ones follow an arm. */
  maxDepth: number;
  from: number;
  to: number;
}

interface Pedigree {
  id: string;
  parents: Pedigree[];
}

/** Evenly spaced leaves, each descendant centred on its parents. */
function layoutFan(fan: Fan, out: Placed): void {
  const build = (id: string, d: number): Pedigree => ({
    id,
    parents:
      d >= fan.maxDepth
        ? []
        : parentsOf(id)
            .sort((a, b) => sideRank(a) - sideRank(b))
            .map((p) => build(p, d + 1)),
  });
  const root = hierarchy(build(fan.root, fan.depth), (d) => d.parents);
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
    out.set(node.data.id, { r: ringRadius(node.depth + fan.depth), bearing: bearing.get(node.data.id)! });
  });
}

/** Ancestors above `from` that have no place yet, nearest first. Stops where the arm rejoins another. */
function unplacedLine(from: string, out: Placed): string[] {
  const line: string[] = [];
  for (let current = from; ; ) {
    const next = parentsOf(current).find((id) => !out.has(id));
    if (!next) return line;
    line.push(next);
    current = next;
  }
}

/** A royal arm: one ring per generation, sweeping evenly from its fan to `endBearing`. */
function layoutArm(from: string, fromDepth: number, endBearing: number, out: Placed): void {
  const start = out.get(from)!.bearing;
  const line = unplacedLine(from, out);
  line.forEach((id, i) =>
    out.set(id, {
      r: ringRadius(fromDepth + i + 1),
      bearing: start + ((endBearing - start) * (i + 1)) / line.length,
    }),
  );
}

/** A second royal line joining the trunk at `child`. It runs beside the trunk, `near` degrees away at first and `far` from its fifth person on. */
function layoutFeeder(child: string, childDepth: number, near: number, far: number, out: Placed): void {
  const start = out.get(child)!.bearing;
  unplacedLine(child, out).forEach((id, i) =>
    out.set(id, {
      r: ringRadius(childDepth + i + 1),
      bearing: start + TRUNK_TWIST * (i + 1) + near + (far - near) * Math.min(i / 4, 1),
    }),
  );
}

/**
 * The family core and the relatives outside both pedigrees are placed by hand. Direct ancestors
 * stay on the ring of their generation; brothers and sisters use the space between rings.
 * Radii are written for rings 150 apart and scaled to the core's.
 */
const FIXED_SCALE = CORE / 150;
const FIXED: Record<string, [r: number, bearing: number]> = {
  [ID.lourenco]: [0, 0],
  [ID.mariaRita]: [118, 90],
  [ID.benedita]: [115, 180],
  // Lourenço's sisters, either side of his name
  p_benedita_irma_matalonga: [126, 298],
  p_catarina_irma_matalonga: [126, 234],
  // Maria Rita's brothers and sister
  g_366535: [215, 68],
  g_359937: [215, 112],
  g_371459: [215, 132],
  // Parents, with their brothers and sisters
  [ID.joana]: [150, 206],
  p_catarina_georgi_sousa_lopes: [225, 224],
  p_ana_georgi_sousa_lopes: [225, 243],
  p_dinis_georgi_sousa_lopes: [225, 261],
  [ID.joseMaria]: [150, 324],
  p_maria_isabel_matalonga: [225, 304],
  p_alvaro_sanches_matalonga: [225, 284],
  // Pollmann Georgi
  p_werner_pollmann_georgi: [300, 174],
  p_klaus_pollmann_georgi: [376, 181],
  [ID.karin]: [300, 188],
  p_johannes_konrad_georgi: [450, 178],
  p_hilde_pollmann_georgi: [450, 194],
  // Nogueira de Sousa Lopes: nine brothers and sisters in two staggered rows
  [ID.manuelFrancisco]: [300, 202],
  p_manuel_artur_sousa_lopes: [376, 209],
  p_manuel_jose_sousa_lopes: [300, 216],
  p_jose_sousa_lopes: [376, 223],
  p_maria_antonia_sousa_lopes: [300, 230],
  p_maria_manuela_sousa_lopes: [376, 237],
  p_maria_jose_sousa_lopes: [300, 244],
  p_maria_elvira_sousa_lopes: [376, 251],
  p_mara_adelina_sousa_lopes: [300, 258],
  p_manuel_sousa_lopes: [450, 214],
  p_elvira_nogueira_sousa_lopes: [450, 230],
  // Matalonga y Planas
  p_sofia_matalonga: [376, 279],
  p_josefa_matalonga: [300, 274],
  p_nuria_matalonga: [300, 290],
  p_pelegrin_matalonga: [376, 295],
  [ID.luisFrancisco]: [300, 312],
  ctx_terrassa_matalonga: [470, 304],
  // Silva Sanches
  g_12287: [300, 368],
  [ID.marceloCaetano]: [450, 318],
};

function computeAstrolabe(): Map<string, Point> {
  const placed: Placed = new Map();
  for (const [id, [r, bearing]] of Object.entries(FIXED)) placed.set(id, { r: r * FIXED_SCALE, bearing });

  layoutFan({ root: ID.fernanda, depth: 2, maxDepth: 6, from: 312, to: 374 }, placed);
  layoutFan({ root: 'g_34459', depth: 1, maxDepth: 6, from: 22, to: 96 }, placed);
  layoutFan({ root: 'g_34460', depth: 1, maxDepth: 5, from: 96, to: 164 }, placed);

  // The trunk: Fernanda's line out to Santo Arnulfo.
  const trunk = descentLine(ID.arnulf, 'g_32378').reverse();
  const start = placed.get('g_32378')!.bearing;
  trunk.forEach((id, i) => placed.set(id, { r: ringRadius(6 + i), bearing: start + TRUNK_TWIST * i }));
  const depthOnTrunk = (id: string) => 6 + trunk.indexOf(id);
  // Eleanor of Aquitaine first, between the two lines that pass her, so that England's runs through Henry II.
  const england = depthOnTrunk(ID.afonsoIII) + 3;
  placed.set(ID.leonorAquitania, { r: ringRadius(england), bearing: start + TRUNK_TWIST * (england - 6) - 9.5 });
  for (const [child, near, far] of [
    [ID.afonsoHenriques, 4, 4], // Ferdinand I of León
    [ID.albuquerque, 4, 8], // Castile, round to D. Urraca beside her father Afonso VI
    [ID.afonsoIII, -6, -6], // William the Conqueror and the dukes of Normandy, to Rollo
    ['g_31810', -7, -13], // The counts of Prades, Aragon and Barcelona, to Wifredo
  ] as const)
    layoutFeeder(child, depthOnTrunk(child), near, far, placed);

  // Maria Rita's five arms, anticlockwise to clockwise. Each ends where it rejoins an earlier one.
  const meeting = placed.get(ID.afonsoIII)!.bearing % 360;
  layoutArm('g_255249', 6, meeting + 4, placed); // Maria Judite → Sancho IV
  layoutArm('g_40464', 6, meeting + 5, placed); // João → D. João Afonso de Albuquerque
  layoutArm('g_40469', 6, meeting + 10, placed); // João → Mafra e Ericeira → D. Afonso III
  layoutArm('g_35818', 6, meeting + 16, placed); // João → Sousa Chichorro → D. Afonso III
  // João's and Isabel's lines both reach José Lopes de Calheiros, who takes the ring of the shorter one.
  layoutArm('g_44816', 6, meeting + 14, placed); // João and Isabel → Mafra e Ericeira
  placed.set('g_44880', { r: ringRadius(6), bearing: placed.get('g_44882')!.bearing });

  const sister = placed.get('g_32376')!;
  placed.set('p_julio_liberal_minister', { r: sister.r, bearing: sister.bearing - 8 });

  return new Map(
    people.map((p) => {
      const at = placed.get(p.id);
      if (!at) throw new Error(`No Astrolabe position for ${person(p.id).name}`);
      return [p.id, polar(at.r, at.bearing)];
    }),
  );
}

export const astrolabe: ReadonlyMap<string, Point> = computeAstrolabe();
