import { ID } from '../domain/graph';
import { lourencoLine, mariaRitaLine } from '../domain/royal';
import { placementYear } from '../layout/chronos';
import { clamp, easeInOut, lerp } from './geometry';

const FLY_MS = 1700;
const TRUNK_MS = 6300;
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
  /** Fractional position along Lourenço's line (Charlemagne = 0). */
  gold: number;
  /** Fractional position along Maria Rita's line, or null before the split. */
  rose: number | null;
  year: number;
  card: TitleCard;
  /** 0 before impact, then 0 → 1. */
  bloom: number;
}

const at = (id: string): number => lourencoLine.indexOf(id);
const CARDS: { index: number; card: TitleCard }[] = [
  { index: 0, card: { year: 747, title: 'Charlemagne', subtitle: 'Emperor at Aachen' } },
  { index: at(ID.hughCapet), card: { year: 941, title: 'Hugh Capet', subtitle: 'Elected king of the Franks, 987' } },
  { index: at(ID.afonsoHenriques), card: { year: 1109, title: 'D. Afonso Henriques', subtitle: 'First king of Portugal' } },
  { index: SPLIT_INDEX, card: { year: 1210, title: 'D. Afonso III', subtitle: 'The line divides in two' } },
  { index: SPLIT_INDEX + 1.2, card: { year: 1261, title: 'D. Dinis and D. Martim Chichorro', subtitle: 'Two half-brothers, two houses' } },
  { index: at('g_32341') - 0.8, card: { year: 1895, title: 'Col. Álvaro da Silva Sanches', subtitle: 'Mayor of Arganil' } },
  { index: at(ID.lourenco) - 0.5, card: { year: 1993, title: 'Lourenço and Maria Rita', subtitle: '21st cousins once removed' } },
];
const FINALE: TitleCard = { year: 2025, title: 'Benedita', subtitle: 'Both royal lines reunite after 815 years' };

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
    card: ms >= IMPACT_MS ? FINALE : CARDS.findLast((c) => gold >= c.index - 1e-9)!.card,
    bloom,
  };
}
