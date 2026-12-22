import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { collaterals, isCollateral, parentsOf, partnersOf } from '../family';
import { ancestorDepths, depthsFromLourenco, depthsFromMariaRita } from '../generation';
import { ID, neighbors, people, person, related } from '../graph';
import { ascentBadge, LINEAGE_IDS, LINEAGES, lineageOf, lineageSummary, lineageThrough, locateInArm, royalHorizon } from '../lineages';
import { givenName } from '../names';
import { isSovereign, royalStatus } from '../royal';
import { nextTrail } from '../trail';

const anyPerson = fc.constantFrom(...people.map((p) => p.id));
const adjacent = (a: string, b: string) => neighbors(a).some((n) => n.id === b);
const isChildOf = (child: string, parent: string) => related(child, 'parent').some((p) => p.id === parent);

describe('nextTrail', () => {
  it('always ends on the new person, repeats no one and links neighbour to neighbour', async () => {
    await fc.assert(
      fc.property(fc.array(anyPerson, { minLength: 1, maxLength: 12 }), (moves) => {
        let trail: string[] = [ID.lourenco];
        for (const id of moves) {
          trail = nextTrail(trail, id);
          expect(trail[0]).toBe(ID.lourenco);
          expect(trail.at(-1)).toBe(id);
          expect(new Set(trail).size).toBe(trail.length);
          trail.slice(1).forEach((p, i) => expect(adjacent(trail[i]!, p), `${trail[i]} → ${p}`).toBe(true));
        }
      }),
      { numRuns: 400 },
    );
  });
  it('holds the same when every move is to a relative, as on screen', async () => {
    await fc.assert(
      fc.property(fc.array(fc.nat(50), { maxLength: 40 }), (choices) => {
        let trail: string[] = [ID.lourenco];
        for (const c of choices) {
          const options = neighbors(trail.at(-1)!);
          const { id } = options[c % options.length]!;
          const before = trail;
          trail = nextTrail(trail, id);
          expect(trail).toEqual(before.includes(id) ? before.slice(0, before.indexOf(id) + 1) : [...before, id]);
        }
      }),
    );
  });
  it('climbs to Charlemagne one person at a time', () => {
    const chain = lineageOf('carlos-magno').arms[0]!.chain;
    expect(chain.slice(1).reduce(nextTrail, [ID.lourenco] as string[])).toEqual(chain);
    expect(nextTrail([ID.lourenco], ID.charlemagne)).toEqual(chain);
  });
});

