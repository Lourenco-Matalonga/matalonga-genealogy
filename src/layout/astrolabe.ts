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

type Feeder = readonly [founder: string, child: string, near: number, far?: number];
/** Bearing of the trunk where it crosses a ring. */
type TrunkBearing = (depth: number) => number;

/**
 * A second royal line, beside the trunk from `founder` down to `child`: `near` degrees away at the person next
 * to `child` and `far` from the fifth one on. Anyone already placed is skipped.
 */
function layoutFeeder([founder, child, near, far = near]: Feeder, trunkAt: TrunkBearing, out: Placed): void {
  descentLine(founder, child)
    .reverse()
    .slice(1)
    .filter((id) => !out.has(id))
    .forEach((id, i) => {
      const depth = depthsFromLourenco.get(id)!;
      out.set(id, { r: ringRadius(depth), bearing: trunkAt(depth) + near + (far - near) * Math.min(i / 4, 1) });
    });
}

/**
 * Lourenço's other royal lines, by their distance from the trunk. Anticlockwise, from the trunk out: the Cid,
 * Scotland, Wessex, Normandy, Anjou, Aquitaine, Barcelona, Norman Apulia, Poland and Kiev, Sweden, Hungary,
 * the Hohenstaufen of Sicily, Norman Sicily and the Capetians of Naples, nested in the order in which they join
 * the Crown of Aragon. Clockwise: the Saxon kings, León, Castile, the Hohenstaufen of Swabia with Norway above
 * them, and Byzantium.
 */
const FEEDERS: readonly Feeder[] = [
  [ID.sanchoIII, ID.afonsoHenriques, 4],
  [ID.urraca, 'g_117', 6], // Afonso VII shares a ring with his son Fernando II: Sancha's line is the shorter
  [ID.urraca, ID.albuquerque, 4, 8],
  [ID.rollo, ID.afonsoIII, -8],
  [ID.elCid, 'g_169', -4, -2],
  [ID.alfredGreat, 'g_88', -6],
  [ID.duncanI, 'g_47', -4],
  [ID.fulkV, 'g_112', -10],
  [ID.guilhermeIX, 'g_144', -12],
  [ID.wifredo, 'g_31810', -7, -15],
  ['g_57946', 'g_8411', -17.4],
  [ID.vladimirGrande, 'g_161', -17.5, -20.5],
  [ID.jaroslavSabio, 'g_10258', -23.2],
  ['g_45328', 'g_304739', -26],
  [ID.haroldoII, 'g_300', -18.2, -26.2],
  ['g_7712', ID.jaimeII, -19, -29],
  [ID.rogerioII, ID.fredericoII, -30],
  ['g_54', 'g_8667', -20, -34],
  [ID.alexiosI, ID.afonsoX, 12],
  [ID.barbarossa, 'g_210', 10],
  [ID.olavoII, ID.barbarossa, 10],
  [ID.henriquePassarinheiro, ID.hughCapet, 3],
  ['g_12317', 'g_7677', 6],
];

/** Room along a ring between two of the untitled forebears. */
const SLOT = 104;

/**
 * Bearings for one ring, nearest to those wanted: anticlockwise from `limit`, in order, never closer than
 * `gap`. Neighbours that would overlap are pooled and centred on what they wanted (isotonic regression).
 */
function spread(wanted: readonly number[], gap: number, limit: number): number[] {
  const pools: { sum: number; n: number }[] = [];
  wanted.forEach((bearing, i) => {
    let pool = { sum: bearing + i * gap, n: 1 };
    for (let last = pools[pools.length - 1]; last && last.sum / last.n < pool.sum / pool.n; last = pools[pools.length - 1]) {
      pool = { sum: pool.sum + last.sum, n: pool.n + last.n };
      pools.pop();
    }
    pools.push(pool);
  });
  return pools.flatMap(({ sum, n }) => Array<number>(n).fill(sum / n)).map((v, i) => Math.min(v, limit) - i * gap);
}

/**
 * The farming families of Viseu, Góis, Arganil and the Minho: everyone above generation 6 who is on no royal line. Each
 * ring keeps the order of the one inside it, so no two lines of descent cross, and fills the open sky
 * anticlockwise of the trunk.
 */
