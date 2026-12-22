import { ancestorDepths } from './generation';
import { ID, person, related } from './graph';
import { baseName, sexOf, shortName } from './names';
import { findKinship } from './pathfinder';
import { isSovereign, royalStatus } from './royal';
import type { Person } from './schema';

export interface RoyalProfile {
  id: string;
  name: string;
  grandparents: { person: Person; royal: boolean }[];
  royalGrandparents: number;
  /** "por ambos os pais", "só pelo pai"… */
  through: string;
  /** Generations to the nearest recorded monarch, and everyone at that distance. */
  nearest: { generations: number; monarchs: string[] };
  /** Distinct lines of descent from D. Afonso III. */
  linesFromAfonsoIII: number;
}

function lineCount(from: string, ancestor: string): number {
  if (from === ancestor) return 1;
  return related(from, 'parent').reduce((sum, p) => sum + lineCount(p.id, ancestor), 0);
}

function throughParents(royal: Person[]): string {
  if (royal.length !== 1) return royal.length ? 'por ambos os pais' : 'por nenhum dos pais';
  const sex = sexOf(royal[0]!.id);
  return sex === 'm' ? 'só pelo pai' : sex === 'f' ? 'só pela mãe' : 'só por um dos pais';
}

function profile(id: string): RoyalProfile {
  const parents = related(id, 'parent');
  const grandparents = parents
    .flatMap((p) => related(p.id, 'parent'))
    .map((p) => ({ person: p, royal: royalStatus(p.id) === 'recorded' }));
  const monarchs = [...ancestorDepths(id)].filter(([a]) => isSovereign(a));
  const generations = Math.min(...monarchs.map(([, g]) => g));
  return {
    id,
    name: baseName(person(id).name).split(' ')[0]!,
    grandparents,
    royalGrandparents: grandparents.filter((g) => g.royal).length,
    through: throughParents(parents.filter((p) => royalStatus(p.id) === 'recorded')),
    nearest: {
      generations,
      monarchs: monarchs
        .filter(([, g]) => g === generations)
        .map(([a]) => a)
        .sort((a, b) => person(a).birthYear! - person(b).birthYear!),
    },
    linesFromAfonsoIII: lineCount(id, ID.afonsoIII),
  };
}

const lourenco = profile(ID.lourenco);
const mariaRita: RoyalProfile = { ...profile(ID.mariaRita), name: 'Maria Rita' };

export interface MonarchRow {
  id: string;
  name: string;
  lourenco: number | null;
  mariaRita: number | null;
}
const MONARCHS = [
  ID.jaimeII,
  ID.dinis,
  ID.sanchoIV,
  ID.afonsoIII,
  ID.afonsoX,
  ID.fredericoII,
  ID.afonsoHenriques,
  ID.filipeAugusto,
  ID.barbarossa,
  ID.rogerioII,
  ID.fulkV,
  ID.guilhermeI,
  ID.alexiosI,
  ID.haroldoII,
  ID.olavoII,
  ID.jaroslavSabio,
  ID.vladimirGrande,
  ID.henriquePassarinheiro,
  ID.alfredGreat,
  ID.charlemagne,
];

const generationsTo = (from: string, to: string): number | null => ancestorDepths(from).get(to) ?? null;

export interface Convergence {
  ancestor: string;
  lourenco: number;
  mariaRita: number;
  /** Degree of cousinship and, when the lines differ in length, the removal. */
  degree: number;
  removal: number;
}
const convergence = (ancestor: string): Convergence => {
  const a = generationsTo(ID.lourenco, ancestor)!;
  const b = generationsTo(ID.mariaRita, ancestor)!;
  return { ancestor, lourenco: a, mariaRita: b, degree: Math.min(a, b) - 1, removal: Math.abs(a - b) };
};

/** "18.º grau (2.ª remoção)" */
export const degreeLabel = ({ degree, removal }: Convergence): string =>
  `${degree}.º grau${removal ? ` (${removal}.ª remoção)` : ''}`;

/** Every figure in the "Lourenço vs. Maria Rita" comparison, computed from the graph. */
export const royalAudit = {
  lourenco,
  mariaRita,
  monarchs: MONARCHS.map(
    (id): MonarchRow => ({
      id,
      name: shortName(id),
      lourenco: generationsTo(ID.lourenco, id),
      mariaRita: generationsTo(ID.mariaRita, id),
    }),
  ),
  /** The nearest shared ancestor first, then D. Afonso III. */
  convergences: [findKinship(ID.lourenco, ID.mariaRita)!.commonAncestors[0]!, ID.afonsoIII].map(convergence),
  beneditaBranches: lourenco.royalGrandparents + mariaRita.royalGrandparents,
};
