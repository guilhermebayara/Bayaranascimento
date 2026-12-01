// A peça de feedback de estado, na parte que a linha de estado dos formulários usa (escolha do Gui no
// conceito MEM-22, 30/11/2026; construção MEM-24, docs/historico/briefs/formularios.md). O módulo inteiro nasceu na
// exploração E4 (branch tst-feedback, commit bdb8390, docs/briefs/feedback-de-estado.md) e ainda espera a
// sessão de aplicação: lá estão os pedidos que só devolvem resposta boa (pedir, pedirJson, enviarArquivo), a
// ação (agir), a fila dos envios e a rede da página. Aqui ficam, com os mesmos nomes e as mesmas frases, os
// estados, a falha em português, a voz da página e a linha, mais a linha fixa: a mesma linha parada num lugar
// da tela, com um estado de repouso e lugar para a ação de decisão. Quando a E4 for aplicada, este arquivo se
// junta ao dela, sem mudar quem o usa.

/** Os oito estados da E4 (M1, seção 5) e os três de repouso da linha fixa. */
export type Estado = 'tocado' | 'esperando' | 'demorando' | 'enviando' | 'feito' | 'falhou' | 'recusado' | 'sem-rede' | Repouso;
/** O repouso da linha fixa: ainda não guardado, rascunho guardado e publicado. */
export type Repouso = 'pendente' | 'guardado' | 'publicado';

/** A partir de quanto tempo a espera aparece (M1, seção 5). Abaixo disso, a linha não muda. */
export const ESPERA_CURTA_MS = 400;
/** Quanto tempo a frase de "deu certo" fica na linha antes de voltar ao repouso. */
const FEITO_MS = 4000;

/** As frases de cada caso, as da tabela da E4. A recusa do servidor traz a própria frase, da rota. */
export const FRASES = {
  semRede: 'Sem conexão.',
  semRedeTente: 'Sem conexão. Confira a internet e tente de novo.',
  semRedeEspera: 'Sem conexão. Vai sozinho quando a internet voltar.',
  servidor: 'O site não respondeu agora. Tente de novo daqui a pouco.',
  recusa: 'Não deu para fazer isso.',
  tentar: 'Tentar de novo',
  voltou: 'A conexão voltou.',
  guardado: 'O que você escreveu continua aqui.',
} as const;

export type TipoDeFalha = 'sem-rede' | 'servidor' | 'recusa';

/** Uma falha já traduzida: o tipo e a frase que a pessoa lê. Nenhum recado técnico passa daqui. */
export class Falha extends Error {
  constructor(
    readonly tipo: TipoDeFalha,
    readonly frase: string,
  ) {
    super(frase);
  }
}

const semRedeAgora = () => typeof navigator !== 'undefined' && navigator.onLine === false;

/** Qualquer erro vira uma Falha. Sem rede, o fetch rejeita com TypeError ("Failed to fetch", "Load failed"). */
export function paraFalha(erro: unknown): Falha {
  if (erro instanceof Falha) return erro;
  if (semRedeAgora() || erro instanceof TypeError) return new Falha('sem-rede', FRASES.semRede);
  return new Falha('servidor', FRASES.servidor);
}

/**
 * Diz ao leitor de tela. A região já existe na página antes de qualquer mudança (Visual.astro, data-voz):
 * uma região viva que entra pronta costuma não ser lida.
 */
export function dizer(texto: string): void {
  const voz = document.querySelector<HTMLElement>('[data-voz]');
  if (!voz) return;
  voz.textContent = '';
  // Um respiro, para o leitor de tela perceber a mudança mesmo com o mesmo texto
  setTimeout(() => (voz.textContent = texto), 60);
}

export interface OpcoesDaLinha {
  /** de 0 a 1, no enviando */
  andou?: number;
  /** o "Tentar de novo" da falha */
  tentar?: () => void;
  /** dizer ao leitor de tela (padrão: só o que não é esperando nem enviando) */
  dizer?: boolean;
}

/**
 * A linha de estado parada num lugar da tela. Ela tem um repouso, que é o que vale quando nada está
 * acontecendo ("Rascunho · só você vê · guardado agora"), e mostra por cima dele o que está andando ou o
 * que deu errado. "Deu certo" fica uns segundos e volta ao repouso; a falha fica até a pessoa tentar de
 * novo ou a gravação seguinte dar certo.
 */
