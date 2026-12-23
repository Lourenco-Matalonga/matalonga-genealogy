import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { exportGedcom, gedcomLines } from '../gedcom';
import { ID, isPresumedLiving, links, people, siblingsOf } from '../graph';
import { isVerified } from '../provenance';

interface Line {
  level: number;
  xref?: string;
  tag: string;
  value: string;
}
const bytes = (s: string) => new TextEncoder().encode(s).length;
const linesOf = (text: string) => text.trimEnd().split('\n');
const parse = (text: string): Line[] =>
  linesOf(text).map((line) => {
    const m = /^(\d) (?:(@[A-Z0-9]+@) )?([A-Z]+)(?: (.*))?$/.exec(line);
    if (!m) throw new Error(`Not a GEDCOM line: ${line}`);
    return { level: Number(m[1]), xref: m[2], tag: m[3]!, value: m[4] ?? '' };
  });

interface Rec {
  xref: string;
  tag: string;
  lines: Line[];
}
function recordsOf(text: string): Rec[] {
  const out: Rec[] = [];
  for (const line of parse(text)) {
    if (line.level === 0) out.push({ xref: line.xref ?? '', tag: line.tag, lines: [] });
    else out[out.length - 1]!.lines.push(line);
  }
  return out;
}
const values = (r: Rec, tag: string) => r.lines.filter((l) => l.level === 1 && l.tag === tag).map((l) => l.value);
const xrefOf = (id: string) => `@I${id.slice(2)}@`;

const FILES = [
  ['everyone', exportGedcom()],
  ['verified only', exportGedcom({ verifiedOnly: true })],
] as const;

describe.each(FILES)('GEDCOM, %s', (_, text) => {
  const records = recordsOf(text);
  const byXref = new Map(records.filter((r) => r.xref).map((r) => [r.xref, r]));
  const individuals = records.filter((r) => r.tag === 'INDI');
  const families = records.filter((r) => r.tag === 'FAM');

  it('opens with a 5.5.1 header and closes with a trailer', () => {
    expect([records[0]!.tag, records[records.length - 1]!.tag]).toEqual(['HEAD', 'TRLR']);
    expect(records.filter((r) => r.tag === 'HEAD' || r.tag === 'TRLR')).toHaveLength(2);
    expect(text.startsWith('0 HEAD\n1 SOUR MATALONGA_ARCHIVE\n')).toBe(true);
    expect(text).toContain('\n1 GEDC\n2 VERS 5.5.1\n2 FORM LINEAGE-LINKED\n');
    expect(text).toContain('\n1 CHAR UTF-8\n');
    expect(text.endsWith('\n0 TRLR\n')).toBe(true);
  });
  it('never skips a level', () => {
    let previous = 0;
    for (const { level, tag } of parse(text)) {
      expect(level, tag).toBeLessThanOrEqual(previous + 1);
      previous = level;
    }
  });
  it('has unique records and no broken pointer', () => {
    const named = records.filter((r) => r.xref);
    expect(byXref.size).toBe(named.length);
    const target = { FAMC: 'FAM', FAMS: 'FAM', HUSB: 'INDI', WIFE: 'INDI', CHIL: 'INDI', ASSO: 'INDI', SUBM: 'SUBM' } as Record<string, string>;
    for (const r of records)
      for (const l of r.lines) {
        if (target[l.tag]) expect(byXref.get(l.value)?.tag, `${r.xref} ${l.tag} ${l.value}`).toBe(target[l.tag]);
        if (l.tag === 'SOUR' && r.tag === 'INDI') expect(byXref.get(l.value)?.tag).toBe('SOUR');
      }
  });
  it('points both ways between people and families', () => {
    for (const p of individuals) {
      for (const f of values(p, 'FAMC')) expect(values(byXref.get(f)!, 'CHIL')).toContain(p.xref);
      for (const f of values(p, 'FAMS')) expect([...values(byXref.get(f)!, 'HUSB'), ...values(byXref.get(f)!, 'WIFE')]).toContain(p.xref);
      expect(values(p, 'FAMC').length, p.xref).toBeLessThanOrEqual(1);
    }
    for (const f of families) {
      for (const c of values(f, 'CHIL')) expect(values(byXref.get(c)!, 'FAMC')).toEqual([f.xref]);
      for (const s of [...values(f, 'HUSB'), ...values(f, 'WIFE')]) expect(values(byXref.get(s)!, 'FAMS')).toContain(f.xref);
    }
  });
  it('files nobody as both husband and wife, nor against their recorded sex', () => {
    const [husbands, wives] = ['HUSB', 'WIFE'].map((t) => new Set(families.flatMap((f) => values(f, t)))) as [Set<string>, Set<string>];
    expect([...husbands].filter((x) => wives.has(x))).toEqual([]);
    for (const x of husbands) expect(values(byXref.get(x)!, 'SEX')).not.toEqual(['F']);
    for (const x of wives) expect(values(byXref.get(x)!, 'SEX')).not.toEqual(['M']);
    for (const f of families) for (const t of ['HUSB', 'WIFE']) expect(values(f, t).length).toBeLessThanOrEqual(1);
  });
  it('keeps every line within 248 bytes, with no trailing space', () => {
    for (const line of linesOf(text)) {
      expect(bytes(line), line).toBeLessThanOrEqual(248);
      expect(line).toBe(line.trimEnd());
    }
  });
  it('gives years only', () => {
    for (const l of parse(text).filter((x) => x.tag === 'DATE')) expect(l.value).toMatch(/^\d{3,4}$/);
    expect(text).not.toMatch(/\b\d{1,2} (?:JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|OCT|NOV|DEC)\b/i);
    expect(text).not.toMatch(/\b\d{1,2}\.?º? de (?:janeiro|fevereiro|março|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)\b/i);
    expect(text).not.toMatch(/\b\d{1,2}[/.-]\d{1,2}[/.-]\d{4}\b|\b\d{4}-\d{2}-\d{2}\b/);
  });
  it('states no death for anyone who may be living', () => {
    for (const p of people.filter((x) => isPresumedLiving(x) && x.id.startsWith('g_')))
      expect(values(byXref.get(xrefOf(p.id))!, 'DEAT'), p.name).toEqual([]);
  });
});

