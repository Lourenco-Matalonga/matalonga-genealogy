import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import raw from '../../../data/verified-genealogy.json';
import {
  ID,
  hasPerson,
  isPresumedLiving,
  links,
  neighbors,
  people,
  person,
  recheckedLinks,
} from '../graph';
import { ancestralShares, depthsFromLourenco, formatShare } from '../generation';
import { relativeTerm } from '../kinship';
import { shortName } from '../names';
import { closestBond, findKinship } from '../pathfinder';
import { hasDirectRecord, isVerified, sourceKind, sourceLedger, verifiedPeopleCount } from '../provenance';
import { highwayLinks, highwayNodes, lourencoLine, mariaRitaLine, royalStatus } from '../royal';
import { datasetSchema } from '../schema';
import { fold, searchPeople } from '../search';

const anyPerson = fc.constantFrom(...people.map((p) => p.id));

describe('dataset', () => {
  it('validates all 131 people and 177 links', () => {
    const d = datasetSchema.parse(raw);
    expect(d.people).toHaveLength(131);
    expect(d.links).toHaveLength(177);
    expect(d.meta).toMatchObject({ totalPeople: 131, totalLinks: 177, earliestYear: 747, latestYear: 2025 });
  });
  it('has unique ids and no dangling or self links', () => {
    expect(new Set(people.map((p) => p.id)).size).toBe(people.length);
    expect(new Set(links.map((l) => l.id)).size).toBe(links.length);
    for (const l of links) {
      expect(hasPerson(l.source) && hasPerson(l.target), l.id).toBe(true);
      expect(l.source).not.toBe(l.target);
    }
  });
  it('never has a parent born after the child, or more than two parents', () => {
    for (const l of links.filter((x) => x.type === 'parent_child')) {
      const a = person(l.source).birthYear;
      const b = person(l.target).birthYear;
      if (a !== null && b !== null) expect(b - a, l.id).toBeGreaterThanOrEqual(12);
    }
    for (const p of people)
      expect(neighbors(p.id).filter((n) => n.relation === 'parent').length).toBeLessThanOrEqual(2);
  });
  it('reaches everyone from Lourenço, and every verified person by verified links alone', () => {
    const reach = (verifiedOnly: boolean) => {
      const seen = new Set<string>([ID.lourenco]);
      const queue: string[] = [ID.lourenco];
      for (const id of queue)
        for (const n of neighbors(id))
          if (!seen.has(n.id) && (!verifiedOnly || isVerified(n.link.verification))) {
            seen.add(n.id);
            queue.push(n.id);
          }
      return seen.size;
    };
    expect(reach(false)).toBe(131);
    expect(reach(true)).toBe(129);
    expect(verifiedPeopleCount).toBe(129);
  });
});

describe('privacy', () => {
  it('shows no birth month, full date or id number for anyone who may be living', () => {
    const month =
      'January|February|March|April|May|June|July|August|September|October|November|December|janeiro|fevereiro|março|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro';
    const birthDate = new RegExp(`(?:\\b(?:born|nascid[oa]|b\\.)|\\*)\\s*(?:in\\s+|on\\s+)?(?:\\d{1,2}\\s+(?:de\\s+)?)?(${month})\\b`, 'i');
    const living = people.filter(isPresumedLiving);
    expect(living.map((p) => p.id)).toEqual(expect.arrayContaining([ID.lourenco, ID.mariaRita, ID.benedita, ID.joana]));
    for (const p of living) {
      const text = `${p.name} ${p.role} ${p.bio} ${p.location} ${p.tags.join(' ')} ${p.sources.map((s) => `${s.label} ${s.url}`).join(' ')}`;
      expect(text, p.id).not.toMatch(birthDate);
      expect(text, p.id).not.toMatch(/\b\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}\b|\b\d{4}-\d{2}-\d{2}\b|\b\d{8,}\b/);
    }
  });
});

