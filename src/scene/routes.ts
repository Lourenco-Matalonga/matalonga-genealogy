import { ID, links, person, related } from '../domain/graph';
import { highwayNodes, isSovereign } from '../domain/royal';
import type { Link } from '../domain/schema';
import { astrolabe, polar, ringRadius } from '../layout/astrolabe';
import type { Point } from '../layout/chronos';
import { descentCurve, mix, pointOn, splitCurve, type Curve } from './geometry';

/**
 * How a parent → child line runs. One curve, or two where brothers and sisters share the way: a stem from the
 * parent to the couple's junction, and a branch from there to the child.
 */
export type Route = readonly [Curve] | readonly [stem: Curve, branch: Curve];

/** World radius of a person's disc. */
export function nodeRadius(id: string): number {
  if (id === ID.lourenco) return 30;
  if (id === ID.benedita) return 27;
  if (id === ID.mariaRita) return 26;
  if (isSovereign(id)) return 21;
  return highwayNodes.has(id) ? 17 : 14;
}

const at = (id: string): Point => astrolabe.get(id)!;
const distance = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.y - b.y);
const mean = (points: readonly Point[]): Point => ({
  x: points.reduce((sum, p) => sum + p.x, 0) / points.length,
  y: points.reduce((sum, p) => sum + p.y, 0) / points.length,
});

interface Shared {
  stem: readonly string[];
  branch: readonly string[];
}

// ── Couples ─────────────────────────────────────────────────────────────

/** Bends tried for a branch, straightest first, as a share of its length. */
const BENDS = [0, 0.08, -0.08, 0.16, -0.16, 0.24, -0.24, 0.32, -0.32];
/** Air wanted between a branch and the rim of anyone it passes. */
const BRANCH_AIR = 12;
/** How far a junction hangs from the middle of the marriage, clear of its rings. */
const DROP = 24;
/** Air wanted around a junction itself. */
const JUNCTION_AIR = 20;

const airAround = (q: Point): number => Math.min(...[...astrolabe].map(([id, p]) => distance(p, q) - nodeRadius(id)));

/** Between the two parents, hung towards their children, and further down where someone stands in the way. */
function junctionOf(middle: Point, below: Point): { at: Point; slack: Point } {
  const reach = distance(middle, below);
  // Children on both sides: the lines part from the middle itself.
  if (reach < DROP) return { at: middle, slack: middle };
  const hang = (d: number): Point => mix(middle, below, d / reach);
  let drop = DROP;
  while (airAround(hang(drop)) < JUNCTION_AIR && drop < reach) drop += 4;
  return { at: hang(drop), slack: hang(drop - DROP) };
}

/** From the junction to a child, bending just enough to clear everyone on the way. */
function branchTo(childId: string, junction: Point): Curve {
  const child = at(childId);
  const length = distance(junction, child);
  const across = { x: (junction.y - child.y) / length, y: (child.x - junction.x) / length };
  const others = [...astrolabe]
    .filter(([id, p]) => id !== childId && distance(p, junction) < length * 1.5 + 60)
    .map(([id, p]) => ({ p, r: nodeRadius(id) }));
  let best: { curve: Curve; air: number } | null = null;
  for (const bend of BENDS) {
    const lift = (t: number): Point => {
      const p = mix(junction, child, t);
      return { x: p.x + across.x * bend * length, y: p.y + across.y * bend * length };
    };
    const curve: Curve = { p0: junction, c1: lift(1 / 3), c2: lift(2 / 3), p1: child };
    let air = Infinity;
    for (let i = 1; i <= 16; i++) {
      const q = pointOn(curve, i / 16);
      for (const { p, r } of others) air = Math.min(air, distance(p, q) - r);
    }
    if (!best || air > best.air) best = { curve, air };
    if (air >= BRANCH_AIR) break;
  }
  return best!.curve;
}

/**
 * Couples with two or more recorded children: both parents' lines meet between the two and run on together.
 * Drawn from each parent to each child, they would cross once for every pair of brothers and sisters.
 */
