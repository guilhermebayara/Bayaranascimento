// A peça de feedback de estado do site (E4, aplicada no site todo na MEM-62; regra em docs/regras/site.md, "Os recados
// de estado"; brief em docs/historico/briefs/feedback-de-estado.md). Uma
// peça só para o site inteiro dizer do mesmo jeito que o toque foi ouvido, que algo está acontecendo, quanto
// falta, que deu certo, que falhou e por quê, e que a rede caiu.
//
// O desenho é o da proposta A da exploração: o ponto de cor e o texto em mono, como o carimbo do verso da foto,
// com o fio do progresso (src/visual/estado.css). A regra da falha é a da proposta B (Gui, 24/11): quando
// falha, a escolha fica de pé, e o que é leve vai sozinho quando a rede volta, com "Tentar de novo" sempre à
// vista. Salvar e publicar a memória, os formulários de trabalho e tudo o que falhou com o servidor fora pedem
// a pessoa. A recusa da rota devolve a marca ao que era e diz a frase da própria rota.
//
// O que mora aqui:
// - os estados e as frases (FRASES), e a falha em português (Falha, paraFalha): nenhum recado técnico passa;
// - os pedidos que só devolvem resposta boa (pedir, pedirJson);
// - a voz da página (dizer): a região viva, uma só, que já existe no esqueleto (Visual.astro, data-voz);
// - a linha de um lugar (linhaDe, linhaDepois, linhaPassageira);
// - a ação com os estados (agir): o tocado na hora, o sinal depois de 400 ms, o feito ou a falha certa;
// - a rede da página (ligarRede, semRede, redeVoltou, quandoVoltar): o aviso pousado logo abaixo do topo;
// - o link que demora ("Me mostre outra", data-espera: ligarLinksQueEsperam).
// Este módulo vai no script de toda página. O envio de arquivo que conta quanto subiu, a linha fixa dos
// formulários e a fila das fotos e dos áudios moram em estado-envios.ts, que só as telas que precisam baixam.
// O que é leve (vai sozinho quando a rede volta) e o que impede a gravação dobrada estão na regra: as trocas e a
// busca só leem; as reações dizem o que a pessoa quer (quero); "Como você chama" e a resposta a um pedido gravam
// o mesmo valor; as fotos, os áudios e o relato levam o código do envio. Uma ação montada no aparelho
// (semEspera) não prova que a rede voltou.
// Link comum sem rede continua levando à página de erro do navegador: sem service worker e sem guarda dos
// links (Gui, 24/11).

/** Os oito estados da E4 (M1, seção 5) e os três de repouso da linha fixa. */
export type Estado = 'tocado' | 'esperando' | 'demorando' | 'enviando' | 'feito' | 'falhou' | 'recusado' | 'sem-rede' | Repouso;
/** O repouso da linha fixa: ainda não guardado, rascunho guardado e publicado. */
export type Repouso = 'pendente' | 'guardado' | 'publicado';

/** A partir de quanto tempo a espera aparece (M1, seção 5). Abaixo disso, basta o tocado. */
export const ESPERA_CURTA_MS = 400;
/** Quanto tempo a frase de "deu certo" fica na linha antes de sair (ou de voltar ao repouso). */
export const FEITO_MS = 4000;
/** Depois de quanto tempo esperando, a voz diz que não precisa tocar de novo. */
const AINDA_MS = 3000;

/** As frases de cada caso, as da tabela da E4 com a regra da falha da proposta B. A recusa traz a frase da rota. */
export const FRASES = {
  semRede: 'Sem conexão.',
  semRedeTente: 'Sem conexão. Confira a internet e tente de novo.',
  semRedeEspera: 'Sem conexão. Vai sozinho quando a internet voltar.',
  servidor: 'O site não respondeu agora. Tente de novo daqui a pouco.',
  recusa: 'Não deu para fazer isso.',
  caiuNoMeio: 'A conexão caiu no meio do envio.',
  tentar: 'Tentar de novo',
  voltou: 'A conexão voltou.',
  guardado: 'O que você escreveu continua aqui.',
  naoPrecisa: 'Não precisa tocar de novo.',
  // O aviso da página: o texto da A, ajustado para a regra da B (Gui, 24/11)
  paginaSemRede: 'Sem conexão. Você continua nesta página, e o que você fizer agora vai quando a internet voltar.',
  // O texto que não foi salvo, encontrado ao voltar à página
  naoSalvo: 'Isto não foi salvo da outra vez. Confira e salve.',
  naoEnviado: 'Isto não foi salvo da outra vez. Confira e envie.',
} as const;

