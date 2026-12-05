// A troca sem recarregar do Explorar (docs/visual.md, "Movimento que mostra o que mudou").
//
// Cada item tem identidade própria (`data-chave`: "m:<id>" para a memória, "a:<ano>" para o ano da
// linha do tempo, "d:<década>" para o cartão do mural). Numa troca, os que continuam na tela se
// movem do lugar antigo ao novo; os que saem somem onde estão e os que entram aparecem no lugar
// deles, com um movimento curto. A rolagem fica presa ao que a pessoa estava olhando: a mesma
// memória continua no mesmo ponto da tela ou, se ela saiu, a do ano mais próximo.
//
// A técnica é FLIP, com a Web Animations API: mede antes, troca, mede depois e anima a diferença.
// Foi a escolha no lugar das View Transitions com um nome por memória porque funciona em todo
// Safari do iPhone, anima só o que está perto da tela e deixa cada item seguir o próprio caminho.
// Com movimento reduzido, a troca é direta: só a rolagem é devolvida.
import { ligarFotoAoPassar } from './foto-ao-passar';
import { anoMaisProximo } from '../explorar';
import { agir, linhaDe, pedir } from './estado';

const REGIAO = '[data-explorar]';
/** Abaixo disto, no alto da tela, ficam a faixa de décadas e o ano parados */
const TOPO = 110;
const MOVE = { duration: 460, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' } as const;
const ENTRA = { duration: 260, delay: 120, easing: 'ease-out', fill: 'backwards' } as const;
const SAI = { duration: 200, easing: 'ease-in', fill: 'forwards' } as const;

interface Medida {
  no: HTMLElement;
  caixa: DOMRect;
  /** a foto revelada do item: é ela que viaja quando a forma de ver muda */
  foto: DOMRect | null;
  tipo: string;
}
export interface Ancora {
  chave: string;
  ano: number;
  topo: number;
}

const itens = (regiao: ParentNode) => [...regiao.querySelectorAll<HTMLElement>('[data-chave]')];
const tipoDe = (no: HTMLElement) =>
  no.classList.contains('entrada') ? 'entrada' : no.classList.contains('ano__cabeca') ? 'ano' : no.classList.contains('lista__item') ? 'lista' : no.classList.contains('lista__cabeca') ? 'ano-da-lista' : 'mural';
const pertoDaTela = (c: DOMRect) => c.width > 0 && c.bottom > -innerHeight * 0.6 && c.top < innerHeight * 1.6;
const calmo = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** O que a pessoa está olhando: a primeira memória abaixo do que fica parado no alto. */
export function acharAncora(regiao: HTMLElement): Ancora | null {
  // Com os controles ainda na tela, a pessoa está no alto da página: a rolagem fica como está
  const controles = regiao.querySelector('.controles');
  if (controles && controles.getBoundingClientRect().bottom > TOPO) return null;
  for (const no of itens(regiao)) {
    if (!no.dataset.chave!.startsWith('m:')) continue;
    const caixa = no.getBoundingClientRect();
    if (caixa.height > 0 && caixa.bottom > TOPO) return { chave: no.dataset.chave!, ano: Number(no.dataset.ano), topo: caixa.top };
  }
  return null;
}

/** Devolve a rolagem: a mesma memória no mesmo ponto da tela, ou a do ano mais próximo. */
function devolverRolagem(regiao: HTMLElement, ancora: Ancora | null) {
  if (!ancora) return;
  const memorias = itens(regiao).filter((no) => no.dataset.chave!.startsWith('m:'));
  let alvo = memorias.find((no) => no.dataset.chave === ancora.chave);
  if (!alvo) {
    const ano = anoMaisProximo(memorias.map((no) => Number(no.dataset.ano)), ancora.ano);
    alvo = memorias.find((no) => Number(no.dataset.ano) === ano);
  }
  if (alvo) scrollBy({ top: alvo.getBoundingClientRect().top - ancora.topo, behavior: 'instant' });
}

function medir(regiao: HTMLElement): Map<string, Medida> {
  const medidas = new Map<string, Medida>();
  for (const no of itens(regiao)) {
    const caixa = no.getBoundingClientRect();
    if (!pertoDaTela(caixa)) continue;
    // Na lista, a foto fica escondida: sem tamanho, não há de onde ela viajar
    const foto = no.querySelector('.monte')?.getBoundingClientRect();
    medidas.set(no.dataset.chave!, { no, caixa, foto: foto && foto.width > 0 ? foto : null, tipo: tipoDe(no) });
  }
  return medidas;
}

/** A foto que já estava carregada continua sendo a mesma: sem piscar durante o movimento. */
function manterFotos(antes: Map<string, Medida>, nova: HTMLElement) {
  for (const no of itens(nova)) {
    const velha = antes.get(no.dataset.chave!)?.no.querySelector<HTMLImageElement>('.polaroid__foto img');
    const novaFoto = no.querySelector<HTMLImageElement>('.polaroid__foto img');
    if (velha && novaFoto && velha.getAttribute('src') === novaFoto.getAttribute('src') && velha.complete) novaFoto.replaceWith(velha);
  }
}

function animar(antes: Map<string, Medida>, nova: HTMLElement) {
  const ficaram = new Set<string>();
  for (const no of itens(nova)) {
    const chave = no.dataset.chave!;
    const de = antes.get(chave);
    const caixa = no.getBoundingClientRect();
    if (de) ficaram.add(chave);
    if (!pertoDaTela(caixa)) continue;
    if (!de) {
      // Entra: aparece no lugar dela
      no.animate([{ opacity: 0, scale: 0.94 }, { opacity: 1, scale: 1 }], ENTRA);
      continue;
    }
    if (de.tipo === tipoDe(no)) {
      // Continua: vai do lugar antigo ao novo (e ao tamanho novo, quando o tamanho das fotos muda)
      const dx = de.caixa.left - caixa.left;
      const dy = de.caixa.top - caixa.top;
      const escala = de.caixa.width / caixa.width;
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1 && Math.abs(escala - 1) < 0.01) continue;
      no.animate([{ transformOrigin: '0 0', transform: `translate(${dx}px, ${dy}px) scale(${escala})` }, { transformOrigin: '0 0', transform: 'none' }], MOVE);
      continue;
    }
    // A forma de ver mudou (mural e linha do tempo): a foto viaja de um lugar ao outro, e o resto
    // do item aparece em volta dela
    const foto = no.querySelector<HTMLElement>('.monte');
    const para = foto?.getBoundingClientRect();
    if (foto && para && de.foto && para.width > 0) {
      const escala = de.foto.width / para.width;
      foto.animate(
        [{ transformOrigin: '0 0', transform: `translate(${de.foto.left - para.left}px, ${de.foto.top - para.top}px) scale(${escala})` }, { transformOrigin: '0 0', transform: 'none' }],
        MOVE,
      );
    }
    for (const parte of no.children) if (!foto || !parte.contains(foto)) parte.animate([{ opacity: 0 }, { opacity: 1 }], ENTRA);
  }

  // Saem: somem onde estavam. O item antigo é posto de volta por um instante, por cima, no mesmo
  // ponto da tela, e some. Só quando a forma de ver é a mesma: fora dela ele não teria o estilo dele.
  const mural = nova.querySelector<HTMLElement>('.mural');
  const linha = nova.querySelector<HTMLElement>('.linha');
  const lista = nova.querySelector<HTMLElement>('.lista');
  for (const [chave, de] of antes) {
    if (ficaram.has(chave) || de.caixa.bottom < 0 || de.caixa.top > innerHeight) continue;
    const mesa = de.tipo === 'mural' ? mural : de.tipo === 'lista' || de.tipo === 'ano-da-lista' ? lista : mural || lista ? null : linha;
    if (!mesa) continue;
    const base = mesa.getBoundingClientRect();
    const no = de.no;
    no.removeAttribute('data-chave');
    no.removeAttribute('id');
    no.setAttribute('aria-hidden', 'true');
    no.inert = true;
    Object.assign(no.style, {
      position: 'absolute',
      left: `${de.caixa.left - base.left}px`,
      top: `${de.caixa.top - base.top}px`,
      width: `${de.caixa.width}px`,
      height: `${de.caixa.height}px`,
      margin: '0',
      translate: 'none',
      pointerEvents: 'none',
      zIndex: '2',
    });
    mesa.append(no);
    no.animate([{ opacity: 1, scale: 1 }, { opacity: 0, scale: 0.94 }], SAI).finished.then(() => no.remove(), () => no.remove());
  }
}

