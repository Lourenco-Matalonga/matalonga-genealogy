import { useEffect, useRef } from 'react';
import { useEngine } from '../scene/context';

const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

/** Four rolling digits. Follows `year`, or the engine's per-frame year while `live`. */
export function Odometer({ year, live = false }: { year: number; live?: boolean }) {
  const engine = useEngine();
  const root = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const show = (value: number) => {
      const text = String(Math.round(value)).padStart(4, '0');
      root.current?.querySelectorAll<HTMLElement>('[data-reel]').forEach((el, i) => {
        el.style.transform = `translateY(${-Number(text[i]) * 10}%)`;
        el.parentElement!.dataset['blank'] = String(i === 0 && text[0] === '0');
      });
    };
    show(year);
    if (!live || !engine) return;
    engine.year.add(show);
    return () => void engine.year.delete(show);
  }, [year, live, engine]);
  return (
    <span className="odometer" ref={root} role="img" aria-label={live ? 'Year' : `Year ${year}`}>
      {[0, 1, 2, 3].map((i) => (
        <span key={i} className="odometer__digit" aria-hidden="true">
          <span data-reel>
            {DIGITS.map((d) => (
              <span key={d}>{d}</span>
            ))}
          </span>
        </span>
      ))}
    </span>
  );
}
