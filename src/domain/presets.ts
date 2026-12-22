import { ID } from './graph';
import { findKinship } from './pathfinder';

export interface Preset {
  label: string;
  /** Computed from the graph, so it cannot drift from the path it opens. */
  note: string;
  a: string;
  b: string;
}

function preset(label: string, a: string, b: string, detail?: string): Preset {
  const k = findKinship(a, b);
  if (!k) throw new Error(`No path for preset ${label}`);
  const note = k.down === 0 ? `${k.up} gerações` : k.term;
  return { label, note: detail ? `${note} · ${detail}` : note, a, b };
}

export const PRESETS: readonly Preset[] = [
  preset('Lourenço ⟷ Carlos Magno', ID.lourenco, ID.charlemagne),
  preset('Lourenço ⟷ Santo Arnulfo de Metz', ID.lourenco, ID.arnulf),
  preset('Lourenço ⟷ Maria Rita', ID.lourenco, ID.mariaRita, 'por D. João Afonso de Albuquerque'),
  preset('Lourenço ⟷ Guilherme I', ID.lourenco, ID.guilhermeI, 'Rei de Inglaterra'),
  preset('Lourenço ⟷ Jaime II de Aragão', ID.lourenco, ID.jaimeII, 'Coroa de Aragão'),
  preset('Lourenço ⟷ Wifredo, o Cabeludo', ID.lourenco, ID.wifredo, 'Condes de Barcelona'),
  preset('Lourenço ⟷ Rollo', ID.lourenco, ID.rollo, '1.º duque da Normandia'),
  preset('Lourenço ⟷ Frederico I Barbarossa', ID.lourenco, ID.barbarossa, 'Sacro Império'),
  preset('Lourenço ⟷ Aleixo I Comneno', ID.lourenco, ID.alexiosI, 'Império Bizantino'),
  preset('Lourenço ⟷ Alfredo, o Grande', ID.lourenco, ID.alfredGreat, 'Reino de Wessex'),
  preset('Lourenço ⟷ El Cid', ID.lourenco, ID.elCid, 'Rodrigo Díaz de Vivar'),
  preset('Lourenço ⟷ Vladimir I, o Grande', ID.lourenco, ID.vladimirGrande, "Rus' de Kiev"),
  preset('Lourenço ⟷ Olavo II da Noruega', ID.lourenco, ID.olavoII, 'Santo Olavo'),
  preset('Lourenço ⟷ Haroldo II Godwinson', ID.lourenco, ID.haroldoII, 'Batalha de Hastings'),
  preset('Lourenço ⟷ Henrique I, o Passarinheiro', ID.lourenco, ID.henriquePassarinheiro, 'Saxónia'),
  preset('Lourenço ⟷ Marcelo Caetano', ID.lourenco, ID.marceloCaetano),
  preset('Benedita ⟷ D. Afonso Henriques', ID.benedita, ID.afonsoHenriques),
];
