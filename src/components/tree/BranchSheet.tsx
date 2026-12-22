import { Crown } from 'lucide-react';
import { LINEAGES, lineageSummary, type Lineage } from '../../domain/lineages';
import { actions, useStore } from '../../state/store';
import { HouseMark, Sheet } from '../ui';

function Sigil({ lineage: l }: { lineage: Lineage }) {
  return (
    <span className="sigil">
      <HouseMark house={l.house} size={22} />
      {l.braid ? <HouseMark house="abreu_coutinho" size={22} /> : l.royal && <Crown className="royal-mark" size={15} strokeWidth={1.7} aria-hidden="true" />}
    </span>
  );
}

/** The six threads, on the desktop rail and in the phone sheet. */
export function BranchList({ onOpen }: { onOpen?: () => void }) {
  const fio = useStore((s) => s.fio);
  return (
    <ul className="branches">
      {LINEAGES.map((l) => (
        <li key={l.id}>
          <button
            type="button"
            aria-pressed={fio === l.id}
            onClick={() => {
              onOpen?.();
              actions.openFio(l.id);
            }}
          >
            <Sigil lineage={l} />
            <span>
              {l.title}
              <small>{lineageSummary(l)}</small>
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

export function BranchSheet({ onClose }: { onClose: () => void }) {
  return (
    <Sheet title="Ramos" onClose={onClose}>
      <BranchList onOpen={onClose} />
    </Sheet>
  );
}
