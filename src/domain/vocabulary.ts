/** The dataset's fixed words. Kept apart from `schema.ts`, whose Zod parsers belong to the tests, not to the page. */
export const HOUSE_IDS = [
  'matalonga',
  'silva_sanches',
  'sousa_lopes',
  'pollmann_georgi',
  'abreu_coutinho',
] as const;

export const TIERS = [
  'primary_verified',
  'geneall_verified',
  'archival_verified',
  'heritage_context',
] as const;

/** The dataset writes a bare "verified" for links taken from paired Geneall records. */
export const linkTier = (v: (typeof TIERS)[number] | 'verified'): (typeof TIERS)[number] =>
  v === 'verified' ? 'geneall_verified' : v;
