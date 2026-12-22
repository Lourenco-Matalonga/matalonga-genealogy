import { X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { FIRST_YEAR } from '../layout/eraScale';
import { useEngine } from '../scene/context';
import type { TitleCard } from '../scene/ignite';
import { actions, useStore } from '../state/store';
import { Odometer } from './Odometer';

export function IgniteOverlay() {
  const igniting = useStore((s) => s.igniting);
  const engine = useEngine();
  const [card, setCard] = useState<TitleCard | null>(null);
  const bar = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!igniting || !engine) return;
    const onFrame: Parameters<typeof engine.igniteFrames.add>[0] = (s, progress) => {
      setCard(s?.card ?? null);
      if (bar.current) bar.current.style.transform = `scaleX(${progress})`;
    };
    engine.igniteFrames.add(onFrame);
    return () => void engine.igniteFrames.delete(onFrame);
  }, [igniting, engine]);
  if (!igniting) return null;
  return (
    <div className="ignite" role="region" aria-label="Sequência da linhagem real">
      <div className="ignite__card" aria-live="polite">
        <Odometer year={FIRST_YEAR} live />
        {card && (
          <div key={card.title} className="ignite__title">
            <h2>{card.title}</h2>
            <p>{card.subtitle}</p>
          </div>
        )}
      </div>
      <button type="button" className="button ignite__stop" onClick={actions.endIgnite}>
        <X size={16} aria-hidden="true" />
        Parar <kbd className="only-desktop">Esc</kbd>
      </button>
      <span className="ignite__bar" aria-hidden="true"><span ref={bar} /></span>
    </div>
  );
}
