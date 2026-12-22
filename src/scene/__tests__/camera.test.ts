import { readFileSync } from 'node:fs';
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { ID, people, related, siblingsOf } from '../../domain/graph';
import { HOUSE_LIST } from '../../domain/houses';
import { highwayNodes } from '../../domain/royal';
import { astrolabe } from '../../layout/astrolabe';
import { initialState, type AppState } from '../../state/store';
import { homeArea, insetsFor, MIN_ZOOM, PEEK, shotFor, wholeShot, ZOOM_BAR, type Camera, type Insets, type Screen } from '../camera';

const at = (id: string) => astrolabe.get(id)!;
const phone = (width: number, height: number): Screen => ({ width, height, mobile: true, sideways: height < 500, safeBottom: 0 });
const SCREENS: Screen[] = [
  phone(320, 568),
  phone(360, 640),
  phone(375, 667),
  phone(390, 844),
  phone(430, 932),
  phone(844, 390),
  phone(667, 375),
  { width: 820, height: 1100, mobile: false, sideways: false, safeBottom: 0 },
  { width: 1440, height: 900, mobile: false, sideways: false, safeBottom: 0 },
];
const outside = (ids: Iterable<string>, c: Camera, s: Screen, i: Insets) =>
  [...ids].filter((id) => {
    const x = at(id).x * c.k + c.x;
    const y = at(id).y * c.k + c.y;
    return x < i.left - 0.01 || x > s.width - i.right + 0.01 || y < i.top - 0.01 || y > s.height - i.bottom + 0.01;
  });

describe.each(SCREENS)('on $width × $height', (screen) => {
  const underZoomBar = (id: string, c: Camera) =>
    at(id).x * c.k + c.x > screen.width - ZOOM_BAR.width && at(id).y * c.k + c.y > screen.height - 64 - ZOOM_BAR.height;
  const frame = (state: Partial<AppState>, ids: Iterable<string>, padding: number) => {
    const i = insetsFor({ ...initialState, ...state }, screen);
    const c = wholeShot([...ids].map(at), padding, 0.9, screen, i);
    expect(c.k).toBeGreaterThan(MIN_ZOOM);
    const covered = screen.mobile ? [...ids].filter((id) => underZoomBar(id, c)) : [];
    return [...outside(ids, c, screen, i), ...covered];
  };
  it('«Ver toda a linhagem» holds all 221 people, none under the zoom buttons', () => {
    expect(people).toHaveLength(221);
    expect(frame({}, people.map((p) => p.id), 90)).toEqual([]);
  });
  it('a house or the royal line is framed whole', () => {
    for (const h of HOUSE_LIST)
      expect(frame({ soloHouse: h.id }, people.filter((p) => p.house === h.id).map((p) => p.id), 120), h.name).toEqual([]);
    expect(frame({ royal: true }, highwayNodes, 120)).toEqual([]);
  });
  it('opens on the family core, up to the grandparents, clear of the bars', () => {
    const i = insetsFor(initialState, screen);
    const c = shotFor(homeArea(screen), 0, 0.8, screen, i);
    const core = new Set<string>([ID.lourenco, ID.mariaRita, ID.benedita]);
    for (const id of [ID.lourenco, ID.mariaRita]) {
      for (const s of siblingsOf(id)) core.add(s.id);
      for (const p of related(id, 'parent')) {
        core.add(p.id);
        for (const g of related(p.id, 'parent')) core.add(g.id);
      }
    }
    expect(core.size).toBeGreaterThanOrEqual(18);
    expect(outside(core, c, screen, i)).toEqual([]);
    if (!screen.mobile) return;
    // Nobody in Lourenço's household starts under the zoom buttons.
    expect([ID.lourenco, ID.mariaRita, ID.benedita].filter((id) => underZoomBar(id, c))).toEqual([]);
  });
});

it('frames any set of people inside the insets, unless the closest or furthest zoom stops it', async () => {
  const screen = fc.record({ width: fc.integer({ min: 320, max: 1920 }), height: fc.integer({ min: 480, max: 1200 }), safeBottom: fc.constantFrom(0, 34) });
  await fc.assert(
    fc.property(screen, fc.uniqueArray(fc.constantFrom(...people.map((p) => p.id)), { minLength: 1 }), (size, ids) => {
      const s: Screen = { ...size, mobile: size.width < 768, sideways: false };
      const i = insetsFor(initialState, s);
      expect(outside(ids, shotFor(ids.map(at), 90, 0.9, s, i), s, i)).toEqual([]);
    }),
  );
});

it('knows the height the stylesheet gives a half-open record', () => {
  const css = readFileSync(new URL('../../index.css', import.meta.url), 'utf8');
  expect(css).toContain(`--peek: ${PEEK}px;`);
  const i = insetsFor({ ...initialState, selected: ID.lourenco }, phone(390, 844));
  expect(i.bottom).toBe(64 + PEEK);
});
