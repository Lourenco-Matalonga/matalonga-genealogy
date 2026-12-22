import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { ID } from '../../domain/graph';
import { highwayNodes, lourencoLine, mariaRitaLine } from '../../domain/royal';
import { descentCurve, pointOn } from '../geometry';
import { IGNITE_MS, igniteState, IMPACT_MS, isLit, SPLIT_INDEX, travellers } from '../ignite';

describe('ignite sequence', () => {
  const ms = fc.integer({ min: 0, max: IGNITE_MS });

  it('runs 20 seconds from Santo Arnulfo in 580 to Benedita in 2025', () => {
    expect(IGNITE_MS).toBe(20_000);
    expect(igniteState(0)).toMatchObject({ gold: 0, rose: null, year: 580, bloom: 0, card: { title: 'Santo Arnulfo de Metz' } });
    expect(igniteState(IGNITE_MS)).toMatchObject({ year: 2025, bloom: 1, card: { title: 'Benedita' } });
  });
  it('splits at D. Afonso III and lands both comets together', () => {
    const splitAt = Array.from({ length: IGNITE_MS }, (_, i) => i).find((t) => igniteState(t).rose !== null)!;
    expect(igniteState(splitAt)).toMatchObject({ gold: SPLIT_INDEX, rose: 0, year: 1210 });
    expect(igniteState(IMPACT_MS)).toMatchObject({
      gold: lourencoLine.length - 1,
      rose: mariaRitaLine.length - 1,
    });
    for (const t of travellers(igniteState(IMPACT_MS)).filter((x) => x.side === 'rose')) {
      expect(t.chain[t.chain.length - 1]).toBe(ID.benedita);
      expect(t.at).toBeCloseTo(t.chain.length - 1, 9);
    }
  });
  it('lights the whole royal line by the end, and no one outside it', () => {
    const end = igniteState(IGNITE_MS);
    expect([...highwayNodes].filter((id) => !isLit(end, id))).toEqual([]);
    expect(isLit(end, 'g_32340')).toBe(false);
    expect([...highwayNodes].filter((id) => isLit(igniteState(0), id))).toEqual([ID.arnulf]);
    expect(isLit(igniteState(IMPACT_MS - 1500), ID.benedita)).toBe(false);
  });
  it('announces the founders, Guilherme I and the nearest shared ancestor on the way', () => {
    const titles = new Set(Array.from({ length: IGNITE_MS / 50 }, (_, i) => igniteState(i * 50).card.title));
    for (const title of ['Carlos Martel', 'Carlos Magno', 'Wifredo e Rollo', 'Guilherme I, o Conquistador']) expect(titles).toContain(title);
    expect(titles).toContain('D. João Afonso de Albuquerque');
  });
  it('never runs backwards', async () => {
    await fc.assert(
      fc.property(ms, ms, (a, b) => {
        const [first, second] = [igniteState(Math.min(a, b)), igniteState(Math.max(a, b))];
        expect(second.gold).toBeGreaterThanOrEqual(first.gold);
        expect(second.year).toBeGreaterThanOrEqual(first.year);
        for (const id of highwayNodes) if (isLit(first, id)) expect(isLit(second, id), id).toBe(true);
        expect(second.card.year).toBeGreaterThanOrEqual(first.card.year);
      }),
      { numRuns: 300 },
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