describe('provenance', () => {
  it('gives every person an https source and separates records from portals', () => {
    for (const p of people) expect(p.sources.length, p.id).toBeGreaterThan(0);
    expect(sourceKind('https://diariodarepublica.pt/')).toBe('portal');
    expect(sourceKind('https://geneall.net/pt/nome/1/x/')).toBe('record');
    expect(people.filter((p) => !hasDirectRecord(p))).toHaveLength(11);
    expect(sourceLedger()[0]![0]).toBe('geneall.net');
  });
  it('links each Geneall person to the record with the same number', () => {
    for (const p of people.filter((x) => x.id.startsWith('g_')))
      expect(p.sources.some((s) => s.url.includes(`/nome/${p.id.slice(2)}/`)), p.id).toBe(true);
  });
  it('confines heritage context to two people and two links, never parentage', () => {
    expect(people.filter((p) => !isVerified(p.verification))).toHaveLength(2);
    const context = links.filter((l) => !isVerified(l.verification));
    expect(context).toHaveLength(2);
    for (const l of context) expect(l.type).toBe('heritage_branch');
  });
  it('lists only real parent links in the live parentage audit', () => {
    const parentLinks = new Set(links.filter((l) => l.type === 'parent_child').map((l) => l.id));
    expect(recheckedLinks.size).toBe(86);
    for (const id of recheckedLinks) expect(parentLinks.has(id), id).toBe(true);
  });
});

describe('pathfinder', () => {
  const gens = (a: string, b: string) => findKinship(a, b)!;

  it('finds the exact verified descents', () => {
    expect(gens(ID.lourenco, ID.charlemagne)).toMatchObject({ up: 37, down: 0, term: '35× great-grandparent' });
    expect(gens(ID.lourenco, ID.afonsoHenriques).up).toBe(25);
    expect(gens(ID.lourenco, ID.afonsoIII).up).toBe(22);
    expect(gens(ID.mariaRita, ID.afonsoIII).up).toBe(23);
    expect(gens(ID.benedita, ID.afonsoHenriques).up).toBe(26);
  });
  it('audits the Charlemagne chain hop by hop', () => {
    const k = gens(ID.lourenco, ID.charlemagne);
    expect(k.audit.summary).toBe('37/37 links verified · 35 Geneall + 1 Primary + 1 Archival · 0 unverified gaps');
    expect(k.yearSpan).toEqual([747, 1993]);
  });
  it('names Lourenço and Maria Rita 21st cousins once removed through D. Afonso III', () => {
    const k = gens(ID.lourenco, ID.mariaRita);
    expect(k).toMatchObject({ kind: 'blood', term: '21st cousin once removed', up: 22, down: 23 });
    expect(k.commonAncestors).toEqual([ID.afonsoIII]);
    expect(k.steps).toHaveLength(46);
  });
  it('reaches Marcelo Caetano through Arminda’s parents', () => {
    const k = gens(ID.lourenco, ID.marceloCaetano);
    expect(k).toMatchObject({ kind: 'blood', up: 4, down: 1, term: '2× great-aunt or uncle', share: '6.25%' });
    expect(k.commonAncestors).toHaveLength(2);
    expect(k.audit).toMatchObject({ verified: 5, total: 5, gaps: 0 });
  });
  it('uses sibling, marriage and heritage links when there is no shared ancestor', () => {
    expect(gens(ID.lourenco, 'p_catarina_georgi_sousa_lopes').term).toBe('aunt or uncle');
    expect(gens('g_32341', 'g_32343').term).toBe('parent-in-law');
    // A recorded blood path wins over the shorter marriage path.
    expect(gens(ID.lourenco, 'g_34459').kind).toBe('blood');
    expect(gens('g_32348', 'g_32345').term).toBe('spouse');
    expect(closestBond(ID.lourenco, ID.mariaRita)?.term).toBe('spouse');
    expect(closestBond(ID.lourenco, 'g_34459')?.term).toBe('parent-in-law');
    expect(closestBond(ID.lourenco, 'g_12287')?.term).toBe('great-aunt or uncle');
    const context = findKinship(ID.lourenco, 'ctx_terrassa_matalonga')!;
    expect(context.term).toContain('not proven');
    expect(context.audit.gaps).toBe(1);
    expect(findKinship(ID.lourenco, 'ctx_terrassa_matalonga', true)).toBeNull();
  });
  it('is symmetric for any pair', async () => {
    await fc.assert(
      fc.property(anyPerson, anyPerson, (a, b) => {
        const ab = findKinship(a, b)!;
        const ba = findKinship(b, a)!;
        expect(ab.steps.map((s) => s.id)).toEqual(ba.steps.map((s) => s.id).toReversed());
        expect(ab.audit).toEqual(ba.audit);
        expect([ab.up, ab.down]).toEqual([ba.down, ba.up]);
        expect(ab.kind).toBe(ba.kind);
      }),
      { numRuns: 600 },
    );
  });
  it('returns continuous paths whose links join consecutive people', async () => {
    await fc.assert(
      fc.property(anyPerson, anyPerson, (a, b) => {
        const { steps } = findKinship(a, b)!;
        expect(steps[0]!.id).toBe(a);
        expect(steps.at(-1)!.id).toBe(b);
        expect(new Set(steps.map((s) => s.id)).size).toBe(steps.length);
        steps.slice(1).forEach((s, i) => {
          expect([s.link!.source, s.link!.target].sort()).toEqual([steps[i]!.id, s.id].sort());
          const n = neighbors(steps[i]!.id).find((x) => x.link.id === s.link!.id);
          expect(n?.relation).toBe(s.relation);
        });
      }),
      { numRuns: 600 },
    );
  });
});

