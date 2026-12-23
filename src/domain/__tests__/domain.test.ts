import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import auditJson from '../../../data/geneall-parentage-audit.json';
import raw from '../../../data/verified-genealogy.json';
import {
  auditDate,
  ID,
  hasPerson,
  isPresumedLiving,
  links,
  neighbors,
  people,
  person,
  recheckedLinks,
  related,
  siblingsOf,
} from '../graph';
import { ancestorDepths, ancestralShares, depthsFromLourenco, depthsFromMariaRita, formatShare, generationsBack } from '../generation';
import { crossesDisputed, DISPUTED_REASONS, disputedNote } from '../disputed';
import { inLawTerm, relativeTerm } from '../kinship';
import { lifespan, sexOf, shortName } from '../names';
import { partnersOf, quickSteps } from '../family';
import { HOUSES } from '../houses';
import { closestBond, findKinship } from '../pathfinder';
import { presets } from '../presets';
import { hasDirectRecord, isVerified, sourceKind, sourceLedger, verifiedPeopleCount } from '../provenance';
import {
  highway,
  highwayLinks,
  highwayNodes,
  isSovereign,
  lourencoFeeders,
  lourencoLine,
  mariaRitaArms,
  mariaRitaLine,
  royalStatus,
} from '../royal';
import { degreeLabel, royalAudit } from '../royalAudit';
import { auditSchema, datasetSchema } from '../schema';
import { fold, searchPeople } from '../search';

const anyPerson = fc.constantFrom(...people.map((p) => p.id));

