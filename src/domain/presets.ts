import { ID } from './graph';
import { findKinship } from './pathfinder';

export interface Preset {
  label: string;
  /** Computed from the graph, so it cannot drift from the path it opens. */
  note: string;
  a: string;
  b: string;
}

type Spec = readonly [label: string, a: string, b: string, detail?: string];
const SPECS: readonly Spec[] = [
  ['Lourenço ⟷ Carlos Magno', ID.lourenco, ID.charlemagne],
  ['Lourenço ⟷ Santo Arnulfo de Metz', ID.lourenco, ID.arnulf],
  ['Lourenço ⟷ Maria Rita', ID.lourenco, ID.mariaRita, 'por D. João Afonso de Albuquerque'],
  ['Lourenço ⟷ Guilherme I', ID.lourenco, ID.guilhermeI, 'Rei de Inglaterra'],
  ['Lourenço ⟷ Jaime II de Aragão', ID.lourenco, ID.jaimeII, 'Coroa de Aragão'],
  ['Lourenço ⟷ Wifredo, o Cabeludo', ID.lourenco, ID.wifredo, 'Condes de Barcelona'],
  ['Lourenço ⟷ Rollo', ID.lourenco, ID.rollo, '1.º duque da Normandia'],
  ['Lourenço ⟷ Frederico I Barbarossa', ID.lourenco, ID.barbarossa, 'Sacro Império'],
  ['Lourenço ⟷ Aleixo I Comneno', ID.lourenco, ID.alexiosI, 'Império Bizantino'],
  ['Lourenço ⟷ Alfredo, o Grande', ID.lourenco, ID.alfredGreat, 'Reino de Wessex'],
  ['Lourenço ⟷ El Cid', ID.lourenco, ID.elCid, 'Rodrigo Díaz de Vivar'],
  ['Lourenço ⟷ Vladimir I, o Grande', ID.lourenco, ID.vladimirGrande, "Rus' de Kiev"],
  ['Lourenço ⟷ Olavo II da Noruega', ID.lourenco, ID.olavoII, 'Santo Olavo'],
  ['Lourenço ⟷ Haroldo II Godwinson', ID.lourenco, ID.haroldoII, 'Batalha de Hastings'],
  ['Lourenço ⟷ Henrique I, o Passarinheiro', ID.lourenco, ID.henriquePassarinheiro, 'Saxónia'],
  ['Lourenço ⟷ Marcelo Caetano', ID.lourenco, ID.marceloCaetano],
  ['Benedita ⟷ D. Afonso Henriques', ID.benedita, ID.afonsoHenriques],
];

function build(verifiedOnly: boolean): Preset[] {
  return SPECS.flatMap(([label, a, b, detail]) => {
    const k = findKinship(a, b, verifiedOnly);
    if (!k) return [];
    const blood = k.kind === 'blood';
    const note = blood && k.down === 0 ? `${k.up} gerações` : k.term;
    // The detail names the ancestor or the line, so it only holds for a blood path.
    return [{ label, note: detail && blood ? `${note} · ${detail}` : note, a, b }];
  });
}
const everyLink = build(false);
const verifiedLinks = build(true);
export const presets = (verifiedOnly: boolean): readonly Preset[] => (verifiedOnly ? verifiedLinks : everyLink);