export interface Troca {
  /**
   * O controle que a pessoa usou (um seletor que vale na região antiga e na nova). Ele fica no mesmo
   * ponto da tela depois da troca, e o foco do teclado continua nele: mudar um filtro nunca muda a
   * rolagem (correção pedida pelo Gui, 17/11/2026).
   */
  foco?: string;
  /** o endereço entra no histórico (não, quando a troca veio do voltar ou do avançar) */
  empurrar: boolean;
  /** o tocado: marca a opção na hora e devolve como desfazer (a recusa desfaz) */
  marcar?: () => () => void;
}

let pedido = 0;

// --- A montagem no próprio aparelho (sessão D2) --------------------------------------------------
// Com a lista leve na página (src/lib/cliente/explorar-leve.ts), a região nova do Explorar é montada aqui
// mesmo, sem pedir a página ao servidor. A montagem devolve nada quando o endereço não é dela (o mural com
// todas as fotos, outra página): aí a troca busca a página, como antes.
export interface RegiaoMontada {
  regiao: HTMLElement;
  /** o título da página inteiro */
  titulo: string;
  /** a cor da tela (data-familia) */
  familia: string;
  /** a assinatura do rodapé */
  rodape: string;
}
/** `ancorar`: a rolagem fica presa à memória do alto (o voltar e o avançar), e não a um controle */
let montarAqui: ((endereco: URL, ancorar: boolean) => RegiaoMontada | null) | null = null;
let montaAqui: (endereco: URL) => boolean = () => false;

/** Liga a montagem no aparelho: `monta` diz, sem montar, se o endereço é dela (para não buscar à toa). */
export function montarNoAparelho(montar: (endereco: URL, ancorar: boolean) => RegiaoMontada | null, monta: (endereco: URL) => boolean): void {
  montarAqui = montar;
  montaAqui = monta;
}

/** Espera o navegador pintar o quadro seguinte. */
const quadroSeguinte = () => new Promise<void>((pronto) => requestAnimationFrame(() => setTimeout(pronto, 0)));

