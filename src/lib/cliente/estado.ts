// A peça de feedback de estado do site (E4; regra em docs/regras/formularios.md, "Os recados de estado"). Uma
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
// - os pedidos que só devolvem resposta boa (pedir, pedirJson, enviarArquivo, que conta quanto subiu);
// - a voz da página (dizer): a região viva, uma só, que já existe no esqueleto (Visual.astro, data-voz);
// - a linha de um lugar (linhaDe, linhaDepois) e a linha fixa dos formulários (linhaFixa, MEM-22 e MEM-24);
// - a ação com os estados (agir): o tocado na hora, o sinal depois de 400 ms, o feito ou a falha certa;
// - a fila dos envios de fotos e áudios (criarFila): um por vez, "Enviando a foto 3 de 10";
// - a rede da página (ligarRede, semRede, redeVoltou, quandoVoltar): o aviso pousado logo abaixo do topo;
// - o link que demora ("Me mostre outra", data-espera: ligarLinksQueEsperam).
// Link comum sem rede continua levando à página de erro do navegador: sem service worker e sem guarda dos
// links (Gui, 24/11).

/** Os oito estados da E4 (M1, seção 5) e os três de repouso da linha fixa. */
export type Estado = 'tocado' | 'esperando' | 'demorando' | 'enviando' | 'feito' | 'falhou' | 'recusado' | 'sem-rede' | Repouso;
/** O repouso da linha fixa: ainda não guardado, rascunho guardado e publicado. */
export type Repouso = 'pendente' | 'guardado' | 'publicado';

/** A partir de quanto tempo a espera aparece (M1, seção 5). Abaixo disso, basta o tocado. */
export const ESPERA_CURTA_MS = 400;
/** Quanto tempo a frase de "deu certo" fica na linha antes de sair (ou de voltar ao repouso). */
const FEITO_MS = 4000;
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

/**
 * Envia um arquivo e conta quanto já subiu (o fetch não conta: por isso o XMLHttpRequest). aoAndar recebe de 0
 * a 1. Devolve o JSON da rota; a falha sai como Falha. A conexão que cai no meio é "caiu no meio do envio".
 */
export function enviarArquivo<T>(endereco: string, corpo: FormData, aoAndar: (fracao: number) => void = () => {}): Promise<T> {
  return new Promise((resolver, rejeitar) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', endereco);
    xhr.setRequestHeader('Accept', 'application/json');
    xhr.upload.addEventListener('progress', (e) => {
      if (e.lengthComputable && e.total) aoAndar(Math.min(1, e.loaded / e.total));
    });
    xhr.addEventListener('error', () => rejeitar(new Falha('sem-rede', semRedeAgora() ? FRASES.semRede : FRASES.caiuNoMeio)));
    xhr.addEventListener('timeout', () => rejeitar(new Falha('sem-rede', FRASES.caiuNoMeio)));
    xhr.addEventListener('load', () => {
      let dados: { erro?: unknown } | null = null;
      try {
        dados = JSON.parse(xhr.responseText);
      } catch {
        dados = null;
      }
      if (xhr.status >= 200 && xhr.status < 300 && dados) return resolver(dados as T);
      if (xhr.status >= 500 || !dados) return rejeitar(new Falha('servidor', FRASES.servidor));
      rejeitar(new Falha('recusa', typeof dados.erro === 'string' && dados.erro ? dados.erro : FRASES.recusa));
    });
    xhr.send(corpo);
  });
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
const falaPorPadrao = (estado: Estado) => !['esperando', 'enviando', 'tocado'].includes(estado);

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

// --- A linha parada num lugar da tela (a linha de estado dos formulários, MEM-22 e MEM-24) -------------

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
      if ((opcoes.dizer ?? falaPorPadrao(estado)) && frase) dizer(frase);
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

