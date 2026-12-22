# Arquivo Matalonga · Malha Genealógica

An interactive genealogy of 221 people and 303 links, from 747 to 2025. The interface is in European Portuguese.

    pnpm install
    pnpm dev         # local development
    pnpm typecheck
    pnpm test
    pnpm build       # static site in dist/

This folder is its own pnpm workspace, so run every command from here.

## Data

- `data/verified-genealogy.json` is the source dataset. Zod validates it at startup and in tests.
- `data/geneall-parentage-audit.json` lists the parent → child links whose parentage was
  re-read on the public Geneall record. Only historical people were queried.

What the app will not claim:

- **Heritage context** (two people, two links) is never drawn or described as parentage.
- **Royal crowns** appear only where a recorded chain reaches a sovereign. The dataset flags
  12 more people as royal without holding a chain; their dossier says so.
- **Homepage sources** are labelled. Sixteen people cite an institution with no public link to the record.
- **Missing birth years** are shown as "ano não registado". Chronos estimates a position for them only for layout.
- **Kinship terms** are named up to tetravô, then numbered as generations minus two (37 generations: 35.º avô),
  always with the generation count beside them. Change the rule in `numbered()` in `src/domain/kinship.ts`.
- **Gendered terms** ("tio", "prima") come from the wording of the record, never from a given name. Without
  evidence both forms are shown.
- **DNA share** is 2 to the power of minus the number of generations: a share of the tree, not a measurement.

Living people are shown by year only, and the page asks not to be indexed. It is still readable by
anyone who has the address, so put it behind a login before hosting it.

## Layout

- `src/domain` pure genealogy: graph, kinship, paths, royal audit, provenance, search
- `src/layout` positions for the Astrolabe and Chronos, and the era scale
- `src/scene` Canvas 2D engine, outside React
- `src/state` store and URL sync
- `src/components` interface

## Older phones

The app has to open on old iPhones and in the browsers built into chat apps. TypeScript's `lib` is ES2020, so
the typecheck rejects newer methods (`toSorted`, `at`…), the build lowers syntax for Safari 14 and Chrome 87, and
`src/__tests__/compat.test.ts` rejects `roundRect` and CSS that those browsers would drop.