/**
 * A opção tocada aparece escolhida já, como vai ficar na região nova: nas opções de uma escolha só, ela e mais
 * nenhuma; nas famílias, as do endereço novo (ou "Família completa", sem nenhuma).
 */
function marcarEscolha(link: HTMLAnchorElement, endereco: URL): () => void {
  const nav = link.closest('nav');
  if (!nav) return () => {};
  const opcoes = [...nav.querySelectorAll<HTMLAnchorElement>('a[data-opcao]')];
  // Como estava, para a recusa desfazer a marca (o que veio do servidor troca a região inteira)
  const antes = opcoes.map((a) => a.getAttribute('aria-current'));
  const desfazer = () =>
    opcoes.forEach((a, i) => {
      if (antes[i]) a.setAttribute('aria-current', antes[i]!);
      else a.removeAttribute('aria-current');
    });
  if (nav.classList.contains('linha__opcoes--etiquetas')) {
    const familias = endereco.searchParams.getAll('nucleo');
    for (const a of opcoes) {
      const escolhida = a.dataset.opcao ? familias.includes(a.dataset.opcao) : familias.length === 0;
      if (escolhida) a.setAttribute('aria-current', a.dataset.opcao ? 'true' : 'page');
      else a.removeAttribute('aria-current');
    }
    return desfazer;
  }
  const valor = opcoes.map((a) => a.getAttribute('aria-current')).find(Boolean) ?? 'true';
  for (const a of opcoes) a.removeAttribute('aria-current');
  link.setAttribute('aria-current', valor);
  return desfazer;
}

/** Cabeçalho do pedido da página pela troca: o servidor manda a região inteira, sem partes (o celular não as desenharia). */
export const PEDIDO_DA_TROCA = { Accept: 'text/html', 'X-Explorar-Troca': '1' } as const;

// --- Adiantar a página da troca ------------------------------------------------------------------
// A troca espera o servidor montar a página nova, e na página da pessoa isso demorava (observação do
// Gui, 18/11/2026). O endereço de uma opção é buscado antes do toque: quando o mouse passa por ela, o
// foco chega nela ou o dedo encosta. A página fica guardada por pouco tempo, e a troca usa a guardada.
const ADIANTADAS = new Map<string, { quando: number; texto: Promise<string> }>();
const VALIDADE_DA_ADIANTADA = 60_000;

function chaveDe(endereco: URL): string {
  const limpo = new URL(endereco);
  limpo.hash = '';
  limpo.searchParams.delete('tamanho');
  return limpo.href;
}

/** Busca o endereço antes de ele ser pedido. Uma busca que falha é esquecida, e a troca busca de novo. */
export function adiantar(endereco: URL): void {
  const chave = chaveDe(endereco);
  const guardada = ADIANTADAS.get(chave);
  if (guardada && Date.now() - guardada.quando < VALIDADE_DA_ADIANTADA) return;
  const texto = fetch(chave, { headers: PEDIDO_DA_TROCA }).then((r) => {
    if (!r.ok) throw new Error(String(r.status));
    return r.text();
  });
  texto.catch(() => ADIANTADAS.delete(chave));
  ADIANTADAS.set(chave, { quando: Date.now(), texto });
}

async function buscarPagina(endereco: URL): Promise<string> {
  const chave = chaveDe(endereco);
  const guardada = ADIANTADAS.get(chave);
  ADIANTADAS.delete(chave);
  if (guardada && Date.now() - guardada.quando < VALIDADE_DA_ADIANTADA) {
    try {
      return await guardada.texto;
    } catch {
      // A adiantada falhou: busca de novo
    }
  }
  const resposta = await pedir(endereco, { headers: PEDIDO_DA_TROCA });
  return resposta.text();
}

/**
 * Busca a página do endereço e troca só a região do Explorar, com o movimento. Os estados são os da peça de
 * estado (estado.ts, MEM-62): a opção tocada aparece escolhida na hora; a espera só aparece quando a página vem
 * do servidor de reserva (a montada no aparelho não espera); a falha fica no alto da lista, no lugar da conta,
 * sem sair do site, e a escolha fica de pé. Sem rede, ela vai sozinha quando a rede volta, uma vez; outra escolha
 * no meio tempo desiste dela.
 */
export async function trocar(endereco: URL, { foco, empurrar, marcar }: Troca) {
  const regiao = document.querySelector<HTMLElement>(REGIAO);
  if (!regiao) return location.assign(endereco);
  const meu = ++pedido;
  const conta = regiao.querySelector<HTMLElement>('.linha__conta');
  await agir({
    linha: conta ? linhaDe(conta) : null,
    marcar,
    semEspera: Boolean(montarAqui && montaAqui(endereco)),
    demorando: 'Buscando as memórias…',
    leve: true,
    chave: 'explorar',
    // Uma escolha mais nova já saiu: o que acontecer com esta não aparece (achado do QA de código de 17/11/2026)
    vale: () => meu === pedido,
    fazer: () => montarETrocar(endereco, meu, foco, empurrar),
    // A conta nova ("12 memórias · de 1990 a 2025") vai pela voz: a do cartão "Como ver", quando ele está
    // aberto por cima, senão a da página
    dizerFeito: () => document.querySelector(`${REGIAO} .linha__conta`)?.textContent?.trim() || null,
    aoFalhar: () => document.querySelector(REGIAO)?.removeAttribute('aria-busy'),
  });
}

