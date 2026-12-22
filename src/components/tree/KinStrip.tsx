import { shortName } from '../../domain/names';
import type { Person } from '../../domain/schema';
import { HouseMark } from '../ui';
import { houseStyle } from './PersonCard';

/** Sideways strip of people, one snap per pill. */
export function KinStrip({ label, people, onPick }: { label: string; people: readonly Person[]; onPick: (id: string) => void }) {
  return (
    <div className="kin-strip" role="group" aria-label={label}>
      <span className="kin-strip__label">{label}</span>
      <ul>
        {people.map((p) => (
          <li key={p.id}>
            <button type="button" style={houseStyle(p)} onClick={() => onPick(p.id)}>
              <HouseMark house={p.house} size={14} />
              {shortName(p.id)}
              {p.birthYear !== null && <span className="num">{p.birthYear}</span>}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
