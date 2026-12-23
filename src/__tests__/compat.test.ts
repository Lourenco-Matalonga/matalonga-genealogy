import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const src = fileURLToPath(new URL('..', import.meta.url));
const files = (extension: RegExp) =>
  (readdirSync(src, { recursive: true }) as string[]).filter((f) => extension.test(f)).map((f) => ({ f, text: readFileSync(join(src, f), 'utf8') }));

const offenders = (extension: RegExp, banned: RegExp) =>
  files(extension).flatMap(({ f, text }) =>
    text.split('\n').flatMap((line, i) => (banned.test(line) ? [`${f}:${i + 1} ${line.trim()}`] : [])),
  );

it('Zod stays in the tests: the page takes only types from the schema', () => {
  // Whole statements, since an import may span lines.
  const page = files(/^(?!.*__tests__).*\.tsx?$/).flatMap(({ f, text }) =>
    (text.match(/^(import|export) (?!type\b)[^;]*?from '[^']+'/gm) ?? [])
      .filter((s) => /'(zod|(\.{1,2}\/)+(domain\/)?schema)'$/.test(s))
      .map((s) => `${f} ${s}`),
  );
  expect(page).toEqual(["domain/schema.ts import { z } from 'zod'"]);
});

/** Older iPhones and in-app browsers stop on a missing method, and an import-time one leaves a blank page. */
describe('older phone browsers', () => {
  it('meet no array or canvas method they lack', () => {
    expect(files(/\.tsx?$/).length).toBeGreaterThan(40);
    const methods = ['toReversed', 'toSorted', 'toSpliced', 'findLast', 'findLastIndex', 'at', 'roundRect', 'hasOwn', 'groupBy', 'replaceAll'];
    // `flight.at` is the camera's own function.
    expect(offenders(/\.tsx?$/, new RegExp(`(?<!flight)\\.(${methods.join('|')})\\(`))).toEqual([]);
  });
  it('meet no CSS that would drop a whole rule', () => {
    expect(files(/\.css$/).map((x) => x.f)).toEqual(['index.css']);
    expect(offenders(/\.css$/, /color-mix\(|@layer|@property|oklch\(|:has\(|^\s*(translate|scale|rotate):|\d(dvh|svh|lvh)\b(?!;)/).filter((l) => !l.includes('@supports'))).toEqual([]);
  });
  it('never implicitly returns a DOM value or Promise from useEffect', () => {
    // Newer Chromium returns a Promise from scrollIntoView(), which React treats as a cleanup function and crashes.
    expect(offenders(/\.tsx?$/, /\buseEffect\(\s*\(\)\s*=>\s*[^{\s]/)).toEqual([]);
  });
});