async function montarETrocar(endereco: URL, meu: number, foco: string | undefined, empurrar: boolean): Promise<void> {
  const regiao = document.querySelector<HTMLElement>(REGIAO);
  if (!regiao) return location.assign(endereco);
  regiao.setAttribute('aria-busy', 'true');
  {
    // Quem usou um controle fica com ele no mesmo ponto da tela. Sem controle (o voltar e o avançar
    // do navegador), a rolagem fica presa à memória que estava no alto.
    const controle = foco ? regiao.querySelector<HTMLElement>(foco) : null;
    const controleEm = controle?.getClientRects().length ? controle.getBoundingClientRect().top : null;
    // Montada aqui, da lista leve; senão, a página buscada no servidor. Antes de montar, o navegador pinta o
    // que o toque já mudou (a opção escolhida, o seletor fechado): a montagem leva mais que um quadro.
    if (montarAqui && montaAqui(endereco)) {
      await quadroSeguinte();
      if (meu !== pedido) return;
    }
    const aqui = montarAqui?.(endereco, controleEm === null) ?? null;
    let nova: HTMLElement | null;
    let familia: string | undefined;
    let rodape: Element | null = null;
    let titulo: string;
    let pagina: Document | null = null;
    if (aqui) {
      ({ regiao: nova, familia, titulo } = aqui);
      rodape = document.querySelector('footer.rodape .assinatura');
    } else {
      const texto = await buscarPagina(endereco);
      pagina = new DOMParser().parseFromString(texto, 'text/html');
      nova = pagina.querySelector<HTMLElement>(REGIAO);
      familia = pagina.documentElement.dataset.familia;
      rodape = pagina.querySelector('footer.rodape');
      titulo = pagina.title;
    }
    if (!nova) throw new Error('A página veio sem a região do Explorar.');
    // Uma escolha mais nova já saiu: esta resposta chegou atrasada
    if (meu !== pedido) return;

    const ancora = controleEm === null ? acharAncora(regiao) : null;
    const antes = calmo() ? new Map<string, Medida>() : medir(regiao);
    manterFotos(antes, nova);
    // O que estava aberto continua aberto: os filtros não fecham sozinhos a cada escolha
    const abertos = [...regiao.querySelectorAll<HTMLDetailsElement>('.controles details')].map((d) => d.open);
    nova.querySelectorAll<HTMLDetailsElement>('.controles details').forEach((d, i) => {
      if (abertos[i] !== undefined) d.open = abertos[i]!;
    });
    // No celular as opções de um controle rolam para o lado: a linha continua onde a pessoa deixou
    const rolagens = [...regiao.querySelectorAll<HTMLElement>('.controle__linha')].map((l) => l.scrollLeft);
    regiao.replaceWith(nova);
    nova.querySelectorAll<HTMLElement>('.controle__linha').forEach((l, i) => {
      if (rolagens[i]) l.scrollLeft = rolagens[i]!;
    });
    // A cor da tela e a assinatura do rodapé acompanham as famílias escolhidas
    if (familia) document.documentElement.dataset.familia = familia;
    if (aqui && rodape) rodape.outerHTML = aqui.rodape;
    else if (rodape) document.querySelector('footer.rodape')?.replaceWith(rodape);
    document.title = titulo;
    // A rolagem das trocas é nossa: o navegador não a devolve por conta própria ao voltar. Vale para
    // a entrada do histórico em que se está e para a que nasce agora.
    history.scrollRestoration = 'manual';
    if (empurrar) history.pushState({ explorar: true }, '', endereco);
    history.scrollRestoration = 'manual';
    const controleNovo = foco ? nova.querySelector<HTMLElement>(foco) : null;
    if (controleEm !== null && controleNovo?.getClientRects().length) scrollBy({ top: controleNovo.getBoundingClientRect().top - controleEm, behavior: 'instant' });
    else devolverRolagem(nova, ancora);
    aplicarTamanho();
    // A página buscada vai junto: a lista leve dela traz o que a busca nova achou
    document.dispatchEvent(new CustomEvent('explorar:trocou', { detail: { pagina } }));
    if (!calmo()) animar(antes, nova);
    controleNovo?.focus({ preventScroll: true });
  }
}

// --- O tamanho das fotos do mural ---------------------------------------------------------------
// É preferência de quem está vendo, guardada no aparelho, e não vai para o endereço (decisão do Gui,
// 17/11/2026: no endereço fica só o que traz a pessoa de volta ao mesmo lugar). Sem script, os links
// do controle continuam levando o tamanho no endereço.
const GUARDA_DO_TAMANHO = 'mural-tamanho';
const TAMANHOS_DAS_FOTOS = ['pequenas', 'medias', 'grandes'];

function tamanhoGuardado(): string | null {
  try {
    const guardado = localStorage.getItem(GUARDA_DO_TAMANHO);
    return guardado && TAMANHOS_DAS_FOTOS.includes(guardado) ? guardado : null;
  } catch {
    return null;
  }
}

