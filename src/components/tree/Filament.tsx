import { GOLD, IVORY } from '../../scene/palette';

export interface Strand {
  /** Where it meets the row of cards, 0–100. */
  x: number;
  color: string;
  /** A link of the royal highway: drawn double, in gold. */
  royal?: boolean;
  /** Unrecorded or context: dashed, with no pulse. */
  ghost?: boolean;
}

/** Glowing strands between the focal card and a row of relatives. Pulses always run from parent to child. */
export function Filament({ strands, towards }: { strands: readonly Strand[]; towards: 'parents' | 'children' }) {
  return (
    <svg className="filament" viewBox="0 0 100 28" preserveAspectRatio="none" aria-hidden="true">
      {strands.map(({ x, color, royal, ghost }) => {
        const [from, to] = towards === 'parents' ? [x, 50] : [50, x];
        const line = (shift: number) => `M${from + shift} 0C${from + shift} 17 ${to + shift} 11 ${to + shift} 28`;
        const stroke = ghost ? IVORY : royal ? GOLD : color;
        if (ghost) return <path key={x} d={line(0)} stroke={stroke} strokeOpacity={0.35} strokeWidth={1.2} strokeDasharray="3 5" />;
        return (
          <g key={x} stroke={stroke}>
            <path d={line(0)} strokeOpacity={0.14} strokeWidth={9} />
            {royal ? (
              <>
                <path d={line(-0.55)} strokeWidth={1.3} />
                <path d={line(0.55)} strokeWidth={1.3} strokeOpacity={0.75} />
              </>
            ) : (
              <path d={line(0)} strokeWidth={1.7} />
            )}
            <path className="filament__pulse" d={line(0)} pathLength={100} strokeWidth={3.4} strokeDasharray="7 93" />
          </g>
        );
      })}
    </svg>
  );
}
