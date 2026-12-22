import { describe, expect, it } from 'vitest';
import { FRAMES, LAND, PINS, PORTUGAL_PIN, project, type Frame } from '../../layout/originsMap';
import { ID, people, person } from '../graph';
import { originOf, REGION_IDS, REGION_LIST, REGIONS, regionGroups } from '../origins';
import { isVerified } from '../provenance';

const inside = ([lon, lat]: readonly [number, number], f: Frame) => {
  const p = project([lon, lat]);
  return p.x > f.x && p.x < f.x + f.w && p.y > f.y && p.y < f.y + f.h;
};

describe('origins', () => {
  it('puts every person in exactly one known region', () => {
    for (const p of people) expect(REGION_IDS, p.name).toContain(originOf(p).region);
    const listed = regionGroups().flatMap((g) => g.people.map((p) => p.id));
    expect(listed).toHaveLength(384);
    expect(new Set(listed).size).toBe(384);
    expect(REGION_IDS).toHaveLength(19);
    expect(regionGroups().map((g) => g.region.id)).toEqual([...REGION_IDS]);
  });
  it.each([
    [ID.luisFrancisco, 'barcelona'],
    [ID.wifredo, 'barcelona'],
    [ID.jaimeII, 'aragao'],
    [ID.afonsoX, 'castela_leao'],
    ['g_30', 'castela_leao'],
    [ID.leonorAquitania, 'aquitania'],
    [ID.hughCapet, 'franca'],
    ['g_40', 'franca'],
    [ID.rollo, 'normandia'],
    [ID.guilhermeI, 'inglaterra'],
    [ID.arnulf, 'austrasia'],
    [ID.charlemagne, 'austrasia'],
    [ID.karin, 'lisboa'],
    ['p_werner_pollmann_georgi', 'porto'],
    ['p_johannes_konrad_georgi', 'alemanha'],
    [ID.barbarossa, 'alemanha'],
    ['g_210', 'alemanha'],
    [ID.alexiosI, 'bizancio'],
    ['g_11756', 'bizancio'],
    [ID.alfredGreat, 'inglaterra'],
    [ID.duncanI, 'inglaterra'],
    [ID.elCid, 'castela_leao'],
    [ID.guilhermeIX, 'aquitania'],
    [ID.fulkV, 'franca'],
    ['g_8582', 'italia'],
    [ID.olavoII, 'nordicos'],
    ['g_291272', 'nordicos'],
    ['g_45328', 'nordicos'],
    [ID.vladimirGrande, 'leste_europeu'],
    [ID.jaroslavSabio, 'leste_europeu'],
    ['g_7705', 'leste_europeu'],
    ['g_7706', 'leste_europeu'],
    ['g_7692', 'leste_europeu'],
    ['g_10258', 'leste_europeu'],
    [ID.haroldoII, 'inglaterra'],
    ['g_281700', 'inglaterra'],
    [ID.henriquePassarinheiro, 'alemanha'],
    ['g_14692', 'alemanha'],
    ['g_46168', 'alemanha'],
    [ID.rogerioII, 'italia'],
    ['g_8490', 'italia'],
    // Anjou by birth, Naples by title.
    ['g_274', 'italia'],
    ['g_384', 'italia'],
    ['g_493', 'italia'],
    ['g_57946', 'normandia'],
    [ID.filipeAugusto, 'franca'],
    ['g_171', 'franca'],
    ['g_137', 'castela_leao'],
    ['g_4154613', 'coimbra'],
    // Lourosa is not Louro.
    ['g_32364', 'coimbra'],
    ['p_elvira_nogueira_sousa_lopes', 'porto'],
    ['p_sofia_matalonga', 'barcelona'],
    ['g_139719', 'minho'],
    ['g_32362', 'lisboa'],
    ['g_42241', 'italia'],
    ['g_55049', 'minho'],
    ['p_manuel_sousa_lopes', 'famalicao'],
    [ID.lourenco, 'porto'],
    ['g_32341', 'coimbra'],
    [ID.marceloCaetano, 'lisboa'],
    ['g_125497', 'bahia'],
  ])('%s comes from %s', (id, region) => expect(originOf(person(id))).toEqual({ region, basis: 'place' }));
  it('says when only the house places someone', () => {
    expect(originOf(person(ID.mariaRita))).toEqual({ region: 'minho', basis: 'house' });
    // "de Albuquerque" is a surname here, not a place.
    expect(originOf(person('g_19337'))).toEqual({ region: 'coimbra', basis: 'house' });
    for (const p of people.filter((x) => originOf(x).basis === 'house')) expect(p.location, p.name).toMatch(/Portugal/);
    const minho = regionGroups().find((g) => g.region.id === 'minho')!;
    expect(minho.byHouse).toBe(minho.people.filter((p) => originOf(p).basis === 'house').length);
  });
  it('counts houses to the size of the region, and follows the verified filter', () => {
    for (const g of regionGroups()) expect(g.houses.reduce((n, h) => n + h.count, 0), g.region.id).toBe(g.people.length);
    const verified = regionGroups(people.filter((p) => isVerified(p.verification)));
    expect(verified.reduce((n, g) => n + g.people.length, 0)).toBe(383);
  });
});

describe('origins map', () => {
  it('has a place in view for every region, with a pin at the edge for those off the map', () => {
    const offMap = new Set<string>(['bahia', 'bizancio', 'nordicos', 'leste_europeu']);
    for (const { id, portugal } of REGION_LIST) expect(inside(PINS[id].at, FRAMES[portugal ? 'portugal' : 'europa']), id).toBe(true);
    expect(inside(PORTUGAL_PIN.at, FRAMES.europa)).toBe(true);
    for (const { id, at } of REGION_LIST) expect(inside(at, FRAMES.europa), REGIONS[id].name).toBe(!offMap.has(id));
  });
  it('keeps 44-pixel targets from covering each other on a 360-pixel phone', () => {
    for (const view of ['europa', 'portugal'] as const) {
      const scale = 326 / FRAMES[view].w;
      const pins = REGION_LIST.filter((r) => !!r.portugal === (view === 'portugal')).map((r) => PINS[r.id].at);
      if (view === 'europa') pins.push(PORTUGAL_PIN.at);
      const at = pins.map(project);
      for (let i = 0; i < at.length; i++)
        for (let j = i + 1; j < at.length; j++)
          expect(Math.hypot(at[i]!.x - at[j]!.x, at[i]!.y - at[j]!.y) * scale, `${pins[i]} / ${pins[j]}`).toBeGreaterThanOrEqual(43);
    }
  });
  it('draws its coast from the code alone', () => {
    expect(LAND).toMatch(/^(?:M-?[\d.]+ -?[\d.]+(?:L-?[\d.]+ -?[\d.]+)+Z)+$/);
  });
});
