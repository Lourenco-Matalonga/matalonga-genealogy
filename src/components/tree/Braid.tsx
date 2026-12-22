import { useState } from 'react';
import { person } from '../../domain/graph';
import type { Lineage, LineageArm } from '../../domain/lineages';
import { fullName, lifespan } from '../../domain/names';
import { degreeLabel, royalAudit } from '../../domain/royalAudit';
import { HouseMark } from '../ui';
import { RowActions, VerificationDot } from './fioParts';
import { RoyalMark } from './PersonCard';

interface CellProps {
  id: string;
  code: string;
  open: boolean;
  onToggle: () => void;
}

function Cell({ id, code, open, onToggle }: CellProps) {
  return (
    <button type="button" className="braid__cell" data-id={id} aria-expanded={open} onClick={onToggle}>
      <span className="fio__meta">
        <HouseMark house={person(id).house} size={14} />
        <b>{code}</b>
        <RoyalMark id={id} size={12} />
        <VerificationDot id={id} />
      </span>
      <span className="fio__name">{fullName(id)}</span>
      <span className="num">{lifespan(id)}</span>
    </button>
  );
}

/** Both arms leave one point and meet in the other. */
const Fork = ({ flip }: { flip: boolean }) => (
  <svg className="braid__fork" viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true" data-flip={flip || undefined}>
    <path className="braid__left" d="M50 0C50 24 1 14 1 40" />
    <path className="braid__right" d="M50 0C50 24 51 14 51 40" />
  </svg>
);

/** From the shared ancestor down. */
const descending = (arm: LineageArm): string[] => arm.chain.toReversed();

/** Two lines side by side, from the ancestor they share to the daughter who joins them. */
export function Braid({ lineage: l, inverted }: { lineage: Lineage; inverted: boolean }) {
  const [open, setOpen] = useState<string | null>(null);
  const [left, right] = l.arms.map(descending) as [string[], string[]];
  const { apex, foot } = l.braid!;
  const steps = Math.max(left.length, right.length);
  const rows = Array.from({ length: steps }, (_, i) => ({ step: i + 1, left: left[i], right: right[i] }));
  if (inverted) rows.reverse();
  const toggle = (id: string) => () => setOpen(open === id ? null : id);
  const meeting = royalAudit.convergences[0]!;

  const Apex = (
    <div className="braid__end">
      <Cell id={apex} code="Antepassado comum" open={open === apex} onToggle={toggle(apex)} />
      {open === apex && <RowActions id={apex} />}
    </div>
  );
  const Foot = (
    <div className="braid__end">
      <Cell id={foot} code="Convergência" open={open === foot} onToggle={toggle(foot)} />
      {open === foot && <RowActions id={foot} />}
    </div>
  );
  return (
    <div className="fio__scroll braid" tabIndex={0} aria-label="Fio de linhagem em dois braços">
      <p className="braid__lede">
        Lourenço e Maria Rita são primos em {degreeLabel(meeting)}, por {fullName(apex)}.
      </p>
      {inverted ? Foot : Apex}
      <Fork flip={false} />
      <div className="braid__arms" aria-hidden="true">
        <span>Braço de Lourenço<small>{meeting.lourenco} gerações</small></span>
        <span>Braço de Maria Rita<small>{meeting.mariaRita} gerações</small></span>
      </div>
      <ol>
        {rows.map((r) => (
          <li key={r.step} className="braid__row">
            <div className="braid__left">
              {r.left && <Cell id={r.left} code={`G${meeting.lourenco - r.step}`} open={open === r.left} onToggle={toggle(r.left)} />}
            </div>
            <div className="braid__right">
              {r.right && <Cell id={r.right} code={`G${meeting.mariaRita - r.step}`} open={open === r.right} onToggle={toggle(r.right)} />}
            </div>
            {open !== null && (open === r.left || open === r.right) && <RowActions id={open} />}
          </li>
        ))}
      </ol>
      <Fork flip />
      {inverted ? Apex : Foot}
    </div>
  );
}
