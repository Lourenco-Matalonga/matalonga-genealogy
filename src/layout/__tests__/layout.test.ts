import * as fc from 'fast-check';
import { describe, expect, it, vi } from 'vitest';
import { ERAS } from '../../domain/eras';
import { ID, links, people } from '../../domain/graph';
import { depthsFromLourenco, depthsFromMariaRita } from '../../domain/generation';
import { royalStatus } from '../../domain/royal';
import type { Link } from '../../domain/schema';
import { descentCurve, pointOn, type Curve } from '../../scene/geometry';
import { descentRoute, nodeRadius, sharedDescent } from '../../scene/routes';
import { astrolabe, depthAtRadius, LAST_RING, ringRadius } from '../astrolabe';
import { chronos, placementYear, type Point } from '../chronos';
import { FIRST_YEAR, LAST_YEAR, TIMELINE_WIDTH, xToYear, yearToX } from '../eraScale';

function closest(positions: ReadonlyMap<string, Point>) {
  const all = [...positions];
  let best = { d: Infinity, pair: '' };
  for (let i = 0; i < all.length; i++)
    for (let j = i + 1; j < all.length; j++) {
      const [a, p] = all[i]!;
      const [b, q] = all[j]!;
      const d = Math.hypot(p.x - q.x, p.y - q.y);
      if (d < best.d) best = { d, pair: `${a} / ${b}` };
    }
  return best;
}

describe('eraScale', () => {
  const year = fc.double({ min: 500, max: 2100, noNaN: true });

  it('is contiguous across ten eras from 580 to 2025', () => {
    expect(ERAS).toHaveLength(10);
    ERAS.slice(1).forEach((e, i) => expect(e.from).toBe(ERAS[i]!.to));
    expect([FIRST_YEAR, LAST_YEAR]).toEqual([580, 2025]);
    expect(yearToX(580)).toBe(0);
    expect(yearToX(2025)).toBeCloseTo(TIMELINE_WIDTH, 6);
  });
  it('is strictly monotonic', async () => {
    await fc.assert(
      fc.property(year, year, (a, b) => {
        fc.pre(Math.abs(a - b) > 1e-6);
        expect(Math.sign(yearToX(a) - yearToX(b))).toBe(Math.sign(a - b));
      }),
      { numRuns: 1000 },
    );
  });
  it('round-trips in both directions', async () => {
    await fc.assert(
      fc.property(year, (y) => {
        expect(xToYear(yearToX(y))).toBeCloseTo(y, 6);
      }),
      { numRuns: 1000 },
    );
    await fc.assert(
      fc.property(fc.double({ min: -200, max: TIMELINE_WIDTH + 200, noNaN: true }), (x) => {
        expect(yearToX(xToYear(x))).toBeCloseTo(x, 6);
      }),
      { numRuns: 1000 },
    );
  });
});

