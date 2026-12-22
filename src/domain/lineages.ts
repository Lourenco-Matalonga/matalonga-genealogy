import { count } from './format';
import { ancestorDepths, depthsFromLourenco } from './generation';
import { partnersOf, recordedDepth } from './family';
import { ID, person, related, siblingsOf } from './graph';
import { knownAs, shortName } from './names';
import { descentLine, findKinship } from './pathfinder';
import { isSovereign, lourencoFeeders, lourencoLine, mariaRitaArms, mariaRitaLine, royalStatus } from './royal';
import type { HouseId } from './schema';

export const LINEAGE_IDS = [
  'matalonga',
  'carlos-magno',
  'sousa-lopes',
  'pollmann-georgi',
  'abreu-coutinho',
  'convergencia',
] as const;
export type LineageId = (typeof LINEAGE_IDS)[number];

export interface LineageArm {
  key: string;
  label: string;
  /** Whose generations are counted: the first person of the chain. */
  base: string;
  /** Youngest first, each the child of the next. */
  chain: readonly string[];
  /** Historical context past the last recorded ancestor. Never a descent. */
  context: string | null;
  /** Other royal lines that join at a person of this chain, founder first. */
  joins: ReadonlyMap<string, readonly (readonly string[])[]>;
}

export interface Lineage {
  id: LineageId;
  title: string;
  house: HouseId;
  royal: boolean;
  /** Tabs, except in `convergencia`, where the two arms run side by side. */
  arms: readonly LineageArm[];
  /** `convergencia` only: the shared ancestor above both arms and the child who closes them. */
  braid: { apex: string; foot: string } | null;
  /** Everyone the thread shows: the line, spouses, brothers and sisters, joining lines and context. */
  members: ReadonlySet<string>;
  /** Longest descent in the thread. */
  generations: number;
  years: readonly [number, number];
}

/** From a descendant up to an ancestor. */
const ascent = (from: string, to: string): string[] => descentLine(to, from).reverse();

interface ArmSpec {
  key?: string;
  label?: string;
  chain: readonly string[];
  context?: string | null;
  joining?: readonly (readonly string[])[];
}

function arm({ key = 'linha', label = '', chain, context = null, joining = [] }: ArmSpec): LineageArm {
  const joins = new Map<string, (readonly string[])[]>();
  const onChain = new Set(chain);
  for (const line of joining) {
    // The final run they share: two lines may also start from the same founder.
    const at = line.findLastIndex((id) => !onChain.has(id)) + 1;
    const where = line[at];
    if (where !== undefined && at > 0) joins.set(where, [...(joins.get(where) ?? []), line.slice(0, at)]);
  }
  return { key, label, base: chain[0]!, chain, context, joins };
}

function lineage(
  id: LineageId,
  title: string,
  house: HouseId,
  arms: readonly LineageArm[],
  braid: Lineage['braid'] = null,
): Lineage {
  const members = new Set<string>(braid ? [braid.apex, braid.foot] : []);
  for (const a of arms) {
    for (const p of a.chain) {
      members.add(p);
      if (braid) continue;
      for (const s of siblingsOf(p)) members.add(s.id);
      for (const s of partnersOf(p)) members.add(s.person.id);
    }
    for (const p of [...a.joins.values()].flat(2)) members.add(p);
    if (a.context) members.add(a.context);
  }
  const years = [...members].map((m) => person(m).birthYear).filter((y): y is number => y !== null);
  return {
    id,
    title,
    house,
    royal: arms.some((a) => isSovereign(a.chain.at(-1)!)) || braid !== null,
    arms,
    braid,
    members,
    // A braid leaves apex and foot out of its arms: one step more at each end.
    generations: Math.max(...arms.map((a) => a.chain.length)) + (braid ? 1 : -1),
    years: [Math.min(...years), Math.max(...years)],
  };
}

const contextOf = (id: string): string => related(id, 'heritage')[0]!.id;

/** Without Benedita, and from Maria Rita upwards. */
const upFromMariaRita = (line: readonly string[]): string[] => line.slice(0, -1).toReversed();
const mariaRitaRoyal = [mariaRitaLine, ...mariaRitaArms];
function grandparentArm(key: string, label: string, grandparent: string, through = grandparent): LineageArm {
  const main = mariaRitaRoyal.find((line) => line.includes(through))!;
  const others = mariaRitaRoyal.filter((line) => line !== main && line.includes(grandparent));
  return arm({ key, label, chain: upFromMariaRita(main), joining: others.map((line) => line.slice(0, -1)) });
}

const meeting = findKinship(ID.lourenco, ID.mariaRita)!;
const apex = meeting.commonAncestors[0]!;
const shared = meeting.steps.map((s) => s.id);
const apexAt = shared.indexOf(apex);

