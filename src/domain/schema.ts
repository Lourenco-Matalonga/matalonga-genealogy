import { z } from 'zod';

export const HOUSE_IDS = [
  'matalonga',
  'silva_sanches',
  'sousa_lopes',
  'pollmann_georgi',
  'abreu_coutinho',
] as const;
const houseIdSchema = z.enum(HOUSE_IDS);
export type HouseId = z.infer<typeof houseIdSchema>;

export const TIERS = [
  'primary_verified',
  'geneall_verified',
  'archival_verified',
  'heritage_context',
] as const;
const tierSchema = z.enum(TIERS);
export type Tier = z.infer<typeof tierSchema>;

const linkTypeSchema = z.enum(['parent_child', 'marriage', 'sibling', 'heritage_branch']);

const year = z.number().int().min(500).max(2100).nullable();

const personSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  birthYear: year,
  deathYear: year,
  house: houseIdSchema,
  generation: z.number().int().min(-60).max(5),
  role: z.string(),
  bio: z.string(),
  location: z.string(),
  verification: tierSchema,
  isRoyal: z.boolean(),
  isConvergence: z.boolean(),
  isAnchor: z.boolean(),
  sources: z.array(z.object({ label: z.string().min(1), url: z.url({ protocol: /^https$/ }) })).min(1),
  tags: z.array(z.string()),
});
export type Person = z.infer<typeof personSchema>;

const linkSchema = z.object({
  id: z.string().min(1),
  source: z.string(),
  target: z.string(),
  type: linkTypeSchema,
  label: z.string(),
  // The dataset writes a bare "verified" for links taken from paired Geneall records.
  verification: z
    .enum([...TIERS, 'verified'])
    .transform((v): Tier => (v === 'verified' ? 'geneall_verified' : v)),
});
export type Link = z.infer<typeof linkSchema>;

const generations = z.number().int().nonnegative().optional();

export const datasetSchema = z.object({
  meta: z.object({
    earliestYear: z.number(),
    latestYear: z.number(),
    totalPeople: z.number(),
    totalLinks: z.number(),
    subject: z.string().optional(),
    timeSpanYears: z.number().optional(),
    // Headline findings. Tests recompute every one of them from the links.
    convergenceAncestorId: z.string().optional(),
    closestConvergenceId: z.string().optional(),
    anchorId: z.string().optional(),
    spouseId: z.string().optional(),
    daughterId: z.string().optional(),
    charlemagneId: z.string().optional(),
    afonsoHenriquesId: z.string().optional(),
    williamConquerorId: z.string().optional(),
    jaimeIIId: z.string().optional(),
    lourencoToAfonsoIIIGens: generations,
    mariaRitaToAfonsoIIIGens: generations,
    lourencoToDinisGens: generations,
    mariaRitaToDinisGens: generations,
    lourencoToAlbuquerqueGens: generations,
    mariaRitaToAlbuquerqueGens: generations,
    lourencoToAfonsoHenriquesGens: generations,
    lourencoToCharlemagneGens: generations,
    lourencoRoyalGrandparents: generations,
    mariaRitaRoyalGrandparents: generations,
    cousinRelationship: z.string().optional(),
  }),
  people: z.array(personSchema),
  links: z.array(linkSchema),
});

export const auditSchema = z.object({
  checkedOn: z.string(),
  method: z.string(),
  confirmedLinkIds: z.array(z.string()),
});
