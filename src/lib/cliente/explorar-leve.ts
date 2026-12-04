// O Explorar no celular a partir da lista leve (sessão D2, 03/12/2026; docs/regras/explorar.md, "A lista
// leve"). A página traz, num <script type="application/json" data-lista-leve>, as memórias que a pessoa vê
// (por paraOLeitor, no servidor), os nomes que a tela usa, os tipos de momento e, com busca, o que ela achou.
// Com isso, aqui:
// - cada toque num controle (filtro, ordem, forma de ver, família) monta a região nova no próprio aparelho,
//   com a mesma montagem do servidor (src/lib/explorar-tela.ts), e a troca (explorar-troca.ts) a põe no
//   lugar com o movimento de sempre, sem pedir a página;
// - a linha do tempo, o mural e a lista chegam em partes: o servidor manda a primeira, e as seguintes são
//   desenhadas aqui, enquanto a pessoa rola, quando um endereço aponta para uma memória ou uma década que ainda
//   não foi desenhada e quando o voltar do aparelho traz a pessoa de volta a um ponto mais embaixo;
// - "Me mostre uma memória" e "Me mostre outra" sorteiam aqui, entre as memórias que a pessoa vê.
// Tudo continua no endereço, e o voltar e o avançar do aparelho refazem a troca. Sem script, cada escolha é um
// link ou um formulário comum, e o servidor desenha a página inteira.
import { anoMaisProximo, enderecoDoExplorar, sortear } from '../explorar';
import type { BuscaDoPacote, PacoteDoExplorar } from '../explorar-pacote';
import { assinaturaHtml } from '../explorar-html';
import { COOKIE_DA_LISTA_LEVE, FORMAS_DA_LISTA_LEVE, PRIMEIRA_PARTE, montarTelaDoExplorar, type TelaDoExplorar } from '../explorar-tela';
import type { Tipo } from '../tipos';
import { lerEscolhasDe } from '../visual';
import { acharAncora, montarNoAparelho } from './explorar-troca';

const REGIAO = '[data-explorar]';
/** Quanto antes do fim a parte seguinte começa a ser desenhada: uma tela e meia */
const ANTES_DO_FIM = '0px 0px 150% 0px';

interface DoServidor {
  pacote: PacoteDoExplorar;
  tipos: Tipo[];
  busca?: BuscaDoPacote;
}

let dados: DoServidor | null = null;
/** A tela que está na página: dela saem as partes seguintes */
let atual: TelaDoExplorar | null = null;
let olho: IntersectionObserver | null = null;
/** A última troca foi montada aqui (e não buscada no servidor) */
let montadaAqui = false;

const ehDoExplorar = (endereco: URL) => endereco.origin === location.origin && endereco.pathname === '/explorar';

/** A tela de um endereço, montada da lista leve, ou nada quando ele não é dela. */
function telaDe(endereco: URL, primeira = PRIMEIRA_PARTE): TelaDoExplorar | null {
  if (!dados || !ehDoExplorar(endereco)) return null;
  return montarTelaDoExplorar({ pacote: dados.pacote, tipos: dados.tipos, parametros: endereco.searchParams, busca: dados.busca, primeira });
}

/** Quantas memórias a região tem desenhadas agora. */
const desenhadasNa = (regiao: ParentNode | null) => regiao?.querySelectorAll('[data-chave^="m:"]').length ?? 0;

/**
 * Onde a parte seguinte entra: depois do último ano (linha e lista) ou da última foto (mural); fora da ordem do
 * tempo, no fim do bloco corrido da linha ou da lista.
 */
function ondeEntra(regiao: HTMLElement, onde: 'anos' | 'itens'): HTMLElement | null {
  if (onde === 'itens') return [...regiao.querySelectorAll<HTMLElement>('[data-linha-do-tempo] > .linha__trilho .ano__itens, [data-lista] .lista__linhas')].at(-1) ?? null;
  return regiao.querySelector<HTMLElement>('[data-linha-do-tempo] > .linha__trilho') ?? regiao.querySelector<HTMLElement>('[data-mural]') ?? regiao.querySelector<HTMLElement>('[data-lista]');
}

