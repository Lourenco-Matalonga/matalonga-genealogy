import type { HouseId } from './schema';

export type Shape = 'hexagon' | 'sun' | 'circle' | 'diamond' | 'shield';
export interface House {
  id: HouseId;
  name: string;
  short: string;
  color: string;
  shape: Shape;
  seat: string;
  summary: string;
  /** `context` marks a stop known only from heritage-context material. */
  trail: { place: string; context?: true }[];
  etymology: string;
  heraldry: string;
}

export const HOUSES: Record<HouseId, House> = {
  matalonga: {
    id: 'matalonga',
    name: 'Matalonga y Planas',
    short: 'Matalonga',
    color: '#27D7F5',
    shape: 'hexagon',
    seat: 'Terrassa, Catalunha',
    summary:
      'Industriais têxteis catalães que trouxeram a fiação e a tinturaria para Portugal. Cofundaram a FIAR — Fiandeira de Avelar, em 1959, e, em Famalicão, a Tinturaria Egara, batizada com o nome romano de Terrassa e constituída em 1955 na freguesia de Calendário. Como contexto histórico, a Casa Matalonga remonta a Can Matalonga, em Collbató, e deu dois alcaldes a Terrassa: Pelegrí Matalonga i Payeras (1901) e Pere Matalonga i Feliu (1952–1953). Falta ainda o documento que prove a filiação entre essa casa e o ramo português.',
    trail: [
      { place: 'Can Matalonga, Collbató', context: true },
      { place: 'Terrassa (Egara)' },
      { place: 'Avelar' },
      { place: 'Famalicão (Calendário)' },
      { place: 'Lisboa' },
    ],
    etymology:
      'Apelido toponímico catalão, provavelmente de mata (mato, bosque denso) e llonga (longa): a mata longa. Planas é também toponímico, de terreno plano.',
    heraldry:
      'A base de dados não regista brasão para esta linha, pelo que não se mostra nenhum. O hexágono é apenas um símbolo do mapa.',
  },
  silva_sanches: {
    id: 'silva_sanches',
    name: 'Silva Sanches e Alves Caetano',
    short: 'Silva Sanches',
    color: '#F0A03C',
    shape: 'sun',
    seat: 'Arganil, Beira',
    summary:
      'O braço longo da malha. De Santo Arnulfo de Metz, por Carlos Martel, Carlos Magno, Hugo Capeto e os primeiros reis de Portugal, segue por D. Afonso Sanches, filho de D. Dinis, até ao Coronel Álvaro Duarte da Silva Sanches, presidente da Câmara de Arganil. Pelos condes de Prades junta-se-lhe a Coroa de Aragão, com Jaime II e os condes de Barcelona até Wifredo, o Cabeludo. Esta descendência medieval segue a cadeia publicada no Geneall e é tradição, não facto provado: os registos paroquiais provam a linha de 1629 a 1785, mas não a passagem de Vila Viçosa para Tancos, nem a ligação aos senhores de Albuquerque e à casa de Prades, que Braamcamp Freire e outras fontes contrariam. Por Urraca de Castela vem a de Inglaterra, com Guilherme I, o Conquistador, e os duques da Normandia até Rollo. A malha abre-se ainda à Europa: aos Hohenstaufen de Frederico I Barbarossa, aos imperadores de Bizâncio por Aleixo I Comneno, aos reis da Escócia e de Wessex até Alfredo, o Grande, e a El Cid, pelos reis de Navarra. A norte e a leste, chega a Vladimir I e a Jaroslav, o Sábio, em Kiev, a Olavo II da Noruega, aos reis da Hungria, aos normandos da Sicília e a Haroldo II, o último rei anglo-saxão. Em Portugal, as raízes estão nas aldeias de Ribafeita (Viseu) e de Alvares (Góis), seguidas até aos séculos XVI e XVII. Arminda, mulher do Coronel, era a irmã mais velha de Marcelo Caetano.',
    trail: [
      { place: 'Metz' },
      { place: 'Aquisgrão' },
      { place: 'Constantinopla / Kiev' },
      { place: 'Paris' },
      { place: 'Guimarães' },
      { place: 'Coimbra' },
      { place: 'Albuquerque' },
      { place: 'Vila Viçosa' },
      { place: 'Ribafeita (Viseu)' },
      { place: 'Alvares (Góis)' },
      { place: 'Arganil' },
      { place: 'Lisboa' },
    ],
    etymology:
      'Silva é o latim para bosque ou mato. Sanches é patronímico: filho de Sancho. Caetano vem do latim Caietanus, natural de Gaeta.',
    heraldry:
      'Os antepassados medievais desta linha eram reis, mas as armas pertencem a uma pessoa ou a uma linhagem, não a um apelido. A base de dados não regista concessão à família moderna, pelo que não se mostra nenhuma.',
  },
  sousa_lopes: {
    id: 'sousa_lopes',
    name: 'Nogueira de Sousa Lopes',
    short: 'Sousa Lopes',
    color: '#48E08A',
    shape: 'circle',
    seat: 'Louro, Vila Nova de Famalicão',
    summary:
      'Lavradores, artífices e depois industriais do Minho. Os livros paroquiais seguem a linha dos Lopes por onze gerações, do Louro a Viatodos e a Cambeses (Barcelos), onde João Lopes casou em 1645. Em 1927, Manuel de Sousa Lopes fundou no Louro a empresa que deu origem à SEPOL, referência nacional em botões e acessórios têxteis, e adquiriu a Quinta do Cruzeiro e a Quinta da Senra. Com Elvira Melo Nogueira, filha de lavradores de Bustelo (Penafiel), teve nove filhos, que em 1971 constituíram com a mãe a Sociedade Agrícola da Casa do Cruzeiro. Em 1977, Manuel Artur comprou a Casa da Torre, hoje Adega Casa da Torre.',
    trail: [{ place: 'Cambeses (Barcelos)' }, { place: 'Viatodos' }, { place: 'Penafiel (Bustelo)' }, { place: 'Louro' }, { place: 'Famalicão' }, { place: 'Porto (Massarelos)' }],
    etymology:
      'Nogueira é a árvore da noz. Sousa vem do rio Sousa, no Norte, e entrou na família com Adelina Pereira de Sousa, casada em 1897. Lopes é patronímico: filho de Lopo, do latim lupus, lobo. Damásio, batizado em 1694, era filho de um Costa e ficou com o Lopes do avô materno.',
    heraldry:
      'A base de dados não regista brasão para esta linha. Os livros paroquiais mostram lavradores e artífices, e nada a liga à Casa medieval de Sousa.',
  },
  pollmann_georgi: {
    id: 'pollmann_georgi',
    name: 'Pollmann Georgi',
    short: 'Pollmann Georgi',
    color: '#A9A4FF',
    shape: 'diamond',
    seat: 'Alemanha e Norte de Portugal',
    summary:
      'A linha germano-portuguesa: Johannes Konrad Georgi, comerciante, e Hilde Pollmann Georgi viveram na Foz do Porto na década de 1940 e passaram pelos hotéis do Estoril em 1942 e 1946. O Arquivo Municipal do Porto guarda as declarações de nascimento dos três filhos: Karin (* 1940) e Klaus (* 1942), nascidos em Benfica, Lisboa, e Werner (* 1943), em Nevogilde. Karin casou com Manuel Francisco Nogueira de Sousa Lopes (* 1937) e consta da escritura da Sociedade Agrícola da Casa do Cruzeiro, em 1971.',
    trail: [
      { place: 'Alemanha' },
      { place: 'Porto (Foz)' },
      { place: 'Lisboa / Cascais' },
      { place: 'Famalicão' },
    ],
    etymology:
      'Pollmann é provavelmente um nome toponímico do baixo-alemão, para quem vivia junto a uma lagoa. Georgi é o genitivo latino de Georgius: de Jorge.',
    heraldry: 'A base de dados não regista brasão para esta linha, pelo que não se mostra nenhum.',
  },
  abreu_coutinho: {
    id: 'abreu_coutinho',
    name: 'Abreu Coutinho e Cerveira Bastos',
    short: 'Abreu Coutinho',
    color: '#FF5C9E',
    shape: 'shield',
    seat: 'Minho e Douro',
    summary:
      'A casa de Maria Rita. Três dos seus quatro avós têm ascendência real registada: João de Abreu Coutinho, pelos senhores de Mafra e Ericeira, pelos Sousa Chichorro e pelos Albuquerque; Maria Judite Lobo Bandeira Claudino de Morais, pelo pai, António Claudino de Morais, até Sancho IV de Castela e Afonso X, o Sábio; e Isabel Cerveira Pinto, pela mãe, Maria Adelaide Malheiro Reymão Nogueira, de novo pelos senhores de Mafra. Só Gustavo Correia Bastos não tem, nesta base de dados, uma linha até um monarca.',
    trail: [
      { place: 'Coimbra' },
      { place: 'Mafra e Ericeira' },
      { place: 'Mortágua' },
      { place: 'Minho' },
      { place: 'Douro' },
    ],
    etymology:
      'Abreu e Cerveira são topónimos do Norte de Portugal. Coutinho é diminutivo de couto, terra fechada e privilegiada. Bastos vem provavelmente das Terras de Basto.',
    heraldry:
      'Os armoriais portugueses registam armas para linhagens medievais com vários destes nomes. A base de dados não liga nenhuma concessão concreta a uma pessoa aqui presente, pelo que não se reproduz nenhuma.',
  },
};
export const HOUSE_LIST = Object.values(HOUSES);
