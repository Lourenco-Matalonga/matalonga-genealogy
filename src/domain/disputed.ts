import type { Link } from './schema';

type Step = { link?: Pick<Link, 'id' | 'verification'> | null };

const PEDRO_GIL = 'D. Pedro Gil de Albuquerque como filho do 6.º senhor de Albuquerque: a carta que o sustenta foi dada como falsa por Braamcamp Freire';
const JUANA = 'Juana Fernandez de Prades como filha do conde de Prades: nenhuma fonte consultada a dá como filha dele, a não ser o Geneall';
const MARIA_GIL = 'D. Maria Gil como filha de Pedro Gil e de Juana: a menção mais antiga encontrada é de 1890, sem documento citado';
const TANCOS = 'António Sanches, de Tancos, como filho de Francisco Sanches, de Vila Viçosa: só o nome coincide';

/** Why each `disputed` link in the dataset is in doubt. A test keeps this in step with the data. */
export const DISPUTED_REASONS: Readonly<Record<string, string>> = {
  'g_689--parent_child--g_19337': PEDRO_GIL,
  'g_17581--parent_child--g_19339': JUANA,
  'g_19337--parent_child--g_31810': MARIA_GIL,
  'g_19339--parent_child--g_31810': MARIA_GIL,
  'g_32360--parent_child--g_32362': TANCOS,
  'g_32361--parent_child--g_32362': TANCOS,
};

/** Does this path use a parentage no document found supports? */
export const crossesDisputed = (steps: readonly Step[]): boolean => steps.some((s) => s.link?.verification === 'disputed');

/** The doubtful parentages on this path, spelled out; null when it has none. */
export function disputedNote(steps: readonly Step[]): string | null {
  const reasons = [...new Set(steps.flatMap(({ link }) => (link?.verification === 'disputed' ? [DISPUTED_REASONS[link.id]] : [])))];
  if (reasons.length === 0) return null;
  const lead = reasons.length === 1 ? 'uma filiação que não está provada' : `${reasons.length} filiações que não estão provadas`;
  return `Atenção: este caminho passa por ${lead}. ${reasons.join('. ')}. Leia a linha como tradição genealógica, não como facto.`;
}
