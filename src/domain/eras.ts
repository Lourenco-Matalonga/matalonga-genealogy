export interface Era {
  id: string;
  name: string;
  from: number;
  to: number;
  /** Width on the Chronos axis, in world units. */
  width: number;
}

/** Nine contiguous eras. Recent ones are wider because most recorded people live there. */
export const ERAS: readonly Era[] = [
  { id: 'carolingian', name: 'Carolingian Empire', from: 747, to: 888, width: 620 },
  { id: 'capetian', name: 'Capetian rise', from: 888, to: 1035, width: 620 },
  { id: 'county', name: 'County of Portugal', from: 1035, to: 1139, width: 560 },
  { id: 'founding', name: 'Founding kingdom', from: 1139, to: 1279, width: 700 },
  { id: 'dinis', name: 'D. Dinis to Aljubarrota', from: 1279, to: 1385, width: 620 },
  { id: 'avis', name: 'Avis and the voyages', from: 1385, to: 1580, width: 900 },
  { id: 'braganza', name: 'Union and Braganza', from: 1580, to: 1820, width: 1050 },
  { id: 'liberal', name: 'Constitutional monarchy', from: 1820, to: 1910, width: 1500 },
  { id: 'republic', name: 'Republic', from: 1910, to: 2025, width: 1700 },
];

export interface Milestone {
  year: number;
  title: string;
}
export const MILESTONES: readonly Milestone[] = [
  { year: 800, title: 'Charlemagne crowned emperor' },
  { year: 987, title: 'Hugh Capet elected king' },
  { year: 1139, title: 'Battle of Ourique' },
  { year: 1143, title: 'Treaty of Zamora' },
  { year: 1179, title: 'Pope recognises Portugal' },
  { year: 1249, title: 'Algarve taken' },
  { year: 1290, title: 'University founded' },
  { year: 1385, title: 'Aljubarrota' },
  { year: 1415, title: 'Conquest of Ceuta' },
  { year: 1498, title: 'Gama reaches India' },
  { year: 1580, title: 'Iberian Union' },
  { year: 1640, title: 'Restoration' },
  { year: 1755, title: 'Lisbon earthquake' },
  { year: 1820, title: 'Liberal Revolution' },
  { year: 1834, title: 'Liberal Wars end' },
  { year: 1910, title: 'Republic proclaimed' },
  { year: 1974, title: 'Carnation Revolution' },
  { year: 1986, title: 'Portugal joins the EEC' },
];
export const eraOf = (year: number): Era =>
  ERAS.find((e) => year < e.to) ?? ERAS[ERAS.length - 1]!;