/** Desenha a parte seguinte, ou até `ate` memórias desenhadas. Devolve se ainda falta. */
function desenharMais(ate?: number): boolean {
  const regiao = document.querySelector<HTMLElement>(REGIAO);
  if (!regiao || !atual || atual.fim) return false;
  do {
    const quantas = ate === undefined ? undefined : Math.max(1, ate - atual.desenhadas);
    const parte = atual.seguir(quantas);
    if (!parte.html) break;
    const pai = ondeEntra(regiao, parte.onde);
    if (!pai) break;
    const molde = document.createElement('template');
    molde.innerHTML = parte.html;
    // O fecho da linha fica depois do trilho, como no desenho inteiro
    const fecho = molde.content.querySelector('.linha__fecho');
    fecho?.remove();
    pai.append(molde.content);
    if (fecho) regiao.querySelector('[data-linha-do-tempo] > .linha__trilho')?.after(fecho);
  } while (ate !== undefined && !atual.fim && atual.desenhadas < ate);
  if (atual.fim) regiao.removeAttribute('data-em-partes');
  document.dispatchEvent(new CustomEvent('explorar:cresceu'));
  vigiarOFim();
  return !atual.fim;
}

/** Olha a última memória desenhada: quando ela chega perto da tela, vem a parte seguinte. */
function vigiarOFim() {
  olho?.disconnect();
  if (!atual || atual.fim || !('IntersectionObserver' in window)) return;
  const regiao = document.querySelector<HTMLElement>(REGIAO);
  const ultima = [...(regiao?.querySelectorAll<HTMLElement>('[data-chave^="m:"]') ?? [])].at(-1);
  if (!ultima) return;
  olho = new IntersectionObserver(
    (vistas) => {
      if (vistas.some((v) => v.isIntersecting)) desenharMais();
    },
    { rootMargin: ANTES_DO_FIM },
  );
  olho.observe(ultima);
}

/** Desenha até o elemento do id existir (a âncora de uma memória ou de uma década). */
function desenharAte(id: string): HTMLElement | null {
  let alvo = document.getElementById(id);
  if (alvo || !atual) return alvo;
  // A memória pedida: desenha até ela, de uma vez
  const memoria = id.startsWith('memoria-') ? atual.ids.indexOf(id.slice('memoria-'.length)) : -1;
  if (memoria >= 0) desenharMais(memoria + 1);
  // A década: desenha até o primeiro ano dela
  const decada = /^decada-(\d+)$/.exec(id);
  if (decada) {
    const primeira = atual.anos.findIndex((ano) => Math.floor(ano / 10) * 10 === Number(decada[1]));
    if (primeira >= 0) desenharMais(primeira + 1);
  }
  alvo = document.getElementById(id);
  while (!alvo && atual && !atual.fim) {
    desenharMais();
    alvo = document.getElementById(id);
  }
  return alvo;
}

/**
 * Quantas memórias o toque desenha, no mínimo, em cada forma de ver: o que enche a tela do celular e mais um
 * pedaço. O resto vem com a vigia, como na rolagem. Desenhar menos é o que deixa o toque abaixo de 100 ms.
 */
const NO_TOQUE: Record<string, number> = { linha: 8, lista: 16, mural: 24 };

/**
 * Até onde o toque desenha: no voltar e no avançar, até a memória que estava no alto da tela (a rolagem fica presa a
 * ela), ou a do ano mais perto; e mais o que enche a tela e uma tela e meia abaixo (até onde a vigia da parte seguinte
 * olha). Na mesma forma de ver, conta quantas memórias cabem nesse trecho agora: na TV cabem mais.
 */
