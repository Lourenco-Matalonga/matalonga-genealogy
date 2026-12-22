import { ancestorDepths, depthsFromLourenco } from './generation';
import { ID, links, people } from './graph';
import { descentLine } from './pathfinder';

/** Recorded sovereigns: the founders from whom royal descent is measured. */
const sovereigns = new Set(
  people.filter((p) => /\b(rei|rainha|imperador)\b/i.test(p.name)).map((p) => p.id),
);
export const isSovereign = (id: string): boolean => sovereigns.has(id);

/** Everyone above a sovereign: Santo Arnulfo, the counts of Barcelona, the dukes of Normandy. */
const aboveSovereigns = new Set([...sovereigns].flatMap((id) => [...ancestorDepths(id).keys()]));

/**
 * `recorded`: a chain of parent links in this database reaches a sovereign.
 * `progenitor`: an ancestor of sovereigns, with none recorded above. Part of the line, but not crowned.
 * `claimed`: the dataset flags royal descent but holds no connecting chain, so no crown is drawn.
 */
export type RoyalStatus = 'none' | 'recorded' | 'progenitor' | 'claimed';
const statusIndex = new Map(
  people.map((p): [string, RoyalStatus] => {
    if ([...ancestorDepths(p.id).keys()].some(isSovereign)) return [p.id, 'recorded'];
    return [p.id, aboveSovereigns.has(p.id) ? 'progenitor' : p.isRoyal ? 'claimed' : 'none'];
  }),
);
export const royalStatus = (id: string): RoyalStatus => statusIndex.get(id) ?? 'none';

/** Benedita, her ancestors on a recorded chain from a sovereign, and the sovereigns' own ancestors. */
export const highwayNodes: ReadonlySet<string> = new Set(
  [...ancestorDepths(ID.benedita).keys()].filter((id) => ['recorded', 'progenitor'].includes(royalStatus(id))),
);
export const highwayLinks: ReadonlySet<string> = new Set(
  links
    .filter((l) => l.type === 'parent_child' && highwayNodes.has(l.source) && highwayNodes.has(l.target))
    .map((l) => l.id),
);

/** Santo Arnulfo → Lourenço, through Charlemagne, and D. Afonso III → Maria Rita, both closing on Benedita. */
export const lourencoLine: readonly string[] = [
  ...descentLine(ID.arnulf, ID.lourenco),
  ID.benedita,
];
export const mariaRitaLine: readonly string[] = [
  ...descentLine(ID.afonsoIII, ID.mariaRita),
  ID.benedita,
];

/** Other royal lines that flow into Lourenço's, each ending on the person where it joins. */
export const lourencoFeeders: readonly (readonly string[])[] = [
  ID.rollo,
  ID.leonorAquitania,
  ID.fernandoI,
  ID.urraca,
  ID.wifredo,
].map((founder) => {
  const line = descentLine(founder, ID.lourenco);
  return line.slice(0, line.findIndex((id) => lourencoLine.includes(id)) + 1);
});

/** Maria Rita's remaining royal arms: [founder, ancestor the line must pass through]. */
const MARIA_RITA_ARMS: readonly (readonly [string, string])[] = [
  [ID.afonsoIII, 'g_35196'], // Sousa Chichorro and Abreu Coutinho
  [ID.albuquerque, 'g_40464'], // Albuquerque and Macedo
  [ID.sanchoIV, 'g_21605'], // Maria Judite Lobo Bandeira
  [ID.afonsoIII, 'g_35282'], // Isabel Cerveira Pinto
  [ID.afonsoIII, 'g_44815'], // Maria Madalena Pereira de Castro, by Calheiros e Menezes
];
export const mariaRitaArms: readonly (readonly string[])[] = MARIA_RITA_ARMS.map(([founder, via]) => [
  ...descentLine(founder, via),
  ...descentLine(via, ID.mariaRita).slice(1),
  ID.benedita,
]);

/** Position on Lourenço's line, counted in generations, for any of his ancestors. */
export const generationOnTrunk = (id: string): number =>
  depthsFromLourenco.get(lourencoLine[0]!)! - (depthsFromLourenco.get(id) ?? -1);
