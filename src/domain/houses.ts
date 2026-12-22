import type { HouseId } from './schema';

export type Shape = 'hexagon' | 'sun' | 'circle' | 'diamond' | 'shield';
export interface House {
  id: HouseId;
  name: string;
  short: string;
  color: string;
  shape: Shape;
  seat: string;
  summary: string;
  /** `context` marks a stop known only from heritage-context material. */
  trail: { place: string; context?: true }[];
  etymology: string;
  heraldry: string;
}

export const HOUSES: Record<HouseId, House> = {
  matalonga: {
    id: 'matalonga',
    name: 'Matalonga y Planas',
    short: 'Matalonga',
    color: '#27D7F5',
    shape: 'hexagon',
    seat: 'Terrassa, Catalonia',
    summary:
      'Catalan textile people who carried spinning and dyeing into Portugal. In 1959 they co-founded the Fiandeira de Avelar, and in Famalicão a dye works they named Tinturaria Egara, after the Roman name of Terrassa.',
    trail: [
      { place: 'Terrassa (Egara)' },
      { place: 'Avelar' },
      { place: 'Famalicão' },
      { place: 'Lisboa' },
    ],
    etymology:
      'Catalan place-name surname, probably from mata (thicket) and llonga (long): the long thicket. Planas is likewise topographic, from flat ground.',
    heraldry:
      'No coat of arms is recorded for this line in the database, so none is shown. The hexagon is only a map symbol.',
  },
  silva_sanches: {
    id: 'silva_sanches',
    name: 'Silva Sanches & Alves Caetano',
    short: 'Silva Sanches',
    color: '#F0A03C',
    shape: 'sun',
    seat: 'Arganil, Beira',
    summary:
      'The long arm of the mesh. From Charlemagne through Hugh Capet and the first kings of Portugal, then by D. Afonso Sanches, son of D. Dinis, down to Colonel Álvaro da Silva Sanches, mayor of Arganil. His wife Arminda was the elder sister of Marcelo Caetano.',
    trail: [
      { place: 'Aachen' },
      { place: 'Paris' },
      { place: 'Dijon' },
      { place: 'Guimarães' },
      { place: 'Coimbra' },
      { place: 'Albuquerque' },
      { place: 'Arganil' },
      { place: 'Lisboa' },
    ],
    etymology:
      'Silva is Latin for woodland. Sanches is a patronymic, son of Sancho. Caetano comes from the Latin Caietanus, a person from Gaeta.',
    heraldry:
      'Medieval ancestors on this line were royal, but arms belong to a person or a line, not to a surname. The database records no grant to the modern family, so none is shown.',
  },
  sousa_lopes: {
    id: 'sousa_lopes',
    name: 'Nogueira de Sousa Lopes',
    short: 'Sousa Lopes',
    color: '#48E08A',
    shape: 'circle',
    seat: 'Louro, Vila Nova de Famalicão',
    summary:
      'Minho industrialists and winegrowers. Manuel de Sousa Lopes acquired Quinta do Cruzeiro and Quinta da Senra. In 1971 the family incorporated the Sociedade Agrícola da Casa do Cruzeiro, and in 1977 added Casa da Torre.',
    trail: [{ place: 'Louro' }, { place: 'Famalicão' }, { place: 'Porto' }],
    etymology:
      'Nogueira is the walnut tree. Sousa comes from the river Sousa in the north. Lopes is a patronymic, son of Lopo, from the Latin lupus, wolf.',
    heraldry:
      'No coat of arms is recorded for this line in the database. Nothing links it to the medieval House of Sousa, and the map does not imply that it does.',
  },
  pollmann_georgi: {
    id: 'pollmann_georgi',
    name: 'Pollmann Georgi',
    short: 'Pollmann Georgi',
    color: '#A9A4FF',
    shape: 'diamond',
    seat: 'Germany, then northern Portugal',
    summary:
      'The German line. Karin Pollmann Georgi de Sousa Lopes is named among the 1971 founding shareholders of the Casa do Cruzeiro. Earlier Cascais lodging records mention a Pollmann Georgi family, and are kept here as context only.',
    trail: [
      { place: 'Germany', context: true },
      { place: 'Cascais / Estoril', context: true },
      { place: 'Famalicão' },
      { place: 'Porto' },
    ],
    etymology:
      'Pollmann is probably a Low German topographic name for someone living by a pool. Georgi is the Latin genitive of Georgius: of George.',
    heraldry: 'No coat of arms is recorded for this line in the database, so none is shown.',
  },
  abreu_coutinho: {
    id: 'abreu_coutinho',
    name: 'Abreu Coutinho & Telles de Faria',
    short: 'Abreu Coutinho',
    color: '#FF5C9E',
    shape: 'shield',
    seat: 'Minho and Douro',
    summary:
      'Maria Rita’s house. It leaves the royal trunk at D. Afonso III through his son D. Martim Afonso Chichorro, passes through Sousa Chichorro, Silva and Abreu de Lima, and reaches Abreu Coutinho in the eighteenth century.',
    trail: [{ place: 'Coimbra' }, { place: 'Mortágua' }, { place: 'Minho' }, { place: 'Douro' }],
    etymology:
      'Abreu and Faria are northern Portuguese place names. Coutinho is a diminutive of couto, an enclosed and privileged estate. Telles is a patronymic, son of Telo.',
    heraldry:
      'Portuguese armorials do record arms for medieval lineages bearing several of these names. The database ties no specific grant to a person here, so none is reproduced.',
  },
};
export const HOUSE_LIST = Object.values(HOUSES);
