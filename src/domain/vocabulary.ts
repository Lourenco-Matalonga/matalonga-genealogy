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

/** A link can also be a parentage that Geneall publishes and that the evidence contradicts or does not support. */
export const LINK_TIERS = [...TIERS, 'disputed'] as const;

/** The dataset writes a bare "verified" for links taken from paired Geneall records. */
export const linkTier = (v: (typeof LINK_TIERS)[number] | 'verified'): (typeof LINK_TIERS)[number] =>
  v === 'verified' ? 'geneall_verified' : v;
