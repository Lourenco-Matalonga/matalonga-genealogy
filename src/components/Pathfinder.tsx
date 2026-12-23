import { ArrowDownUp, X } from 'lucide-react';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { count } from '../domain/format';
import { person, type Relation } from '../domain/graph';
import { shortName } from '../domain/names';
import { closestBond, findKinship, type Kinship } from '../domain/pathfinder';
import { PRESETS } from '../domain/presets';
import { isVerified, TIER_INFO } from '../domain/provenance';
import { searchPeople } from '../domain/search';
import { useEngine } from '../scene/context';
import { actions, useStore } from '../state/store';
import { HouseMark, Share } from './ui';

const STEP: Record<Relation, string> = {
  parent: 'progenitor',
  child: 'filho(a)',
  spouse: 'cônjuge',
  sibling: 'irmão/irmã',
  heritage: 'contexto',
};

function bondKind(k: Kinship): string {
  if (k.kind === 'blood') return 'Laço de sangue';
  const relations = k.steps.map((s) => s.relation);
  if (relations.includes('heritage')) return 'Contexto histórico';
  return relations.includes('spouse') ? 'Ligação por casamento' : 'Laço de sangue, por irmãos registados';
}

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
        aria-label={end === 'A' ? 'Primeira pessoa' : 'Segunda pessoa'}
        placeholder={end === 'A' ? 'Primeira pessoa' : 'Segunda pessoa'}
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
  const body = useRef<HTMLDivElement>(null);
  const chips = useRef<HTMLOListElement>(null);
  const ready = open && a && b;
  const k = useMemo(() => (ready ? findKinship(a, b, verifiedOnly) : null), [ready, a, b, verifiedOnly]);
  const bond = useMemo(() => (k?.kind === 'blood' && a && b ? closestBond(a, b, verifiedOnly) : null), [k, a, b, verifiedOnly]);
  useEffect(() => {
    setStep(0);
    chips.current?.scrollTo({ left: 0, top: 0 });
    // The suggestions sit under the answer: choosing one brings the new answer back into view.
    if (body.current) body.current.scrollTop = 0;
  }, [k]);
  if (!open) return null;

  const goTo = (i: number) => {
    const target = k?.steps[i];
    if (!target) return;
    setStep(i);
    engine?.focusOn(target.id);
  };

  return (
    <aside className="pathfinder panel" aria-label="Traçador de parentesco">
      <header className="pathfinder__head">
        <h2>Traçador</h2>
        <button type="button" className="icon-button" aria-label="Fechar traçador" onClick={actions.closePath}>
          <X size={18} aria-hidden="true" />
        </button>
      </header>
      <div className="pathfinder__body" ref={body}>
        <div className="pathfinder__ends">
          <PersonField end="A" value={a} />
          <PersonField end="B" value={b} />
          <button type="button" className="icon-button pathfinder__swap" aria-label="Trocar as pessoas" onClick={actions.swapPath}>
            <ArrowDownUp size={16} aria-hidden="true" />
          </button>
        </div>
        {a && b && a === b && <p className="hint">Escolha duas pessoas diferentes.</p>}
        {ready && !k && (
          <p className="notice">
            Nenhum caminho verificado une estas duas pessoas.{verifiedOnly && ' Desligue «Apenas verificados» para incluir o contexto histórico.'}
          </p>
        )}
        {k && k.kind !== 'self' && a && b && (
          <div className="result" aria-live="polite">
            <p className="result__lede">{shortName(b)}, em relação a {shortName(a)}</p>
            <p className="result__term">{k.term}</p>
            <p className="result__bond" data-blood={k.kind === 'blood' || undefined}>{bondKind(k)}</p>
            {bond && bond.term !== k.term && bond.steps.length < k.steps.length && (
              <p className="result__also">Também {bond.term}, a {count(bond.steps.length - 1, 'ligação', 'ligações')} de distância.</p>
            )}
            <dl className="facts">
              <div>
                <dt>{k.kind === 'blood' && k.up > 0 && k.down > 0 ? 'Gerações' : 'Ligações'}</dt>
                <dd className="num">{k.kind === 'blood' && k.up > 0 && k.down > 0 ? `${k.up} a subir, ${k.down} a descer` : k.audit.total}</dd>
              </div>
              {k.yearSpan && (
                <div>
                  <dt>Anos de nascimento</dt>
                  <dd className="num">{k.yearSpan[0]}–{k.yearSpan[1]}</dd>
                  <dd className="facts__note">{count(k.yearSpan[1] - k.yearSpan[0], 'ano', 'anos')}</dd>
                </div>
              )}
              {k.share && (
                <div>
                  <dt>ADN esperado</dt>
                  <dd className="num"><Share value={k.share} /></dd>
                </div>
              )}
            </dl>
            {k.commonAncestors.length > 0 && k.up > 0 && k.down > 0 && (
              <p className="result__also">
                {k.commonAncestors.length > 1 ? 'Antepassados comuns mais próximos' : 'Antepassado comum mais próximo'}: {k.commonAncestors.map(shortName).join(' e ')}.
              </p>
            )}
            <p className="audit" data-ok={k.audit.gaps === 0 || undefined}>{k.audit.summary}</p>
            {k.steps.some((s) => s.link?.id === 'g_689--parent_child--g_19337' || s.link?.id === 'g_17581--parent_child--g_19339') && (
              <p className="hint">
                Nota do Geneall: este caminho passa por uma ligação do século XIV assinalada com reserva arquivística no próprio Geneall (D. Pedro Gil de Albuquerque ou Juana Fernández de Prades).
              </p>
            )}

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

        <ul className="presets" aria-label="Caminhos sugeridos">
          {PRESETS.map((p) => (
            <li key={p.label}>
              <button type="button" aria-pressed={a === p.a && b === p.b} onClick={() => actions.openPath(p.a, p.b)}>
                {p.label} <span>{p.note}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </aside>
  );
}
