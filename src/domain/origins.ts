import { people } from './graph';
import type { HouseId, Person } from './schema';

export const REGION_IDS = [
  'barcelona', 'aragao', 'castela_leao', 'aquitania', 'franca', 'normandia', 'inglaterra', 'austrasia', 'alemanha', 'italia', 'bizancio',
  'nordicos', 'leste_europeu',
  'minho', 'famalicao', 'porto', 'coimbra', 'lisboa', 'bahia',
] as const;
export type RegionId = (typeof REGION_IDS)[number];

/** Longitude and latitude, in degrees. */
export type LonLat = readonly [lon: number, lat: number];

export interface Region {
  id: RegionId;
  name: string;
  /** Name on the map, where space is short. */
  short: string;
  at: LonLat;
  /** Inside Portugal: a pin of its own on the Portugal view, one shared pin on the Europe view. */
  portugal?: true;
  /** Place names that put a person here. */
  places: RegExp;
}

export const REGIONS: Record<RegionId, Region> = {
  barcelona: { id: 'barcelona', name: 'Terrassa e Barcelona', short: 'Barcelona', at: [2.1, 41.5], places: /Terrassa|Collbató|Barcelona|Catalunha/ },
  aragao: { id: 'aragao', name: 'Aragão', short: 'Aragão', at: [-1.2, 41.7], places: /Aragão|Aragón|Prades|Huesca|Val[eê]ncia/ },
  castela_leao: { id: 'castela_leao', name: 'Castela, Leão e Galiza', short: 'Castela e Leão', at: [-4.6, 41.2], places: /Castela|Leão|Galiza|(?:\/ |senhora? de )Albuquerque|Navarra|Burgos|Vivar|Soria|Zamora|Toledo|Valladolid|Medina del Campo|Lorca/ },
  aquitania: { id: 'aquitania', name: 'Aquitânia', short: 'Aquitânia', at: [0.2, 45.4], places: /Aquitânia|Bord[eé]us|Bordeaux|Montpellier/ },
  // The Angevins of Naples carry Anjou in their name and Naples in their title: the title places them.
  franca: { id: 'franca', name: 'Paris, Borgonha e Anjou', short: 'Paris e Borgonha', at: [3.4, 47.9], places: /Paris|Borgonha|Frância|França|Gonesse|Mantes|Montpensier|Anjou(?!, (?:rei|princesa) de Nápoles)|Loire|Orléans|Dijon|Chartres|Le Mans|Chinon/ },
  normandia: { id: 'normandia', name: 'Normandia', short: 'Normandia', at: [0.4, 49.3], places: /Normandia|Falaise|Domfront|Hauteville/ },
  inglaterra: { id: 'inglaterra', name: 'Inglaterra e Escócia', short: 'Inglaterra e Escócia', at: [-1.2, 52], places: /Inglaterra|Escócia|Edimburgo|Wessex|Hastings|Saxões|Londres|Yorkshire/ },
  austrasia: { id: 'austrasia', name: 'Metz e Austrásia', short: 'Metz', at: [6.2, 49.6], places: /Metz|Austrásia|Aquisgrão|Ingelheim|Jupille|Quierzy/ },
  // Constança is a Hohenstaufen by name and Queen of Sicily by title: again the title places her.
  alemanha: { id: 'alemanha', name: 'Alemanha', short: 'Alemanha', at: [9.6, 51.6], places: /Alemanha|Sacro Império|Hohenstaufen(?!, rainha da Sicília)|Suábia|Baviera|Nuremberga|Bamberga|Nimega|Germânia|Saxónia|Quedlimburgo|Altenburgo|Altdorf|Artlenburg|Everstein/ },
  italia: { id: 'italia', name: 'Itália', short: 'Itália', at: [9.2, 45.2], places: /Itália|Sicília|Apúlia|Calábria|Palermo|Mileto|Nápoles|Ancona|Lucera|Pisa|Turim/ },
  bizancio: { id: 'bizancio', name: 'Bizâncio e Levante', short: 'Bizâncio', at: [28.97, 41.01], places: /Bizâncio|Bizantin|Constantinopla|Saleph|Anatólia|Jerusalém|Acra|Cefalónia/ },
  nordicos: { id: 'nordicos', name: 'Noruega e Suécia', short: 'Escandinávia', at: [10.75, 59.91], places: /Noruega|Suécia|Ringerike|Stiklestad|Escandinávia/ },
  leste_europeu: { id: 'leste_europeu', name: 'Polónia, Hungria e Kiev', short: 'Kiev e Leste', at: [24, 50], places: /Kiev|Rus'|Polónia|Cracóvia|Hungria/ },
  minho: { id: 'minho', name: 'Minho, Basto e Douro', short: 'Minho', at: [-8.58, 41.77], portugal: true, places: /Minho|Ponte de Lima|Guimarães|Braga|Barcelos|Paredes de Coura|Mozelos|Viana do Castelo|Lanheses|Felgueiras|Celorico de Basto|Mondim de Basto|Ribeira de Pena|Peso da Régua/ },
  famalicao: { id: 'famalicao', name: 'Vila Nova de Famalicão', short: 'Famalicão', at: [-8.52, 41.41], portugal: true, places: /Famalicão|Calendário|\bLouro\b/ },
  porto: { id: 'porto', name: 'Porto', short: 'Porto', at: [-8.63, 41.15], portugal: true, places: /Porto|Penafiel|Lousada|Bustelo|Espinho|Massarelos|Nevogilde/ },
  coimbra: { id: 'coimbra', name: 'Beira, Arganil e Coimbra', short: 'Arganil e Coimbra', at: [-8.05, 40.22], portugal: true, places: /Arganil|Coimbra|Beira|Viseu|Mortágua|Pampilhosa|Góis|Alvares|Simantorta|Colmeal|Benfeita|Vouzela|Ribafeita|Gumiei|São Pedro do Sul|Serrazes|Castro Daire|Cinfães|Gouveia|Castelo Rodrigo|Figueira da Foz|Oleiros|Leiria|Batalha,|Pombal/ },
  lisboa: { id: 'lisboa', name: 'Lisboa, Cascais e Alentejo', short: 'Lisboa e Cascais', at: [-9.14, 38.72], portugal: true, places: /Lisboa|Cascais|Mafra|Santarém|Palmela|Tancos|Évora|Vila Viçosa|Estremoz|Beja/ },
  bahia: { id: 'bahia', name: 'Bahia, Brasil', short: 'Bahia', at: [-38.97, -12.27], places: /Bahia/ },
};
export const REGION_LIST = REGION_IDS.map((id) => REGIONS[id]);

/** Where a record that names no town is drawn: its house's seat in Portugal. */
const HOUSE_REGION: Record<HouseId, RegionId> = {
  matalonga: 'lisboa',
  silva_sanches: 'coimbra',
  sousa_lopes: 'famalicao',
  pollmann_georgi: 'alemanha',
  abreu_coutinho: 'minho',
};

/** The region whose place name comes first in the text: "Terrassa (Catalunha) → Lisboa" is Terrassa. */
function firstPlace(text: string): RegionId | undefined {
  let found: RegionId | undefined;
  let start = Infinity;
  for (const { id, places } of REGION_LIST) {
    const i = text.search(places);
    if (i >= 0 && i < start) [found, start] = [id, i];
  }
  return found;
}

export interface Origin {
  region: RegionId;
  /** `house` when the record says no more than "Portugal". */
  basis: 'place' | 'house';
}

/**
 * A title names the place better than the location of a medieval record, which often covers half of Europe
 * ("Afonso VI, rei de Leão e Castela"), so the name is read first, then the location, then the house.
 */
export function originOf(p: Person): Origin {
  const region = firstPlace(p.name) ?? firstPlace(p.location);
  return region ? { region, basis: 'place' } : { region: HOUSE_REGION[p.house], basis: 'house' };
}

const originIndex = new Map(people.map((p) => [p.id, originOf(p)]));

export interface RegionGroup {
  region: Region;
  people: Person[];
  /** Houses present, largest first. */
  houses: { house: HouseId; count: number }[];
  /** People drawn here only because their house's seat is here. */
  byHouse: number;
}

/** Every region with someone in it, each list from the earliest generation to the latest. */
export function regionGroups(among: readonly Person[] = people): RegionGroup[] {
  return REGION_LIST.flatMap((region) => {
    const here = among
      .filter((p) => originIndex.get(p.id)!.region === region.id)
      .sort((a, b) => a.generation - b.generation || (a.birthYear ?? 0) - (b.birthYear ?? 0) || (a.id < b.id ? -1 : 1));
    if (!here.length) return [];
    const tally = new Map<HouseId, number>();
    for (const p of here) tally.set(p.house, (tally.get(p.house) ?? 0) + 1);
    return [
      {
        region,
        people: here,
        houses: [...tally].map(([house, count]) => ({ house, count })).sort((a, b) => b.count - a.count),
        byHouse: here.filter((p) => originIndex.get(p.id)!.basis === 'house').length,
      },
    ];
  });
}