/**
 * A linha fixa da barra de ações usada por uma ação (agir): a falha de um envio de formulário aparece no mesmo
 * lugar em toda tela de formulário, colada nos botões ("Mesma coisa, mesmo lugar", Gui 4/12). A linha que nasce
 * escondida volta a se esconder quando não tem o que dizer.
 */
export function linhaDaBarra(fixa: LinhaFixa): Linha {
  const escondidaNoRepouso = fixa.el.hidden;
  return {
    el: fixa.el,
    get estado() {
      return fixa.estado;
    },
    mostrar(estado, texto = '', opcoes) {
      if (estado === 'esperando' && !texto) return;
      fixa.el.hidden = false;
      fixa.mostrar(estado, texto, opcoes);
    },
    limpar() {
      if (escondidaNoRepouso) fixa.el.hidden = true;
      else fixa.voltar();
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

// --- A fila dos envios (fotos e áudios) ----------------------------------------------------------------

export interface Envio {
  /** a linha do item (a foto na lista) */
  linha: Linha;
  enviar(aoAndar: (fracao: number) => void): Promise<void>;
}

export interface Fila {
  por(envio: Envio): void;
  ocupada(): boolean;
  /** "Enviando a foto 3 de 10.", para quem saiu da etapa; vazio quando nada sobe */
  resumo(): string;
  /** quantas ainda não foram (falharam ou esperam a rede) */
  faltam(): number;
}

export interface NomeDoEnvio {
  /** "foto", "áudio" */
  um: string;
  /** "a", "o" */
  artigo: 'a' | 'o';
  /** "fotos", "áudios" */
  plural: string;
}

/**
 * Os envios sobem um por vez, e a linha do resumo conta quanto falta ("Enviando a foto 3 de 10"). Uma falha no
 * meio não segura as outras: o envio que caiu volta sozinho para o fim da fila, uma vez; se cair de novo, fica
 * com "Tentar de novo". Sem rede, a fila para inteira, sem cada envio falhar um por um, e volta sozinha quando a
 * rede volta. A recusa da rota fica com a frase dela.
 */
export function criarFila(resumo: Linha | null, nome: NomeDoEnvio, aoMudar: () => void = () => {}): Fila {
  const fila: Envio[] = [];
  const falharam = new Set<Envio>();
  // as que pararam porque a rede caiu: só elas voltam sozinhas quando a rede volta (a que caiu duas vezes espera
  // a pessoa tocar em "Tentar de novo")
  const paradas = new Set<Envio>();
  const jaVoltou = new WeakSet<Envio>();
  let atual: Envio | null = null;
  let total = 0;
  let prontas = 0;
  let parada = false;
  let desistirDaRede: (() => void) | null = null;
  const enviadas = (n: number) => `${n} de ${total} enviad${nome.artigo}s.`;

  const contar = (fracao = 0) => {
    const n = Math.min(total, prontas + falharam.size + 1);
    resumo?.mostrar('enviando', `Enviando ${nome.artigo} ${nome.um} ${n} de ${total}`, { andou: total ? (prontas + falharam.size + fracao) / total : 0 });
  };

  const terminar = () => {
    if (falharam.size) {
      const quantas = falharam.size === 1 ? `Um${nome.artigo === 'a' ? 'a' : ''} não foi.` : `${falharam.size} não foram.`;
      resumo?.mostrar('falhou', `${enviadas(prontas)} ${quantas}`, { tentar: () => tentarTodas() });
    } else if (total) {
      resumo?.mostrar('feito', total === 1 ? `${nome.um.charAt(0).toUpperCase()}${nome.um.slice(1)} enviad${nome.artigo}.` : `${total} ${nome.plural} enviad${nome.artigo}s.`);
    }
    if (!falharam.size) {
      total = 0;
      prontas = 0;
    }
    aoMudar();
  };

  /** Volta para a fila as que pararam com a rede (sozinho, quando a rede volta) ou todas (o toque da pessoa) */
  const tentarTodas = (soAsParadas = false) => {
    desistirDaRede?.();
    desistirDaRede = null;
    parada = false;
    const todas = soAsParadas ? [...paradas] : [...falharam];
    for (const envio of todas) falharam.delete(envio);
    paradas.clear();
    for (const envio of todas) fila.push(envio);
    for (const envio of todas) envio.linha.mostrar('esperando', 'Na fila');
    if (!atual) void proximo();
    aoMudar();
  };

  const recolocar = (envio: Envio) => {
    falharam.delete(envio);
    paradas.delete(envio);
    fila.push(envio);
    envio.linha.mostrar('esperando', 'Na fila');
    if (!atual && !parada) void proximo();
    aoMudar();
  };

  const proximo = async (): Promise<void> => {
    if (parada) return;
    const envio = fila.shift();
    if (!envio) {
      atual = null;
      return terminar();
    }
    atual = envio;
    contar();
    envio.linha.mostrar('enviando', 'Enviando', { andou: 0 });
    try {
      await envio.enviar((fracao) => {
        envio.linha.mostrar('enviando', `Enviando · ${Math.round(fracao * 100)}%`, { andou: fracao });
        contar(fracao);
      });
      prontas++;
      envio.linha.limpar();
      if (foraDoAr) redeVoltou();
    } catch (erro) {
      const falha = paraFalha(erro);
      if (falha.tipo === 'recusa') {
        falharam.add(envio);
        envio.linha.mostrar('recusado', falha.frase);
      } else if (falha.tipo === 'sem-rede' && aparelhoSemRede()) {
        // Sem rede no aparelho: a fila para inteira, e volta sozinha quando a rede volta
        semRede();
        parada = true;
        for (const parado of [envio, ...fila.splice(0)]) {
          falharam.add(parado);
          paradas.add(parado);
          parado.linha.mostrar('sem-rede', 'Espera a internet', { dizer: false });
        }
        resumo?.mostrar('sem-rede', `${FRASES.semRedeEspera} ${enviadas(prontas)}`, { tentar: () => tentarTodas() });
        desistirDaRede?.();
        desistirDaRede = quandoVoltar(() => tentarTodas(true));
        atual = null;
        aoMudar();
        return;
      } else if (!jaVoltou.has(envio)) {
        // Caiu no meio, mas o aparelho segue com rede (ou o site não respondeu): volta sozinho para o fim da
        // fila, uma vez
        jaVoltou.add(envio);
        fila.push(envio);
        envio.linha.mostrar('esperando', `${falha.tipo === 'servidor' ? 'O site não respondeu.' : 'A conexão caiu.'} Vai de novo no fim da fila.`, { dizer: false });
      } else {
        // Caiu de novo: as outras seguem, e esta fica com "Tentar de novo"
        falharam.add(envio);
        envio.linha.mostrar('falhou', falha.tipo === 'servidor' ? FRASES.servidor : FRASES.caiuNoMeio, { tentar: () => recolocar(envio), dizer: false });
      }
    }
    aoMudar();
    return proximo();
  };

  return {
    por(envio) {
      // Envio novo com a fila parada e a rede de volta: os que esperavam vão junto
      if (parada && !estaSemRede()) tentarTodas(true);
      if (!atual && !fila.length && !falharam.size) {
        total = 0;
        prontas = 0;
      }
      total++;
      fila.push(envio);
      envio.linha.mostrar('esperando', 'Na fila');
      if (parada) {
        envio.linha.mostrar('sem-rede', 'Espera a internet', { dizer: false });
        fila.pop();
        falharam.add(envio);
        paradas.add(envio);
      } else if (!atual) void proximo();
      else contar();
      aoMudar();
    },
    ocupada: () => Boolean(atual || fila.length),
    resumo: () => (atual || fila.length ? `Enviando ${nome.artigo} ${nome.um} ${Math.min(total, prontas + falharam.size + 1)} de ${total}.` : ''),
    faltam: () => fila.length + falharam.size + (atual ? 1 : 0),
  };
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
