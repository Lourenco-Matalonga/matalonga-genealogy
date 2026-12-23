import { ID } from './graph';

/** 14th-century parentages that Geneall publishes with its own reservations and that scholarship contradicts or does not support. */
const DISPUTED: ReadonlySet<string> = new Set([
  `g_689--parent_child--${ID.pedroGil}`,
  `g_17581--parent_child--${ID.juanaPrades}`,
]);

export const crossesDisputed = (steps: readonly { link?: { id: string } | null }[]): boolean =>
  steps.some((s) => s.link != null && DISPUTED.has(s.link.id));

export const DISPUTED_NOTE =
  'Atenção: este caminho passa por uma filiação do século XIV que não está provada (D. Pedro Gil de Albuquerque ou Juana Fernandez de Prades). O Geneall publica-a com reservas, e Braamcamp Freire considerou falsa a carta que sustentava a primeira. Para lá desse ponto, leia a linha como tradição genealógica, não como facto.';