/** Põe no mural que está na página o tamanho guardado no aparelho, e marca a opção no controle. */
export function aplicarTamanho(tamanho = tamanhoGuardado()) {
  const mural = document.querySelector<HTMLElement>(`${REGIAO} [data-mural]`);
  if (!mural || !tamanho) return;
  mural.dataset.tamanho = tamanho;
  // A largura das fotos acompanha o tamanho, para o navegador usar a cópia certa (sessão D1b)
  const largura = mural.getAttribute(`data-largura-${tamanho}`);
  if (largura) for (const img of mural.querySelectorAll<HTMLImageElement>('img[sizes]')) if (img.sizes !== largura) img.sizes = largura;
  for (const opcao of document.querySelectorAll<HTMLElement>(`${REGIAO} [data-tamanho-das-fotos]`)) {
    if (opcao.dataset.tamanhoDasFotos === tamanho) opcao.setAttribute('aria-current', 'page');
    else opcao.removeAttribute('aria-current');
  }
}

/** Troca o tamanho das fotos no lugar: as fotos vão ao tamanho e ao lugar novos, sem buscar a página (só a cópia maior, quando o tamanho cresce). */
function trocarTamanho(opcao: HTMLElement) {
  const regiao = document.querySelector<HTMLElement>(REGIAO);
  const tamanho = opcao.dataset.tamanhoDasFotos;
  if (!regiao || !tamanho) return;
  try {
    localStorage.setItem(GUARDA_DO_TAMANHO, tamanho);
  } catch {
    // sem armazenamento, vale só até sair da página
  }
  const em = opcao.getBoundingClientRect().top;
  const antes = calmo() ? new Map<string, Medida>() : medir(regiao);
  aplicarTamanho(tamanho);
  scrollBy({ top: opcao.getBoundingClientRect().top - em, behavior: 'instant' });
  if (!calmo()) animar(antes, regiao);
}

/**
 * No celular as opções de um controle ficam numa linha que rola para o lado. Ao abrir a página, a
 * opção marcada que ficou fora da vista é trazida para dentro da linha, sem mexer na página.
 */
function mostrarMarcadas() {
  for (const linha of document.querySelectorAll<HTMLElement>(`${REGIAO} .controle__linha`)) {
    const marcada = linha.querySelector<HTMLElement>('[aria-current]');
    if (!marcada || linha.scrollWidth <= linha.clientWidth) continue;
    const caixa = linha.getBoundingClientRect();
    const dela = marcada.getBoundingClientRect();
    if (dela.right > caixa.right) linha.scrollLeft += dela.right - caixa.right + 16;
    else if (dela.left < caixa.left) linha.scrollLeft -= caixa.left - dela.left + 16;
  }
}

/**
 * "Ver as N memórias", no fim dos filtros (resposta do Gui à P33 do QA de design de 17/11/2026):
 * fecha o painel e leva ao começo do resultado. O foco do teclado vai para a primeira memória.
 */
function verOResultado(botao: HTMLElement) {
  const regiao = botao.closest<HTMLElement>(REGIAO);
  const resultado = regiao?.querySelector<HTMLElement>('[data-resultado]');
  if (!regiao || !resultado) return;
  const painel = botao.closest<HTMLDetailsElement>('details.filtros');
  if (painel) painel.open = false;
  resultado.scrollIntoView({ block: 'start' });
  const primeira = resultado.querySelector<HTMLElement>('.entrada__titulo a, .lista__linha, .mural__foto a');
  (primeira ?? painel?.querySelector<HTMLElement>('summary'))?.focus({ preventScroll: true });
}

/**
 * "Como ver e filtrar", no celular (MEM-50, conceito B4 do Gui, 3/12; em toda lista desde a linha C, MEM-51). O cartão mora fora da região e recebe, a
 * cada troca, o conteúdo do <template data-como-ver> dela, montado com os controles (controlesHtml). Uma escolha
 * no cartão fecha o cartão e troca a região no lugar, com o mesmo movimento dos controles: a entrada do histórico
 * que o cartão somou vira a da escolha nova, e o voltar do aparelho volta à escolha de antes num toque só.
 *
 * Tudo o que o cartão oferece acontece dentro dele (Gui, 4/12). "Filtrar por pessoa, tipo ou lugar" troca o
 * conteúdo do mesmo cartão pela etapa dos filtros, com "Voltar" no alto e, embaixo, a ação que leva às memórias,
 * com a conta. Cada escolha vale na hora, como no painel "Filtrar" da fileira: a região troca atrás do cartão, e
 * cada filtro soma uma entrada no histórico, com a do cartão sempre por cima. Assim o "Fechar", o Esc, o toque fora
 * e o voltar do aparelho fecham o cartão sem desfazer nada e sem sair da página; depois, o voltar desfaz um filtro
 * por vez. A etapa não soma entrada própria: o voltar do aparelho fecha o cartão, como em todo cartão.
 */
type Etapa = 'ver' | 'filtros';

