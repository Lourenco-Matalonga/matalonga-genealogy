import { Crown, Layers, X } from 'lucide-react';
import { people } from '../domain/graph';
import { HOUSE_LIST } from '../domain/houses';
import { isVerified, TIER_INFO } from '../domain/provenance';
import { TIERS, type HouseId } from '../domain/schema';
import { highwayNodes } from '../domain/royal';
import { actions, useStore } from '../state/store';
import { HouseMark } from './ui';

const LINKS = [
  ['descent', 'Progenitor → filho'],
  ['marriage', 'Casamento (dupla hélice)'],
  ['sibling', 'Irmãos'],
  ['heritage', 'Contexto histórico'],
  ['royal', 'Via real'],
] as const;

function LinkSample({ kind }: { kind: (typeof LINKS)[number][0] }) {
  return (
    <svg width="34" height="12" viewBox="0 0 34 12" fill="none" aria-hidden="true">
      {kind === 'descent' && <path d="M1 10C12 10 20 2 33 2" stroke="#F0A03C" strokeWidth="1.6" />}
      {kind === 'royal' && (
        <>
          <path d="M1 6H33" stroke="#FFDF8C" strokeOpacity=".3" strokeWidth="6" strokeLinecap="round" />
          <path d="M1 6H33" stroke="#FFF7E0" strokeWidth="1.6" />
        </>
      )}
      {kind === 'marriage' && (
        <>
          <path d="M1 6Q5 -1 9 6T17 6T25 6T33 6" stroke="#F6E7C1" strokeWidth="1.4" />
          <path d="M1 6Q5 13 9 6T17 6T25 6T33 6" stroke="#F6E7C1" strokeOpacity=".55" strokeWidth="1.4" />
        </>
      )}
      {kind === 'sibling' && (
        <path d="M1 10Q17 -5 33 10" stroke="#27D7F5" strokeWidth="1.8" strokeDasharray="2 4" strokeLinecap="round" />
      )}
      {kind === 'heritage' && <path d="M1 6H33" stroke="#ECE8DF" strokeOpacity=".7" strokeWidth="1.3" strokeDasharray="5 4" />}
    </svg>
  );
}

const countOf = (house: HouseId, verifiedOnly: boolean): number =>
  people.filter((p) => p.house === house && (!verifiedOnly || isVerified(p.verification))).length;

export function HouseLegend() {
  const open = useStore((s) => s.legendOpen);
  const solo = useStore((s) => s.soloHouse);
  const verifiedOnly = useStore((s) => s.verifiedOnly);
  const royal = useStore((s) => s.royal);
  return (
    <>
      <button
        type="button"
        className="legend-trigger panel"
        aria-expanded={open}
        aria-controls="legend"
        onClick={() => actions.setLegend(!open)}
      >
        <Layers size={16} aria-hidden="true" />
        Casas
      </button>
      <aside id="legend" className="legend panel" data-open={open || undefined} aria-label="Casas e símbolos">
        <div className="legend__head only-mobile">
          <h2>Casas e símbolos</h2>
          <button type="button" className="icon-button" aria-label="Fechar" onClick={() => actions.setLegend(false)}>
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <ul className="legend__houses">
          {HOUSE_LIST.map((h) => (
            <li key={h.id}>
              <button type="button" aria-pressed={solo === h.id} onClick={() => actions.setSolo(h.id)}>
                <HouseMark house={h.id} />
                <span>{h.name}</span>
                <span className="num">{countOf(h.id, verifiedOnly)}</span>
              </button>
            </li>
          ))}
          <li>
            <button type="button" aria-pressed={royal} onClick={actions.toggleRoyal}>
              <Crown size={18} strokeWidth={1.6} color="#FFDF8C" aria-hidden="true" />
              <span>Linha real</span>
              <span className="num">{highwayNodes.size}</span>
            </button>
          </li>
        </ul>
        <details className="legend__key">
          <summary>Ligações e verificação</summary>
          <ul>
            {LINKS.map(([kind, label]) => (
              <li key={kind}>
                <LinkSample kind={kind} />
                {label}
              </li>
            ))}
          </ul>
          <dl>
            {TIERS.map((t) => (
              <div key={t}>
                <dt>{TIER_INFO[t].rim}</dt>
                <dd>{TIER_INFO[t].short}</dd>
              </div>
            ))}
          </dl>
          <p>Três pontos dourados assinalam ascendência real com cadeia registada. Os nós que respiram são pessoas presumivelmente vivas.</p>
        </details>
      </aside>
    </>
  );
}