// --- A falha, em português -----------------------------------------------------------------------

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
 * A falha de uma resposta que não deu certo: a frase da rota, quando ela manda uma em JSON ({ erro }); a geral
 * quando não manda. Uma resposta 5xx, ou que não é JSON (a página de erro em HTML), é do servidor.
 */
export async function falhaDaResposta(resposta: Response): Promise<Falha> {
  if (resposta.status >= 500 || resposta.status === 0) return new Falha('servidor', FRASES.servidor);
  try {
    const corpo = (await resposta.clone().json()) as { erro?: unknown };
    if (typeof corpo.erro === 'string' && corpo.erro.trim()) return new Falha('recusa', corpo.erro);
  } catch {
    return new Falha('servidor', FRASES.servidor);
  }
  return new Falha('recusa', FRASES.recusa);
}

/** fetch que só devolve resposta boa. Toda falha sai como Falha, com a frase certa. */
export async function pedir(endereco: string | URL, init?: RequestInit): Promise<Response> {
  let resposta: Response;
  try {
    resposta = await fetch(endereco, init);
  } catch (erro) {
    throw paraFalha(erro);
  }
  if (!resposta.ok) throw await falhaDaResposta(resposta);
  return resposta;
}

/** pedir, e o JSON da resposta. Uma resposta boa que não é JSON é problema do servidor. */
export async function pedirJson<T>(endereco: string | URL, init?: RequestInit): Promise<T> {
  const resposta = await pedir(endereco, init);
  try {
    return (await resposta.json()) as T;
  } catch {
    throw new Falha('servidor', FRASES.servidor);
  }
}

// --- A voz: a região viva da página, uma só --------------------------------------------------------

/** A voz de agora: a do cartão ou da folha aberta por cima (a página embaixo fica inerte), senão a da página. */
function vozDeAgora(): HTMLElement | null {
  return document.querySelector<HTMLElement>('dialog[open] [data-voz][aria-live]') ?? document.querySelector<HTMLElement>('body > [data-voz][aria-live]');
}

/**
 * Diz ao leitor de tela. A região já existe na página antes de qualquer mudança (Visual.astro, data-voz): uma
 * região viva que entra pronta costuma não ser lida.
 */
export function dizer(texto: string): void {
  const voz = vozDeAgora();
  if (!voz) return;
  voz.textContent = '';
  // Um respiro, para o leitor de tela perceber a mudança mesmo com o mesmo texto
  setTimeout(() => (voz.textContent = texto), 60);
}

// --- A linha de estado de um lugar -----------------------------------------------------------------

export interface OpcoesDaLinha {
  /** de 0 a 1, no enviando */
  andou?: number;
  /** o "Tentar de novo" da falha */
  tentar?: () => void;
  /** dizer ao leitor de tela (padrão: só o que não é esperando, enviando nem tocado) */
  dizer?: boolean;
}

export interface Linha {
  readonly el: HTMLElement;
  readonly estado: Estado | null;
  mostrar(estado: Estado, texto?: string, opcoes?: OpcoesDaLinha): void;
  limpar(): void;
}

const ORIGINAL = new WeakMap<HTMLElement, { html: string; classe: boolean; escondida: boolean }>();
const RELOGIOS = new WeakMap<HTMLElement, ReturnType<typeof setTimeout>>();
export const falaPorPadrao = (estado: Estado) => !['esperando', 'enviando', 'tocado'].includes(estado);

/**
 * Faz de um elemento a linha de estado de uma ação. O elemento pode já ter conteúdo (a conta do Explorar): o
 * conteúdo de antes volta quando a linha é limpa.
 */