function ligarComoVer(trocarAqui: (endereco: URL) => void, daRegiao: (endereco: URL) => boolean) {
  const cartao = document.querySelector<HTMLDialogElement>('dialog[data-cartao="como-ver"]');
  const corpo = cartao?.querySelector<HTMLElement>('[data-como-ver-corpo]');
  if (!cartao || !corpo) return;
  // Com o cartão aberto, a página embaixo fica inerte, e a voz dela não chega ao leitor de tela: o cartão tem a dele
  const voz = document.createElement('p');
  voz.className = 'so-leitor';
  voz.dataset.voz = '';
  voz.setAttribute('aria-live', 'polite');
  corpo.after(voz);

  let etapa: Etapa = 'ver';
  // O que recebe o foco quando o conteúdo novo chega, depois de uma escolha na etapa dos filtros
  let focoDepois: string | null = null;
  const titulo = () => corpo.querySelector<HTMLElement>('#como-ver-filtros');
  const mostrar = () => {
    for (const parte of corpo.querySelectorAll<HTMLElement>('[data-etapa]')) parte.hidden = parte.dataset.etapa !== etapa;
  };
  const grupos = () => [...corpo.querySelectorAll<HTMLDetailsElement>('[data-etapa="filtros"] details')];

  const copiar = () => {
    // O modelo mora na região; em /capitulos, que não troca no lugar, mora na página
    const modelo = document.querySelector<HTMLTemplateElement>('template[data-como-ver]');
    if (!modelo) return;
    // Na etapa dos filtros, o cartão continua onde a pessoa estava: os grupos abertos e a rolagem
    const abertos = grupos().map((d) => d.open);
    const rolagem = cartao.scrollTop;
    corpo.replaceChildren(modelo.content.cloneNode(true));
    if (!cartao.open || !corpo.querySelector('[data-etapa="filtros"]')) etapa = 'ver';
    mostrar();
    if (!cartao.open || etapa !== 'filtros') return;
    grupos().forEach((d, i) => {
      if (abertos[i] !== undefined) d.open = abertos[i]!;
    });
    cartao.scrollTop = rolagem;
    const foco = focoDepois ? corpo.querySelector<HTMLElement>(focoDepois) : null;
    (foco ?? titulo())?.focus({ preventScroll: true });
    focoDepois = null;
    // A conta nova, a mesma do alto da lista, a troca diz pela voz deste cartão (estado.ts, dizer)
  };
  copiar();
  document.addEventListener('explorar:trocou', copiar);

  /** Troca a etapa no mesmo cartão. O foco vai ao título da etapa ou volta à linha que levou a ela. */
  const irPara = (nova: Etapa, porToque: boolean) => {
    etapa = nova;
    mostrar();
    voz.textContent = '';
    if (nova === 'filtros') {
      cartao.scrollTop = 0;
      titulo()?.focus({ preventScroll: true });
      return;
    }
    const linha = corpo.querySelector<HTMLElement>('[data-abrir-filtros]');
    linha?.scrollIntoView({ block: 'nearest' });
    linha?.focus({ preventScroll: true, focusVisible: !porToque } as FocusOptions);
  };
  // Aberto de novo, o cartão começa nas formas de ver
  cartao.addEventListener('close', () => {
    if (etapa === 'ver') return;
    etapa = 'ver';
    mostrar();
  });

  /** Uma escolha na etapa dos filtros: a entrada do cartão vira a da escolha, e uma nova, do cartão, vai por cima. */
  const filtrarAqui = (endereco: URL, foco: string | null) => {
    if (!daRegiao(endereco)) return location.assign(endereco);
    const estado = (history.state as Record<string, unknown> | null) ?? {};
    if (estado['cartao-da-navegacao'] === true) {
      history.replaceState({ explorar: true }, '', endereco);
      history.pushState({ ...estado, explorar: true }, '', endereco);
    } else history.pushState({ explorar: true }, '', endereco);
    focoDepois = foco;
    trocarAqui(endereco);
  };
  const doFormulario = (alvo: EventTarget | null) => (alvo instanceof Element ? alvo.closest<HTMLFormElement>('[data-filtros-do-cartao]') : null);
  corpo.addEventListener('change', (evento) => {
    const formulario = doFormulario(evento.target);
    const campo = evento.target;
    if (!formulario || !(campo instanceof HTMLInputElement || campo instanceof HTMLSelectElement)) return;
    // Ano escrito pela metade ainda não é filtro
    if (campo instanceof HTMLInputElement && campo.type === 'text' && campo.value && !campo.checkValidity()) return;
    const marcavel = campo instanceof HTMLInputElement && (campo.type === 'checkbox' || campo.type === 'radio');
    filtrarAqui(enderecoDoFormulario(formulario), `[data-filtros-do-cartao] [name="${CSS.escape(campo.name)}"]${marcavel ? `[value="${CSS.escape(campo.value)}"]` : ''}`);
  });
  corpo.addEventListener('submit', (evento) => {
    const formulario = doFormulario(evento.target);
    if (!formulario) return;
    evento.preventDefault();
    const campo = document.activeElement instanceof HTMLInputElement && formulario.contains(document.activeElement) ? document.activeElement : null;
    filtrarAqui(enderecoDoFormulario(formulario), campo ? `[data-filtros-do-cartao] [name="${CSS.escape(campo.name)}"]` : null);
  });

  /** "Ver as N memórias": fecha o cartão e leva ao começo do resultado, depois que o voltar do cartão terminar. */
  const verAsMemorias = () => {
    let feito = false;
    const ir = () => {
      if (feito) return;
      feito = true;
      const resultado = document.querySelector<HTMLElement>(`${REGIAO} [data-resultado]`);
      if (!resultado) return;
      resultado.scrollIntoView({ block: 'start' });
      resultado.querySelector<HTMLElement>('.entrada__titulo a, .lista__linha, .mural__foto a')?.focus({ preventScroll: true });
    };
    addEventListener('popstate', ir, { once: true });
    setTimeout(ir, 400);
    cartao.close();
  };

  // Na captura: o cartão tem o comportamento próprio para os links dele (src/lib/cliente/cartoes.ts)
  document.addEventListener(
    'click',
    (evento) => {
      if (!cartao.open || !(evento.target instanceof Element) || !cartao.contains(evento.target)) return;
      if (evento.button !== 0 || evento.metaKey || evento.ctrlKey || evento.shiftKey || evento.altKey) return;
      // detail 0 é o clique do teclado (Enter ou espaço); o toque e o mouse contam pelo menos 1
      const porToque = evento.detail > 0;
      const passo = evento.target.closest('[data-abrir-filtros], [data-voltar-ao-ver], [data-ver-resultado]');
      if (passo) {
        evento.preventDefault();
        evento.stopPropagation();
        if (passo.matches('[data-ver-resultado]')) return verAsMemorias();
        return irPara(passo.matches('[data-abrir-filtros]') ? 'filtros' : 'ver', porToque);
      }
      // "Limpar filtros", na etapa dos filtros: mais uma escolha, que fica no cartão
      const limpar = evento.target.closest<HTMLAnchorElement>('[data-etapa="filtros"] a[href]');
      if (limpar) {
        evento.preventDefault();
        evento.stopPropagation();
        const endereco = new URL(limpar.href);
        endereco.hash = '';
        return filtrarAqui(endereco, null);
      }
      const link = evento.target.closest<HTMLAnchorElement>('a[data-opcao][href]');
      if (!link) return;
      const endereco = new URL(link.href);
      endereco.searchParams.delete('tamanho');
      endereco.hash = '';
      if (!daRegiao(endereco)) return;
      evento.preventDefault();
      evento.stopPropagation();
      // A entrada do cartão (cartoes.ts, history.state com a marca dele) passa a ser a da escolha nova
      const comEntrada = (history.state as Record<string, unknown> | null)?.['cartao-da-navegacao'] === true;
      if (comEntrada) history.replaceState({ explorar: true }, '', endereco);
      cartao.close();
      if (comEntrada) trocarAqui(endereco);
      else {
        history.pushState({ explorar: true }, '', endereco);
        trocarAqui(endereco);
      }
    },
    { capture: true },
  );
}

