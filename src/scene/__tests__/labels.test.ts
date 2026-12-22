import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { ANCHORS, boxesOverlap, boxHitsDisc, placeLabels, type LabelCandidate, type Obstacle } from '../labels';

const view = { width: 900, height: 700 };
const label = (over: Partial<LabelCandidate> = {}): LabelCandidate => ({
  id: 'a', x: 450, y: 350, r: 12, w: 80, h: 22, score: 1, gap: 5, ...over,
});
const disc = (c: LabelCandidate): Obstacle => ({ disc: { x: c.x, y: c.y, r: c.r } });

const scene = fc
  .array(
    fc.record({
      x: fc.double({ min: 0, max: view.width, noNaN: true }),
      y: fc.double({ min: 0, max: view.height, noNaN: true }),
      r: fc.double({ min: 2.4, max: 26, noNaN: true }),
      w: fc.integer({ min: 40, max: 210 }),
      h: fc.constantFrom(22, 36),
      score: fc.integer({ min: 0, max: 1000 }),
      anchor: fc.integer({ min: 0, max: ANCHORS.length - 1 }),
      reach: fc.integer({ min: 0, max: 4 }),
    }),
    { minLength: 1, maxLength: 60 },
  )
  .map((list) => list.map((c, i): LabelCandidate => ({ ...c, id: `p${i}`, gap: c.r * 0.3 + 4, pinned: i === 0 })));

describe('placeLabels', () => {
  it('never lets a pill cover another pill, a node or the chrome, or leave the screen', async () => {
    const chrome: Obstacle = { box: [0, 0, view.width, 60] };
    await fc.assert(
      fc.property(scene, (candidates) => {
        const placed = placeLabels(candidates, [chrome, ...candidates.map(disc)], view);
        placed.forEach((a, i) => {
          for (const b of placed.slice(i + 1)) expect(boxesOverlap(a.box, b.box), `${a.id} / ${b.id}`).toBe(false);
          for (const c of candidates) expect(boxHitsDisc(a.box, c), `${a.id} over ${c.id}`).toBe(false);
          expect(a.box[1]).toBeGreaterThanOrEqual(60);
          expect(a.box[0] >= 0 && a.box[2] <= view.width && a.box[3] <= view.height).toBe(true);
        });
      }),
      { numRuns: 400 },
    );
  });
  it('always places the selected person, however crowded the mesh', async () => {
    await fc.assert(
      fc.property(scene, (candidates) => {
        const ids = placeLabels(candidates, candidates.map(disc), view).map((p) => p.id);
        expect(ids[0]).toBe('p0');
        expect(new Set(ids).size).toBe(ids.length);
      }),
      { numRuns: 400 },
    );
  });
  it('puts a label beside its node, with a leader only when pushed away', () => {
    const alone = label();
    expect(placeLabels([alone], [disc(alone)], view)).toEqual([
      { id: 'a', anchor: 0, leader: null, box: [410, 367, 490, 389] },
    ]);
    const wall: Obstacle = { box: [330, 300, 570, 400] };
    expect(placeLabels([alone], [wall], view)).toEqual([]);
    const [far] = placeLabels([label({ reach: 6 })], [wall], view);
    expect(far!.leader).not.toBeNull();
    const [pinned] = placeLabels([label({ pinned: true })], [wall], view);
    expect(boxesOverlap(pinned!.box, [330, 300, 570, 400])).toBe(false);
  });
  it('keeps last frame’s anchor while it is free, and gives contested space to the higher score', () => {
    expect(placeLabels([label({ anchor: 3 })], [], view)[0]!.anchor).toBe(3);
    const strong = label({ id: 'strong', score: 10 });
    const weak = label({ id: 'weak', x: 452 });
    expect(placeLabels([weak, strong], [], view)[0]!.id).toBe('strong');
  });
});