export function linhaDe(el: HTMLElement): Linha {
  if (!ORIGINAL.has(el)) ORIGINAL.set(el, { html: el.innerHTML, classe: el.classList.contains('estado'), escondida: el.hidden === true });
  const { html: antes, classe: tinhaLinha, escondida } = ORIGINAL.get(el)!;
  const linha: Linha = {
    el,
    get estado() {
      return (el.dataset.estado as Estado | undefined) ?? null;
    },
    mostrar(estado, texto = '', opcoes = {}) {
      clearTimeout(RELOGIOS.get(el));
      // Esperando curto: nada além do tocado. A linha volta ao que era (a conta do Explorar continua lá)
      if (estado === 'esperando' && !texto) {
        linha.limpar();
        el.dataset.estado = 'esperando';
        return;
      }
      el.classList.add('estado');
      el.dataset.estado = estado;
      el.hidden = false;
      el.style.setProperty('--andou', `${Math.round((opcoes.andou ?? 0) * 100)}%`);
      el.innerHTML = `<span class="estado__sinal" aria-hidden="true"></span><span class="estado__texto"></span>${estado === 'enviando' ? '<span class="estado__fio" aria-hidden="true"></span>' : ''}`;
      el.querySelector('.estado__texto')!.textContent = texto;
      if (opcoes.tentar) {
        const tentar = opcoes.tentar;
        const botao = Object.assign(document.createElement('button'), { type: 'button', className: 'estado__tentar acao', textContent: FRASES.tentar });
        botao.addEventListener('click', () => tentar());
        el.append(botao);
      }
      if ((opcoes.dizer ?? falaPorPadrao(estado)) && texto) dizer(texto);
      if (estado === 'feito') RELOGIOS.set(el, setTimeout(() => linha.limpar(), FEITO_MS));
    },
    limpar() {
      clearTimeout(RELOGIOS.get(el));
      delete el.dataset.estado;
      el.style.removeProperty('--andou');
      // O foco que estava em "Tentar de novo" não se perde no corpo da página: fica na linha
      const focoNoTentar = el.contains(document.activeElement) && document.activeElement !== el;
      el.innerHTML = antes;
      if (!tinhaLinha) el.classList.remove('estado');
      el.hidden = escondida || !antes.trim();
      if (focoNoTentar && !el.hidden) {
        el.tabIndex = -1;
        el.focus({ preventScroll: true });
      }
    },
  };
  return linha;
}

/** Uma linha nova, logo depois de um elemento (o botão, o grupo de controles). Uma por elemento e chave. */
export function linhaDepois(de: Element, chave = 'estado'): Linha {
  const vizinho = de.nextElementSibling;
  if (vizinho instanceof HTMLElement && vizinho.dataset.linhaDeEstado === chave) return linhaDe(vizinho);
  const el = document.createElement('p');
  el.dataset.linhaDeEstado = chave;
  el.hidden = true;
  de.after(el);
  return linhaDe(el);
}

/**
 * Uma linha que nasce no fim de um lugar e sai quando é limpa: a do envio de uma foto ou de um áudio do relato,
 * que só existe enquanto ele sobe ou espera a pessoa.
 */
export function linhaPassageira(dentro: Element, chave = 'envio'): Linha {
  const el = document.createElement('p');
  el.dataset.linhaDeEstado = chave;
  el.hidden = true;
  dentro.append(el);
  const base = linhaDe(el);
  return {
    el,
    get estado() {
      return base.estado;
    },
    mostrar(estado, texto, opcoes) {
      if (!el.isConnected) dentro.append(el);
      base.mostrar(estado, texto, opcoes);
    },
    limpar() {
      base.limpar();
      el.remove();
    },
  };
}

// --- A rede, para a página inteira ------------------------------------------------------------------

type AoVoltar = () => void;
const aoVoltar = new Set<AoVoltar>();
let foraDoAr = false;

/** O lugar do aviso de rede: pousado logo abaixo do topo (Visual.astro, data-rede), por cima do começo da página. */
function avisoDaRede(): Linha | null {
  const el = document.querySelector<HTMLElement>('[data-rede]');
  return el ? linhaDe(el) : null;
}

/** A página entra no estado sem rede: o aviso num lugar só, no alto, e o que é leve espera a rede voltar. */
export function semRede(): void {
  if (foraDoAr) return;
  foraDoAr = true;
  document.documentElement.dataset.semRede = '';
  avisoDaRede()?.mostrar('sem-rede', FRASES.paginaSemRede, { dizer: false });
  dizer(FRASES.paginaSemRede);
}

/** A rede voltou: o aviso diz e sai, e o que esperava vai, uma vez. */
export function redeVoltou(): void {
  if (!foraDoAr) return;
  foraDoAr = false;
  delete document.documentElement.dataset.semRede;
  avisoDaRede()?.mostrar('feito', FRASES.voltou);
  const esperando = [...aoVoltar];
  aoVoltar.clear();
  for (const fazer of esperando) fazer();
}

/** Guarda o que fazer quando a rede voltar, uma vez. Devolve como desistir. */
export function quandoVoltar(fazer: AoVoltar): () => void {
  aoVoltar.add(fazer);
  return () => void aoVoltar.delete(fazer);
}

export const estaSemRede = () => foraDoAr || semRedeAgora();
/**
 * O aparelho diz que está fora do ar (modo avião, Wi-Fi e dados desligados). É o único sinal seguro antes de um
 * envio comum: a falha de um pedido pode ser só daquele pedido.
 */