function layoutForebears(trunk: readonly string[], trunkAt: TrunkBearing, out: Placed): void {
  const first = depthsFromLourenco.get(trunk[0]!)!;
  let inner = [...depthsFromLourenco]
    .filter(([id, d]) => d === first && out.has(id))
    .map(([id]) => id)
    .sort((a, b) => out.get(b)!.bearing - out.get(a)!.bearing);
  for (let depth = first + 1; inner.length > 0; depth++) {
    const gap = ((SLOT / ringRadius(depth)) * 180) / Math.PI;
    const ring: { id: string; wanted: number }[] = [];
    const own = trunk[depth - first];
    // A brother of the trunk stands next to it.
    if (own) for (const s of related(own, 'sibling')) if (!out.has(s.id)) ring.push({ id: s.id, wanted: trunkAt(depth) });
    for (const child of inner) {
      const parents = parentsOf(child).filter((id) => !out.has(id));
      parents.forEach((id, i) =>
        ring.push({ id, wanted: out.get(child)!.bearing + gap * ((parents.length - 1) / 2 - i) }),
      );
    }
    const bearings = spread(ring.map((p) => p.wanted), gap, trunkAt(depth) - gap);
    ring.forEach(({ id }, i) => out.set(id, { r: ringRadius(depth), bearing: bearings[i]! }));
    inner = [...(own ? [own] : []), ...ring.map((p) => p.id)];
  }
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
  p_catarina_irma_matalonga: [122, 252],
  p_vasco_albuquerque_rosa: [163, 231],
  p_fernao_couto_lopes: [165, 272],
  // Maria Rita's brothers and sister
  g_366535: [215, 68],
  g_359937: [215, 112],
  g_371459: [215, 132],
  // Parents, with their brothers and sisters
  [ID.joana]: [150, 206],
  p_catarina_georgi_sousa_lopes: [225, 224],
  p_sofia_carmona: [302, 230],
  p_margarida_carmona: [226, 203],
  p_dinis_carmona: [300, 216],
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
  p_hilde_pollmann_georgi: [450, 193.2],
  // Nogueira de Sousa Lopes: nine brothers and sisters in two staggered rows
  [ID.manuelFrancisco]: [300, 202],
  p_manuel_artur_sousa_lopes: [376, 252],
  p_manuel_jose_sousa_lopes: [376, 263],
  p_jose_sousa_lopes: [376, 223],
  // The three with children in the archive end the outer row, each with husband or wife and children beyond.
  p_maria_antonia_sousa_lopes: [376, 274],
  p_eva_machado_barbosa: [455, 249.8],
  p_tiago_barbosa_sousa_lopes: [455, 258],
  p_goncalo_barbosa_sousa_lopes: [512, 253.5],
  p_isabel_machado_moreira: [455, 267.4],
  p_frederico_moreira_sousa_lopes: [512, 259.5],
  p_diogo_moreira_sousa_lopes: [568, 265],
  p_rita_moreira_sousa_lopes: [568, 258.5],
  p_alfredo_pinto_coelho: [455, 283.8],
  p_isabel_maria_pinto_coelho: [455, 275.6],
  p_alfredo_manuel_pinto_coelho: [512, 274.5],
  p_jose_gabriel_pinto_coelho: [512, 281.5],
  p_luis_bernardo_pinto_coelho: [568, 271.5],
  p_maria_margarida_pinto_coelho: [568, 278.5],
  p_maria_manuela_sousa_lopes: [376, 237],
  p_maria_jose_sousa_lopes: [300, 244],
  p_maria_elvira_sousa_lopes: [376, 209],
  p_jorge_oliveira_terroso: [376, 197.5],
  p_manuel_terroso: [455, 201.3],
  p_pedro_terroso: [512, 197],
  p_jorge_terroso: [512, 189.8],
  p_mara_adelina_sousa_lopes: [300, 258],
  // Matalonga y Planas
  p_sofia_matalonga: [376, 285],
  p_josefa_matalonga: [455, 292],
  p_jose_luis_matalonga: [300, 278],
  p_nuria_matalonga: [300, 291],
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

  layoutFan({ root: 'p_manuel_sousa_lopes', depth: 3, maxDepth: 6, from: 194, to: 225 }, placed);
  layoutFan({ root: 'p_elvira_nogueira_sousa_lopes', depth: 3, maxDepth: 6, from: 225, to: 256 }, placed);
  layoutFan({ root: ID.fernanda, depth: 2, maxDepth: 6, from: 312, to: 374 }, placed);
  layoutFan({ root: 'g_34459', depth: 1, maxDepth: 6, from: 22, to: 96 }, placed);
  layoutFan({ root: 'g_34460', depth: 1, maxDepth: 5, from: 96, to: 164 }, placed);

  // The trunk: Fernanda's line out to Santo Arnulfo.
  const trunk = descentLine(ID.arnulf, 'g_32378').reverse();
  const start = placed.get('g_32378')!.bearing;
  const trunkAt: TrunkBearing = (depth) => start + TRUNK_TWIST * (depth - 6);
  trunk.forEach((id, i) => placed.set(id, { r: ringRadius(6 + i), bearing: trunkAt(6 + i) }));
  for (const feeder of FEEDERS) layoutFeeder(feeder, trunkAt, placed);
  layoutForebears(trunk, trunkAt, placed);

  // Maria Rita's five arms, anticlockwise to clockwise. Each ends where it rejoins an earlier one.
  const meeting = placed.get(ID.afonsoIII)!.bearing % 360;
  layoutArm('g_255249', 6, meeting + 4, placed); // Maria Judite → Sancho IV
  layoutArm('g_40464', 6, meeting + 5, placed); // João → D. João Afonso de Albuquerque
  layoutArm('g_40469', 6, meeting + 10, placed); // João → Mafra e Ericeira → D. Afonso III
  layoutArm('g_35818', 6, meeting + 16, placed); // João → Sousa Chichorro → D. Afonso III
  // João's and Isabel's lines both reach José Lopes de Calheiros, who takes the ring of the shorter one.
  layoutArm('g_44816', 6, meeting + 14, placed); // João and Isabel → Mafra e Ericeira
  placed.set('g_44880', { r: ringRadius(6), bearing: placed.get('g_44882')!.bearing });

  return new Map(
    people.map((p) => {
      const at = placed.get(p.id);
      if (!at) throw new Error(`No Astrolabe position for ${person(p.id).name}`);
      return [p.id, polar(at.r, at.bearing)];
    }),
  );
}

export const astrolabe: ReadonlyMap<string, Point> = computeAstrolabe();
