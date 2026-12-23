import { ancestorDepths } from '../domain/generation';
import { ID, person } from '../domain/graph';
import {
  generationOnTrunk,
  highwayNodes,
  lourencoFeeders,
  lourencoLine,
  mariaRitaArms,
  mariaRitaLine,
} from '../domain/royal';
import { degreeLabel, royalAudit } from '../domain/royalAudit';
import { placementYear } from '../layout/chronos';
import { clamp, easeInOut, lerp } from './geometry';

const FLY_MS = 1700;
const TRUNK_MS = 8300;
const SPLIT_MS = 500;
const DUAL_MS = 6500;
export const IMPACT_MS = FLY_MS + TRUNK_MS + SPLIT_MS + DUAL_MS;
export const IGNITE_MS = IMPACT_MS + 3000;

export const SPLIT_INDEX = lourencoLine.indexOf(ID.afonsoIII);

export interface TitleCard {
  year: number;
  title: string;
  subtitle: string;
}

export interface IgniteState {
  /** Fractional position along Lourenço's line (Santo Arnulfo = 0). */
  gold: number;
  /** Fractional position along Maria Rita's line, or null before the split. */
  rose: number | null;
  year: number;
  card: TitleCard;
  /** 0 before impact, then 0 → 1. */
  bloom: number;
}

const at = (id: string): number => lourencoLine.indexOf(id);
const born = (id: string): number => person(id).birthYear!;
const closest = royalAudit.convergences[0]!;
const CARDS: { index: number; card: TitleCard }[] = [
  { index: 0, card: { year: 580, title: 'Santo Arnulfo de Metz', subtitle: 'O antepassado mais recuado desta malha, segundo o Geneall' } },
  { index: at(ID.charlesMartel), card: { year: 690, title: 'Carlos Martel', subtitle: 'Vencedor de Poitiers em 732' } },
  { index: at(ID.charlemagne), card: { year: 747, title: 'Carlos Magno', subtitle: 'Imperador em Aquisgrão' } },
  { index: generationOnTrunk(ID.rollo), card: { year: 845, title: 'Wifredo e Rollo', subtitle: 'Barcelona, Normandia e Alfredo, o Grande em Wessex juntam-se à malha' } },
  { index: at(ID.hughCapet), card: { year: 941, title: 'Hugo Capeto', subtitle: 'Rei dos Francos; Kiev (Vladimir I), Noruega (Olavo II) e Saxónia ligam-se aqui' } },
  { index: generationOnTrunk(ID.guilhermeI), card: { year: 1025, title: 'Guilherme I, o Conquistador', subtitle: 'Inglaterra, Bizâncio (Aleixo I), El Cid e a Sicília normanda convergem' } },
  { index: at(ID.afonsoHenriques), card: { year: 1109, title: 'D. Afonso Henriques', subtitle: 'Primeiro rei de Portugal; Barbarossa e Frederico II juntam-se à linhagem' } },
  { index: SPLIT_INDEX, card: { year: 1210, title: 'D. Afonso III', subtitle: 'Daqui partem as linhas de Lourenço e de Maria Rita' } },
  { index: SPLIT_INDEX + 1, card: { year: 1261, title: 'D. Dinis e Jaime II de Aragão', subtitle: `Os monarcas mais próximos de Lourenço, a ${royalAudit.lourenco.nearest.generations} gerações, por uma linha não provada` } },
  { index: at(ID.albuquerque), card: { year: 1310, title: 'D. João Afonso de Albuquerque', subtitle: 'O antepassado comum mais próximo; a linha até Lourenço não está provada' } },
  { index: at('g_32364'), card: { year: 1605, title: 'António Sanches da Veiga', subtitle: 'O primeiro da linha provado por assentos paroquiais, em 1629' } },
  { index: at('g_32341') - 0.8, card: { year: 1895, title: 'Cor. Álvaro da Silva Sanches', subtitle: 'Presidente da Câmara de Arganil' } },
  { index: at(ID.lourenco) - 0.5, card: { year: 1993, title: 'Lourenço e Maria Rita', subtitle: `Primos em ${degreeLabel(closest)}, segundo a tradição` } },
];
const FINALE: TitleCard = {
  year: 2025,
  title: 'Benedita',
  subtitle: `Quatro ramos reais reunidos, ${born(ID.benedita) - born(ID.afonsoIII)} anos depois de D. Afonso III`,
};

