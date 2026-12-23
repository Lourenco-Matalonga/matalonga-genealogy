import { Crown, Route } from 'lucide-react';
import { ID, person } from '../domain/graph';
import { baseName, shortName } from '../domain/names';
import { degreeLabel, royalAudit, type RoyalProfile } from '../domain/royalAudit';
import { actions, useStore } from '../state/store';

const { lourenco, mariaRita, monarchs, convergences, beneditaBranches } = royalAudit;
const [closest, second] = convergences as [(typeof convergences)[number], (typeof convergences)[number]];

const withYear = (id: string): string => `${shortName(id)} (*\u00a0${person(id).birthYear})`;
const lead = monarchs.flatMap((m) => (m.lourenco !== null && m.mariaRita !== null ? [m.mariaRita - m.lourenco] : []));
const mostAhead = Math.max(...lead);
const nearestGap = mariaRita.nearest.generations - lourenco.nearest.generations;

/** Four grandparents, crowned where a recorded chain reaches a monarch. */
function Grandparents({ of }: { of: RoyalProfile }) {
  return (
    <ul className="audit-card__grandparents">
      {of.grandparents.map(({ person: p, royal }) => (
        <li key={p.id} data-royal={royal || undefined}>
          <Crown size={15} strokeWidth={1.7} aria-hidden="true" />
          <span>
            {baseName(p.name)}
            <span className="sr-only">{royal ? ', com ascendência real registada' : ', sem ascendência real registada'}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

const cell = (g: number | null) => (g === null ? <span className="audit-card__none">sem linha registada</span> : <>{g}</>);

/** "Who is more royal?", answered with figures computed from the recorded links. */
export function RoyalAudit() {
  const verifiedOnly = useStore((s) => s.verifiedOnly);
  return (
    <section className="audit-card" aria-labelledby="royal-audit">
      <h1 id="royal-audit">Auditoria Real · Lourenço vs. Maria Rita</h1>
      <p className="audit-card__verdict">
        <strong>Maria Rita</strong> tem maior amplitude e densidade de ascendência real ({mariaRita.royalGrandparents} de{' '}
        {mariaRita.grandparents.length} avós), enquanto <strong>Lourenço</strong> está {nearestGap} a {mostAhead} gerações mais
        próximo dos monarcas na sua linha direta, mas essa linha não está provada: assenta em várias filiações duvidosas.
      </p>

      {verifiedOnly && (
        <p className="notice">
          O filtro «Verificados» está ligado, mas esta comparação conta também as filiações duvidosas. Sem elas, Lourenço não tem
          aqui nenhum monarca entre os antepassados; os valores de Maria Rita não mudam.
        </p>
      )}

      <div className="audit-card__scroll">
        <table>
          <thead>
            <tr>
              <td />
              <th scope="col" data-side="lourenco">Lourenço</th>
              <th scope="col" data-side="maria-rita">Maria Rita</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">
                Amplitude
                <small>Avós com ascendência real registada</small>
              </th>
              {[lourenco, mariaRita].map((p) => (
                <td key={p.id} data-lead={p.royalGrandparents === Math.max(lourenco.royalGrandparents, mariaRita.royalGrandparents) || undefined}>
                  <b>{p.royalGrandparents} em {p.grandparents.length}</b>
                  <small>{p.through}</small>
                  <Grandparents of={p} />
                </td>
              ))}
            </tr>
            <tr>
              <th scope="row">
                Densidade
                <small>Linhas distintas desde D. Afonso III</small>
              </th>
              {[lourenco, mariaRita].map((p) => (
                <td key={p.id} data-lead={p.linesFromAfonsoIII === Math.max(lourenco.linesFromAfonsoIII, mariaRita.linesFromAfonsoIII) || undefined}>
                  <b>{p.linesFromAfonsoIII}</b>
                </td>
              ))}
            </tr>
            <tr>
              <th scope="row">
                Proximidade
                <small>Gerações até ao monarca mais próximo</small>
              </th>
              {[lourenco, mariaRita].map((p) => (
                <td key={p.id} data-lead={p.nearest.generations === Math.min(lourenco.nearest.generations, mariaRita.nearest.generations) || undefined}>
                  <b>{p.nearest.generations}</b>
                  <small>{p.nearest.monarchs.map(withYear).join(' e ')}</small>
                </td>
              ))}
            </tr>
          </tbody>
          <tbody className="audit-card__monarchs">
            <tr>
              <th scope="colgroup" colSpan={3}>Gerações até cada monarca</th>
            </tr>
            {monarchs.map((m) => (
              <tr key={m.id}>
                <th scope="row">
                  <button type="button" onClick={() => actions.reveal(m.id)}>{m.name}</button> <small className="num">*&nbsp;{person(m.id).birthYear}</small>
                </th>
                <td className="num" data-lead={(m.lourenco !== null && m.lourenco < (m.mariaRita ?? Infinity)) || undefined}>{cell(m.lourenco)}</td>
                <td className="num" data-lead={(m.mariaRita !== null && m.mariaRita < (m.lourenco ?? Infinity)) || undefined}>{cell(m.mariaRita)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2>Convergências registadas</h2>
      <ol className="audit-card__convergences">
        {[closest, second].map((c) => (
          <li key={c.ancestor}>
            <b>Primos em {degreeLabel(c)}</b>
            <span>por {baseName(person(c.ancestor).name)} (*&nbsp;{person(c.ancestor).birthYear})</span>
            <small>{c.lourenco} gerações até Lourenço, {c.mariaRita} até Maria Rita</small>
          </li>
        ))}
        <li>
          <b>{beneditaBranches} ramos reais</b>
          <span>reunidos em Benedita (*&nbsp;{person(ID.benedita).birthYear})</span>
          <small>
            {lourenco.royalGrandparents} pelo pai e {mariaRita.royalGrandparents} pela mãe
          </small>
        </li>
      </ol>
      {!verifiedOnly && (
        <button type="button" className="button" onClick={() => actions.openPath(ID.lourenco, ID.mariaRita)}>
          <Route size={16} aria-hidden="true" />
          Ver o caminho entre os dois
        </button>
      )}
      <p className="hint">
        Valores calculados a partir das ligações registadas nesta base de dados. Um avô sem coroa não tem aqui uma cadeia até um
        monarca, o que não prova que ela não exista.
      </p>
      <h2>O que está provado na linha de Lourenço</h2>
      <p className="hint">
        <strong>De 1629 a 1785, com documentos.</strong> Os livros paroquiais de Ribafeita, no Arquivo Distrital de Viseu, provam
        cada geração, de António Sanches da Veiga a Manuel Gomes da Silva Sanches, pai do ministro Júlio. Os assentos estão nas
        fontes de cada ficha.
      </p>
      <p className="hint">
        <strong>De Manuel para cá, só em parte.</strong> Lourenço descende da irmã do ministro, Maria Rosa. Um livro de 1899,
        escrito por um neto dela,{' '}
        <a href="https://archive.org/details/pombeirodabeiram00fria" target="_blank" rel="noreferrer">«Pombeiro da Beira»</a>,
        confirma-lhe os pais e a filha Maria José. Daí até ao Coronel Álvaro, temos só o Geneall, que cita «Os Sanches de Vila
        Viçosa» (1970). Não vimos esse livro nem os registos paroquiais de Arganil.
      </p>
      <p className="hint">
        <strong>De Tancos para Vila Viçosa, sem prova.</strong> O casamento de 1629 diz que os pais do noivo moravam em Tancos. O
        batismo de 1580 em Vila Viçosa é de um António, filho de um Francisco Sanches, mas nada mostra que seja a mesma pessoa.
      </p>
      <p className="hint">
        <strong>De Vila Viçosa para Albuquerque, provavelmente falsa.</strong> Em{' '}
        <a href="https://archive.org/details/brasesdasaladesi02braa" target="_blank" rel="noreferrer">«Brasões da Sala de Sintra»</a>{' '}
        (vol. II, pp. 219–238), Braamcamp Freire declara falsa a carta que legitimava {shortName(ID.pedroGil)}: datada de 1389,
        chama-lhe vassalo da casa do infante D. Pedro, que só nasceu em 1392. A crónica de{' '}
        <a href="https://archive.org/details/bub_gb_9-s97PAswgsC" target="_blank" rel="noreferrer">Ayala</a> nomeia dois filhos
        de D. João Afonso, Martín Gil e Diego Alfonso, e não encontrámos lá Pedro Gil, embora o silêncio não seja prova. E a ligação de Pedro Gil aos Sanches, pela filha Maria Gil, só a
        encontrámos afirmada em 1890, sem documento.
      </p>
      <p className="hint">
        <strong>A Casa de Prades, sem apoio.</strong> A{' '}
        <a href="https://fmg.ac/Projects/MedLands/ARAGON%20&%20CATALONIA.htm" target="_blank" rel="noreferrer">Medieval Lands</a>{' '}
        não regista {shortName(ID.juanaPrades)} entre os filhos de Juan, conde de Prades. Um
        nobiliário do século XVII di-la descendente de outro conde, Ramón Berenguer, sem citar documento. Toda a ascendência real de Lourenço aqui
        registada depende destas ligações e deve ler-se como tradição. A de Maria Rita não passa por nenhuma delas.
      </p>
    </section>
  );
}
