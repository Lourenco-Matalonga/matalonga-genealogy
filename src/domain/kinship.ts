import type { Relation } from './graph';

/** Grammatical gender, where the record states it. Undefined gives both forms ("tio/tia"). */
export type Sex = 'm' | 'f' | undefined;

const pick = (sex: Sex, m: string, f: string, both = `${m}/${f}`): string =>
  sex === 'm' ? m : sex === 'f' ? f : both;

/** Named up to five generations: progenitor, avô, bisavô, trisavô, tetravô. */
const PREFIX = ['', 'bis', 'tris', 'tetr'];
const NAMED = 5;
/** Beyond the names, standard Portuguese "N.º avô" with N = generations − 1 (37 generations → 36.º avô). */
const numbered = (generations: number, sex: Sex, m: string, f: string): string =>
  pick(sex, `${generations - 1}.º ${m}`, `${generations - 1}.ª ${f}`, `${generations - 1}.º ${m} / ${generations - 1}.ª ${f}`);

/** Numbered terms carry the exact count, because numbering conventions differ. */
const counted = (term: string, generations: number): string =>
  generations > NAMED ? `${term} (${generations} gerações)` : term;

function ancestor(up: number, sex: Sex): string {
  if (up === 1) return pick(sex, 'pai', 'mãe', 'progenitor');
  if (up > NAMED) return numbered(up, sex, 'avô', 'avó');
  const p = PREFIX[up - 2]!;
  return pick(sex, `${p}avô`, `${p}avó`);
}

function descendant(down: number, sex: Sex): string {
  if (down === 1) return pick(sex, 'filho', 'filha', 'filho(a)');
  if (down > NAMED) return numbered(down, sex, 'neto', 'neta');
  const p = down === NAMED ? 'tetra' : PREFIX[down - 2]!;
  return pick(sex, `${p}neto`, `${p}neta`, `${p}neto(a)`);
}

function uncle(up: number, sex: Sex): string {
  if (up === 2) return pick(sex, 'tio', 'tia');
  const form = (s: 'm' | 'f') => `${s === 'm' ? 'tio' : 'tia'}-${ancestor(up - 1, s)}`;
  return counted(pick(sex, form('m'), form('f')), up - 1);
}

function nephew(down: number, sex: Sex): string {
  if (down === 2) return pick(sex, 'sobrinho', 'sobrinha');
  const form = (s: 'm' | 'f') => `${s === 'm' ? 'sobrinho' : 'sobrinha'}-${descendant(down - 1, s)}`;
  return counted(pick(sex, form('m'), form('f')), down - 1);
}

/**
 * European Portuguese term for B relative to A, given generations from A up to the common
 * ancestor and from there down to B.
 */
export function relativeTerm(up: number, down: number, sharedAncestors = 2, sex?: Sex): string {
  if (up === 0 && down === 0) return 'a mesma pessoa';
  if (down === 0) return counted(ancestor(up, sex), up);
  if (up === 0) return counted(descendant(down, sex), down);
  if (up === 1 && down === 1) {
    const sibling = pick(sex, 'irmão', 'irmã');
    return sharedAncestors > 1 ? sibling : `${sibling} (um só progenitor em comum registado)`;
  }
  if (down === 1) return uncle(up, sex);
  if (up === 1) return nephew(down, sex);
  const removed = Math.abs(up - down);
  const cousin = `${pick(sex, 'primo', 'prima')} em ${Math.min(up, down) - 1}.º grau`;
  return removed ? `${cousin} (${removed}.ª remoção)` : cousin;
}

/** Term from a chain of relations that is not a pure shared-ancestor path. */
export function inLawTerm(relations: readonly Relation[], sex?: Sex): string {
  if (relations.includes('heritage')) return 'contexto histórico, filiação não provada';
  const key = relations
    .map((r) => ({ parent: 'U', child: 'D', sibling: 'S', spouse: 'M', heritage: 'C' })[r])
    .join('');
  const blood = /^(U*)(D*)$/.exec(key);
  if (blood && key !== 'DU') return relativeTerm(blood[1]!.length, blood[2]!.length, 2, sex);
  // Recorded sibling links stand in for the unrecorded shared parents.
  const collateral = /^(U*)S+(D*)$/.exec(key);
  if (collateral) return relativeTerm(collateral[1]!.length + 1, collateral[2]!.length + 1, 2, sex);
  switch (key) {
    case 'M':
      return 'cônjuge';
    case 'MU':
      return pick(sex, 'sogro', 'sogra');
    case 'DM':
      return pick(sex, 'genro', 'nora');
    case 'MS':
    case 'SM':
    case 'MUD':
    case 'UDM':
      return pick(sex, 'cunhado', 'cunhada');
    case 'UM':
      return 'cônjuge de um progenitor';
    case 'MD':
      return pick(sex, 'enteado', 'enteada');
    case 'DU':
      return 'progenitor de um filho em comum';
  }
  const inner = /^M(U+)$/.exec(key);
  if (inner) return `${relativeTerm(inner[1]!.length, 0, 2, sex)} do cônjuge`;
  const spouseOfElder = /^(U*)S+M$/.exec(key);
  if (spouseOfElder) return `cônjuge de ${relativeTerm(spouseOfElder[1]!.length + 1, 1)}`;
  const spouseSide = /^M(U*)S+(D*)$/.exec(key);
  if (spouseSide)
    return `${relativeTerm(spouseSide[1]!.length + 1, spouseSide[2]!.length + 1, 2, sex)} do cônjuge`;
  const spouseBlood = /^M(U*)(D*)$/.exec(key);
  if (spouseBlood)
    return `${relativeTerm(spouseBlood[1]!.length, spouseBlood[2]!.length, 2, sex)} do cônjuge`;
  const marriages = relations.filter((r) => r === 'spouse').length;
  return marriages > 0
    ? `ligação por ${marriages === 1 ? 'casamento' : `${marriages} casamentos`}`
    : 'ligação por descendência comum';
}