function junctionRoutes(): { routes: Map<string, Route>; shared: Map<string, Shared> } {
  const families = new Map<string, { parents: readonly [string, string]; children: string[] }>();
  for (const { type, target } of links) {
    if (type !== 'parent_child') continue;
    const [a, b, ...more] = related(target, 'parent').map((p) => p.id).sort();
    if (!a || !b || more.length) continue;
    const family = families.get(`${a}+${b}`) ?? { parents: [a, b], children: [] };
    if (!family.children.includes(target)) family.children.push(target);
    families.set(`${a}+${b}`, family);
  }
  const routes = new Map<string, Route>();
  const shared = new Map<string, Shared>();
  for (const { parents, children } of families.values()) {
    if (children.length < 2) continue;
    const { at: junction, slack } = junctionOf(mix(at(parents[0]), at(parents[1]), 0.5), mean(children.map(at)));
    const branches = new Map(children.map((id) => [id, branchTo(id, junction)]));
    const lines = links.filter((l) => l.type === 'parent_child' && branches.has(l.target));
    for (const link of lines) {
      const branch = branches.get(link.target)!;
      const from = at(link.source);
      const others = lines.filter((l) => l !== link);
      shared.set(link.id, {
        stem: others.filter((l) => l.source === link.source).map((l) => l.id),
        branch: others.filter((l) => l.target === link.target).map((l) => l.id),
      });
      routes.set(link.id, [{ p0: from, c1: mix(from, junction, 0.5), c2: slack, p1: junction }, branch]);
    }
  }
  return { routes, shared };
}

// ── Outer arcs ──────────────────────────────────────────────────────────

/**
 * Two royal marriages join lines on opposite sides of the trunk. Straight across, they would run through the
 * whole ring of kings between them, so they go round outside it: control points as [ring, bearing].
 */
const OUTER_ARCS: readonly {
  parent: string;
  child: string;
  via: readonly [readonly [number, number], readonly [number, number]];
}[] = [
  { parent: ID.barbarossa, child: 'g_7712', via: [[29.9, 131], [40.5, 110.5]] }, // Hohenstaufen: Henrique VI
  { parent: 'g_89', child: 'g_137', via: [[27.3, 116.9], [28.8, 91.4]] }, // Afonso VII → Sancha, queen of Aragon
];

function arcRoutes(): Map<string, Route> {
  return new Map(
    OUTER_ARCS.map(({ parent, child, via: [a, b] }): [string, Route] => {
      const link = links.find((l) => l.type === 'parent_child' && l.source === parent && l.target === child);
      if (!link) throw new Error(`No descent from ${person(parent).name} to ${person(child).name}`);
      return [link.id, [{ p0: at(parent), c1: polar(ringRadius(a[0]), a[1]), c2: polar(ringRadius(b[0]), b[1]), p1: at(child) }]];
    }),
  );
}

// ── Routes ──────────────────────────────────────────────────────────────

/** Links that do not take the plain curve on the Astrolabe. */
const junctions = junctionRoutes();
const routed: ReadonlyMap<string, Route> = new Map([...junctions.routes, ...arcRoutes()]);
/** For a link through a junction: the links that run along the same stem, and along the same branch. */
export const sharedDescent: ReadonlyMap<string, Shared> = junctions.shared;

/**
 * Of the lines that share a stem or a branch, does this one draw it? The most prominent does, and the lowest id
 * between equals, so that a shared part is drawn exactly once.
 */
export const drawsShared = (mine: { id: string; rank: number }, others: readonly { id: string; rank: number }[]): boolean =>
  others.every((o) => (o.id < mine.id ? o.rank < mine.rank : o.rank <= mine.rank));

const blend = (a: Curve, b: Curve, t: number): Curve => ({
  p0: mix(a.p0, b.p0, t),
  c1: mix(a.c1, b.c1, t),
  c2: mix(a.c2, b.c2, t),
  p1: mix(a.p1, b.p1, t),
});

/** The line of a parent → child link. Chronos always draws the plain curve; the view change blends into it. */
export function descentRoute(link: Link, parent: Point, child: Point, chronosAmount: number): Route {
  const plain = descentCurve(parent, child, chronosAmount);
  const route = routed.get(link.id);
  if (!route || chronosAmount >= 1) return [plain];
  if (chronosAmount <= 0) return route;
  if (route.length === 1) return [{ ...blend(route[0], plain, chronosAmount), p0: parent, p1: child }];
  const [stem, branch] = splitCurve(plain, 0.4);
  return [
    { ...blend(route[0], stem, chronosAmount), p0: parent },
    { ...blend(route[1], branch, chronosAmount), p1: child },
  ];
}

/** The point a share `t` of the way along a route, at an even pace over its two parts. */
export function pointOnRoute(route: Route, t: number): Point {
  if (route.length === 1) return pointOn(route[0], t);
  const [stem, branch] = route;
  const first = distance(stem.p0, stem.p1);
  const turn = first / (first + distance(branch.p0, branch.p1) || 1);
  return t < turn ? pointOn(stem, t / turn) : pointOn(branch, (t - turn) / (1 - turn || 1));
}
