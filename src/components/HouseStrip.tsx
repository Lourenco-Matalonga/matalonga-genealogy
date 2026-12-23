import { Crown, Shapes } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { HOUSE_LIST } from '../domain/houses';
import { highway } from '../domain/royal';
import { useEngine } from '../scene/context';
import { actions, useStore } from '../state/store';
import { countOf } from './HouseLegend';
import { HouseMark } from './ui';

/** House filter under the phone's top bar; the desktop has the legend. */
export function HouseStrip() {
  const engine = useEngine();
  const active = useStore((s) => s.view === 'astrolabe' && !s.pathOpen && !s.igniting);
  const solo = useStore((s) => s.soloHouse);
  const royal = useStore((s) => s.royal);
  const legendOpen = useStore((s) => s.legendOpen);
  const verifiedOnly = useStore((s) => s.verifiedOnly);
  const strip = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = strip.current;
    const on = el?.querySelector<HTMLElement>('[aria-pressed="true"]');
    // Not scrollIntoView, which may also scroll the app behind the dock.
    if (el && on) el.scrollLeft = on.offsetLeft - (el.clientWidth - on.offsetWidth) / 2;
  }, [active, solo, royal]);
  if (!active) return null;
  return (
    <div className="house-strip" role="group" aria-label="Filtrar por casa" ref={strip}>
      <button
        type="button"
        aria-pressed={!solo && !royal}
        onClick={() => {
          actions.clearFilter();
          engine?.recenter();
        }}
      >
        Tudo
      </button>
      {HOUSE_LIST.map((h) => (
        <button key={h.id} type="button" aria-pressed={solo === h.id} onClick={() => actions.setSolo(h.id)}>
          <HouseMark house={h.id} size={15} />
          {h.short} <span className="num">{countOf(h.id, verifiedOnly)}</span>
        </button>
      ))}
      <button type="button" aria-pressed={royal} onClick={actions.toggleRoyal}>
        <Crown size={15} strokeWidth={1.7} color="#FFDF8C" aria-hidden="true" />
        Via real <span className="num">{highway(verifiedOnly).nodes.size}</span>
      </button>
      <button type="button" aria-expanded={legendOpen} aria-controls="legend" onClick={() => actions.setLegend(!legendOpen)}>
        <Shapes size={15} strokeWidth={1.7} aria-hidden="true" />
        Legenda
      </button>
    </div>
  );
}