describe('lineages', () => {
  it('are the six threads, each an unbroken line of recorded parents', () => {
    expect(LINEAGES.map((l) => l.id)).toEqual([...LINEAGE_IDS]);
    for (const l of LINEAGES)
      for (const arm of l.arms) {
        expect(new Set(arm.chain).size).toBe(arm.chain.length);
        arm.chain.slice(1).forEach((parent, i) => expect(isChildOf(arm.chain[i]!, parent), `${l.id}: ${arm.chain[i]}`).toBe(true));
        if (arm.context) {
          expect(person(arm.context).verification).toBe('heritage_context');
          expect(related(arm.chain.at(-1)!, 'heritage').map((p) => p.id)).toContain(arm.context);
        }
      }
  });
  it('matalonga, sousa-lopes and pollmann-georgi follow the family', () => {
    const [m, , s, p] = LINEAGES.map((l) => l.arms[0]!);
    expect(m!.chain).toEqual([ID.lourenco, ID.joseMaria, ID.luisFrancisco]);
    expect(m!.context).toBe('ctx_terrassa_matalonga');
    expect(s!.chain).toEqual([ID.lourenco, ID.joana, ID.manuelFrancisco, 'p_manuel_sousa_lopes']);
    expect(partnersOf('p_manuel_sousa_lopes').map((x) => x.person.id)).toEqual(['p_elvira_nogueira_sousa_lopes']);
    expect(lineageOf('sousa-lopes').title).toBe('Nogueira de Sousa Lopes · 9 irmãos');
    expect(p!.chain).toEqual([ID.lourenco, ID.joana, ID.karin]);
    expect(p!.context).toBe('ctx_johannes_pollmann_georgi');
    expect(lineageOf('pollmann-georgi').members).toContain('p_klaus_pollmann_georgi');
  });
  it('carlos-magno counts exactly the generations of the pedigree', () => {
    const l = lineageOf('carlos-magno');
    const { chain, joins } = l.arms[0]!;
    expect(l.generations).toBe(depthsFromLourenco.get(ID.charlemagne));
    expect(chain).toHaveLength(38);
    chain.forEach((id, g) => expect(depthsFromLourenco.get(id), id).toBe(g));
    const entry = (founder: string) => [...joins].find(([, lines]) => lines.some((x) => x[0] === founder))?.[0];
    expect(entry(ID.guilhermeI)).toBe(ID.afonsoIII);
    expect(entry(ID.jaimeII)).toBe('g_31810');
  });
  it('joins every feeder line to its person by a recorded parent', () => {
    for (const { arms } of LINEAGES)
      for (const { chain, joins } of arms)
        for (const [at, lines] of joins)
          for (const line of lines) {
            expect(chain).toContain(at);
            expect(chain).not.toContain(line.at(-1));
            [...line, at].slice(1).forEach((child, i) => expect(isChildOf(child, line[i]!)).toBe(true));
          }
  });
  it('abreu-coutinho runs from Maria Rita through each royal grandparent to a monarch', () => {
    const { arms } = lineageOf('abreu-coutinho');
    expect(arms.map((a) => a.label)).toEqual(['Abreu Coutinho', 'Lobo Bandeira', 'Cerveira Pinto']);
    expect(arms.map((a) => a.chain[2])).toEqual(['g_21604', 'g_21605', 'g_35282']);
    for (const { chain } of arms) {
      expect(chain[0]).toBe(ID.mariaRita);
      expect(isSovereign(chain.at(-1)!)).toBe(true);
    }
  });
  it('convergencia joins both arms at the nearest shared ancestor and at Benedita', () => {
    const { arms, braid, generations } = lineageOf('convergencia');
    expect(braid).toEqual({ apex: ID.albuquerque, foot: ID.benedita });
    expect(person(braid!.apex).birthYear).toBe(1310);
    const depths = [depthsFromLourenco, depthsFromMariaRita].map((d) => d.get(ID.albuquerque)!);
    arms.forEach(({ chain }, i) => {
      expect(isChildOf(ID.benedita, chain[0]!)).toBe(true);
      expect(isChildOf(chain.at(-1)!, ID.albuquerque)).toBe(true);
      expect(chain).toHaveLength(depths[i]!);
    });
    expect(arms.map((a) => a.chain[0])).toEqual([ID.lourenco, ID.mariaRita]);
    expect(generations).toBe(22);
  });
  it('summarise themselves in Portuguese, with a span only where years are recorded', () => {
    expect(lineageSummary(lineageOf('matalonga'))).toBe('15 pessoas · 2 gerações · 1836–1993');
    expect(lineageSummary(lineageOf('pollmann-georgi'))).toBe('14 pessoas · 2 gerações');
    for (const id of [ID.dinis, ID.fernanda, ID.guilhermeI, 'p_elvira_nogueira_sousa_lopes']) expect(lineageThrough(id), id).not.toBeNull();
    expect(lineageThrough('g_216960')).toBeNull();
  });
  it('locates every person matched by lineageThrough on a visible row or auto-opened join', () => {
    let joinMatches = 0;
    for (const p of people) {
      const hit = lineageThrough(p.id);
      if (!hit) continue;
      const arm = hit.lineage.arms[hit.arm]!;
      const loc = locateInArm(arm, p.id);
      expect(loc, p.name).not.toBeNull();
      expect(arm.chain, p.name).toContain(loc!.row);
      if (loc!.joinIndex !== null) {
        joinMatches++;
        expect(arm.joins.get(loc!.row)?.[loc!.joinIndex], p.name).toContain(p.id);
      } else {
        const visible = loc!.row === p.id || partnersOf(loc!.row).some((s) => s.person.id === p.id);
        expect(visible, p.name).toBe(true);
      }
    }
    expect(joinMatches).toBeGreaterThanOrEqual(16);
    expect(locateInArm(lineageOf('carlos-magno').arms[0]!, ID.guilhermeI)).toEqual({ row: ID.afonsoIII, joinIndex: expect.any(Number) });
    expect(locateInArm(lineageOf('carlos-magno').arms[0]!, ID.jaimeII)).toEqual({ row: 'g_31810', joinIndex: expect.any(Number) });
  });
  it('says how far a royal arm runs past the filtered mesh', () => {
    expect(royalHorizon('silva_sanches', 6)).toEqual({ lineage: 'carlos-magno', founder: ID.charlemagne, beyond: 31 });
    expect(royalHorizon('abreu_coutinho', 6)).toMatchObject({ founder: ID.afonsoIII, beyond: 16 });
    expect(royalHorizon('matalonga', 6)).toBeNull();
  });
});

