import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { lourencoLine, mariaRitaLine } from '../../domain/royal';
import { descentCurve, pointOn } from '../geometry';
import { IGNITE_MS, igniteState, IMPACT_MS, SPLIT_INDEX } from '../ignite';

describe('ignite sequence', () => {
  const ms = fc.integer({ min: 0, max: IGNITE_MS });

  it('runs 18 seconds from Charlemagne in 747 to Benedita in 2025', () => {
    expect(IGNITE_MS).toBe(18_000);
    expect(igniteState(0)).toMatchObject({ gold: 0, rose: null, year: 747, bloom: 0, card: { title: 'Charlemagne' } });
    expect(igniteState(IGNITE_MS)).toMatchObject({ year: 2025, bloom: 1, card: { title: 'Benedita' } });
  });
  it('splits at D. Afonso III and lands both comets together', () => {
    const splitAt = Array.from({ length: IGNITE_MS }, (_, i) => i).find((t) => igniteState(t).rose !== null)!;
    expect(igniteState(splitAt)).toMatchObject({ gold: SPLIT_INDEX, rose: 0, year: 1210 });
    expect(igniteState(IMPACT_MS)).toMatchObject({
      gold: lourencoLine.length - 1,
      rose: mariaRitaLine.length - 1,
    });
  });
  it('never runs backwards', async () => {
    await fc.assert(
      fc.property(ms, ms, (a, b) => {
        const [first, second] = [igniteState(Math.min(a, b)), igniteState(Math.max(a, b))];
        expect(second.gold).toBeGreaterThanOrEqual(first.gold);
        expect(second.year).toBeGreaterThanOrEqual(first.year);
        expect(second.card.year).toBeGreaterThanOrEqual(first.card.year);
      }),
      { numRuns: 1000 },
    );
  });
});

it('every descent curve starts and ends exactly on its two people', async () => {
  const coord = fc.double({ min: -4000, max: 4000, noNaN: true });
  const point = fc.record({ x: coord, y: coord });
  await fc.assert(
    fc.property(point, point, fc.constantFrom(0, 0.5, 1), (p, q, amount) => {
      const c = descentCurve(p, q, amount);
      expect(pointOn(c, 0).x).toBeCloseTo(p.x, 6);
      expect(pointOn(c, 0).y).toBeCloseTo(p.y, 6);
      expect(pointOn(c, 1).x).toBeCloseTo(q.x, 6);
      expect(pointOn(c, 1).y).toBeCloseTo(q.y, 6);
      for (const v of [c.c1.x, c.c1.y, c.c2.x, c.c2.y]) expect(Number.isFinite(v)).toBe(true);
    }),
  );
});