export const aparelhoSemRede = semRedeAgora;

let redeLigada = false;
/** Liga o estado de rede da página aos avisos do navegador. Uma vez por página. */
export function ligarRede(): void {
  if (redeLigada) return;
  redeLigada = true;
  addEventListener('offline', semRede);
  addEventListener('online', redeVoltou);
  if (semRedeAgora()) semRede();
}

/** Para os testes: a página volta ao começo, com a rede e sem nada esperando. */
export function _recomecarRede(): void {
  foraDoAr = false;
  aoVoltar.clear();
  delete document.documentElement.dataset.semRede;
}

// --- A ação -------------------------------------------------------------------------------------------

export interface Acao<T> {
  /** onde o estado aparece; sem linha, só a voz */
  linha?: Linha | null;
  /** o tocado: marca o controle na hora e devolve como desfazer (a recusa desfaz) */
  marcar?: () => (() => void) | void;
  fazer: () => Promise<T>;
  /** o controle tocado: na espera longa ele ganha o sinal ao lado (data-demorando), sem empurrar nada */
  controle?: HTMLElement | null;
  /** a frase do tocado, quando o controle não muda sozinho: aparece na hora */
  tocado?: string;
  /** a frase da espera longa ("Buscando as memórias…"); sem ela, o sinal ao lado do controle e a voz */
  demorando?: string;
  /** sem a espera longa (a resposta é do próprio aparelho, como o Explorar montado da lista leve) */
  semEspera?: boolean;
  /** a frase curta de "deu certo", quando a mudança não se vê onde a pessoa está */
  feito?: string | ((resultado: T) => string | null) | null;
  /** o que a voz diz quando deu certo e não há frase na linha */
  dizerFeito?: string | ((resultado: T) => string | null) | null;
  /** leve o bastante para ir sozinho quando a rede volta (a lista do que é leve, na regra) */
  leve?: boolean;
  /** a ação ainda vale? (uma escolha mais nova já saiu) */
  vale?: () => boolean;
  /**
   * as ações da mesma chave se substituem: a que esperava a rede não vai mais quando a pessoa já tocou de novo
   * no mesmo lugar (outra família, outra ordem)
   */
  chave?: string;
  /** depois da falha, além da linha (pôr o recado no formulário, guardar o texto) */
  aoFalhar?: (falha: Falha) => void;
}

/** A ação de cada chave que espera a rede, para a ação nova da mesma chave desistir dela. */
const ESPERANDO_A_REDE = new Map<string, () => void>();

/**
 * Faz uma ação com os estados: tocado na hora, demorando depois de ESPERA_CURTA_MS, feito ou a falha certa.
 * Devolve o resultado, ou undefined quando falhou.
 */
export async function agir<T>(acao: Acao<T>, jaMarcado?: (() => void) | null): Promise<T | undefined> {
  if (acao.chave) {
    ESPERANDO_A_REDE.get(acao.chave)?.();
    ESPERANDO_A_REDE.delete(acao.chave);
  }
  const desfazer = jaMarcado === undefined ? (acao.marcar?.() ?? undefined) : (jaMarcado ?? undefined);
  const linha = acao.linha ?? null;
  const vale = acao.vale ?? (() => true);
  let demorou = false;
  const relogios: ReturnType<typeof setTimeout>[] = [];
  if (!acao.semEspera) {
    relogios.push(
      setTimeout(() => {
        if (!vale()) return;
        demorou = true;
        acao.controle?.setAttribute('data-demorando', '');
        const frase = acao.demorando ?? acao.tocado;
        if (frase) {
          linha?.mostrar('demorando', frase, { dizer: false });
          dizer(frase);
        }
      }, ESPERA_CURTA_MS),
      setTimeout(() => {
        if (vale() && acao.tocado) dizer(`Ainda ${acao.tocado.charAt(0).toLowerCase()}${acao.tocado.slice(1).replace(/…$/, '.')} ${FRASES.naoPrecisa}`);
      }, AINDA_MS),
    );
  }
  if (acao.tocado) linha?.mostrar('tocado', acao.tocado);
  else linha?.mostrar('esperando');
  const parar = () => {
    for (const r of relogios) clearTimeout(r);
    acao.controle?.removeAttribute('data-demorando');
  };
  try {
    const resultado = await acao.fazer();
    parar();
    // Um pedido que deu certo é a melhor prova de que a rede voltou; a ação montada no aparelho (semEspera), sem
    // pedido nenhum, não prova nada, nem quando o aparelho ainda diz que está fora do ar
    if (foraDoAr && !acao.semEspera && !semRedeAgora()) redeVoltou();
    if (!vale()) return resultado;
    const feito = typeof acao.feito === 'function' ? acao.feito(resultado) : acao.feito;
    if (feito) linha?.mostrar('feito', feito);
    else linha?.limpar();
    const voz = typeof acao.dizerFeito === 'function' ? acao.dizerFeito(resultado) : acao.dizerFeito;
    if (!feito && voz) dizer(voz);
    else if (!feito && demorou) dizer('Pronto.');
    return resultado;
  } catch (erro) {
    parar();
    if (!vale()) return undefined;
    const falha = paraFalha(erro);
    mostrarFalha(acao, falha, desfazer);
    acao.aoFalhar?.(falha);
    return undefined;
  }
}

