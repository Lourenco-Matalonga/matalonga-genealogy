import type { Relation } from './graph';

function ordinal(n: number): string {
  const tens = n % 100;
  if (tens >= 11 && tens <= 13) return `${n}th`;
  return `${n}${['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`;
}

const times = (n: number): string =>
  n === 1 ? 'once' : n === 2 ? 'twice' : n === 3 ? 'three times' : `${n} times`;

/** 1 → "great-", 3 → "3× great-". */
const greats = (n: number): string => (n <= 0 ? '' : n === 1 ? 'great-' : `${n}× great-`);

/**
 * Term for B relative to A, given generations from A up to the common ancestor and from there
 * down to B. The dataset does not record gender, so terms stay neutral.
 */
export function relativeTerm(up: number, down: number, sharedAncestors = 2): string {
  if (up === 0 && down === 0) return 'the same person';
  if (down === 0) return up === 1 ? 'parent' : `${greats(up - 2)}grandparent`;
  if (up === 0) return down === 1 ? 'child' : `${greats(down - 2)}grandchild`;
  if (up === 1 && down === 1)
    return sharedAncestors > 1 ? 'sibling' : 'sibling (one shared parent recorded)';
  if (down === 1) return `${greats(up - 2)}aunt or uncle`;
  if (up === 1) return `${greats(down - 2)}niece or nephew`;
  const degree = Math.min(up, down) - 1;
  const removed = Math.abs(up - down);
  return `${ordinal(degree)} cousin${removed ? ` ${times(removed)} removed` : ''}`;
}

/** Term from a chain of relations that is not a pure shared-ancestor path. */
export function inLawTerm(relations: readonly Relation[]): string {
  if (relations.includes('heritage')) return 'heritage context, not proven parentage';
  const key = relations
    .map((r) => ({ parent: 'U', child: 'D', sibling: 'S', spouse: 'M', heritage: 'C' })[r])
    .join('');
  const blood = /^(U*)(D*)$/.exec(key);
  if (blood && key !== 'DU') return relativeTerm(blood[1]!.length, blood[2]!.length);
  // A recorded sibling link stands in for the unrecorded shared parents.
  const collateral = /^(U*)S(D*)$/.exec(key);
  if (collateral) return relativeTerm(collateral[1]!.length + 1, collateral[2]!.length + 1);
  switch (key) {
    case 'M':
      return 'spouse';
    case 'MU':
      return 'parent-in-law';
    case 'DM':
      return 'child-in-law';
    case 'MS':
    case 'SM':
    case 'MUD':
    case 'UDM':
      return 'sibling-in-law';
    case 'UM':
      return 'parent’s spouse';
    case 'MD':
      return 'spouse’s child';
    case 'DU':
      return 'co-parent';
  }
  const inner = /^M(U+)$/.exec(key);
  if (inner) return `spouse’s ${relativeTerm(inner[1]!.length, 0)}`;
  const spouseOfElder = /^(U*)SM$/.exec(key);
  if (spouseOfElder) return `spouse of ${relativeTerm(spouseOfElder[1]!.length + 1, 1)}`;
  const spouseSide = /^M(U*)S(D*)$/.exec(key);
  if (spouseSide)
    return `spouse’s ${relativeTerm(spouseSide[1]!.length + 1, spouseSide[2]!.length + 1)}`;
  const spouseBlood = /^M(U*)(D*)$/.exec(key);
  if (spouseBlood) return `spouse’s ${relativeTerm(spouseBlood[1]!.length, spouseBlood[2]!.length)}`;
  const marriages = relations.filter((r) => r === 'spouse').length;
  return marriages > 0
    ? `related through ${marriages === 1 ? 'marriage' : `${marriages} marriages`}`
    : 'related through shared descendants';
}
