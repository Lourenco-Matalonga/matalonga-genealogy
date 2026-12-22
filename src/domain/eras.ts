export interface Era {
  id: string;
  name: string;
  from: number;
  to: number;
  /** Width on the Chronos axis, in world units. */
  width: number;
}

/** Ten contiguous eras. Recent ones are wider because most recorded people live there. */
export const ERAS: readonly Era[] = [
  { id: 'merovingian', name: 'Alta Idade Média e Carolíngios', from: 580, to: 747, width: 540 },
  { id: 'carolingian', name: 'Império Carolíngio', from: 747, to: 888, width: 620 },
  { id: 'capetian', name: 'Ascensão dos Capetos', from: 888, to: 1035, width: 620 },
  { id: 'county', name: 'Condado Portucalense', from: 1035, to: 1139, width: 560 },
  { id: 'founding', name: 'Fundação do Reino', from: 1139, to: 1279, width: 700 },
  { id: 'dinis', name: 'De D. Dinis a Aljubarrota', from: 1279, to: 1385, width: 620 },
  { id: 'avis', name: 'Avis e os Descobrimentos', from: 1385, to: 1580, width: 900 },
  { id: 'braganza', name: 'União Ibérica e Bragança', from: 1580, to: 1820, width: 1050 },
  { id: 'liberal', name: 'Monarquia Constitucional', from: 1820, to: 1910, width: 1500 },
  { id: 'republic', name: 'República', from: 1910, to: 2025, width: 1700 },
];

export interface Milestone {
  year: number;
  title: string;
}
export const MILESTONES: readonly Milestone[] = [
  { year: 732, title: 'Batalha de Poitiers (Carlos Martel)' },
  { year: 800, title: 'Coroação imperial de Carlos Magno' },
  { year: 878, title: 'Barcelona (Wifredo) e Edington (Alfredo, o Grande)' },
  { year: 911, title: 'Ducado da Normandia (Rollo)' },
  { year: 987, title: 'Eleição de Hugo Capeto' },
  { year: 988, title: "Batismo da Rus' de Kiev (Vladimir I)" },
  { year: 1030, title: 'Batalha de Stiklestad (Santo Olavo)' },
  { year: 1066, title: 'Batalha de Hastings (Guilherme I e Haroldo II)' },
  { year: 1081, title: 'Aleixo I Comneno em Constantinopla' },
  { year: 1094, title: 'El Cid conquista Valência' },
  { year: 1139, title: 'Batalha de Ourique' },
  { year: 1143, title: 'Tratado de Zamora' },
  { year: 1155, title: 'Coroação imperial de Frederico I Barbarossa' },
  { year: 1179, title: 'O Papa reconhece Portugal' },
  { year: 1249, title: 'Conquista do Algarve' },
  { year: 1290, title: 'Fundação da Universidade' },
  { year: 1385, title: 'Batalha de Aljubarrota' },
  { year: 1415, title: 'Conquista de Ceuta' },
  { year: 1498, title: 'Vasco da Gama chega à Índia' },
  { year: 1580, title: 'União Ibérica' },
  { year: 1640, title: 'Restauração da Independência' },
  { year: 1755, title: 'Terramoto de Lisboa' },
  { year: 1820, title: 'Revolução Liberal' },
  { year: 1834, title: 'Fim das Guerras Liberais' },
  { year: 1910, title: 'Implantação da República' },
  { year: 1974, title: 'Revolução dos Cravos' },
  { year: 1986, title: 'Adesão à CEE' },
];
export const eraOf = (year: number): Era =>
  ERAS.find((e) => year < e.to) ?? ERAS[ERAS.length - 1]!;
