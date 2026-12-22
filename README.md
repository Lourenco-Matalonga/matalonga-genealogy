# Matalonga lineage mesh

An interactive genealogy of 131 people and 177 links, from 747 to 2025.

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
  22 more people as royal without holding a chain; their dossier says so.
- **Homepage sources** are labelled. Eleven people cite an institution with no public link to the record.
- **Missing birth years** are shown as "year not recorded". Chronos estimates a position for them only for layout.
- **DNA share** is 2 to the power of minus the number of generations: a share of the tree, not a measurement.

Living people are shown by year only, and the page asks not to be indexed. It is still readable by
anyone who has the address, so put it behind a login before hosting it.

## Layout

- `src/domain` pure genealogy: graph, kinship, paths, provenance, search
- `src/layout` positions for the Astrolabe and Chronos, and the era scale
- `src/scene` Canvas 2D engine, outside React
- `src/state` store and URL sync
- `src/components` interface
