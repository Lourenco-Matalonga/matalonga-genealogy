import { ArrowDownUp, X } from 'lucide-react';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { ID, person, type Relation } from '../domain/graph';
import { shortName } from '../domain/names';
import { closestBond, findKinship } from '../domain/pathfinder';
import { isVerified, TIER_INFO } from '../domain/provenance';
import { searchPeople } from '../domain/search';
import { useEngine } from '../scene/context';
import { actions, useStore } from '../state/store';
import { HouseMark, Share } from './ui';

const PRESETS: { label: string; note: string; a: string; b: string }[] = [
  { label: 'Lourenço ⟷ Charlemagne', note: '37 gens', a: ID.lourenco, b: ID.charlemagne },
  { label: 'Lourenço ⟷ Maria Rita', note: '21st cousins 1× removed', a: ID.lourenco, b: ID.mariaRita },
  { label: 'Lourenço ⟷ Marcelo Caetano', note: 'by Arminda', a: ID.lourenco, b: ID.marceloCaetano },
  { label: 'Benedita ⟷ D. Afonso Henriques', note: '26 gens', a: ID.benedita, b: ID.afonsoHenriques },
];

const STEP: Record<Relation, string> = {
  parent: 'parent',
  child: 'child',
  spouse: 'spouse',
  sibling: 'sibling',
  heritage: 'context',
};