describe('astrolabe layout', () => {
  it('places everyone, with the family core where the design fixes it', () => {
    expect(astrolabe.size).toBe(474);
    expect(astrolabe.size).toBe(people.length);
    const near = (id: string, x: number, y: number) => {
      expect(astrolabe.get(id)!.x).toBeCloseTo(x, 6);
      expect(astrolabe.get(id)!.y).toBeCloseTo(y, 6);
    };
    near(ID.lourenco, 0, 0);
    near(ID.benedita, 0, 115 * (190 / 150));
  });
  it('puts every ancestor on the ring of its generation', () => {
    for (const [id, d] of depthsFromLourenco) {
      const p = astrolabe.get(id)!;
      expect(Math.hypot(p.x, p.y)).toBeCloseTo(ringRadius(d), 6);
    }
    for (const [id, d] of depthsFromMariaRita) {
      if (d === 0 || depthsFromLourenco.has(id)) continue;
      const p = astrolabe.get(id)!;
      expect(Math.hypot(p.x, p.y)).toBeCloseTo(ringRadius(d), 6);
    }
  });
  it('draws the trunk out to Santo Arnulfo on the last ring, clear of the lines beside it', () => {
    expect(LAST_RING).toBe(42);
    const { x, y } = astrolabe.get(ID.arnulf)!;
    expect(Math.hypot(x, y)).toBeCloseTo(ringRadius(42), 6);
    const outer = new Map([...astrolabe].filter(([, p]) => Math.hypot(p.x, p.y) > ringRadius(22)));
    const c = closest(outer);
    expect(c.d, c.pair).toBeGreaterThanOrEqual(90);
  });
  it('never crosses two lines of descent among the untitled forebears', () => {
    const untitled = (id: string) => royalStatus(id) === 'none' && depthsFromLourenco.has(id);
    const lines = links.filter((l) => l.type === 'parent_child' && depthsFromLourenco.get(l.source)! > 6 && untitled(l.source));
    expect(lines.length).toBeGreaterThan(50);
    const at = (id: string) => astrolabe.get(id)!;
    const turn = (a: Point, b: Point, c: Point) => Math.sign((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x));
    for (const [i, l] of lines.entries())
      for (const m of lines.slice(i + 1)) {
        if (l.source === m.source || l.target === m.target || l.source === m.target || l.target === m.source) continue;
        const [a, b, c, d] = [at(l.source), at(l.target), at(m.source), at(m.target)];
        expect(turn(a, b, c) !== turn(a, b, d) && turn(c, d, a) !== turn(c, d, b), `${l.id} × ${m.id}`).toBe(false);
      }
  });
  it('keeps nodes apart', () => {
    const c = closest(astrolabe);
    expect(c.d, c.pair).toBeGreaterThanOrEqual(64);
  });
  it('spaces the family core for names: at least 80 between any two of its people', () => {
    const core = new Map([...astrolabe].filter(([, p]) => Math.hypot(p.x, p.y) <= ringRadius(3) + 30));
    expect(core.size).toBeGreaterThan(40);
    const c = closest(core);
    expect(c.d, c.pair).toBeGreaterThanOrEqual(80);
  });
  it('leaves room beside Lourenço and Maria Rita for their names', () => {
    const { x } = astrolabe.get(ID.mariaRita)!;
    for (const p of people) {
      const at = astrolabe.get(p.id)!;
      if (Math.abs(at.y) >= 44) continue;
      expect(at.x > -190 && at.x < 0, p.name).toBe(false);
      expect(at.x > x && at.x < x + 170, p.name).toBe(false);
    }
  });
  it('inverts ring radius to generation depth', () => {
    expect([1, 3, 5, 6].map(ringRadius)).toEqual([190, 570, 870, 965]);
    for (let d = 0; d <= 45; d += 0.5) expect(depthAtRadius(ringRadius(d))).toBeCloseTo(d, 9);
  });
});

const descents = links.filter((l) => l.type === 'parent_child');
const place = (id: string) => astrolabe.get(id)!;
const routeOf = (l: Link, chronosAmount = 0) => descentRoute(l, place(l.source), place(l.target), chronosAmount);

/** A drawn line, sampled, with the people it belongs to. */
interface Stroke {
  link: Link;
  points: Point[];
  box: [number, number, number, number];
}
const SAMPLES = 32;
function stroke(link: Link, curve: Curve): Stroke {
  const points = Array.from({ length: SAMPLES + 1 }, (_, i) => pointOn(curve, i / SAMPLES));
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  return { link, points, box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] };
}

/** Pairs of lines that cross though they have nobody in common, once per crossing. */
function crossings(strokes: readonly Stroke[]): string[] {
  const side = (a: Point, b: Point, c: Point) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
  const cross = (a: Point, b: Point, c: Point, d: Point) =>
    side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0;
  const found: string[] = [];
  strokes.forEach((s, i) => {
    for (const t of strokes.slice(i + 1)) {
      if ([s.link.source, s.link.target].some((id) => id === t.link.source || id === t.link.target)) continue;
      if (s.box[0] > t.box[2] || t.box[0] > s.box[2] || s.box[1] > t.box[3] || t.box[1] > s.box[3]) continue;
      for (let m = 0; m < SAMPLES; m++)
        for (let n = 0; n < SAMPLES; n++)
          if (cross(s.points[m]!, s.points[m + 1]!, t.points[n]!, t.points[n + 1]!)) found.push(`${s.link.id} × ${t.link.id}`);
    }
  });
  return found;
}