function ateOndeNoToque(regiaoAgora: HTMLElement | null, endereco: URL, ancorar: boolean) {
  const forma = endereco.searchParams.get('ver') ?? 'linha';
  const formaAgora = new URL(location.href).searchParams.get('ver') ?? 'linha';
  let naVista = 0;
  if (regiaoAgora && forma === formaAgora) {
    const ate = innerHeight * 2.5;
    for (const m of regiaoAgora.querySelectorAll<HTMLElement>('[data-chave^="m:"]')) {
      const caixa = m.getBoundingClientRect();
      if (caixa.height > 0 && caixa.bottom > 0 && caixa.top < ate) naVista++;
    }
  }
  const minimo = Math.max(NO_TOQUE[forma] ?? PRIMEIRA_PARTE, naVista);
  const ancora = regiaoAgora && ancorar ? acharAncora(regiaoAgora) : null;
  return (ids: readonly string[], anos: readonly number[]) => {
    if (!ancora) return minimo;
    let onde = ids.indexOf(ancora.chave.slice('m:'.length));
    if (onde < 0) {
      const ano = anoMaisProximo([...anos], ancora.ano);
      onde = ano === undefined ? 0 : anos.indexOf(ano);
    }
    return Math.max(0, onde) + minimo;
  };
}

/** O que a troca recebe: a região montada, com o título, a cor e a assinatura do rodapé. */
function montarRegiao(endereco: URL, ancorar: boolean) {
  const regiaoAgora = document.querySelector<HTMLElement>(REGIAO);
  if (!dados || !ehDoExplorar(endereco)) return null;
  const tela = montarTelaDoExplorar({ pacote: dados.pacote, tipos: dados.tipos, parametros: endereco.searchParams, busca: dados.busca, primeira: ateOndeNoToque(regiaoAgora, endereco, ancorar) });
  if (!tela) return null;
  const molde = document.createElement('template');
  molde.innerHTML = tela.html;
  const regiao = molde.content.querySelector<HTMLElement>(REGIAO);
  if (!regiao) return null;
  atual = tela;
  montadaAqui = true;
  return { regiao, titulo: `${tela.titulo} | Memórias Bayara e Bracarense`, familia: tela.familia, rodape: assinaturaHtml(tela.sobrenomes) };
}

/** "Me mostre uma memória", na linha do título e no cartão "Como ver e filtrar": o sorteio é aqui, entre as publicadas que passam nos filtros. */
function sortearDaTela(evento: MouseEvent) {
  const link = evento.target instanceof Element ? evento.target.closest<HTMLAnchorElement>(`${REGIAO} .linha__acaso[href], dialog[data-cartao="como-ver"] a.como-ver__linha[href]`) : null;
  if (!link || evento.defaultPrevented || evento.button !== 0 || evento.metaKey || evento.ctrlKey || evento.shiftKey || evento.altKey) return;
  const destino = new URL(link.href);
  if (destino.searchParams.get('ver') !== 'acaso' || !atual) return;
  const escolhida = sortear(atual.publicadas.map((id) => ({ id })));
  if (!escolhida) return;
  evento.preventDefault();
  location.assign(enderecoDoExplorar(atual.filtros, 'acaso', { m: escolhida.id }));
}

/**
 * "Me mostre outra", no palco do "ao acaso": a próxima já vem sorteada no link, entre as candidatas que a página
 * trouxe. Sem script, o link pede o sorteio ao servidor (`outra`).
 */
function sortearAProxima() {
  const candidatas = document.querySelector('script[data-candidatas-do-acaso]');
  const link = document.querySelector<HTMLAnchorElement>('[data-palco-depois]');
  if (!candidatas || !link) return;
  try {
    const ids = JSON.parse(candidatas.textContent || '[]') as string[];
    const agora = new URL(location.href).searchParams.get('m');
    const escolhida = sortear(ids.map((id) => ({ id })), agora);
    if (!escolhida) return;
    const endereco = new URL(link.href);
    endereco.searchParams.delete('outra');
    endereco.searchParams.set('m', escolhida.id);
    link.href = endereco.href;
  } catch {
    // o link continua pedindo o sorteio ao servidor
  }
}

