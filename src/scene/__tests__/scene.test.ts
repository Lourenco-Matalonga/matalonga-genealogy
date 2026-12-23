import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { ID } from '../../domain/graph';
import { highwayNodes, lourencoLine, mariaRitaLine } from '../../domain/royal';
import { descentCurve, pointOn } from '../geometry';
import { chapterAt, chapterStep, IGNITE_CHAPTERS, IGNITE_MS, igniteState, IMPACT_MS, isLit, SPLIT_INDEX, travellers } from '../ignite';
import { drawsShared, pointOnRoute, sharedDescent } from '../routes';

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

describe('ignite chapters', () => {
  it('open at the exact millisecond their card appears', () => {
    expect(IGNITE_CHAPTERS).toHaveLength(13);
    expect(IGNITE_CHAPTERS[0]).toMatchObject({ ms: 0, card: { title: 'Santo Arnulfo de Metz' } });
    expect(IGNITE_CHAPTERS[12]).toMatchObject({ ms: IMPACT_MS, card: { title: 'Benedita' } });
    IGNITE_CHAPTERS.forEach(({ ms: opens, card }, i) => {
      expect(Number.isInteger(opens)).toBe(true);
      expect(igniteState(opens).card).toBe(card);
      if (i === 0) return;
      expect(opens).toBeGreaterThan(IGNITE_CHAPTERS[i - 1]!.ms);
      expect(igniteState(opens - 1).card).toBe(IGNITE_CHAPTERS[i - 1]!.card);
    });
  });
  it('name the card on screen at any moment', async () => {
    await fc.assert(
      fc.property(fc.integer({ min: 0, max: IGNITE_MS }), (t) => {
        expect(IGNITE_CHAPTERS[chapterAt(t)]!.card).toBe(igniteState(t).card);
      }),
    );
  });
  it('step one at a time from anywhere in a chapter, and stop at both ends', () => {
    const forward = [0];
    for (let next = chapterStep(0, 1); next !== null; next = chapterStep(next, 1)) forward.push(next);
    expect(forward).toEqual(IGNITE_CHAPTERS.map((c) => c.ms));
    const back = [IGNITE_MS];
    for (let next = chapterStep(IGNITE_MS, -1); next !== null; next = chapterStep(next, -1)) back.push(next);
    expect(back.slice(1)).toEqual(forward.slice(0, -1).reverse());
    expect(chapterStep(IGNITE_CHAPTERS[4]!.ms + 100, 1)).toBe(IGNITE_CHAPTERS[5]!.ms);
    expect(chapterStep(IGNITE_CHAPTERS[4]!.ms + 100, -1)).toBe(IGNITE_CHAPTERS[3]!.ms);
  });
});

it('one line, and only one, draws each shared stem and branch: the one being pointed out', async () => {
  const ids = [...sharedDescent.keys()];
  await fc.assert(
    fc.property(fc.array(fc.constantFrom(0, 0.34, 1, 2), { minLength: ids.length, maxLength: ids.length }), (ranks) => {
      const line = (id: string) => ({ id, rank: ranks[ids.indexOf(id)]! });
      for (const id of ids)
        for (const part of ['stem', 'branch'] as const) {
          const group = [id, ...sharedDescent.get(id)![part]].map(line);
          const drawn = group.filter((l) => drawsShared(l, group.filter((o) => o !== l)));
          expect(drawn).toHaveLength(1);
          expect(drawn[0]!.rank).toBe(Math.max(...group.map((l) => l.rank)));
        }
    }),
  );
});

it('a light keeps an even pace through a junction', () => {
  const line = (x0: number, x1: number) => ({ p0: { x: x0, y: 0 }, c1: { x: x0 + (x1 - x0) / 3, y: 0 }, c2: { x: x0 + (2 * (x1 - x0)) / 3, y: 0 }, p1: { x: x1, y: 0 } });
  const route = [line(0, 30), line(30, 100)] as const;
  for (const t of [0, 0.1, 0.3, 0.5, 1]) expect(pointOnRoute(route, t).x).toBeCloseTo(t * 100, 9);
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
