import { ChartGantt, Rows3 } from 'lucide-react';
import { count } from '../domain/format';
import { people } from '../domain/graph';
import { ERAS, MILESTONES, eraOf } from '../domain/eras';
import { HOUSES } from '../domain/houses';
import { lifespan, shortName } from '../domain/names';
import { isVerified } from '../domain/provenance';
import { placementYear } from '../layout/chronos';
import { FIRST_YEAR, LAST_YEAR, TIMELINE_WIDTH, xToYear, yearToX } from '../layout/eraScale';
import { actions, useStore } from '../state/store';
import { Odometer } from './Odometer';
import { HouseMark, TierPill } from './ui';

const byYear = [...people].sort((a, b) => placementYear(a.id) - placementYear(b.id));

/** Drives the vertical cursor on the canvas: people born later fade out. */
function Scrubber() {
  const year = useStore((s) => s.scrubYear);
  const verifiedOnly = useStore((s) => s.verifiedOnly);
  const born = people.filter((p) => placementYear(p.id) <= year && (!verifiedOnly || isVerified(p.verification))).length;
  return (
    <div className="scrubber panel">
      <Odometer year={year} />
      <div className="scrubber__track">
        <div className="scrubber__text">
          <span>{eraOf(year).name}</span>
          <span className="num">{count(born, 'pessoa nascida', 'pessoas nascidas')} até este ano</span>
        </div>
        <input
          type="range"
          min={0}
          max={TIMELINE_WIDTH}
          step={1}
          value={yearToX(year)}
          aria-label="Ano"
          aria-valuetext={String(year)}
          onChange={(e) => useStore.setState({ scrubYear: Math.round(xToYear(Number(e.target.value))) })}
          onKeyDown={(e) => {
            const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
            if (!d) return;
            e.preventDefault();
            e.stopPropagation();
            useStore.setState({ scrubYear: Math.min(LAST_YEAR, Math.max(FIRST_YEAR, year + d)) });
          }}
        />
      </div>
    </div>
  );
}

function EraFeed() {
  const verifiedOnly = useStore((s) => s.verifiedOnly);
  const shown = byYear.filter((p) => !verifiedOnly || isVerified(p.verification));
  return (
    <div className="feed" tabIndex={0} aria-label="Cronologia por época">
      <nav className="feed__rail" aria-label="Épocas">
        {ERAS.map((e) => (
          <a
            key={e.id}
            href={`#era-${e.id}`}
            onClick={(ev) => {
              ev.preventDefault();
              document.getElementById(`era-${e.id}`)?.scrollIntoView({ behavior: useStore.getState().motion ? 'smooth' : 'auto' });
            }}
          >
            {e.from}
          </a>
        ))}
      </nav>
      {ERAS.map((era, i) => {
        const last = i === ERAS.length - 1;
        const within = (y: number) => y >= era.from && (last ? y <= era.to : y < era.to);
        const entries = [
          ...shown.filter((p) => within(placementYear(p.id))).map((p) => ({ year: placementYear(p.id), person: p })),
          ...MILESTONES.filter((m) => within(m.year)).map((m) => ({ year: m.year, milestone: m })),
        ].sort((a, b) => a.year - b.year);
        return (
          <section key={era.id} id={`era-${era.id}`} className="era">
            <header>
              <h2>{era.name}</h2>
              <span className="num">{era.from}–{era.to}</span>
            </header>
            <ol>
              {entries.map((e) =>
                'milestone' in e ? (
                  <li key={`m${e.year}`} className="era__milestone">
                    <span className="num">{e.year}</span>
                    {e.milestone.title}
                  </li>
                ) : (
                  <li key={e.person.id} style={{ '--house': HOUSES[e.person.house].color } as React.CSSProperties}>
                    <button type="button" onClick={() => { actions.select(e.person.id); useStore.setState({ dossierExpanded: true }); }}>
                      <HouseMark house={e.person.house} />
                      <span className="era__name">
                        {shortName(e.person.id)}
                        <small>{lifespan(e.person.id)}</small>
                      </span>
                      {!isVerified(e.person.verification) && <TierPill tier={e.person.verification} />}
                    </button>
                  </li>
                ),
              )}
            </ol>
          </section>
        );
      })}
    </div>
  );
}

export function Chronos() {
  const view = useStore((s) => s.view);
  const mode = useStore((s) => s.chronosMode);
  const pathOpen = useStore((s) => s.pathOpen);
  if (view !== 'chronos') return null;
  return (
    <div className="chronos" data-mode={mode}>
      <div className="segmented chronos__switch only-mobile" role="group" aria-label="Disposição da cronologia" hidden={pathOpen}>
        <button type="button" aria-pressed={mode === 'feed'} onClick={() => useStore.setState({ chronosMode: 'feed' })}>
          <Rows3 size={15} aria-hidden="true" /> Épocas
        </button>
        <button type="button" aria-pressed={mode === 'chart'} onClick={() => useStore.setState({ chronosMode: 'chart' })}>
          <ChartGantt size={15} aria-hidden="true" /> Gráfico
        </button>
      </div>
      <EraFeed />
      <Scrubber />
    </div>
  );
}