/** The six threads of the archive, each derived from the graph. */
export const LINEAGES: readonly Lineage[] = [
  lineage('matalonga', 'Matalonga y Planas', 'matalonga', [
    arm({ chain: ascent(ID.lourenco, ID.luisFrancisco), context: contextOf(ID.luisFrancisco) }),
  ]),
  lineage('carlos-magno', 'Silva Sanches → Carlos Magno', 'silva_sanches', [
    arm({ chain: lourencoLine.slice(0, -1).toReversed(), joining: lourencoFeeders }),
  ]),
  lineage(
    'sousa-lopes',
    `Nogueira de Sousa Lopes · ${siblingsOf(ID.manuelFrancisco).length + 1} irmãos`,
    'sousa_lopes',
    [arm({ chain: ascent(ID.lourenco, 'p_manuel_sousa_lopes') })],
  ),
  lineage('pollmann-georgi', 'Pollmann Georgi', 'pollmann_georgi', [
    arm({ chain: ascent(ID.lourenco, ID.karin), context: contextOf(ID.karin) }),
  ]),
  lineage('abreu-coutinho', 'Abreu Coutinho · 3 avós reais', 'abreu_coutinho', [
    grandparentArm('abreu-coutinho', 'Abreu Coutinho', 'g_21604', 'g_35196'),
    grandparentArm('lobo-bandeira', 'Lobo Bandeira', 'g_21605'),
    grandparentArm('cerveira-pinto', 'Cerveira Pinto', 'g_35282'),
  ]),
  lineage(
    'convergencia',
    'Convergência em Benedita',
    'matalonga',
    [
      arm({ key: 'lourenco', label: 'Lourenço', chain: shared.slice(0, apexAt) }),
      arm({ key: 'maria-rita', label: 'Maria Rita', chain: shared.slice(apexAt + 1).reverse() }),
    ],
    { apex, foot: ID.benedita },
  ),
];
const byId = new Map(LINEAGES.map((l) => [l.id, l]));
export const lineageOf = (id: LineageId): Lineage => byId.get(id)!;

export interface ArmLocation {
  /** The row on `arm.chain` to scroll to. */
  row: string;
  /** Index inside `arm.joins.get(row)` to auto-open when the person is on a joining line. */
  joinIndex: number | null;
}

/** Where a person appears inside a lineage arm, or null if this arm does not show them. */
export function locateInArm(arm: LineageArm, id: string): ArmLocation | null {
  if (arm.chain.includes(id)) return { row: id, joinIndex: null };
  for (const [at, lines] of arm.joins) {
    const joinIndex = lines.findIndex((line) => line.includes(id));
    if (joinIndex >= 0) return { row: at, joinIndex };
  }
  const founder = arm.chain.at(-1);
  if (founder && partnersOf(founder).some((p) => p.person.id === id)) return { row: founder, joinIndex: null };
  return null;
}

/** The thread that runs through a person, and which of its arms, if any does. */
export function lineageThrough(id: string): { lineage: Lineage; arm: number } | null {
  for (const l of LINEAGES) {
    if (l.braid) continue;
    const at = l.arms.findIndex((a) => locateInArm(a, id) !== null);
    if (at >= 0) return { lineage: l, arm: at };
  }
  return null;
}

/** "15 pessoas · 2 gerações · 1836–1993". The span needs two recorded years. */
export function lineageSummary({ members, generations, years: [from, to] }: Lineage): string {
  const parts = [count(members.size, 'pessoa', 'pessoas'), count(generations, 'geração', 'gerações')];
  if (from !== to) parts.push(`${from}–${to}`);
  return parts.join(' · ');
}

export interface AscentBadge {
  kind: 'royal' | 'ascent' | 'children';
  text: string;
  /** Generations climbed, or children counted. */
  value: number;
  /** The monarch a royal badge names. */
  founder: string | null;
}

const trunk = new Set(lourencoLine);
/** Children enough to say more about a person than a short recorded ascent does. */
const LARGE_FAMILY = 3;

/**
 * What climbing from here leads to. Royal lines are only claimed where a recorded chain exists:
 * Lourenço's trunk is measured to Charlemagne, everyone else to their nearest monarch.
 */
export function ascentBadge(id: string): AscentBadge | null {
  const depths = ancestorDepths(id);
  if (royalStatus(id) === 'recorded') {
    const toCharlemagne = depths.get(ID.charlemagne);
    const nearest = [...depths].filter(([a, d]) => d > 0 && isSovereign(a)).sort((a, b) => a[1] - b[1])[0];
    const goal = trunk.has(id) && toCharlemagne ? ([ID.charlemagne, toCharlemagne] as const) : nearest;
    if (goal) {
      const [founder, value] = goal;
      const name = (knownAs(founder) ?? shortName(founder)).split(',')[0]!;
      return { kind: 'royal', text: `↑ ${value} ger. até ${name}`, value, founder };
    }
  }
  const children = related(id, 'child').length;
  const depth = recordedDepth(id);
  const family = (n: number): AscentBadge => ({ kind: 'children', text: count(n, 'filho', 'filhos'), value: n, founder: null });
  if (children >= LARGE_FAMILY || (depth === 0 && children > 0)) return family(children);
  return depth > 0 ? { kind: 'ascent', text: `↑ ${count(depth, 'ger. registada', 'ger. registadas')}`, value: depth, founder: null } : null;
}

/** Where a house's royal arm goes past the generations a filtered mesh can show. */
export function royalHorizon(
  house: HouseId,
  shown: number,
): { lineage: LineageId; founder: string; beyond: number } | null {
  const [lineage, from, founder] =
    house === 'silva_sanches'
      ? (['carlos-magno', ID.lourenco, ID.charlemagne] as const)
      : house === 'abreu_coutinho'
        ? (['abreu-coutinho', ID.mariaRita, ID.afonsoIII] as const)
        : [];
  if (!lineage) return null;
  const beyond = ancestorDepths(from).get(founder)! - shown;
  return beyond > 0 ? { lineage, founder, beyond } : null;
}

/** Total generations of the longest recorded line, for "G21 / 37". */
export const DEEPEST_GENERATION = depthsFromLourenco.get(ID.charlemagne)!;