describe('dataset', () => {
  it('validates all 478 people and 618 links', () => {
    const d = datasetSchema.parse(raw);
    expect(d.people).toHaveLength(478);
    expect(d.links).toHaveLength(618);
    expect(d.meta).toMatchObject({
      totalPeople: 478,
      totalLinks: 618,
      earliestYear: 580,
      latestYear: 2025,
      timeSpanYears: 1445,
    });
  });
  it('reaches the page exactly as the schema reads it, though the page does not parse it', () => {
    const d = datasetSchema.parse(raw);
    expect(people).toEqual(d.people);
    expect(links).toEqual(d.links);
    const audit = auditSchema.parse(auditJson);
    expect(auditDate).toBe(audit.checkedOn);
    expect([...recheckedLinks]).toEqual(audit.confirmedLinkIds);
  });
  it('states generation counts in its metadata that match the graph', () => {
    const { meta } = datasetSchema.parse(raw);
    const [l, m] = [depthsFromLourenco, depthsFromMariaRita];
    expect(meta).toMatchObject({
      closestConvergenceId: ID.albuquerque,
      convergenceAncestorId: ID.afonsoIII,
      williamConquerorId: ID.guilhermeI,
      jaimeIIId: ID.jaimeII,
      lourencoToAfonsoIIIGens: l.get(ID.afonsoIII),
      mariaRitaToAfonsoIIIGens: m.get(ID.afonsoIII),
      lourencoToDinisGens: l.get(ID.dinis),
      mariaRitaToDinisGens: m.get(ID.dinis),
      lourencoToAlbuquerqueGens: l.get(ID.albuquerque),
      mariaRitaToAlbuquerqueGens: m.get(ID.albuquerque),
      lourencoToAfonsoHenriquesGens: l.get(ID.afonsoHenriques),
      lourencoToCharlemagneGens: l.get(ID.charlemagne),
      lourencoRoyalGrandparents: royalAudit.lourenco.royalGrandparents,
      mariaRitaRoyalGrandparents: royalAudit.mariaRita.royalGrandparents,
    });
  });
  it('holds the sisters, aunts, uncles and grandparents the update added', () => {
    const ids = (list: { id: string }[]) => list.map((p) => p.id).sort();
    const parentsOf = (id: string) => neighbors(id).filter((n) => n.relation === 'parent').map((n) => n.id).sort();
    expect(ids(siblingsOf(ID.lourenco))).toEqual(['p_benedita_irma_matalonga', 'p_catarina_irma_matalonga']);
    expect(ids(siblingsOf(ID.joseMaria))).toEqual(['p_alvaro_sanches_matalonga', 'p_maria_isabel_matalonga']);
    expect(ids(siblingsOf(ID.joana))).toContain('p_ana_georgi_sousa_lopes');
    expect(ids(siblingsOf(ID.karin))).toEqual(['p_klaus_pollmann_georgi', 'p_werner_pollmann_georgi']);
    expect(siblingsOf(ID.manuelFrancisco)).toHaveLength(8);
    expect(parentsOf('g_34459')).toEqual(['g_21604', 'g_21605']);
    expect(parentsOf('g_34460')).toEqual(['g_35281', 'g_35282']);
    const term = (id: string) => findKinship(ID.lourenco, id)!.term;
    expect(term('p_benedita_irma_matalonga')).toBe('irmã');
    expect(term('p_alvaro_sanches_matalonga')).toMatch(/^tio/);
    expect(term('p_manuel_jose_sousa_lopes')).toBe('tio-avô');
  });
  it('has siblings that agree with each other', async () => {
    await fc.assert(
      fc.property(anyPerson, (id) => {
        for (const s of siblingsOf(id)) expect(siblingsOf(s.id).map((p) => p.id)).toContain(id);
      }),
    );
  });
  it('is written in European Portuguese', () => {
    const foreign =
      /\b(the|and|with|born|son of|daughter|king of|archive|você|vocês|registros?|registrad[oa]s?|usuários?|econômic[oa]|acadêmic[oa]|Antônio|gênero)\b/i;
    for (const p of people)
      expect(`${p.role} ${p.bio} ${p.location} ${p.tags.join(' ')} ${p.sources.map((s) => s.label).join(' ')}`, p.id).not.toMatch(foreign);
    for (const l of links) expect(l.label, l.id).not.toMatch(foreign);
  });
  it('has unique ids and no dangling or self links', () => {
    expect(new Set(people.map((p) => p.id)).size).toBe(people.length);
    expect(new Set(links.map((l) => l.id)).size).toBe(links.length);
    for (const l of links) {
      expect(hasPerson(l.source) && hasPerson(l.target), l.id).toBe(true);
      expect(l.source).not.toBe(l.target);
    }
  });
  it('never has a parent born after the child, dying before the child, or more than two parents', () => {
    for (const l of links.filter((x) => x.type === 'parent_child')) {
      const parent = person(l.source);
      const child = person(l.target);
      if (parent.birthYear !== null && child.birthYear !== null)
        expect(child.birthYear - parent.birthYear, l.id).toBeGreaterThanOrEqual(13);
      if (parent.deathYear !== null && child.birthYear !== null)
        expect(child.birthYear, `${l.id} (${parent.name} †${parent.deathYear} -> ${child.name} *${child.birthYear})`).toBeLessThanOrEqual(parent.deathYear + 1);
    }
    for (const p of people)
      expect(neighbors(p.id).filter((n) => n.relation === 'parent').length).toBeLessThanOrEqual(2);
  });
  it('leaves out birth and death years that contradict the record they come from', () => {
    // Geneall: impossible parent/child year gaps or deaths preceding births.
    for (const id of ['g_1169940', 'g_175751', 'g_224169', 'g_9419']) expect(person(id).birthYear, person(id).name).toBeNull();
    // The father's birth year, not theirs: Geneall gives these three daughters none of their own.
    for (const id of ['g_281700', 'g_184346', 'g_187394']) expect(person(id).birthYear, person(id).name).toBeNull();
    for (const id of ['g_32366', 'g_40462']) expect(person(id).deathYear, person(id).name).toBeNull();
    expect([person('g_175751').deathYear, person('g_224169').deathYear, person('g_9419').deathYear]).toEqual([975, 1204, 1016]);
    for (const p of people) if (p.birthYear !== null && p.deathYear !== null) {
      expect(p.deathYear, p.name).toBeGreaterThanOrEqual(p.birthYear);
      expect(p.deathYear - p.birthYear, p.name).toBeLessThanOrEqual(110);
    }
  });
  it('gives places as names, without the leftovers of an import', () => {
    for (const p of people) {
      expect(p.location, p.id).not.toMatch(/\b(?:bp|c|0\d)\b(?!\.)|[>?]|^$|\s,|\s{2}/);
      expect(p.location, p.id).not.toMatch(/(\p{Lu}\p{L}+), \1(?:,|$)/u);
    }
  });
  it('reaches everyone from Lourenço, and by verified links alone everyone but the Sanches above Tancos', () => {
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
    expect(reach(false)).toBe(478);
    // Twelve people hang only on doubtful parentages: from Vila Viçosa up to Pedro Gil and Juana.
    expect(reach(true)).toBe(465);
    expect(verifiedPeopleCount).toBe(477);
  });
});