export interface LinhaFixa {
  readonly el: HTMLElement;
  readonly estado: Estado;
  /** O estado de repouso: o que a linha diz quando nada está acontecendo. Também o mostra. */
  repouso(estado: Repouso, texto: string, opcoes?: { dizer?: boolean }): void;
  /** O que está acontecendo agora, por cima do repouso. */
  mostrar(estado: Estado, texto: string, opcoes?: OpcoesDaLinha): void;
  /** Volta ao repouso. */
  voltar(): void;
  /** Começa uma gravação: nada muda antes de 400 ms; depois, "Guardando…". Devolve como desistir. */
  guardando(texto?: string): () => void;
  /** A ação de decisão que mora na linha ("Publicar relato", "Ver na memória"); null tira. */
  acao(el: HTMLElement | null): void;
}

const LINHAS = new WeakMap<HTMLElement, LinhaFixa>();

/**
 * Escreve a frase na linha. O repouso é escrito como carimbo, em partes separadas pelo ponto do meio
 * ("Rascunho · só você vê · guardado agora"): cada parte não se quebra, e a linha só muda de linha num ponto.
 */
function escrever(el: HTMLElement, frase: string): void {
  const partes = frase.split(' · ');
  if (partes.length < 2) return void (el.textContent = frase);
  el.replaceChildren(
    ...partes.flatMap((parte, i) => {
      const trecho = Object.assign(document.createElement('span'), { className: 'estado__parte', textContent: i < partes.length - 1 ? `${parte} ·` : parte });
      return i < partes.length - 1 ? [trecho, ' '] : [trecho];
    }),
  );
}

/** Faz de um elemento com a marcação de LinhaDeEstado.astro a linha fixa de uma tela. Uma por elemento. */
export function linhaFixa(el: HTMLElement): LinhaFixa {
  const pronta = LINHAS.get(el);
  if (pronta) return pronta;
  const texto = el.querySelector<HTMLElement>('[data-estado-texto]')!;
  const tentar = el.querySelector<HTMLButtonElement>('[data-estado-tentar]')!;
  const lugarDaAcao = el.querySelector<HTMLElement>('[data-estado-acao]')!;
  let descanso: { estado: Repouso; texto: string } = { estado: (el.dataset.estado as Repouso) ?? 'pendente', texto: texto.textContent ?? '' };
  let aoTentar: (() => void) | undefined;
  let relogio = 0;
  tentar.addEventListener('click', () => aoTentar?.());

  const por = (estado: Estado, frase: string, opcoes: OpcoesDaLinha = {}) => {
    clearTimeout(relogio);
    el.hidden = false;
    el.dataset.estado = estado;
    el.style.setProperty('--andou', `${Math.round((opcoes.andou ?? 0) * 100)}%`);
    escrever(texto, frase);
    aoTentar = opcoes.tentar;
    // "Tentar de novo" some quando dá certo: o foco que estava nele fica na linha, e não se perde no corpo
    // da página (quem usa teclado ou leitor de tela ouve em que pé ficou)
    const focoNoTentar = document.activeElement === tentar;
    tentar.hidden = !opcoes.tentar;
    if (focoNoTentar && tentar.hidden) {
      el.tabIndex = -1;
      el.focus({ preventScroll: true });
    }
  };

  const linha: LinhaFixa = {
    el,
    get estado() {
      return (el.dataset.estado as Estado) ?? 'pendente';
    },
    repouso(estado, frase, opcoes = {}) {
      descanso = { estado, texto: frase };
      por(estado, frase);
      if (opcoes.dizer) dizer(frase);
    },
    mostrar(estado, frase, opcoes = {}) {
      por(estado, frase, opcoes);
      const falar = opcoes.dizer ?? !['esperando', 'enviando', 'tocado'].includes(estado);
      if (falar && frase) dizer(frase);
      if (estado === 'feito') relogio = window.setTimeout(() => linha.voltar(), FEITO_MS);
    },
    voltar() {
      por(descanso.estado, descanso.texto);
    },
    guardando(frase = 'Guardando…') {
      const espera = window.setTimeout(() => linha.mostrar('demorando', frase), ESPERA_CURTA_MS);
      return () => clearTimeout(espera);
    },
    acao(novo) {
      if (novo) lugarDaAcao.replaceChildren(novo);
      else lugarDaAcao.replaceChildren();
    },
  };
  LINHAS.set(el, linha);
  return linha;
}
