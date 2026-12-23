# Arquivo Matalonga · Malha Genealógica

An interactive genealogy of 474 people and 611 links, from 580 to 2025. The interface is in European Portuguese.

    pnpm install
    pnpm dev         # local development
    pnpm typecheck
    pnpm test
    pnpm build       # static site in dist/

This folder is its own pnpm workspace, so run every command from here.

## Data

- `data/verified-genealogy.json` is the source dataset. Zod validates it in tests, on every run; the page
  reads it without parsing, so Zod is not in the bundle.
- `data/geneall-parentage-audit.json` lists the parent → child links whose parentage was
  re-read on the public Geneall record. Only historical people were queried.

What the app will not claim:

- **Heritage context** (one person, one link) is never drawn or described as parentage.
- **Doubtful parentages** are drawn dashed, counted apart and left out of "verified only" (`disputed` in the data, reasons in
  `src/domain/disputed.ts`). All of Lourenço's recorded royal ancestry depends on them; Maria Rita's does not. Parish registers
  prove his Sanches line from 1629 to 1785. Nothing found links António Sanches of Tancos to Vila Viçosa. Above that, Braamcamp
  Freire (*Brasões da Sala de Sintra*, II, pp. 219–238) calls the letter behind D. Pedro Gil de Albuquerque a forgery, the
  earliest statement found that Maria Gil was his daughter dates from 1890, and FMG *Medieval Lands* lists no Juana among the
  count of Prades' children. Read the line as unproven tradition.
- **Sousa Lopes** (his mother's line) is followed in the parish registers of Louro, Viatodos, Cambeses and Bustelo, each cited in the
  dossier, back to João Lopes's marriage at Cambeses in 1645. Readings that are not certain are flagged in the text.
- **Royal crowns** appear only where a recorded chain reaches a sovereign. The dataset flags
  7 more people as royal without holding a chain; their dossier says so. Ancestors of sovereigns with no sovereign
  above them (Santo Arnulfo, the counts of Barcelona, the dukes of Normandy and Aquitaine, El Cid, Vladimir I of Kiev) belong
  to the line but are not crowned.
- **Homepage sources** are labelled. Seventeen people cite an institution with no public link to the record.
- **Missing birth years** are shown as "ano não registado", or as "† 1204" when only the death year is known.
  Chronos estimates a position for them only for layout.
- **Kinship terms** are named up to tetravô, then numbered as generations minus one (37 generations: 36.º avô),
  always with the generation count beside them. Change the rule in `numbered()` in `src/domain/kinship.ts`.
- **Gendered terms** ("tio", "prima") come from the wording of the record, never from a given name. Without
  evidence both forms are shown.
- **DNA share** is 2 to the power of minus the number of generations: a share of the tree, not a measurement.

Living people are shown by year only, and the page asks not to be indexed. It is still readable by
anyone who has the address, so put it behind a login before hosting it.

- **Origins** on the map come from the title or location of each record. A record that says no more than "Portugal" is
  drawn at its house's seat, and the list says how many are.

## Export

The Atlas downloads the archive as GEDCOM 5.5.1 (`src/domain/gedcom.ts`) and prints it as a monograph. Both follow
"Apenas verificados". The file carries years only, never a day or month, and gives a location as a residence (`RESI`)
because the records do not say it is the birthplace. Where no sex is recorded the file says `SEX U`, and the given
name decides only between the `HUSB` and `WIFE` slots the format requires.

## Address, keys and tour

- Each view, record and path is an entry in the browser's history; the two filters only rewrite the current one.
- On the mesh: `+` `-` zoom, `0` returns to the family, `F` fits everyone. Arrows move the view, or walk from relative
  to relative when someone is selected.
- «Acender» plays 20 seconds in 14 chapters (`IGNITE_CHAPTERS`): space pauses, `←` `→` change chapter. In calm mode it
  opens paused, and playing turns a page every 4.5 seconds.

## Lines of descent

`src/scene/routes.ts` decides how each parent → child line runs. A couple with two or more children shares one junction,
and two royal marriages go round the outside of the lines between them. `layout.test.ts` holds the drawing to a budget of
21 crossings (75 with plain curves).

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
