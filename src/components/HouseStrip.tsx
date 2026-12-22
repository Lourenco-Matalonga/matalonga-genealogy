import { Crown } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { count } from '../domain/format';
import { ID } from '../domain/graph';
import { HOUSE_LIST } from '../domain/houses';
import { DEEPEST_GENERATION, royalHorizon } from '../domain/lineages';
import { givenName } from '../domain/names';
import { highwayNodes } from '../domain/royal';
import { useEngine } from '../scene/context';
import { SOLO_REACH } from '../scene/engine';
import { actions, useStore } from '../state/store';
import { countOf } from './HouseLegend';
import { HouseMark, isPhone } from './ui';

const ARROWS = ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖'];

/** Points to the end of a royal arm that runs off screen, and opens it as a thread. */
function ArmPill() {
  const engine = useEngine();
  const house = useStore((s) => s.soloHouse);
  const royal = useStore((s) => s.royal);
  const [octant, setOctant] = useState<number | null>(null);
  const horizon = house ? royalHorizon(house, isPhone() ? SOLO_REACH.phone : SOLO_REACH.wide) : null;
  const founder = horizon?.founder ?? null;
  useEffect(() => {
    if (!engine || !founder) return;
    const look = () => {
      const bearing = engine.bearingOffscreen(founder);
      setOctant(bearing === null ? null : Math.round(bearing / 45) % 8);
    };
    engine.afterFrame.add(look);
    return () => void engine.afterFrame.delete(look);
  }, [engine, founder]);
  if (royal)
    return (
      <button type="button" className="arm-pill panel" onClick={() => actions.openFio('carlos-magno')}>
        {DEEPEST_GENERATION} gerações até {givenName(ID.charlemagne)} <b>· Abrir fio</b>
      </button>
    );
  if (!horizon || octant === null) return null;
  return (
    <button type="button" className="arm-pill panel" onClick={() => actions.openFio(horizon.lineage)}>
      <span aria-hidden="true">{ARROWS[octant]}</span> +{count(horizon.beyond, 'geração', 'gerações')} até {givenName(horizon.founder)} <b>· Abrir fio</b>
    </button>
  );
}

/** House filter under the phone's top bar; the desktop has the legend. */
export function HouseStrip() {
  const engine = useEngine();
  const active = useStore((s) => s.view === 'astrolabe' && !s.pathOpen && !s.igniting);
  const solo = useStore((s) => s.soloHouse);
  const royal = useStore((s) => s.royal);
  const selected = useStore((s) => s.selected);
  const verifiedOnly = useStore((s) => s.verifiedOnly);
  const strip = useRef<HTMLDivElement>(null);
  useEffect(() => {
    strip.current?.querySelector('[aria-pressed="true"]')?.scrollIntoView({ inline: 'center', block: 'nearest' });
  }, [solo, royal]);
  if (!active) return null;
  return (
    <>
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
          <Crown className="royal-mark" size={15} strokeWidth={1.7} aria-hidden="true" />
          Via real <span className="num">{highwayNodes.size}</span>
        </button>
      </div>
      {!selected && <ArmPill />}
    </>
  );
}