function mostrarFalha<T>(acao: Acao<T>, falha: Falha, desfazer: (() => void) | undefined): void {
  const linha = acao.linha ?? null;
  // A escolha fica de pé: tentar de novo não marca outra vez
  const deNovo = () => void agir(acao, desfazer ?? null);
  if (falha.tipo === 'recusa') {
    // A recusa não tem volta: a marca volta ao que era, e a frase é a da rota
    desfazer?.();
    if (linha) linha.mostrar('recusado', falha.frase);
    else dizer(falha.frase);
    return;
  }
  if (falha.tipo === 'sem-rede') semRede();
  // O que é leve fica de pé e vai sozinho quando a rede volta, uma vez; "Tentar de novo" continua à vista
  if (falha.tipo === 'sem-rede' && acao.leve) {
    const ir = () => {
      if (acao.chave) ESPERANDO_A_REDE.delete(acao.chave);
      if (acao.vale && !acao.vale()) return;
      deNovo();
    };
    const desistir = quandoVoltar(ir);
    if (acao.chave) ESPERANDO_A_REDE.set(acao.chave, desistir);
    const tentar = () => {
      desistir();
      ir();
    };
    if (linha) linha.mostrar('sem-rede', FRASES.semRedeEspera, { tentar });
    else dizer(FRASES.semRedeEspera);
    return;
  }
  const frase = falha.tipo === 'sem-rede' ? (falha.frase === FRASES.semRede ? FRASES.semRedeTente : `${falha.frase} ${FRASES.semRedeTente.slice(FRASES.semRede.length + 1)}`) : falha.frase;
  if (linha) linha.mostrar('falhou', frase, { tentar: deNovo });
  else dizer(frase);
}

// --- O link que leva a outra página e demora ("Me mostre outra") ----------------------------------------

/**
 * O link marcado com data-espera muda o texto na hora ("Sorteando…") e, se a página nova demorar, ganha o sinal
 * ao lado e a voz diz que ainda está buscando (data-espera-longa). Um segundo toque não pede de novo. Sem rede
 * no aparelho, o link segue o caminho comum: a página de erro do navegador (sem saída, Gui, 24/11).
 */
export function ligarLinksQueEsperam(): void {
  document.addEventListener('click', (evento) => {
    const a = evento.target instanceof Element ? evento.target.closest<HTMLAnchorElement>('a[data-espera]') : null;
    if (!a || evento.defaultPrevented || evento.button !== 0 || evento.metaKey || evento.ctrlKey || evento.shiftKey || evento.altKey) return;
    if (a.dataset.esperando !== undefined) return evento.preventDefault();
    if (aparelhoSemRede()) return;
    // O texto do link muda, e o resto do que ele traz (o ícone) fica
    const rotulo = a.querySelector<HTMLElement>('[data-espera-rotulo]') ?? a;
    a.dataset.esperando = rotulo.textContent ?? '';
    rotulo.textContent = a.dataset.espera!;
    a.dataset.tocado = '';
    setTimeout(() => {
      if (a.dataset.esperando === undefined) return;
      a.setAttribute('data-demorando', '');
      dizer(a.dataset.esperaLonga ?? 'Ainda buscando…');
    }, ESPERA_CURTA_MS);
  });
  // Voltando pelo histórico, a página pode vir da memória ainda esperando
  addEventListener('pageshow', () => {
    for (const a of document.querySelectorAll<HTMLAnchorElement>('a[data-espera][data-esperando]')) {
      const rotulo = a.querySelector<HTMLElement>('[data-espera-rotulo]') ?? a;
      rotulo.textContent = a.dataset.esperando ?? rotulo.textContent;
      delete a.dataset.esperando;
      delete a.dataset.tocado;
      a.removeAttribute('data-demorando');
    }
  });
}