/** The last card whose person the light has reached. */
const cardAt = (gold: number): TitleCard =>
  CARDS.reduce((shown, c) => (gold >= c.index - 1e-9 ? c : shown)).card;

/** Everything the sequence shows is a pure function of elapsed time. */
export function igniteState(ms: number): IgniteState {
  const trunk = easeInOut(clamp((ms - FLY_MS) / TRUNK_MS, 0, 1)) * SPLIT_INDEX;
  const dualT = easeInOut(clamp((ms - FLY_MS - TRUNK_MS - SPLIT_MS) / DUAL_MS, 0, 1));
  const split = ms >= FLY_MS + TRUNK_MS;
  const gold = split ? lerp(SPLIT_INDEX, lourencoLine.length - 1, dualT) : trunk;
  const i = Math.min(Math.floor(gold), lourencoLine.length - 2);
  const bloom = clamp((ms - IMPACT_MS) / (IGNITE_MS - IMPACT_MS), 0, 1);
  return {
    gold,
    rose: split ? dualT * (mariaRitaLine.length - 1) : null,
    year: Math.round(
      lerp(placementYear(lourencoLine[i]!), placementYear(lourencoLine[i + 1]!), gold - i),
    ),
    card: ms >= IMPACT_MS ? FINALE : cardAt(gold),
    bloom,
  };
}

export interface Chapter {
  /** The first millisecond at which the card is on screen. */
  ms: number;
  card: TitleCard;
}

/** When the light first reaches a point on Lourenço's line: `igniteState` never runs backwards, so halve the gap. */
function arrivalAt(index: number): number {
  let early = 0;
  let late = IMPACT_MS;
  while (early < late) {
    const mid = Math.floor((early + late) / 2);
    if (igniteState(mid).gold >= index - 1e-9) late = mid;
    else early = mid + 1;
  }
  return late;
}

/** The stops of the guided tour, one per card, ending on Benedita. */
export const IGNITE_CHAPTERS: readonly Chapter[] = [
  ...CARDS.map(({ index, card }) => ({ ms: arrivalAt(index), card })),
  { ms: IMPACT_MS, card: FINALE },
];

/** The chapter on screen at a given moment. */
export const chapterAt = (ms: number): number =>
  IGNITE_CHAPTERS.reduce((shown, c, i) => (ms >= c.ms ? i : shown), 0);

/** Where «Anterior» (−1) and «Seguinte» (+1) lead, or null past either end. */
export const chapterStep = (ms: number, delta: -1 | 1): number | null =>
  IGNITE_CHAPTERS[chapterAt(ms) + delta]?.ms ?? null;

interface Traveller {
  chain: readonly string[];
  /** Fractional position along the chain. */
  at: number;
  side: 'gold' | 'rose';
}

/** One light per royal line. Lourenço's advance in generation lockstep; Maria Rita's all land together. */
export function travellers({ gold, rose }: IgniteState): Traveller[] {
  const feeders = lourencoFeeders.map((chain) => ({ chain, at: gold - generationOnTrunk(chain[0]!) }));
  const share = rose === null ? null : rose / (mariaRitaLine.length - 1);
  return [
    { chain: lourencoLine, at: gold, side: 'gold' as const },
    ...feeders
      .filter((f) => f.at > 0 && f.at < f.chain.length - 1)
      .map((f) => ({ ...f, side: 'gold' as const })),
    ...(share === null
      ? []
      : [mariaRitaLine, ...mariaRitaArms].map((chain) => ({
          chain,
          at: share * (chain.length - 1),
          side: 'rose' as const,
        }))),
  ];
}

const lourencoAncestors = ancestorDepths(ID.lourenco);
/** For Maria Rita's own ancestors: the share of the second half at which a light reaches them. */
const roseArrival = new Map<string, number>();
for (const chain of [mariaRitaLine, ...mariaRitaArms])
  chain.forEach((id, i) => {
    if (!lourencoAncestors.has(id))
      roseArrival.set(id, Math.min(roseArrival.get(id) ?? 1, i / (chain.length - 1)));
  });

/** Has a light already passed this person? */
export function isLit({ gold, rose }: IgniteState, id: string): boolean {
  if (!highwayNodes.has(id)) return false;
  if (lourencoAncestors.has(id)) return gold + 0.05 >= generationOnTrunk(id);
  if (id === ID.benedita) return gold + 0.05 >= lourencoLine.length - 1;
  return rose !== null && rose / (mariaRitaLine.length - 1) + 0.002 >= roseArrival.get(id)!;
}
