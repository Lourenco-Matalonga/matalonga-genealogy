import { ArrowUpRight, X } from 'lucide-react';
import { useEffect, useRef, type ReactNode } from 'react';
import { HOUSES, type House } from '../domain/houses';
import { domainOf, sourceKind, TIER_INFO } from '../domain/provenance';
import type { Person, Tier } from '../domain/schema';
import { traceShape } from '../scene/sprites';

/** Records canvas path calls as SVG, so legend and canvas share one shape definition. */
function shapePath(house: House, r: number): string {
  const d: string[] = [];
  const f = (n: number) => n.toFixed(2);
  const pen = {
    moveTo: (x: number, y: number) => d.push(`M${f(x)} ${f(y)}`),
    lineTo: (x: number, y: number) => d.push(`L${f(x)} ${f(y)}`),
    quadraticCurveTo: (a: number, b: number, x: number, y: number) =>
      d.push(`Q${f(a)} ${f(b)} ${f(x)} ${f(y)}`),
    bezierCurveTo: (a: number, b: number, c: number, e: number, x: number, y: number) =>
      d.push(`C${f(a)} ${f(b)} ${f(c)} ${f(e)} ${f(x)} ${f(y)}`),
    arc: () => d.push(`A${r} ${r} 0 1 1 ${-r} 0A${r} ${r} 0 1 1 ${r} 0`),
    closePath: () => d.push('Z'),
  };
  traceShape(pen as unknown as Path2D, house.shape, r);
  return d.join('');
}

const paths = new Map(Object.values(HOUSES).map((h) => [h.id, shapePath(h, 8)]));

export function HouseMark({ house, size = 18 }: { house: House['id']; size?: number }) {
  const { color } = HOUSES[house];
  return (
    <svg width={size} height={size} viewBox="-11 -11 22 22" aria-hidden="true" className="shrink-0">
      <path d={paths.get(house)} fill={color} fillOpacity={0.18} stroke={color} strokeWidth={1.7} strokeLinejoin="round" />
    </svg>
  );
}

const PHONE = '(max-width: 767px), (max-height: 500px) and (pointer: coarse)';
/** Matches the phone layout in the stylesheet. */
export const isPhone = (): boolean => window.matchMedia(PHONE).matches;

/** Bottom sheet above the phone's dock, with a scrim. */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    // The sheet starts below the fold; focusing it must not scroll the app after it.
    ref.current?.focus({ preventScroll: true });
    return () => before?.focus?.({ preventScroll: true });
  }, []);
  return (
    <div className="sheet-layer">
      <button type="button" className="sheet-layer__scrim" aria-label="Fechar" tabIndex={-1} onClick={onClose} />
      <div
        ref={ref}
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        onKeyDown={(e) => {
          if (e.key !== 'Escape') return;
          e.stopPropagation();
          onClose();
        }}
      >
        <header className="sheet__head">
          <h2>{title}</h2>
          <button type="button" className="icon-button" aria-label="Fechar" onClick={onClose}>
            <X size={18} aria-hidden="true" />
          </button>
        </header>
        <div className="sheet__body">{children}</div>
      </div>
    </div>
  );
}

/** "2^-25" set as a real exponent; percentages pass through. */
export function Share({ value }: { value: string }) {
  const [base, exponent] = value.split('^');
  return exponent ? (
    <span aria-label={`2 elevado a ${exponent.replace('-', 'menos ')}`}>
      {base}
      <sup>{exponent.replace('-', '−')}</sup>
    </span>
  ) : (
    value
  );
}

/** `brief`: the short label on phones, where the full one would take a line of its own. */
export function TierPill({ tier, brief }: { tier: Tier; brief?: boolean }) {
  return (
    <span className={`tier tier--${tier}`} title={TIER_INFO[tier].detail}>
      <i aria-hidden="true" />
      {brief ? (
        <>
          <span className="only-desktop">{TIER_INFO[tier].label}</span>
          <span className="only-mobile">{TIER_INFO[tier].short}</span>
        </>
      ) : (
        TIER_INFO[tier].label
      )}
    </span>
  );
}

export function SourceLinks({ person }: { person: Person }) {
  return (
    <ul className="sources">
      {person.sources.map((s) => (
        <li key={s.url + s.label}>
          <a href={s.url} target="_blank" rel="noopener noreferrer">
            <span className="sources__label">{s.label}</span>
            <span className="sources__domain">
              {domainOf(s.url)}
              <ArrowUpRight size={13} aria-hidden="true" />
            </span>
            {sourceKind(s.url) === 'portal' && (
              <span className="sources__note">Página geral da instituição. O registo em si não tem ligação pública.</span>
            )}
          </a>
        </li>
      ))}
    </ul>
  );
}

/** Stacked share of each verification tier, with counts. */
export function TierMeter({ counts }: { counts: Record<Tier, number> }) {
  const present = (Object.entries(counts) as [Tier, number][]).filter(([, n]) => n > 0);
  return (
    <div className="meter">
      <div className="meter__bar" aria-hidden="true">
        {present.map(([t, n]) => (
          <span key={t} className={`meter__part meter__part--${t}`} style={{ flexGrow: n }} />
        ))}
      </div>
      <ul className="meter__key">
        {present.map(([t, n]) => (
          <li key={t}>
            <i className={`meter__swatch meter__part--${t}`} aria-hidden="true" />
            <b>{n}</b> {TIER_INFO[t].short}
          </li>
        ))}
      </ul>
    </div>
  );
}