/** O endereço que um formulário dos filtros pede: só com o que foi escolhido, porque campo vazio não vai junto. */
function enderecoDoFormulario(formulario: HTMLFormElement): URL {
  const endereco = new URL(formulario.action);
  for (const [nome, valor] of new FormData(formulario)) if (nome !== 'tamanho' && typeof valor === 'string' && valor.trim()) endereco.searchParams.append(nome, valor.trim());
  return endereco;
}

/** Liga a troca sem recarregar: os links dos controles, o formulário dos filtros e o histórico. */
export function ligarTroca() {
  // Na lista do computador, a foto de cada linha só é baixada quando o mouse ou o foco chega a ela
  ligarFotoAoPassar();
  // A região troca dentro da mesma página: o Explorar e, com as mesmas formas de ver, a página da pessoa
  const daRegiao = (endereco: URL) => endereco.origin === location.origin && endereco.pathname === location.pathname && ['linha', 'mural', 'lista', null].includes(endereco.searchParams.get('ver'));

  document.addEventListener('click', (evento) => {
    const ver = evento.target instanceof Element ? evento.target.closest<HTMLElement>(`${REGIAO} [data-ver-resultado]`) : null;
    if (ver) {
      evento.preventDefault();
      return verOResultado(ver);
    }
    const link = evento.target instanceof Element ? evento.target.closest<HTMLAnchorElement>(`${REGIAO} .controles a[href]`) : null;
    if (!link || evento.defaultPrevented || evento.button !== 0 || evento.metaKey || evento.ctrlKey || evento.shiftKey || evento.altKey) return;
    // O tamanho das fotos troca no lugar e não mexe no endereço
    if (link.dataset.tamanhoDasFotos) {
      evento.preventDefault();
      return trocarTamanho(link);
    }
    // Num seletor do sistema de uma escolha só (a ordem), a escolha fecha o seletor, e o foco volta para ele.
    // O das famílias aceita mais de uma: ele fica aberto, e o foco fica na opção tocada.
    const menu = link.closest<HTMLDetailsElement>('details[data-menu="ordem"]');
    const endereco = new URL(link.href);
    endereco.searchParams.delete('tamanho');
    // A âncora do link é de quem está sem script: aqui a rolagem já fica no lugar
    endereco.hash = '';
    if (!daRegiao(endereco)) return;
    evento.preventDefault();
    // A mesma opção, no mesmo controle: é o nome dela que não muda de uma página para a outra
    const controle = link.closest('nav')?.getAttribute('aria-labelledby') ?? '';
    const opcao = link.dataset.opcao ?? '';
    // O tocado: a opção aparece escolhida já, antes da região nova, venha ela do aparelho ou do servidor
    const marcar = () => marcarEscolha(link, endereco);
    if (menu) {
      menu.open = false;
      return trocar(endereco, { empurrar: true, foco: '.controles details[data-menu="ordem"] > summary', marcar });
    }
    trocar(endereco, { empurrar: true, foco: `.controles nav[aria-labelledby="${CSS.escape(controle)}"] a[data-opcao="${CSS.escape(opcao)}"]`, marcar });
  });

  // A página de uma opção é buscada antes do toque, para a troca ser imediata
  const quandoChega = (evento: Event) => {
    const link = evento.target instanceof Element ? evento.target.closest<HTMLAnchorElement>(`${REGIAO} .controles a[data-opcao][href]`) : null;
    if (!link || link.getAttribute('aria-current')) return;
    const endereco = new URL(link.href);
    if (daRegiao(endereco) && !montaAqui(endereco)) adiantar(endereco);
  };
  for (const tipo of ['pointerover', 'focusin', 'touchstart']) document.addEventListener(tipo, quandoChega, { passive: true });

  // Os seletores do sistema (a ordem) fecham com o Esc, que devolve o foco a eles, e com o toque fora
  document.addEventListener('keydown', (evento) => {
    if (evento.key !== 'Escape') return;
    const aberto = evento.target instanceof Element ? evento.target.closest<HTMLDetailsElement>(`${REGIAO} details[data-menu][open]`) : null;
    if (!aberto) return;
    aberto.open = false;
    aberto.querySelector<HTMLElement>('summary')?.focus();
  });
  document.addEventListener('pointerdown', (evento) => {
    for (const aberto of document.querySelectorAll<HTMLDetailsElement>(`${REGIAO} details[data-menu][open]`)) {
      if (!(evento.target instanceof Node && aberto.contains(evento.target))) aberto.open = false;
    }
  });

  // Os filtros valem na hora, a cada escolha, com o painel aberto e sem sair do lugar. O botão
  // "Mostrar memórias" é de quem está sem script: aqui ele some (classe "com-troca", no CSS).
  document.documentElement.classList.add('com-troca');
  aplicarTamanho();
  mostrarMarcadas();
  // Pelo teclado, a opção em foco que está cortada na borda da linha entra inteira na tela
  document.addEventListener('focusin', (evento) => {
    const opcao = evento.target instanceof HTMLElement && evento.target.matches(':focus-visible') ? evento.target : null;
    const linha = opcao?.closest<HTMLElement>(`${REGIAO} .controle__linha`);
    if (!opcao || !linha || linha.scrollWidth <= linha.clientWidth) return;
    const caixa = linha.getBoundingClientRect();
    const dela = opcao.getBoundingClientRect();
    if (dela.right > caixa.right) linha.scrollLeft += dela.right - caixa.right + 16;
    else if (dela.left < caixa.left) linha.scrollLeft -= caixa.left - dela.left + 16;
  });
  const doFormulario = (alvo: EventTarget | null) => (alvo instanceof Element ? alvo.closest<HTMLFormElement>(`${REGIAO} [data-filtros]`) : null);

  document.addEventListener('change', (evento) => {
    const formulario = doFormulario(evento.target);
    const campo = evento.target;
    if (!formulario || !(campo instanceof HTMLInputElement || campo instanceof HTMLSelectElement)) return;
    // Ano escrito pela metade ainda não é filtro
    if (campo instanceof HTMLInputElement && campo.type === 'text' && campo.value && !campo.checkValidity()) return;
    const endereco = enderecoDoFormulario(formulario);
    if (!daRegiao(endereco)) return;
    const marcavel = campo instanceof HTMLInputElement && (campo.type === 'checkbox' || campo.type === 'radio');
    trocar(endereco, { empurrar: true, foco: `[data-filtros] [name="${CSS.escape(campo.name)}"]${marcavel ? `[value="${CSS.escape(campo.value)}"]` : ''}` });
  });

  document.addEventListener('submit', (evento) => {
    const formulario = doFormulario(evento.target);
    if (!formulario || evento.target !== formulario) return;
    const endereco = enderecoDoFormulario(formulario);
    evento.preventDefault();
    if (!daRegiao(endereco)) return location.assign(endereco);
    const campo = document.activeElement instanceof HTMLInputElement && formulario.contains(document.activeElement) ? document.activeElement : null;
    trocar(endereco, { empurrar: true, foco: campo ? `[data-filtros] [name="${CSS.escape(campo.name)}"]` : '.filtros > summary' });
  });

  ligarComoVer((endereco) => trocar(endereco, { empurrar: false, foco: '.como-ver' }), daRegiao);

  // O voltar e o avançar do aparelho desfazem e refazem a troca, com o mesmo movimento
  let ondeEstava = location.pathname + location.search;
  document.addEventListener('explorar:trocou', () => {
    ondeEstava = location.pathname + location.search;
  });
  // As fotos que a lista leve desenha enquanto a pessoa rola chegam sem o script do tamanho:
  // elas recebem aqui o tamanho guardado no aparelho e a largura dele (Gui, 17/11)
  document.addEventListener('explorar:cresceu', () => aplicarTamanho());
  addEventListener('popstate', () => {
    const endereco = new URL(location.href);
    // Só a âncora mudou (um link para outra parte da mesma página): não há o que trocar
    if (endereco.pathname + endereco.search === ondeEstava) return;
    ondeEstava = endereco.pathname + endereco.search;
    if (document.querySelector(REGIAO) && daRegiao(endereco)) trocar(endereco, { empurrar: false });
    else location.reload();
  });
  // Ao sair para outra página, a rolagem volta a ser do navegador: o voltar de lá cai no mesmo lugar
  addEventListener('pagehide', () => {
    history.scrollRestoration = 'auto';
  });
}