describe('lines of descent on the astrolabe', () => {
  // As the engine draws them: a stem or branch that several links share is one line.
  const drawn = descents.flatMap((l) => {
    const shared = sharedDescent.get(l.id);
    const others = [shared?.stem ?? [], shared?.branch ?? []];
    return routeOf(l).flatMap((curve, part) => (others[part]!.some((id) => id < l.id) ? [] : [stroke(l, curve)]));
  });

  it('stay within the crossing budget', () => {
    const direct = descents.map((l) => stroke(l, descentCurve(place(l.source), place(l.target), 0)));
    expect(crossings(direct).length).toBeGreaterThan(70);
    const now = crossings(drawn);
    expect(now.length, now.join('\n')).toBeLessThanOrEqual(22);
  });
  it('take the two marriages across the trunk round everyone in between', () => {
    for (const [parent, child] of [[ID.barbarossa, 'g_7712'], ['g_89', 'g_137']] as const) {
      const link = descents.find((l) => l.source === parent && l.target === child)!;
      const [arc] = routeOf(link);
      const points = Array.from({ length: 401 }, (_, i) => pointOn(arc, i / 400));
      for (const { id, name } of people) {
        if (id === parent || id === child) continue;
        const gap = Math.min(...points.map((p) => Math.hypot(p.x - place(id).x, p.y - place(id).y)));
        expect(gap, `${link.id} past ${name}`).toBeGreaterThan(nodeRadius(id) + 10);
      }
      // Outside: never nearer the centre than the two people it joins.
      const inner = Math.min(...[parent, child].map((id) => Math.hypot(place(id).x, place(id).y)));
      for (const p of points) expect(Math.hypot(p.x, p.y)).toBeGreaterThan(inner - 1);
    }
  });
  it('meet between the parents wherever a couple has two or more children', () => {
    const parentsOf = (id: string) => descents.filter((l) => l.target === id).map((l) => l.source).sort();
    const families = new Map<string, Set<string>>();
    for (const { target } of descents) {
      const key = parentsOf(target).join();
      if (key.includes(',')) families.set(key, (families.get(key) ?? new Set()).add(target));
    }
    const large = [...families].filter(([, children]) => children.size > 1);
    expect(large.length).toBe(12);
    expect(large.map(([, children]) => children.size)).toContain(9);
    for (const [key, children] of large) {
      const [a, b] = key.split(',') as [string, string];
      const lines = descents.filter((l) => children.has(l.target));
      expect(lines).toHaveLength(children.size * 2);
      const junctions = new Set(
        lines.map((l) => {
          const [stem, branch] = routeOf(l);
          expect(stem.p0).toEqual(place(l.source));
          expect(branch!.p1).toEqual(place(l.target));
          expect(branch!.p0).toEqual(stem.p1);
          return `${stem.p1.x},${stem.p1.y}`;
        }),
      );
      expect(junctions.size, key).toBe(1);
      const [x, y] = [...junctions][0]!.split(',').map(Number) as [number, number];
      const [fromA, fromB] = [a, b].map((id) => Math.hypot(place(id).x - x, place(id).y - y)) as [number, number];
      expect(Math.abs(fromA - fromB), key).toBeLessThan(45);
      for (const p of people)
        expect(Math.hypot(place(p.id).x - x, place(p.id).y - y), `${key} on ${p.name}`).toBeGreaterThan(nodeRadius(p.id) + 15);
    }
  });
  it('always join the parent to the child, unbroken, all the way to the plain curve of Chronos', () => {
    for (const l of descents)
      for (const amount of [0, 0.01, 0.5, 0.99, 1]) {
        const route = routeOf(l, amount);
        const [first, last] = [route[0], route[route.length - 1]!];
        for (const [p, id] of [[first.p0, l.source], [last.p1, l.target]] as const) {
          expect(p.x).toBeCloseTo(place(id).x, 6);
          expect(p.y).toBeCloseTo(place(id).y, 6);
        }
        if (route[1]) expect(Math.hypot(route[1].p0.x - route[0].p1.x, route[1].p0.y - route[0].p1.y)).toBeLessThan(1e-6);
        if (amount === 1) expect(route).toEqual([descentCurve(place(l.source), place(l.target), 1)]);
      }
  });
});

describe('chronos layout', () => {
  it('keeps nodes apart', () => {
    const c = closest(chronos.positions);
    expect(c.d, c.pair).toBeGreaterThanOrEqual(56);
  });
  it('never places a parent level with or after their child', () => {
    for (const l of links.filter((x) => x.type === 'parent_child'))
      expect(placementYear(l.source), l.id).toBeLessThan(placementYear(l.target));
  });
  it('places recorded birth years exactly on the scale and everyone inside their lane', () => {
    for (const p of people) {
      const at = chronos.positions.get(p.id)!;
      if (p.birthYear !== null) expect(at.x).toBeCloseTo(yearToX(p.birthYear), 6);
      const lane = chronos.lanes.find((l) => l.house === p.house)!;
      expect(at.y).toBeGreaterThan(lane.top);
      expect(at.y).toBeLessThan(lane.top + lane.height);
      expect(Number.isFinite(placementYear(p.id))).toBe(true);
    }
  });
});

it('layouts are deterministic across fresh evaluations', async () => {
  vi.resetModules();
  const again = await import('../astrolabe');
  const againChronos = await import('../chronos');
  expect([...again.astrolabe]).toEqual([...astrolabe]);
  expect([...againChronos.chronos.positions]).toEqual([...chronos.positions]);
});
