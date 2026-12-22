import { Crown } from 'lucide-react';
import type { CSSProperties, ReactNode } from 'react';
import { ascentBadge } from '../../domain/lineages';
import { HOUSES } from '../../domain/houses';
import { fullName, lifespan } from '../../domain/names';
import { royalStatus } from '../../domain/royal';
import type { Person } from '../../domain/schema';
import { actions } from '../../state/store';
import { HouseMark } from '../ui';

export const houseStyle = (p: Person): CSSProperties => ({ '--house': HOUSES[p.house].color }) as CSSProperties;

/** Drawn only where a chain of recorded parents reaches a sovereign. */
export function RoyalMark({ id, size = 14 }: { id: string; size?: number }) {
  if (royalStatus(id) !== 'recorded') return null;
  return <Crown className="royal-mark" size={size} strokeWidth={1.7} role="img" aria-label="Ascendência real registada" />;
}

export function AscentBadge({ id }: { id: string }) {
  const badge = ascentBadge(id);
  return badge && <span className="ascent" data-kind={badge.kind}>{badge.text}</span>;
}

interface CardProps {
  person: Person;
  variant: 'kin' | 'child' | 'mini' | 'context';
  label?: string;
  /** The reader climbed through this person. */
  cameFrom?: boolean;
}

/** A relative beside the focal person. Tapping it moves the Árvore there. */
export function PersonCard({ person: p, variant, label, cameFrom }: CardProps) {
  return (
    <button
      type="button"
      className={`kin kin--${variant}`}
      style={houseStyle(p)}
      data-came-from={cameFrom || undefined}
      onClick={() => actions.focusPerson(p.id)}
    >
      <span className="kin__top">
        <HouseMark house={p.house} size={variant === 'mini' ? 14 : 16} />
        {label && <span className="kin__label">{label}</span>}
        <RoyalMark id={p.id} />
        {cameFrom && <span className="kin__back">↓ caminho percorrido</span>}
      </span>
      <span className="kin__name">{fullName(p.id)}</span>
      <span className="num">{lifespan(p.id)}</span>
      {variant === 'kin' && <AscentBadge id={p.id} />}
      {variant === 'context' && <span className="kin__note">Filiação não provada</span>}
    </button>
  );
}

export function GhostCard({ children }: { children: ReactNode }) {
  return <p className="kin kin--ghost">{children}</p>;
}