describe('GEDCOM contents', () => {
  const [all, verified] = FILES.map(([, text]) => recordsOf(text)) as [Rec[], Rec[]];
  const count = (records: Rec[], tag: string) => records.filter((r) => r.tag === tag).length;
  const get = (id: string) => all.find((r) => r.xref === xrefOf(id))!;

  it('holds everyone, and leaves heritage context out when only verified entries are asked for', () => {
    expect(count(all, 'INDI')).toBe(465);
    expect(count(verified, 'INDI')).toBe(464);
    // Three couples or parents have no other child here than the doubtful one, so they lose their family.
    expect(count(verified, 'FAM')).toBe(count(all, 'FAM') - 3);
    expect(FILES[0][1]).toContain('Filiação duvidosa');
    expect(FILES[1][1]).not.toContain('Filiação duvidosa');
    expect(FILES[0][1]).toContain('\n1 ASSO @');
    expect(FILES[1][1]).not.toContain('ASSO');
    for (const p of people.filter((x) => !isVerified(x.verification))) {
      expect(FILES[0][1]).toContain(p.name.replace(/ \([^)]*\)/g, ''));
      expect(FILES[1][1]).not.toContain(p.name.replace(/ \([^)]*\)/g, ''));
    }
    expect(FILES[1][1]).not.toContain('Contexto histórico');
  });
  it('carries every parent link and marriage, and invents none', () => {
    const families = all.filter((r) => r.tag === 'FAM');
    const pairs = families.flatMap((f) => [...values(f, 'HUSB'), ...values(f, 'WIFE')].flatMap((s) => values(f, 'CHIL').map((c) => `${s}>${c}`)));
    expect(pairs).toHaveLength(links.filter((l) => l.type === 'parent_child').length);
    for (const l of links.filter((x) => x.type === 'parent_child' && x.source.startsWith('g_') && x.target.startsWith('g_')))
      expect(pairs, l.id).toContain(`${xrefOf(l.source)}>${xrefOf(l.target)}`);
    expect(families.filter((f) => values(f, 'MARR').length)).toHaveLength(links.filter((l) => l.type === 'marriage').length);
  });
  it('keeps recorded brothers and sisters in one family', () => {
    const names = (r: Rec) => values(r, 'NAME')[0]!;
    const luis = get(ID.luisFrancisco);
    const [family] = values(luis, 'FAMC');
    const f = all.find((r) => r.xref === family)!;
    expect([...values(f, 'HUSB'), ...values(f, 'WIFE')]).toEqual([]);
    expect(values(f, 'CHIL')).toHaveLength(siblingsOf(ID.luisFrancisco).length + 1);
    expect(values(f, 'CHIL').map((x) => names(all.find((r) => r.xref === x)!))).toContain('Josefa /Matalonga Planas/');
  });
  it('writes names, titles and years as the archive has them', () => {
    expect(values(get(ID.lourenco), 'NAME')).toEqual(['Lourenço /Sousa Lopes Matalonga/']);
    expect(values(get(ID.mariaRita), 'NAME')).toEqual(['Maria Rita /de Magalhães e Bastos de Abreu Coutinho/']);
    expect(values(get(ID.dinis), 'NAME')).toEqual(['D. Dinis']);
    expect(values(get(ID.dinis), 'TITL')).toEqual(['rei de Portugal']);
    expect(get(ID.arnulf).lines.filter((l) => l.tag === 'DATE').map((l) => l.value)).toEqual(['580', '640']);
    for (const r of all.filter((x) => x.tag === 'INDI')) expect(values(r, 'NAME')[0], r.xref).toMatch(/^[^/]+(?: \/[^/]+\/)?$/);
  });
  it('is the same file every time', () => expect(exportGedcom()).toBe(FILES[0][1]));
});

describe('line folding', () => {
  /** What a reader does: CONC joins, CONT breaks, "@@" is one "@". */
  const unfold = (lines: string[]) =>
    lines
      .map((l, i) => (i ? (l.startsWith('2 CONT') ? '\n' : '') + l.slice(7) : l.slice(7)))
      .join('')
      .replace(/@@/g, '@');

  it('splits long text by bytes and loses nothing', async () => {
    const word = fc.stringMatching(/^[a-zãçéº@·→😀]{1,40}$/u);
    const text = fc.array(fc.array(word, { minLength: 1, maxLength: 60 }).map((w) => w.join(' ')), { minLength: 1, maxLength: 4 }).map((l) => l.join('\n'));
    await fc.assert(
      fc.property(text, (value) => {
        const lines = gedcomLines(1, 'NOTE', value);
        for (const l of lines) {
          expect(bytes(l)).toBeLessThanOrEqual(248);
          expect(l).toBe(l.trimEnd());
          expect(l).toMatch(/^(?:1 NOTE|2 CON[CT]) \S/);
        }
        expect(unfold(lines)).toBe(value);
      }),
    );
  });
  it('writes an empty value as a bare tag', () => expect(gedcomLines(1, 'NOTE')).toEqual(['1 NOTE']));
});