/** Lê a lista leve da página e liga tudo. Sem ela (o modo TV, outra página), só o sorteio do palco. */
export function ligarListaLeve() {
  sortearAProxima();
  const texto = document.querySelector('script[data-lista-leve]')?.textContent;
  if (!texto) return;
  try {
    dados = JSON.parse(texto) as DoServidor;
  } catch {
    return;
  }
  // O rabisco e a cor de cada tipo de momento, como escolhidos em /admin/tipos
  const tipos = dados.tipos;
  lerEscolhasDe(() => tipos);
  // O servidor passa a mandar só a primeira parte: o resto é desenhado aqui
  try {
    document.cookie = `${COOKIE_DA_LISTA_LEVE}=1; path=/; max-age=31536000; SameSite=Lax`;
  } catch {
    // sem cookie, o servidor manda a página inteira, como sempre
  }
  montarNoAparelho(montarRegiao, (endereco) => ehDoExplorar(endereco) && (FORMAS_DA_LISTA_LEVE as readonly string[]).includes(endereco.searchParams.get('ver') ?? 'linha') && !(endereco.searchParams.get('ver') === 'mural' && endereco.searchParams.get('fotos') === 'todas'));

  // A tela que veio do servidor: a mesma montagem, para seguir dela
  const regiao = document.querySelector<HTMLElement>(REGIAO);
  if (regiao?.hasAttribute('data-em-partes')) {
    atual = telaDe(new URL(location.href));
    // De volta a esta página pelo voltar do aparelho: o que estava desenhado volta antes da rolagem
    const antes = Number((history.state as { desenhadas?: number } | null)?.desenhadas ?? 0);
    if (atual && antes > atual.desenhadas) desenharMais(antes);
    // Um endereço que aponta para uma memória ou uma década mais embaixo
    if (location.hash.length > 1) desenharAte(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView();
    vigiarOFim();
  }

  // A troca montou outra região: a vigia passa para ela
  document.addEventListener('explorar:trocou', (evento) => {
    // A região buscada no servidor (o mural com todas as fotos, uma busca nova) vem inteira, e não é da
    // lista leve. A página buscada traz a lista leve com o que a busca nova achou: os toques seguintes com a
    // mesma busca voltam a ser montados aqui.
    if (!montadaAqui) {
      atual = null;
      const pagina = (evento as CustomEvent<{ pagina?: Document | null }>).detail?.pagina;
      const nova = pagina?.querySelector('script[data-lista-leve]')?.textContent;
      if (nova) {
        try {
          dados = JSON.parse(nova) as DoServidor;
        } catch {
          // fica a lista que já estava
        }
      }
    }
    montadaAqui = false;
    vigiarOFim();
  });
  // Os links para uma parte da página (a faixa de décadas, "Voltar ao começo") desenham até ela antes do salto
  document.addEventListener(
    'click',
    (evento) => {
      const link = evento.target instanceof Element ? evento.target.closest<HTMLAnchorElement>('a[href^="#"]') : null;
      const id = link ? decodeURIComponent(link.getAttribute('href')!.slice(1)) : '';
      if (id && !document.getElementById(id)) desenharAte(id);
    },
    true,
  );
  addEventListener('hashchange', () => {
    if (location.hash.length > 1 && !document.getElementById(decodeURIComponent(location.hash.slice(1)))) desenharAte(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView();
  });
  document.addEventListener('click', sortearDaTela);
  // Ao sair, quantas memórias estavam desenhadas fica no histórico, para o voltar trazer de volta o mesmo ponto
  addEventListener('pagehide', () => {
    try {
      history.replaceState({ ...(history.state ?? {}), desenhadas: desenhadasNa(document.querySelector(REGIAO)) }, '');
    } catch {
      // sem histórico, o voltar desenha a primeira parte e o resto vem rolando
    }
  });
}