describe('Sousa Lopes line', () => {
  it('runs from Lourenço to Cambeses, thirteen generations back, through parentages the registers support', () => {
    const depths = ancestorDepths(ID.lourenco, true);
    expect(depths.get('p_joao_lopes_cambeses')).toBe(12);
    for (const id of ['p_domingos_fernandes_cambeses', 'p_barbora_fernandes', 'p_adriao_luis', 'p_gracia_leitoa']) expect(depths.get(id), id).toBe(13);
    expect(depths.get('p_domingos_antonio_andiao')).toBe(6);
  });
  it('makes Núria and José Luís children of Pelegrín, not his sisters and brothers', () => {
    const children = related('p_pelegrin_matalonga', 'child').map((p) => p.id).sort();
    expect(children).toEqual(['p_jose_luis_matalonga', 'p_nuria_matalonga']);
    expect(siblingsOf('p_nuria_matalonga').map((p) => p.id)).toEqual(['p_jose_luis_matalonga']);
    expect(siblingsOf(ID.luisFrancisco).map((p) => p.id)).not.toContain('p_nuria_matalonga');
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
    expect(people.filter((p) => !hasDirectRecord(p))).toHaveLength(19);
    expect(sourceLedger()[0]![0]).toBe('geneall.net');
  });
  it('cites each page once per person', () => {
    for (const p of people) {
      const urls = p.sources.map((s) => s.url);
      expect(new Set(urls).size, `${p.id}: ${urls.join(' ')}`).toBe(urls.length);
    }
  });
  it('repeats Geneall’s own caution wherever Lourenço’s royal line is told', () => {
    // Without these two, no sovereign is among his ancestors.
    const reached = new Set<string>([ID.lourenco]);
    for (const id of reached)
      for (const n of neighbors(id))
        if (n.relation === 'parent' && n.id !== ID.pedroGil && n.id !== ID.juanaPrades) reached.add(n.id);
    expect([...reached].filter(isSovereign)).toEqual([]);
    for (const id of [ID.albuquerque, ID.guilhermeI, ID.sanchoIV, ID.charlemagne]) expect(person(id).bio, id).toMatch(/Pedro Gil de Albuquerque.*(?:reservas|cautela)|cautela.*Pedro Gil/);
    expect(person(ID.jaimeII).bio).toMatch(/Juana Fernandez de Prades.*não são totalmente seguras/);
    expect(HOUSES.silva_sanches.summary).toMatch(/tradição, não facto provado.*Tancos.*Albuquerque.*Prades/);
    expect(person(ID.fernanda).bio).toMatch(/não está provada.*Tancos.*Albuquerque.*Prades/);
    for (const p of people) expect(p.bio, p.id).not.toMatch(/(?:[Aa]ncestral|descendência)[^.]* verificad[oa]/);
  });
  it('links each Geneall person to the record with the same number', () => {
    for (const p of people.filter((x) => x.id.startsWith('g_')))
      expect(p.sources.some((s) => s.url.includes(`/nome/${p.id.slice(2)}/`)), p.id).toBe(true);
  });
  it('confines heritage context to one person and one link, never parentage', () => {
    expect(people.filter((p) => !isVerified(p.verification))).toHaveLength(1);
    const context = links.filter((l) => l.verification === 'heritage_context');
    expect(context).toHaveLength(1);
    for (const l of context) expect(l.type).toBe('heritage_branch');
  });
  it('lists only real parent links in the live parentage audit', () => {
    const parentLinks = new Set(links.filter((l) => l.type === 'parent_child').map((l) => l.id));
    expect(recheckedLinks.size).toBe(343);
    for (const id of recheckedLinks) expect(parentLinks.has(id), id).toBe(true);
  });
});

