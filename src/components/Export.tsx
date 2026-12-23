import { Download, Printer } from 'lucide-react';
import { count, longDate } from '../domain/format';
import { exportGedcom, GEDCOM_FILENAME } from '../domain/gedcom';
import { generationsBack } from '../domain/generation';
import { auditDate, links, people, recheckedLinks } from '../domain/graph';
import { HOUSE_LIST } from '../domain/houses';
import { baseName, lifespan } from '../domain/names';
import { isVerified, TIER_INFO } from '../domain/provenance';
import { FIRST_YEAR, LAST_YEAR } from '../layout/eraScale';
import { useStore } from '../state/store';

function downloadGedcom(verifiedOnly: boolean): void {
  const url = URL.createObjectURL(new Blob([exportGedcom({ verifiedOnly })], { type: 'text/plain;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = GEDCOM_FILENAME;
  document.body.appendChild(a);
  a.click();
  a.remove();
  // Safari still reads the address after the click.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export function ExportBar() {
  const verifiedOnly = useStore((s) => s.verifiedOnly);
  return (
    <section className="export" id="exportar" aria-labelledby="export-title" tabIndex={-1}>
      <h2 id="export-title">Exportar e Imprimir</h2>
      <div className="export__actions">
        <button type="button" className="button" onClick={() => downloadGedcom(verifiedOnly)}>
          <Download size={16} aria-hidden="true" />
          Descarregar GEDCOM (.ged)
        </button>
        <button type="button" className="button" onClick={() => window.print()}>
          <Printer size={16} aria-hidden="true" />
          Imprimir / Guardar PDF
        </button>
      </div>
      <p className="hint">
        {verifiedOnly ? 'Só as entradas verificadas.' : 'Todas as entradas, incluindo o contexto histórico e as filiações duvidosas.'} De cada pessoa só saem os anos, nunca o dia ou o mês.
      </p>
    </section>
  );
}

const printed = (verifiedOnly: boolean) => people.filter((p) => !verifiedOnly || isVerified(p.verification));

/** Title of the printed monograph. */
export function PrintCover() {
  const verifiedOnly = useStore((s) => s.verifiedOnly);
  const shown = links.filter((l) => !verifiedOnly || isVerified(l.verification));
  return (
    <header className="print-cover only-print">
      <h1>Arquivo Matalonga</h1>
      <p>
        Monografia familiar, {FIRST_YEAR}–{LAST_YEAR}. {count(printed(verifiedOnly).length, 'pessoa', 'pessoas')} e {shown.length} ligações,
        com {shown.filter((l) => recheckedLinks.has(l.id)).length} filiações confrontadas com o Geneall em {longDate(auditDate)}.
      </p>
    </header>
  );
}

/** Everyone, house by house. The screen shows one house at a time; paper shows them all. */
export function PrintRegister() {
  const verifiedOnly = useStore((s) => s.verifiedOnly);
  const everyone = printed(verifiedOnly);
  return (
    <div className="register only-print">
      {HOUSE_LIST.map((h) => {
        const members = everyone
          .filter((p) => p.house === h.id)
          .sort((a, b) => generationsBack(a.id) - generationsBack(b.id) || (a.birthYear ?? 0) - (b.birthYear ?? 0));
        return (
          <section key={h.id}>
            <h2>{h.name}</h2>
            <p>{h.seat}. {count(members.length, 'pessoa', 'pessoas')}.</p>
            <p>{h.summary}</p>
            <table>
              <thead>
                <tr><th scope="col">Nome</th><th scope="col">Anos</th><th scope="col">Lugar</th><th scope="col">Verificação</th></tr>
              </thead>
              <tbody>
                {members.map((p) => (
                  <tr key={p.id}>
                    <th scope="row">{baseName(p.name)}<small>{p.role}</small></th>
                    <td>{lifespan(p.id)}</td>
                    <td>{p.location}</td>
                    <td>{TIER_INFO[p.verification].short}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        );
      })}
    </div>
  );
}