function PersonField({ end, value }: { end: 'A' | 'B'; value: string | null }) {
  const verifiedOnly = useStore((s) => s.verifiedOnly);
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const listId = useId();
  const results = useMemo(
    () => searchPeople(query, 30).filter((p) => !verifiedOnly || isVerified(p.verification)).slice(0, 7),
    [query, verifiedOnly],
  );
  const choose = (id: string) => {
    actions.setPathEnd(end, id);
    setQuery('');
    setOpen(false);
  };
  const showing = open && results.length > 0;
  return (
    <div className="field">
      {value && !open && <HouseMark house={person(value).house} />}
      <input
        aria-label={end === 'A' ? 'First person' : 'Second person'}
        placeholder={end === 'A' ? 'First person' : 'Second person'}
        value={open ? query : value ? shortName(value) : ''}
        role="combobox"
        aria-expanded={showing}
        aria-controls={listId}
        aria-activedescendant={showing ? `${listId}-${active}` : undefined}
        autoComplete="off"
        onFocus={() => { setOpen(true); setQuery(''); }}
        onBlur={() => setOpen(false)}
        onChange={(e) => { setQuery(e.target.value); setActive(0); setOpen(true); }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            const n = results.length || 1;
            setActive((active + (e.key === 'ArrowDown' ? 1 : n - 1)) % n);
          } else if (e.key === 'Enter') {
            const hit = results[active];
            if (hit) { choose(hit.id); e.currentTarget.blur(); }
          } else if (e.key === 'Escape') {
            e.stopPropagation();
            e.currentTarget.blur();
          }
        }}
      />
      {showing && (
        <ul id={listId} role="listbox" className="field__list">
          {results.map((p, i) => (
            <li
              key={p.id}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              onPointerDown={(e) => e.preventDefault()}
              onClick={() => { choose(p.id); (document.activeElement as HTMLElement | null)?.blur(); }}
            >
              <HouseMark house={p.house} size={16} />
              <span>{shortName(p.id)}</span>
              <span className="num">{p.birthYear ?? '–'}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function Pathfinder() {
  const open = useStore((s) => s.pathOpen);
  const a = useStore((s) => s.pathA);
  const b = useStore((s) => s.pathB);
  const verifiedOnly = useStore((s) => s.verifiedOnly);
  const engine = useEngine();
  const [step, setStep] = useState(0);
  const chips = useRef<HTMLOListElement>(null);
  const ready = open && a && b;
  const k = useMemo(() => (ready ? findKinship(a, b, verifiedOnly) : null), [ready, a, b, verifiedOnly]);
  const bond = useMemo(() => (k?.kind === 'blood' && a && b ? closestBond(a, b, verifiedOnly) : null), [k, a, b, verifiedOnly]);
  useEffect(() => {
    setStep(0);
    chips.current?.scrollTo({ left: 0, top: 0 });
  }, [k]);
  if (!open) return null;

  const goTo = (i: number) => {
    const target = k?.steps[i];
    if (!target) return;
    setStep(i);
    engine?.focusOn(target.id);
  };

  return (
    <aside className="pathfinder panel" aria-label="Pathfinder">
      <header className="pathfinder__head">
        <h2>Pathfinder</h2>
        <button type="button" className="icon-button" aria-label="Close Pathfinder" onClick={actions.closePath}>
          <X size={18} aria-hidden="true" />
        </button>
      </header>
      <div className="pathfinder__body">
        <div className="pathfinder__ends">
          <PersonField end="A" value={a} />
          <PersonField end="B" value={b} />
          <button type="button" className="icon-button pathfinder__swap" aria-label="Swap people" onClick={actions.swapPath}>
            <ArrowDownUp size={16} aria-hidden="true" />
          </button>
        </div>
        <ul className="presets">
          {PRESETS.map((p) => (
            <li key={p.label}>
              <button type="button" aria-pressed={a === p.a && b === p.b} onClick={() => actions.openPath(p.a, p.b)}>
                {p.label} <span>{p.note}</span>
              </button>
            </li>
          ))}
        </ul>

        {a && b && a === b && <p className="hint">Choose two different people.</p>}
        {ready && !k && (
          <p className="notice">
            No verified path joins these two people.{verifiedOnly && ' Turn off “Verified only” to include heritage context.'}
          </p>
        )}
        {k && k.kind !== 'self' && a && b && (
          <div className="result" aria-live="polite">
            <p className="result__lede">{shortName(b)} is {shortName(a)}’s</p>
            <p className="result__term">{k.term}</p>
            {bond && bond.steps.length < k.steps.length && (
              <p className="result__also">Also {bond.term}, {bond.steps.length - 1 === 1 ? 'one link' : `${bond.steps.length - 1} links`} apart.</p>
            )}
            <dl className="facts">
              <div>
                <dt>{k.kind === 'blood' && k.up > 0 && k.down > 0 ? 'Generations' : 'Links'}</dt>
                <dd className="num">{k.kind === 'blood' && k.up > 0 && k.down > 0 ? `${k.up} up, ${k.down} down` : k.audit.total}</dd>
              </div>
              {k.yearSpan && (
                <div>
                  <dt>Birth years</dt>
                  <dd className="num">{k.yearSpan[0]}–{k.yearSpan[1]}</dd>
                  <dd className="facts__note">{k.yearSpan[1] - k.yearSpan[0]} years</dd>
                </div>
              )}
              {k.share && (
                <div>
                  <dt>DNA share</dt>
                  <dd className="num"><Share value={k.share} /></dd>
                </div>
              )}
            </dl>
            {k.commonAncestors.length > 0 && k.up > 0 && k.down > 0 && (
              <p className="result__also">
                Nearest recorded common {k.commonAncestors.length > 1 ? 'ancestors' : 'ancestor'}: {k.commonAncestors.map(shortName).join(' and ')}.
              </p>
            )}
            <p className="audit" data-ok={k.audit.gaps === 0 || undefined}>{k.audit.summary}</p>

            <ol className="chips" ref={chips}>
              {k.steps.map((s, i) => (
                <li key={s.id}>
                  {s.relation && s.link && (
                    <span className="chips__link" title={TIER_INFO[s.link.verification].detail}>
                      {STEP[s.relation]} · {TIER_INFO[s.link.verification].short}
                    </span>
                  )}
                  <button
                    type="button"
                    aria-current={i === step ? 'step' : undefined}
                    data-lca={(k.up > 0 && k.down > 0 && k.commonAncestors.includes(s.id)) || undefined}
                    onClick={() => goTo(i)}
                  >
                    <HouseMark house={person(s.id).house} size={16} />
                    <span>{shortName(s.id)}</span>
                    <span className="num">{person(s.id).birthYear ?? '–'}</span>
                  </button>
                </li>
              ))}
            </ol>
          </div>
        )}
      </div>
    </aside>
  );
}