describe('pathfinder', () => {
  const gens = (a: string, b: string) => findKinship(a, b)!;

  it('finds the exact verified descents', () => {
    expect(gens(ID.lourenco, ID.charlemagne)).toMatchObject({ up: 37, down: 0, term: '36.º avô (37 gerações)' });
    expect(gens(ID.lourenco, ID.afonsoHenriques).up).toBe(25);
    expect(gens(ID.lourenco, ID.afonsoIII).up).toBe(22);
    expect(gens(ID.mariaRita, ID.afonsoIII).up).toBe(22);
    expect(gens(ID.lourenco, ID.afonsoHenriques).term).toBe('24.º avô (25 gerações)');
    expect(gens(ID.benedita, ID.afonsoHenriques).up).toBe(26);
  });
  it('reaches William I and Jaime II, each through three doubtful links', () => {
    for (const [id, up, term] of [
      [ID.guilhermeI, 28, '27.º avô (28 gerações)'],
      [ID.jaimeII, 21, '20.º avô (21 gerações)'],
    ] as const) {
      const k = findKinship(ID.lourenco, id)!;
      expect(k).toMatchObject({ kind: 'blood', up, down: 0, term });
      expect(k.audit).toMatchObject({ verified: up - 3, disputed: 3, total: up, gaps: 0 });
    }
    expect(depthsFromMariaRita.has(ID.jaimeII)).toBe(false);
  });
  it('reaches the founders of every royal house, and none of them by verified links alone', () => {
    for (const [id, up] of [
      [ID.arnulf, 42],
      [ID.charlesMartel, 39],
      [ID.wifredo, 34],
      [ID.rollo, 33],
      [ID.leonorAquitania, 25],
      [ID.afonsoX, 23],
      [ID.jaimeI, 23],
      [ID.barbarossa, 26],
      [ID.fredericoII, 24],
      [ID.alexiosI, 29],
      [ID.alfredGreat, 35],
      [ID.duncanI, 29],
      [ID.elCid, 28],
      [ID.sanchoIII, 29],
      [ID.guilhermeIX, 27],
      [ID.fulkV, 27],
      [ID.vladimirGrande, 31],
      [ID.jaroslavSabio, 31],
      [ID.olavoII, 31],
      [ID.haroldoII, 29],
      [ID.henriquePassarinheiro, 32],
      [ID.rogerioII, 26],
      [ID.filipeAugusto, 25],
    ] as const) {
      const k = findKinship(ID.lourenco, id)!;
      expect(k, id).toMatchObject({ kind: 'blood', up, down: 0 });
      expect(k.audit, id).toMatchObject({ verified: up - 3, disputed: 3, total: up, gaps: 0 });
      expect(findKinship(ID.lourenco, id, true)?.kind, id).not.toBe('blood');
    }
    expect(gens(ID.lourenco, ID.arnulf)).toMatchObject({ term: '41.º avô (42 gerações)', yearSpan: [580, 1993] });
    expect(gens(ID.afonsoX, 'g_30').up).toBe(6);
  });
  it('audits the Charlemagne chain hop by hop', () => {
    const k = gens(ID.lourenco, ID.charlemagne);
    expect(k.audit.summary).toBe('34/37 ligações verificadas · 27 Geneall + 1 primária + 6 arquivo · 3 duvidosas · 0 lacunas por verificar');
    expect(k.yearSpan).toEqual([747, 1993]);
  });
  it('joins Lourenço and Maria Rita at Albuquerque, nearer than D. Afonso III', () => {
    const k = gens(ID.lourenco, ID.mariaRita);
    expect(k).toMatchObject({ kind: 'blood', term: 'prima em 18.º grau (2.ª remoção)', up: 19, down: 21 });
    expect(k.commonAncestors).toContain(ID.albuquerque);
    expect(k.steps).toHaveLength(41);
    expect(k.audit).toMatchObject({ verified: 37, disputed: 3, total: 40, gaps: 0 });
    expect(gens(ID.mariaRita, ID.lourenco).term).toMatch(/em 18\.º grau \(2\.ª remoção\)$/);
  });
  it('reaches Marcelo Caetano through Arminda’s parents', () => {
    const k = gens(ID.lourenco, ID.marceloCaetano);
    expect(k).toMatchObject({ kind: 'blood', up: 4, down: 1, term: 'tio-bisavô', share: '6,25%' });
    expect(k.commonAncestors).toHaveLength(2);
    expect(k.audit).toMatchObject({ verified: 5, total: 5, gaps: 0 });
  });
  it('uses sibling, marriage and heritage links when there is no shared ancestor', () => {
    expect(gens(ID.lourenco, 'p_catarina_georgi_sousa_lopes').term).toMatch(/^(tia|tio\/tia)$/);
    expect(gens('g_32341', 'g_32343').term).toMatch(/^sogr/);
    // A recorded blood path wins over the shorter marriage path.
    expect(gens(ID.lourenco, 'g_34459').kind).toBe('blood');
    expect(gens('g_32348', 'g_32345').term).toBe('cônjuge');
    expect(closestBond(ID.lourenco, ID.mariaRita)?.term).toBe('cônjuge');
    expect(closestBond(ID.lourenco, 'g_34459')?.term).toMatch(/^sogr/);
    expect(closestBond(ID.lourenco, 'g_12287')?.term).toMatch(/^ti[oa]-av/);
    const context = findKinship(ID.lourenco, 'ctx_terrassa_matalonga')!;
    expect(context.term).toContain('filiação não provada');
    expect(context.audit.gaps).toBe(1);
    expect(findKinship(ID.lourenco, 'ctx_terrassa_matalonga', true)).toBeNull();
  });
  it('is symmetric for any pair', async () => {
    await fc.assert(
      fc.property(anyPerson, anyPerson, (a, b) => {
        const ab = findKinship(a, b)!;
        const ba = findKinship(b, a)!;
        expect(ab.steps.map((s) => s.id)).toEqual(ba.steps.map((s) => s.id).reverse());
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
        expect(steps[steps.length - 1]!.id).toBe(b);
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
    [0, 0, 'a mesma pessoa'],
    [1, 0, 'pai'],
    [2, 0, 'avô'],
    [3, 0, 'bisavô'],
    [4, 0, 'trisavô'],
    [5, 0, 'tetravô'],
    [6, 0, '5.º avô (6 gerações)'],
    [25, 0, '24.º avô (25 gerações)'],
    [37, 0, '36.º avô (37 gerações)'],
    [0, 1, 'filho'],
    [0, 2, 'neto'],
    [0, 3, 'bisneto'],
    [1, 1, 'irmão'],
    [2, 1, 'tio'],
    [3, 1, 'tio-avô'],
    [4, 1, 'tio-bisavô'],
    [1, 2, 'sobrinho'],
    [1, 3, 'sobrinho-neto'],
    [2, 2, 'primo em 1.º grau'],
    [2, 3, 'primo em 1.º grau (1.ª remoção)'],
    [19, 21, 'primo em 18.º grau (2.ª remoção)'],
    [22, 22, 'primo em 21.º grau'],
  ])('up %i, down %i is %s', (up, down, term) => expect(relativeTerm(up, down, 2, 'm')).toBe(term));

  it('agrees in gender, and gives both forms where the record states none', () => {
    expect(relativeTerm(3, 0, 2, 'f')).toBe('bisavó');
    expect(relativeTerm(37, 0, 2, 'f')).toBe('36.ª avó (37 gerações)');
    expect(relativeTerm(2, 1)).toBe('tio/tia');
    expect(relativeTerm(3, 1)).toBe('tio-avô/tia-avó');
    expect(relativeTerm(1, 0)).toBe('progenitor');
    expect(sexOf(ID.charlemagne)).toBe('m');
    expect(sexOf(ID.fernanda)).toBe('f');
    // Maria Rita's grandparents, then her brothers and sister.
    expect(['g_21604', 'g_21605', 'g_35281', 'g_35282', 'g_366535', 'g_359937', 'g_371459'].map(sexOf)).toEqual(['m', 'f', 'm', 'f', 'm', 'm', 'f']);
  });
  it('names ties by marriage', () => {
    expect(inLawTerm(['spouse'])).toBe('cônjuge');
    expect(inLawTerm(['spouse', 'sibling'], 'm')).toBe('cunhado');
    expect(inLawTerm(['sibling', 'spouse'], 'f')).toBe('cunhada');
    expect(inLawTerm(['spouse', 'parent'], 'f')).toBe('sogra');
    expect(inLawTerm(['parent', 'spouse', 'sibling', 'spouse', 'child'])).toBe('ligação por 2 casamentos');
  });
  it('never yields an English term for any pair', async () => {
    await fc.assert(
      fc.property(anyPerson, anyPerson, (a, b) => {
        expect(findKinship(a, b)!.term).not.toMatch(/\b(grand|great|cousin|uncle|aunt|sibling|spouse|parent|law|removed|child)/i);
      }),
      { numRuns: 600 },
    );
  });
});

describe('path presets', () => {
  it('opens the requested paths with notes taken from the graph', () => {
    expect(presets(false).map((p) => [p.a, p.b, p.note])).toEqual([
      [ID.lourenco, ID.charlemagne, '37 gerações'],
      [ID.lourenco, ID.arnulf, '42 gerações'],
      [ID.lourenco, ID.mariaRita, 'prima em 18.º grau (2.ª remoção) · por D. João Afonso de Albuquerque'],
      [ID.lourenco, ID.guilhermeI, '28 gerações · Rei de Inglaterra'],
      [ID.lourenco, ID.jaimeII, '21 gerações · Coroa de Aragão'],
      [ID.lourenco, ID.wifredo, '34 gerações · Condes de Barcelona'],
      [ID.lourenco, ID.rollo, '33 gerações · 1.º duque da Normandia'],
      [ID.lourenco, ID.barbarossa, '26 gerações · Sacro Império'],
      [ID.lourenco, ID.alexiosI, '29 gerações · Império Bizantino'],
      [ID.lourenco, ID.alfredGreat, '35 gerações · Reino de Wessex'],
      [ID.lourenco, ID.elCid, '28 gerações · Rodrigo Díaz de Vivar'],
      [ID.lourenco, ID.vladimirGrande, "31 gerações · Rus' de Kiev"],
      [ID.lourenco, ID.olavoII, '31 gerações · Santo Olavo'],
      [ID.lourenco, ID.haroldoII, '29 gerações · Batalha de Hastings'],
      [ID.lourenco, ID.henriquePassarinheiro, '32 gerações · Saxónia'],
      [ID.lourenco, ID.marceloCaetano, 'tio-bisavô'],
      [ID.benedita, ID.afonsoHenriques, '26 gerações'],
    ]);
  });
});

describe('royal highway', () => {
  it('runs both main lines to Benedita by consecutive parent links', () => {
    expect(lourencoLine).toHaveLength(44);
    expect(lourencoLine[0]).toBe(ID.arnulf);
    expect(lourencoLine).toEqual(expect.arrayContaining([ID.charlesMartel, ID.charlemagne, ID.hughCapet]));
    expect(mariaRitaLine).toHaveLength(24);
    for (const chain of [lourencoLine, mariaRitaLine, ...lourencoFeeders, ...mariaRitaArms])
      chain.slice(1).forEach((id, i) => {
        const link = links.find((l) => l.type === 'parent_child' && l.source === chain[i] && l.target === id);
        expect(link && highwayLinks.has(link.id), `${chain[i]} → ${id}`).toBe(true);
      });
    for (const chain of [lourencoLine, mariaRitaLine, ...mariaRitaArms]) expect(chain[chain.length - 1]).toBe(ID.benedita);
    for (const chain of lourencoFeeders) expect(lourencoLine).toContain(chain[chain.length - 1]);
  });
  it('is exactly Benedita’s recorded royal ancestry and the ancestors of its sovereigns, and the lines cover it', () => {
    expect(highwayNodes.size).toBe(254);
    for (const id of highwayNodes) expect(['recorded', 'progenitor'], id).toContain(royalStatus(id));
    const covered = new Set([lourencoLine, mariaRitaLine, ...lourencoFeeders, ...mariaRitaArms].flat());
    expect([...highwayNodes].filter((id) => !covered.has(id))).toEqual([]);
    for (const id of [ID.arnulf, ID.wifredo, ID.rollo, ID.afonsoX, ID.leonorAquitania, ID.guilhermeI, ID.jaimeII, ID.albuquerque, ID.dinis]) expect(highwayNodes.has(id), id).toBe(true);
  });
  it('gives no crown without a recorded chain', () => {
    expect(people.filter((p) => royalStatus(p.id) === 'claimed')).toHaveLength(7);
    expect(people.filter((p) => royalStatus(p.id) === 'recorded')).toHaveLength(227);
    // Santo Arnulfo to Carlos Martel, nine counts of Barcelona, five dukes of Normandy, two dukes of Aquitaine,
    // the Cid with his daughter, six of Kiev, four of Poland, Roberto Guiscardo with
    // his daughter, Santa Matilde and Ingegerd: above kings, below none.
    expect(people.filter((p) => royalStatus(p.id) === 'progenitor')).toHaveLength(36);
    for (const id of ['g_44815', 'g_44812', 'g_34458']) expect(royalStatus(id), person(id).name).toBe('recorded');
    for (const id of ['g_32340', 'g_35281', 'g_32383', 'g_32381', 'g_32379', 'g_32373', 'g_4923763']) {
      expect(person(id).isRoyal, person(id).name).toBe(false);
      expect(royalStatus(id), person(id).name).toBe('none');
    }
  });
});

describe('royal audit', () => {
  it('compares breadth, density and proximity', () => {
    const { lourenco, mariaRita } = royalAudit;
    expect(lourenco).toMatchObject({ royalGrandparents: 1, linesFromAfonsoIII: 1, through: 'só pelo pai' });
    expect(mariaRita).toMatchObject({ royalGrandparents: 3, linesFromAfonsoIII: 5, through: 'por ambos os pais' });
    expect(lourenco.grandparents.filter((g) => g.royal).map((g) => g.person.id)).toEqual([ID.fernanda]);
    expect([lourenco.grandparents.length, mariaRita.grandparents.length]).toEqual([4, 4]);
    expect(lourenco.nearest).toEqual({ generations: 21, monarchs: [ID.dinis, ID.jaimeII] });
    expect(mariaRita.nearest).toEqual({ generations: 22, monarchs: [ID.afonsoIII] });
    expect(royalAudit.beneditaBranches).toBe(4);
  });
  it('gives both convergences by degree and never puts Maria Rita nearer a monarch', () => {
    expect(royalAudit.convergences.map((c) => [c.ancestor, c.lourenco, c.mariaRita, degreeLabel(c)])).toEqual([
      [ID.albuquerque, 19, 21, '18.º grau (2.ª remoção)'],
      [ID.afonsoIII, 22, 22, '21.º grau'],
    ]);
    for (const m of royalAudit.monarchs)
      if (m.mariaRita !== null) expect(m.lourenco!, m.name).toBeLessThanOrEqual(m.mariaRita);
  });
});

describe('ancestral share', () => {
  it('halves every generation', () => {
    expect([1, 2, 3, 4, 10, 25].map(formatShare)).toEqual(['50%', '25%', '12,5%', '6,25%', '0,09766%', '2^-25']);
    for (const [id, g] of depthsFromLourenco)
      if (g > 0) expect(ancestralShares(id)[0]).toMatchObject({ generations: g, share: 2 ** -g });
    expect(ancestralShares(ID.afonsoIII).map((s) => s.generations)).toEqual([22, 22]);
    expect(ancestralShares(ID.marceloCaetano)).toEqual([]);
  });
  it('agrees with the stored generation, except where Castile’s line is stored by a longer one', () => {
    const differ = [...depthsFromLourenco].filter(([id, g]) => Math.abs(person(id).generation) !== g);
    expect(differ.map(([id]) => id).sort()).toEqual(['g_117', 'g_159', 'g_194', 'g_259', 'g_396', 'g_507', 'g_544', 'g_56', 'g_89']);
    for (const [id, g] of depthsFromLourenco) expect(generationsBack(id)).toBe(g);
    expect(ancestorDepths(ID.benedita).get(ID.lourenco)).toBe(1);
  });
});

describe('search', () => {
  it.each([
    ['charlemagne', ID.charlemagne],
    ['carlos magno', ID.charlemagne],
    ['guilherme conquistador', ID.guilhermeI],
    ['william the conqueror', ID.guilhermeI],
    ['jaime ii', ID.jaimeII],
    ['barbarossa', ID.barbarossa],
    ['friedrich barbarossa', ID.barbarossa],
    ['frederico ii', ID.fredericoII],
    ['aleixo comneno', ID.alexiosI],
    ['alexios komnenos', ID.alexiosI],
    ['alfredo o grande', ID.alfredGreat],
    ['alfred the great', ID.alfredGreat],
    ['alfred der große', ID.alfredGreat],
    ['duncan', ID.duncanI],
    ['el cid', ID.elCid],
    ['rodrigo diaz de vivar', ID.elCid],
    ['guillaume le troubadour', ID.guilhermeIX],
    ['foulques', ID.fulkV],
    ['sancho iii', ID.sanchoIII],
    ['vladimir', ID.vladimirGrande],
    ['volodymyr', ID.vladimirGrande],
    ['yaroslav', ID.jaroslavSabio],
    ['jaroslav', ID.jaroslavSabio],
    ['olaf', ID.olavoII],
    ['santo olavo', ID.olavoII],
    ['harold godwinson', ID.haroldoII],
    ['haroldo', ID.haroldoII],
    ['henry the fowler', ID.henriquePassarinheiro],
    ['heinrich der vogler', ID.henriquePassarinheiro],
    ['roger ii', ID.rogerioII],
    ['robert guiscard', 'g_57946'],
    ['philip augustus', ID.filipeAugusto],
    ['philippe auguste', ID.filipeAugusto],
    ['louis vi', 'g_54'],
    ['louis vii', 'g_98'],
    ['louis viii', 'g_171'],
    ['bela iii', 'g_7706'],
    ['andrew ii', 'g_7709'],
    ['violante da hungria', 'g_7705'],
    ['boleslaw', 'g_187393'],
    ['ingegerd', 'g_45328'],
    ['hedwig of saxony', 'g_7677'],
    ['santo arnulfo', ID.arnulf],
    ['wifredo', ID.wifredo],
    ['guifre el pilos', ID.wifredo],
    ['rollo', ID.rollo],
    ['afonso x', ID.afonsoX],
    ['leonor da aquitania', ID.leonorAquitania],
    ['lourenco matalonga', ID.lourenco],
    ['alvaro sanches', 'p_alvaro_sanches_matalonga'],
    ['alvaro duarte sanches', 'g_32341'],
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
  it('states the years it has', () => {
    expect([ID.sanchoIII, 'g_31814', 'g_224169', 'g_4154613'].map(lifespan)).toEqual(['991 – 1035', '* 1490', '† 1204', 'ano não registado']);
  });
  it('gives every person a compact label', () => {
    for (const p of people) expect(shortName(p.id).length, p.name).toBeLessThanOrEqual(40);
  });
});

describe('dossier quality', () => {
  const PLACEHOLDER = /Ancestral documentado no Geneall|Ancestral (?:fidalgo )?verificado(?: \(G| de Maria Rita)|Ancestral de Maria Rita \(G/;

  it('leaves no generic placeholder in any of the 478 dossiers', () => {
    expect(people).toHaveLength(478);
    expect(people.filter((p) => PLACEHOLDER.test(p.role) || PLACEHOLDER.test(p.bio)).map((p) => p.id)).toEqual([]);
  });
  it('writes the computed generation in every (G#) role', () => {
    const labelled = people.flatMap((p) => [...p.role.matchAll(/\(G(\d+)/g)].map((m) => ({ id: p.id, stated: Number(m[1]) })));
    expect(labelled.length).toBeGreaterThan(200);
    expect(labelled.filter(({ id, stated }) => stated !== generationsBack(id))).toEqual([]);
  });
  it('never leaves a dossier in either-or gender wording', () => {
    expect(people.filter((p) => /Irmão\/Irmã|Irmão ou irmã|Tio-avô \/ Tia-avó|cunhado\/a/.test(p.role + p.bio)).map((p) => p.id)).toEqual([]);
  });
  it('states no birth or death year in prose that the record itself leaves open', () => {
    const claims = people.filter(
      (p) =>
        (p.birthYear === null && /^Nascid[oa] (?:c\.|em) \d{3,4}/.test(p.bio)) ||
        (p.deathYear === null && /\bMorreu (?:c\.|em) \d{3,4}/.test(p.bio)),
    );
    expect(claims.map((p) => p.id)).toEqual([]);
  });
  it('keeps open the years that Geneall contradicts or cannot support', () => {
    for (const id of ['g_1169940', 'g_175751', 'g_224169', 'g_9419', 'g_2476020', 'g_4923767', 'g_281700', 'g_184346', 'g_187394'])
      expect(person(id).birthYear, id).toBeNull();
    // For the last four, the harvest carried a marriage year or an unsupported one.
    for (const id of ['g_32366', 'g_40462', 'g_40464', 'g_40490', 'g_178002', 'g_1614567']) expect(person(id).deathYear, id).toBeNull();
  });
});

describe('disputed parentages', () => {
  it('flags every route from Lourenço to a sovereign, and none from Maria Rita', () => {
    // Guards the claim in the royal audit: his whole royal line is unproven, hers does not depend on it.
    const reach = (from: string) => {
      const seen = new Set([from]);
      for (const id of seen)
        for (const n of neighbors(id))
          if (n.relation === 'parent' && !crossesDisputed([{ link: n.link }])) seen.add(n.id);
      return [...seen].filter(isSovereign);
    };
    expect(reach(ID.lourenco)).toEqual([]);
    expect(reach(ID.mariaRita)).toContain(ID.afonsoIII);
    expect(ancestorDepths(ID.mariaRita).has(ID.pedroGil) || ancestorDepths(ID.mariaRita).has(ID.juanaPrades)).toBe(false);
  });
  it('each carry their reason, which a path through them spells out once', () => {
    expect(links.filter((l) => l.verification === 'disputed').map((l) => l.id).sort()).toEqual(Object.keys(DISPUTED_REASONS).sort());
    const note = disputedNote(findKinship(ID.lourenco, ID.dinis)!.steps);
    expect(note).toMatch(/3 filiações.*Tancos/);
    expect(note!.match(/Braamcamp Freire/g)).toHaveLength(1);
    expect(disputedNote(findKinship(ID.mariaRita, ID.dinis)?.steps ?? [])).toBeNull();
  });
  it('sit above a Sanches line that parish registers prove from 1629 to 1802', () => {
    const line = ['g_32362', 'g_32364', 'g_32366', 'g_32368', 'g_32370', 'g_32372', 'p_julio_liberal_minister'];
    for (const [i, child] of line.slice(1).entries()) {
      expect(links.find((l) => l.id === `${line[i]}--parent_child--${child}`)?.verification, child).toBe('archival_verified');
      expect(person(child).sources.some((s) => s.url.startsWith('https://digitarq.arquivos.pt/')), child).toBe(true);
    }
  });
  it('follow the registers, not Geneall, on whose parents Manuel Machado and Rosa Maria were', () => {
    // The 1785 marriage names them as Páscoa's parents; a 1786 baptism makes them a Bernardo's maternal grandparents.
    const childrenOf = (id: string) => links.filter((l) => l.type === 'parent_child' && l.source === id).map((l) => l.target);
    for (const id of ['g_1524343', 'g_1523646']) expect(childrenOf(id), id).toEqual(['g_32373']);
  });
  it('vanish with the filter from crowns, the royal way, siblings, partners and quick steps', () => {
    const way = highway(true);
    for (const id of [ID.lourenco, ID.fernanda, ID.pedroGil, ID.juanaPrades]) {
      expect(royalStatus(id), id).toBe('recorded');
      expect(royalStatus(id, true), id).not.toBe('recorded');
      expect(way.nodes.has(id), id).toBe(false);
    }
    for (const id of [ID.benedita, ID.mariaRita, ID.afonsoIII]) expect(way.nodes.has(id), id).toBe(true);
    for (const id of Object.keys(DISPUTED_REASONS)) expect(way.links.has(id), id).toBe(false);
    const ids = (list: { id: string }[]) => list.map((p) => p.id);
    expect(ids(siblingsOf(ID.pedroGil))).toContain('g_856');
    expect(siblingsOf(ID.pedroGil, true)).toEqual([]);
    expect(ids(siblingsOf('g_856', true))).not.toContain(ID.pedroGil);
    expect(partnersOf('g_32360').map((p) => p.person.id)).toEqual(['g_32361']);
    expect(partnersOf('g_32360', true)).toEqual([]);
    expect(ids(quickSteps(ID.pedroGil, true))).not.toContain('g_856');
    expect(presets(true).find((p) => p.b === ID.charlemagne)!.note).toMatch(/cônjuge/);
  });
  it('leave no blood path when only verified links count', () => {
    const verified = findKinship(ID.lourenco, ID.charlemagne, true);
    expect(verified?.kind).toBe('relation'); // by marriage, through Maria Rita
    expect(verified!.steps.every((s) => !s.link || isVerified(s.link.verification))).toBe(true);
    expect(findKinship(ID.mariaRita, ID.charlemagne, true)).toMatchObject({ kind: 'blood', up: 37 });
    expect(ancestralShares(ID.charlemagne, true).map((s) => s.descendant)).toEqual(['Maria Rita']);
  });
});