describe('ascent badge', () => {
  it('matches the graph for all 221 people', () => {
    expect(people).toHaveLength(221);
    for (const { id, name } of people) {
      const badge = ascentBadge(id);
      const royal = royalStatus(id) === 'recorded';
      if (badge?.kind === 'royal') {
        expect(royal, name).toBe(true);
        expect(isSovereign(badge.founder!), name).toBe(true);
        expect(ancestorDepths(id).get(badge.founder!), name).toBe(badge.value);
        expect(badge.value, name).toBeGreaterThan(0);
      } else {
        // No crown, or a monarch with no monarch above them.
        expect(!royal || isSovereign(id), name).toBe(true);
        expect(badge?.founder ?? null, name).toBeNull();
      }
      if (badge?.kind === 'children') expect(related(id, 'child'), name).toHaveLength(badge.value);
      if (badge?.kind === 'ascent') expect(Math.max(...ancestorDepths(id).values()), name).toBe(badge.value);
      if (badge) expect(badge.text, name).toContain(String(badge.value));
      else expect(neighbors(id).some((n) => n.relation === 'parent' || n.relation === 'child'), name).toBe(false);
    }
  });
  it('reads as designed', () => {
    expect(ascentBadge(ID.fernanda)?.text).toBe('↑ 35 ger. até Carlos Magno');
    expect(ascentBadge('p_benedita_irma_matalonga')?.text).toBe('↑ 21 ger. até D. Dinis');
    expect(ascentBadge('p_manuel_sousa_lopes')?.text).toBe('9 filhos');
  });
});

describe('family', () => {
  it('lists a father before a mother and never two of either', () => {
    expect(parentsOf(ID.lourenco).map((p) => [p.person.id, p.sex])).toEqual([[ID.joseMaria, 'm'], [ID.joana, 'f']]);
    for (const p of people) {
      const sexes = parentsOf(p.id).map((x) => x.sex);
      expect(sexes[0] !== undefined && sexes[0] === sexes[1], p.name).toBe(false);
      expect(sexes[0] === 'f' && sexes.length === 2, p.name).toBe(false);
    }
  });
  it('folds everyone outside the two pedigrees beside exactly one brother or sister', () => {
    const folded = [...collaterals.values()].flat();
    expect(new Set(folded).size).toBe(folded.length);
    const outside = people.filter((p) => !ancestorDepths(ID.benedita).has(p.id) && p.verification !== 'heritage_context');
    expect([...isCollateral].sort()).toEqual(outside.map((p) => p.id).sort());
    expect(collaterals.get(ID.manuelFrancisco)).toHaveLength(8);
    expect(collaterals.get(ID.lourenco)).toHaveLength(2);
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
    ['ctx_terrassa_matalonga', 'Casa Matalonga'],
  ])('%s is %s', (id, name) => expect(givenName(id)).toBe(name));
  it('stay short, and never end on a particle', () => {
    for (const p of people) {
      expect(givenName(p.id).length, p.name).toBeLessThanOrEqual(20);
      expect(givenName(p.id), p.name).not.toMatch(/ (de|da|do|e|y)$|^$/);
    }
  });
});
