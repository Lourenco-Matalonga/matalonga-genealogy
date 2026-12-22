import * as fc from 'fast-check';
import { describe, expect, it, vi } from 'vitest';
import { ERAS } from '../../domain/eras';
import { ID, links, people } from '../../domain/graph';
import { depthsFromLourenco, depthsFromMariaRita } from '../../domain/generation';
import { royalStatus } from '../../domain/royal';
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
    expect(astrolabe.size).toBe(384);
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
        if (l.target === m.target || l.source === m.target || l.target === m.source) continue;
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
