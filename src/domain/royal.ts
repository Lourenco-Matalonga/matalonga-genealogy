import { ancestorDepths, depthsFromLourenco } from './generation';
import { ID, links, people } from './graph';
import { descentLine } from './pathfinder';

/** Recorded sovereigns: the founders from whom royal descent is measured. */
const sovereigns = new Set(
  people.filter((p) => /\b(rei|rainha|imperador)\b/i.test(p.name)).map((p) => p.id),
);
export const isSovereign = (id: string): boolean => sovereigns.has(id);

/**
 * `recorded`: a chain of parent links in this database reaches a sovereign.
 * `progenitor`: an ancestor of sovereigns, with none recorded above. Part of the line, but not crowned.
 * `claimed`: the dataset flags royal descent but holds no connecting chain, so no crown is drawn.
 */
export type RoyalStatus = 'none' | 'recorded' | 'progenitor' | 'claimed';

interface Highway {
  status: ReadonlyMap<string, RoyalStatus>;
  /** Benedita, her ancestors on a recorded chain from a sovereign, and the sovereigns' own ancestors. */
  nodes: ReadonlySet<string>;
  links: ReadonlySet<string>;
}
function buildHighway(verifiedOnly: boolean): Highway {
  // Santo Arnulfo, the counts of Barcelona, the dukes of Normandy.
  const aboveSovereigns = new Set([...sovereigns].flatMap((id) => [...ancestorDepths(id, verifiedOnly).keys()]));
  const status = new Map(
    people.map((p): [string, RoyalStatus] => {
      if ([...ancestorDepths(p.id, verifiedOnly).keys()].some(isSovereign)) return [p.id, 'recorded'];
      return [p.id, aboveSovereigns.has(p.id) ? 'progenitor' : p.isRoyal ? 'claimed' : 'none'];
    }),
  );
  const nodes = new Set(
    [...ancestorDepths(ID.benedita, verifiedOnly).keys()].filter((id) => ['recorded', 'progenitor'].includes(status.get(id)!)),
  );
  const onHighway = links.filter(
    (l) =>
      l.type === 'parent_child' && nodes.has(l.source) && nodes.has(l.target) && !(verifiedOnly && l.verification === 'disputed'),
  );
  return { status, nodes, links: new Set(onHighway.map((l) => l.id)) };
}
const everyLink = buildHighway(false);
const verifiedLinks = buildHighway(true);

/** The royal lines, with or without the doubtful parentages. */
export const highway = (verifiedOnly: boolean): Highway => (verifiedOnly ? verifiedLinks : everyLink);
export const royalStatus = (id: string, verifiedOnly = false): RoyalStatus => highway(verifiedOnly).status.get(id) ?? 'none';
export const highwayNodes = everyLink.nodes;
export const highwayLinks = everyLink.links;

/** Santo Arnulfo → Lourenço, through Charlemagne, and D. Afonso III → Maria Rita, both closing on Benedita. */
export const lourencoLine: readonly string[] = [
  ...descentLine(ID.arnulf, ID.lourenco),
  ID.benedita,
];
export const mariaRitaLine: readonly string[] = [
  ...descentLine(ID.afonsoIII, ID.mariaRita),
  ID.benedita,
];

/** Through `via`, for a founder with more than one line down. */
const lineThrough = (founder: string, via: string, descendant: string): string[] => [
  ...descentLine(founder, via),
  ...descentLine(via, descendant).slice(1),
];

/** Lourenço's other royal lines: [founder, ancestor the line must pass through]. */
const LOURENCO_FEEDERS: readonly (readonly [string, string])[] = [
  [ID.rollo, ID.guilhermeI],
  [ID.guilhermeIX, ID.leonorAquitania],
  [ID.fulkV, 'g_97'], // Anjou and Jerusalem, by Godofredo Plantageneta
  [ID.alfredGreat, 'g_47'], // Wessex, by Santa Margarida and Matilde da Escócia
  [ID.duncanI, 'g_9422'], // Scotland
  [ID.elCid, 'g_139'], // Navarre and Castile, by Afonso VIII
  [ID.sanchoIII, ID.fernandoI],
  [ID.urraca, ID.afonsoX],
  [ID.barbarossa, 'g_7704'], // Hohenstaufen, by Beatriz da Suábia and Castile
  [ID.barbarossa, ID.fredericoII], // Hohenstaufen, by Sicily and Aragon
  [ID.alexiosI, 'g_11756'], // Byzantium, by Irene Angelina
  [ID.wifredo, ID.jaimeII],
  ['g_54', 'g_493'], // Capetians and Anjou of Naples, by Branca de Anjou
  [ID.vladimirGrande, 'g_187389'], // Kiev and Poland, by Dobronega Maria
  [ID.vladimirGrande, 'g_187394'], // Kiev and Poland, by Jaroslav I and Zbislava
  ['g_45328', 'g_187394'], // Sweden, by Ingegerd
  [ID.haroldoII, 'g_7705'], // The last Anglo-Saxon king, by Kiev and Hungary
  [ID.olavoII, ID.barbarossa], // Norway, by Saxony and Bavaria
  [ID.henriquePassarinheiro, ID.hughCapet], // Saxony, by Edviges
  ['g_12317', ID.hughCapet],
  [ID.rogerioII, ID.fredericoII], // Norman Sicily, by Constança
  ['g_57946', 'g_8411'], // Norman Apulia, by Mafalda
];
/** Each ends on the person where it joins Lourenço's line. */
export const lourencoFeeders: readonly (readonly string[])[] = LOURENCO_FEEDERS.map(([founder, via]) => {
  const line = lineThrough(founder, via, ID.lourenco);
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
  ...lineThrough(founder, via, ID.mariaRita),
  ID.benedita,
]);

/** Position on Lourenço's line, counted in generations, for any of his ancestors. */
export const generationOnTrunk = (id: string): number =>
  depthsFromLourenco.get(lourencoLine[0]!)! - (depthsFromLourenco.get(id) ?? -1);
