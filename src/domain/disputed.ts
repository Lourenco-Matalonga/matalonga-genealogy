import type { Link } from './schema';

/** Does this path use a parentage that Geneall publishes with reservations and scholarship does not accept? */
export const crossesDisputed = (steps: readonly { link?: Pick<Link, 'verification'> | null }[]): boolean =>
  steps.some((s) => s.link?.verification === 'disputed');

export const DISPUTED_NOTE =
  'Atenção: este caminho passa por uma filiação do século XIV que não está provada (D. Pedro Gil de Albuquerque ou Juana Fernandez de Prades). O Geneall publica-a com reservas, e Braamcamp Freire considerou falsa a carta que sustentava a primeira. Para lá desse ponto, leia a linha como tradição genealógica, não como facto.';