describe('kinship terms', () => {
  it.each([
    [1, 0, 'parent'],
    [2, 0, 'grandparent'],
    [3, 0, 'great-grandparent'],
    [0, 2, 'grandchild'],
    [1, 1, 'sibling'],
    [2, 1, 'aunt or uncle'],
    [3, 1, 'great-aunt or uncle'],
    [1, 2, 'niece or nephew'],
    [2, 2, '1st cousin'],
    [2, 3, '1st cousin once removed'],
    [12, 14, '11th cousin twice removed'],
  ])('up %i, down %i is %s', (up, down, term) => expect(relativeTerm(up, down)).toBe(term));
});

describe('royal highway', () => {
  it('splits at D. Afonso III and closes on Benedita', () => {
    expect(lourencoLine).toHaveLength(39);
    expect(mariaRitaLine).toHaveLength(25);
    expect(lourencoLine.at(-1)).toBe(ID.benedita);
    expect(mariaRitaLine.at(-1)).toBe(ID.benedita);
    const shared = lourencoLine.filter((id) => mariaRitaLine.includes(id));
    expect(shared).toEqual([ID.afonsoIII, ID.benedita]);
    expect(highwayLinks.size).toBe(38 + 24);
    for (const id of highwayNodes) expect(royalStatus(id), id).toBe('recorded');
  });
  it('withholds the crown where no chain is recorded', () => {
    expect(people.filter((p) => royalStatus(p.id) === 'claimed')).toHaveLength(22);
    expect(royalStatus('g_32340')).toBe('claimed');
  });
});

describe('ancestral share', () => {
  it('halves every generation', () => {
    expect([1, 2, 3, 4, 10, 25].map(formatShare)).toEqual(['50%', '25%', '12.5%', '6.25%', '0.09766%', '2^-25']);
    for (const [id, g] of depthsFromLourenco)
      if (g > 0) expect(ancestralShares(id)[0]).toMatchObject({ generations: g, share: 2 ** -g });
    expect(ancestralShares(ID.afonsoIII).map((s) => s.generations)).toEqual([22, 23]);
    expect(ancestralShares(ID.marceloCaetano)).toEqual([]);
  });
  it('agrees with the generation stored for each of Lourenço’s ancestors', () => {
    for (const [id, g] of depthsFromLourenco) expect(Math.abs(person(id).generation), id).toBe(g);
  });
});

describe('search', () => {
  it.each([
    ['charlemagne', ID.charlemagne],
    ['lourenco matalonga', ID.lourenco],
    ['alvaro sanches', 'g_32341'],
    ['pelegrin', 'p_pelegrin_matalonga'],
    ['CAETANO marcelo', ID.marceloCaetano],
    ['afonso iii', ID.afonsoIII],
  ])('%s finds the right person first', (q, id) => expect(searchPeople(q)[0]?.id).toBe(id));

  it('finds everyone by their full name, with or without diacritics', async () => {
    await fc.assert(
      fc.property(anyPerson, fc.boolean(), (id, plain) => {
        const name = person(id).name;
        expect(searchPeople(plain ? fold(name) : name, 200).map((p) => p.id)).toContain(id);
      }),
    );
  });
  it('gives every person a compact label', () => {
    for (const p of people) expect(shortName(p.id).length, p.name).toBeLessThanOrEqual(40);
  });
});
