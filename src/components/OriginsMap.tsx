import { X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { count } from '../domain/format';
import { people } from '../domain/graph';
import { HOUSES } from '../domain/houses';
import { baseName, lifespan } from '../domain/names';
import { REGIONS, regionGroups, type LonLat, type RegionGroup, type RegionId } from '../domain/origins';
import { isVerified } from '../domain/provenance';
import { arc, FRAMES, LAND, PINS, PORTUGAL_BORDER, PORTUGAL_PIN, project, type MapView, type Pin } from '../layout/originsMap';
import { actions, useStore } from '../state/store';
import { HouseMark } from './ui';

const VIEWS: { id: MapView; label: string }[] = [
  { id: 'europa', label: 'Europa' },
  { id: 'portugal', label: 'Portugal' },
];
/** Regions beyond the edge of the map: the arrow says which way they lie. */
const EDGE_LABEL: Partial<Record<RegionId, string>> = {
  bahia: '↙ Bahia, Brasil',
  bizancio: 'Bizâncio →',
  nordicos: 'Escandinávia ↑',
  leste_europeu: 'Kiev e Leste →',
};
const inView = (region: RegionId, view: MapView): boolean => (view === 'portugal') === !!REGIONS[region].portugal;
const pessoas = (n: number) => count(n, 'pessoa', 'pessoas');
const pinRadius = (n: number) => 9.5 + Math.sqrt(n) * 0.65;

function PinButton({ pin, view, label, name, n, color, pressed, onClick }: {
  pin: Pin;
  view: MapView;
  label: string;
  name: string;
  n: number;
  color: string;
  pressed: boolean;
  onClick: () => void;
}) {
  const f = FRAMES[view];
  const p = project(pin.at);
  const style = {
    left: `${((p.x - f.x) / f.w) * 100}%`,
    top: `${((p.y - f.y) / f.h) * 100}%`,
    '--house': color,
    '--r': `${pinRadius(n)}px`,
  } as CSSProperties;
  return (
    <button type="button" className="origins__pin" data-label={pin.label} style={style} aria-pressed={pressed} aria-label={`${name}: ${pessoas(n)}`} onClick={onClick}>
      <i className="num" aria-hidden="true">{n}</i>
      <span aria-hidden="true">{label}</span>
    </button>
  );
}

function RegionPeople({ group, restored, onClose }: { group: RegionGroup; restored: boolean; onClose: () => void }) {
  const { region, people: here, houses, byHouse } = group;
  const ref = useRef<HTMLDivElement>(null);
  // The list opens under the map, which can fill the screen.
  // Curly braces keep the effect returning void: newer Chromium returns a Promise from scrollIntoView.
  useEffect(() => {
    // Back in the Atlas, the page is already where the reader left it.
    if (!restored) ref.current?.scrollIntoView({ block: 'nearest' });
  }, [region.id, restored]);
  return (
    <div className="origins__people" ref={ref} aria-live="polite">
      <header>
        <h3>{region.name}</h3>
        <span className="num">{pessoas(here.length)}</span>
        <button type="button" className="icon-button" aria-label="Fechar região" onClick={onClose}>
          <X size={18} aria-hidden="true" />
        </button>
      </header>
      <p className="hint">
        {houses.map((h) => `${HOUSES[h.house].short} (${h.count})`).join(', ')}
        {byHouse > 0 && `. ${byHouse === 1 ? 'Uma destas fichas diz' : `${byHouse} destas fichas dizem`} apenas «Portugal» ou «Península Ibérica» e ${byHouse === 1 ? 'fica' : 'ficam'} na sede da sua casa.`}
      </p>
      <ul key={region.id} tabIndex={0} aria-label={`Pessoas: ${region.name}`}>
        {here.map((p) => (
          <li key={p.id}>
            <button type="button" onClick={() => actions.reveal(p.id)}>
              <HouseMark house={p.house} />
              <span>
                {baseName(p.name)}
                <small>{p.location}</small>
              </span>
              <span className="num">{lifespan(p.id)}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** What the reader had open on the map, for when they come back to the Atlas. */
const left: { view: MapView; chosen: RegionId | null } = { view: 'europa', chosen: null };

/** Where the recorded families come from. Drawn from outlines in the code: no tiles and no requests. */
export function OriginsMap() {
  const verifiedOnly = useStore((s) => s.verifiedOnly);
  const [view, setView] = useState<MapView>(left.view);
  const [chosen, setChosen] = useState<RegionId | null>(left.chosen);
  const [restored] = useState(left.chosen);
  const choose = (next: RegionId | null) => {
    left.chosen = next;
    setChosen(next);
  };
  const groups = useMemo(() => regionGroups(people.filter((p) => !verifiedOnly || isVerified(p.verification))), [verifiedOnly]);
  const show = (next: MapView) => {
    left.view = next;
    setView(next);
    if (chosen && !inView(chosen, next)) choose(null);
  };
  const group = groups.find((g) => g.region.id === chosen);
  const home = groups.filter((g) => g.region.portugal);
  const inPortugal = home.reduce((sum, g) => sum + g.people.length, 0);
  const shown = groups.filter((g) => inView(g.region.id, view));
  const f = FRAMES[view];
  const destination: LonLat = view === 'portugal' ? PINS.lisboa.at : PORTUGAL_PIN.at;

  return (
    <section className="origins" aria-labelledby="origins">
      <div className="origins__head">
        <h2 id="origins">Mapa das Origens</h2>
        <div className="segmented origins__views" role="group" aria-label="Área do mapa">
          {VIEWS.map((v) => (
            <button key={v.id} type="button" aria-pressed={view === v.id} onClick={() => show(v.id)}>{v.label}</button>
          ))}
        </div>
      </div>
      <p className="origins__lede">
        {pessoas(groups.reduce((sum, g) => sum + g.people.length, 0))} em {groups.length} regiões, segundo o lugar ou o título de cada ficha. Os arcos, na cor
        das casas, seguem até {view === 'portugal' ? 'Lisboa' : 'Portugal'}. Toque numa região para ver quem lá está.
      </p>
      <div className="origins__sea">
        <div className="origins__frame" data-view={view}>
          <svg viewBox={`${f.x} ${f.y} ${f.w} ${f.h}`} aria-hidden="true">
            <path className="origins__land" d={LAND} />
            <path className="origins__border" d={PORTUGAL_BORDER} />
            {shown.flatMap(({ region, houses }) =>
              region.id === 'lisboa'
                ? []
                : houses.map(({ house }, lane) => (
                    <path
                      key={`${region.id}-${house}`}
                      className="origins__arc"
                      data-on={chosen === region.id || undefined}
                      data-off={(group && chosen !== region.id) || undefined}
                      d={arc(PINS[region.id].at, destination, lane)}
                      stroke={HOUSES[house].color}
                    />
                  )),
            )}
            {view === 'portugal' &&
              home.map(({ region }) => {
                const [a, b] = [project(region.at), project(PINS[region.id].at)];
                if (Math.hypot(a.x - b.x, a.y - b.y) < 0.5) return null;
                return (
                  <g key={region.id} className="origins__leader">
                    <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} />
                    <circle cx={a.x} cy={a.y} r={0.28} />
                  </g>
                );
              })}
          </svg>
          {shown.map(({ region, people: here, houses }) => (
            <PinButton
              key={region.id}
              pin={PINS[region.id]}
              view={view}
              label={EDGE_LABEL[region.id] ?? region.short}
              name={region.name}
              n={here.length}
              color={HOUSES[houses[0]!.house].color}
              pressed={chosen === region.id}
              onClick={() => choose(chosen === region.id ? null : region.id)}
            />
          ))}
          {view === 'europa' && home.length > 0 && (
            <PinButton
              pin={PORTUGAL_PIN}
              view={view}
              label="Portugal"
              name="Abrir as regiões de Portugal"
              n={inPortugal}
              color="#ECE8DF"
              pressed={false}
              onClick={() => show('portugal')}
            />
          )}
        </div>
      </div>
      {group && <RegionPeople group={group} restored={restored === group.region.id} onClose={() => choose(null)} />}

      <table className="origins__summary only-print">
        <thead>
          <tr><th scope="col">Região</th><th scope="col">Pessoas</th><th scope="col">Casas</th></tr>
        </thead>
        <tbody>
          {groups.map((g) => (
            <tr key={g.region.id}>
              <th scope="row">{g.region.name}</th>
              <td className="num">{g.people.length}</td>
              <td>{g.houses.map((h) => `${HOUSES[h.house].short} (${h.count})`).join(', ')}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
