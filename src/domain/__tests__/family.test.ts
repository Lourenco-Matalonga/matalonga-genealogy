import { describe, expect, it } from 'vitest';
import { parentsOf, quickSteps } from '../family';
import { ID, neighbors, people } from '../graph';
import { givenName } from '../names';
import { isVerified } from '../provenance';

describe('parents', () => {
  it('lists a father before a mother and never two of either', () => {
    expect(parentsOf(ID.lourenco).map((p) => [p.person.id, p.sex])).toEqual([
      [ID.joseMaria, 'm'],
      [ID.joana, 'f'],
    ]);
    for (const p of people) {
      const sexes = parentsOf(p.id).map((x) => x.sex);
      expect(sexes[0] !== undefined && sexes[0] === sexes[1], p.name).toBe(false);
      expect(sexes[0] === 'f' && sexes.length === 2, p.name).toBe(false);
    }
  });
});

describe('quick steps', () => {
  const read = (id: string) => quickSteps(id, false).map((s) => `${s.mark} ${s.relation}: ${s.name}`);

  it('read parents, spouse, children, then brothers and sisters', () => {
    expect(read(ID.lourenco)).toEqual([
      '↑ Pai: José Maria',
      '↑ Mãe: Joana',
      '⚭ Cônjuge: Maria Rita',
      '↓ Filha: Benedita',
      '↔ Irmã: Benedita',
      '↔ Irmã: Catarina',
    ]);
  });
  it('never state a marriage that is not on record', () => {
    expect(read('g_169')).toContain('+ Descendência com: D. Afonso II');
  });
  it('reach every parent, spouse, child and sibling on record, once each, and never the person', () => {
    for (const p of people) {
      const ids = quickSteps(p.id, false).map((s) => s.id);
      expect(new Set(ids).size, p.name).toBe(ids.length);
      expect(ids, p.name).not.toContain(p.id);
      for (const n of neighbors(p.id)) if (n.relation !== 'heritage') expect(ids, p.name).toContain(n.id);
    }
  });
  it('walk from Benedita to Santo Arnulfo by parents alone', () => {
    const climb = (verifiedOnly: boolean) => {
      const seen = new Set([ID.benedita as string]);
      for (const id of seen) for (const s of quickSteps(id, verifiedOnly)) if (s.mark === '↑') seen.add(s.id);
      return seen;
    };
    for (const id of [ID.charlemagne, ID.arnulf, ID.wifredo, ID.rollo]) expect(climb(false)).toContain(id);
    // The counts of Barcelona come only through the contested Juana de Prades.
    for (const id of [ID.charlemagne, ID.arnulf, ID.rollo]) expect(climb(true)).toContain(id);
    expect(climb(true)).not.toContain(ID.wifredo);
  });
  it('leave out heritage context when only verified people are shown', () => {
    const shown = new Set(people.flatMap((p) => quickSteps(p.id, true).map((s) => s.id)));
    expect(people.filter((p) => !isVerified(p.verification) && shown.has(p.id))).toEqual([]);
  });
});

describe('given names', () => {
  it.each([
    [ID.lourenco, 'Lourenço'],
    [ID.joseMaria, 'José Maria'],
    [ID.mariaRita, 'Maria Rita'],
    [ID.fernanda, 'Fernanda'],
    ['g_32341', 'Cor. Álvaro'],
    [ID.dinis, 'D. Dinis'],
    [ID.guilhermeI, 'Guilherme I'],
    [ID.jaimeII, 'Jaime II'],
    [ID.charlemagne, 'Carlos Magno'],
    [ID.arnulf, 'Santo Arnulfo'],
    [ID.wifredo, 'Wifredo'],
    [ID.leonorAquitania, 'Leonor da Aquitânia'],
    ['ctx_terrassa_matalonga', 'Casa Matalonga'],
  ])('%s is %s', (id, name) => expect(givenName(id)).toBe(name));
  it('stay short, and never end on a particle', () => {
    for (const p of people) {
      expect(givenName(p.id).length, p.name).toBeLessThanOrEqual(20);
      expect(givenName(p.id), p.name).not.toMatch(/ (de|da|do|e|y)$|^$/);
    }
  });
});
