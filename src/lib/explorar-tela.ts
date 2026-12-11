// A tela do Explorar a partir da lista leve (sessão D2, 03/12/2026): a região que troca (`[data-explorar]`)
// na linha do tempo, no mural e na lista, com a capa, os controles e o resultado, montada do pacote
// (src/lib/explorar-pacote.ts) e do endereço. O servidor usa esta montagem em src/pages/explorar.astro, e o
// celular, em src/lib/cliente/explorar-leve.ts, a cada toque num controle: a conta é uma só, e a tela que o
// toque desenha é a que o servidor mandaria para o mesmo endereço.
//
// O resultado vem em partes: a primeira sai com `primeira` memórias (inteiras por ano), e `seguir` desenha as
// seguintes enquanto a pessoa rola. Sem `primeira`, tudo de uma vez (a página sem script).
import { buscaEntreAspas, type Motivo } from './busca';
import {
  SEM_FILTRO,
  contaDoExplorar,
  enderecoDoExplorar,
  explorar,
  filtrosLigados,
  lerFiltros,
  lerForma,
  lerFotosDoMural,
  lerTamanho,
  mostraRascunho,
  soFiltrosConhecidos,
  temFiltro,
  terminaNoComecoDoAcervo,
  type Filtros,
  type Forma,
} from './explorar';
import { contextoDoPacote, type BuscaDoPacote, type PacoteDoExplorar } from './explorar-pacote';
import {
  anosDaLinhaHtml,
  at,
  assinaturaHtml,
  blocosDaListaHtml,
  controlesHtml,
  fechoDaLinhaHtml,
  itensDoMuralHtml,
  linhaHtml,
  listaHtml,
  muralHtml,
  semResultadoHtml,
  simboloHtml,
  vazioDoExplorarHtml,
  type MemoriaDaTela,
  type PropsDaLinha,
  type PropsDaLista,
  type PropsDoMural,
} from './explorar-html';
import type { Tipo } from './tipos';
import { assinaturaDaTela } from './visual';

/**
 * Quantas memórias a primeira parte leva, no mínimo (o ano não se corta): o que enche algumas telas do celular e a
 * tela da TV. O resto vem enquanto a pessoa rola, de `PARTE` em `PARTE`.
 */
export const PRIMEIRA_PARTE = 30;
export const PARTE = 40;

/** O cookie que diz ao servidor que o celular desenha o resto (posto por src/lib/cliente/explorar-leve.ts). */
export const COOKIE_DA_LISTA_LEVE = 'explorar-leve';

/**
 * Se o servidor desenha só a primeira parte da região: com o script ligado (o cookie), fora da troca que busca a
 * página (src/lib/cliente/explorar-troca.ts) e fora do mural com todas as fotos. O celular não monta esse mural a
 * partir da lista leve, que leva só três fotos de cada memória, então ele vem inteiro do servidor, ao abrir ou
 * recarregar, igual à troca (revisão MEM-47, "Fora da lista").
 */
export function regiaoEmPartes({ cookie, troca, todasAsFotos }: { cookie: string | undefined; troca: boolean; todasAsFotos: boolean }): boolean {
  return cookie === '1' && !troca && !todasAsFotos;
}

/** As formas de ver que a lista leve desenha; o modo TV e o "ao acaso" têm o palco deles. */
export const FORMAS_DA_LISTA_LEVE = ['linha', 'mural', 'lista'] as const;

export interface EntradaDaTela {
  pacote: PacoteDoExplorar;
  /** os tipos de momento do site, como o pedido os conhece */
  tipos: readonly Tipo[];
  parametros: URLSearchParams;
  /** o que a busca do endereço achou, quando há busca */
  busca?: BuscaDoPacote;
  /**
   * quantas memórias, no mínimo, a primeira parte desenha; sem isto, todas. Pode depender da tela montada (os ids e
   * os anos, na ordem dela): o toque no celular desenha até a memória que estava no alto, e um pouco mais.
   */
  primeira?: number | ((ids: readonly string[], anos: readonly number[]) => number);
  /** o servidor mandou as fotos todas de cada memória: vale o mural com todas as fotos */
  todasAsFotos?: boolean;
}

export interface TelaDoExplorar {
  forma: Forma;
  filtros: Filtros;
  /** a região inteira, `<div data-explorar>` incluído */
  html: string;
  /** o título da página (sem o nome do site) */
  titulo: string;
  /** a cor da tela e a assinatura do rodapé */
  familia: string;
  sobrenomes: string;
  /** quantas memórias o resultado tem, e quantas já foram desenhadas */
  total: number;
  desenhadas: number;
  fim: boolean;
  /** os ids na ordem da tela: para achar até onde desenhar quando um endereço aponta para uma memória */
  ids: string[];
  /** os anos (as décadas) de cada memória, na ordem da tela */
  anos: number[];
  /** as memórias publicadas que passam nos filtros, para "Me mostre uma memória" */
  publicadas: string[];
  /**
   * desenha a parte seguinte, com pelo menos `quantas` memórias; o fecho da linha vem com a última. `onde`: os
   * blocos inteiros entram no fim do trilho, do mural ou da lista (`anos`), ou, fora da ordem do tempo, os itens
   * entram no fim do bloco corrido (`itens`)
   */
  seguir(quantas?: number): { html: string; desenhadas: number; fim: boolean; onde: 'anos' | 'itens' };
}

/**
 * Monta a tela do endereço, ou nada quando o endereço não é da lista leve: outra forma de ver, o mural com
 * todas as fotos (a lista leve leva só as três primeiras de cada memória) ou uma busca que o pacote não
 * respondeu. Nesses casos, o celular pede a página ao servidor, como antes.
 */
export function montarTelaDoExplorar({ pacote, tipos, parametros, busca, primeira, todasAsFotos = false }: EntradaDaTela): TelaDoExplorar | null {
  const forma = lerForma(parametros);
  if (!(FORMAS_DA_LISTA_LEVE as readonly string[]).includes(forma)) return null;
  const tamanho = lerTamanho(parametros);
  const fotosDoMural = lerFotosDoMural(parametros);
  if (forma === 'mural' && fotosDoMural === 'todas' && !todasAsFotos) return null;
  const { nucleos, capitulos, temas } = pacote;
  const integrantes = pacote.pessoas;
  const paraFiltrar = integrantes.filter(i => !i.id.startsWith(':discreto:'));
  // Família, tipo, pessoa, capítulo e tema que não existem ou que a pessoa não vê são ignorados
  const filtros = soFiltrosConhecidos(lerFiltros(parametros), {
    tipos: new Set(tipos.map((t) => t.id)),
    pessoas: new Set(paraFiltrar.map((i) => i.id)),
    familias: new Set(nucleos.map((n) => n.id)),
    capitulos: new Set(capitulos.map((c) => c.id)),
    temas: new Set(temas.map((t) => t.id)),
    // A busca (`q`, docs/regras/explorar.md, "A busca"), destino de "Ver no Explorar"
    busca: true,
  });
  if (filtros.busca && busca?.q !== filtros.busca) return null;
  const achados = filtros.busca ? busca : undefined;
  const contexto = contextoDoPacote(pacote, achados);
  const motivos = achados ? new Map<string, Motivo[]>(achados.achados.map((a) => [a.id, a.motivos])) : undefined;
  const todas = pacote.memorias;
  const resultado = explorar(todas, filtros, contexto);
  const nomeDe = (id: string) => integrantes.find((i) => i.id === id)?.apelido ?? integrantes.find((i) => i.id === id)?.nome;

  // O mural é do que já foi publicado: o rascunho só aparece na linha do tempo e na lista de quem escreveu
  const publicadas = resultado.memorias.filter((m) => m.situacao !== 'rascunho');
  const memorias = mostraRascunho(forma) ? resultado.memorias : publicadas;
  const limpar = temFiltro(filtros) ? enderecoDoExplorar({ ...SEM_FILTRO, ordem: filtros.ordem }, forma) : undefined;

  // As opções dos filtros: só o que existe no que a pessoa vê
  const tiposPresentes = tipos.filter((t) => todas.some((m) => m.tipo === t.id)).map((t) => ({ id: t.id, nome: t.rotulo }));
  const presentes = new Set(todas.flatMap((m) => m.integrantes));
  const pessoas = paraFiltrar
    .filter((i) => presentes.has(i.id))
    .map((i) => ({ id: i.id, nome: i.apelido ?? i.nome, parentesco: i.parentesco }))
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  const ligados = filtrosLigados(filtros, {
    tipo: (id) => tipos.find((t) => t.id === id)?.rotulo,
    pessoa: nomeDe,
    capitulo: (id) => capitulos.find((c) => c.id === id)?.titulo,
    tema: (id) => temas.find((t) => t.id === id)?.nome,
  });

  const { sobrenomes, familia } = assinaturaDaTela(filtros.familias, nucleos);
  const umaFamilia = filtros.familias.length === 1 ? nucleos.find((n) => n.id === filtros.familias[0]) : undefined;
  const conta = contaDoExplorar(memorias.map((m) => m.ano));
  const titulo = filtros.busca ? `${buscaEntreAspas(filtros.busca)} · Explorar` : (umaFamilia?.nome ?? 'Explorar');

  // Quando a busca não acha nada: a frase, a dica e as saídas
  const outrosFiltros = temFiltro({ ...filtros, busca: '' });
  const semResultado = filtros.busca
    ? semResultadoHtml({
        busca: filtros.busca,
        semBusca: enderecoDoExplorar({ ...filtros, busca: '' }, forma),
        semOsOutros: outrosFiltros ? enderecoDoExplorar({ ...SEM_FILTRO, busca: filtros.busca, ordem: filtros.ordem }, forma) : undefined,
        acaso: enderecoDoExplorar(SEM_FILTRO, 'acaso'),
      })
    : undefined;
  const vazio = `<div class="miolo">${semResultado ?? vazioDoExplorarHtml(limpar)}</div>`;

  const controles = controlesHtml({
    filtros,
    forma,
    nucleos,
    tipos: tiposPresentes,
    pessoas,
    capitulos: capitulos.map((c) => ({ id: c.id, nome: c.titulo })),
    temas,
    quantas: memorias.length,
    ligados,
    ...(forma === 'mural' ? { tamanho, fotos: fotosDoMural } : {}),
  });
  // O alto é só "Memórias" e a conta, colada (MEM-50, B4 no celular; linha C, MEM-51, no computador): a assinatura
  // continua como o título da página para o leitor de tela. "Me mostre uma memória" fica na linha do título, à
  // direita, no computador e sem script; no celular com o script, ela mora no cartão "Como ver e filtrar"
  const capa = `<header class="linha__capa linha__capa--explorar miolo"><p class="linha__nome" aria-hidden="true">Memórias</p>${assinaturaHtml(sobrenomes, true)}<p class="linha__conta">${conta}</p><a class="acao acao--quieta linha__acaso"${at('href', enderecoDoExplorar(filtros, 'acaso'))}>${simboloHtml('ao-acaso')}<span>Me mostre uma memória</span></a>${controles}</header>`;
  const ids = memorias.map((m) => m.id);
  const anos = memorias.map((m) => m.ano);
  const parte = { ate: typeof primeira === 'function' ? primeira(ids, anos) : primeira };
  let desenhadas = 0;
  let blocos = 0;
  let fim = true;
  let html: string;
  let seguir: TelaDoExplorar['seguir'];
  // Fora da ordem do tempo, a linha e a lista são um bloco corrido: as partes seguintes entram no fim dele
  const corrida = forma !== 'mural' && filtros.ordem !== 'recentes' && filtros.ordem !== 'antigas';
  const onde: 'anos' | 'itens' = corrida ? 'itens' : 'anos';

  if (forma === 'linha') {
    const props: PropsDaLinha = {
      memorias,
      capitulos,
      pessoas: integrantes,
      nucleos,
      tipos,
      ordem: filtros.ordem,
      trilhos: resultado.trilhos,
      limpar,
      fecho: memorias.length > 0 ? { comecoDoAcervo: terminaNoComecoDoAcervo(memorias, todas, filtros.ordem) } : undefined,
      motivos,
      daLinha: (m, c) => (m as MemoriaDaTela & { capitulosDaLinha?: string[] }).capitulosDaLinha?.includes(c.id) ?? false,
      capa,
      vazio: semResultado && `<div>${semResultado}</div>`,
    };
    const linha = linhaHtml(props, parte);
    ({ desenhadas, fim } = { desenhadas: linha.memorias, fim: linha.fim });
    blocos = linha.blocos;
    html = linha.html;
    seguir = (quantas = PARTE) => {
      if (fim) return { html: '', desenhadas, fim, onde };
      const mais = anosDaLinhaHtml(props, { ate: quantas }, corrida ? desenhadas : blocos);
      blocos += mais.blocos;
      desenhadas += mais.memorias;
      fim = mais.fim;
      return { html: mais.html + (fim && props.fecho ? fechoDaLinhaHtml(props.fecho) : ''), desenhadas, fim, onde };
    };
  } else if (forma === 'mural') {
    const props: PropsDoMural = { memorias, ordem: filtros.ordem, tamanho, fotos: fotosDoMural };
    const mural = memorias.length > 0 ? muralHtml(props, parte) : undefined;
    desenhadas = mural?.memorias ?? 0;
    fim = mural?.fim ?? true;
    html = `<div class="linha linha--mural">${capa}${mural ? mural.html : vazio}</div>`;
    seguir = (quantas = PARTE) => {
      if (fim) return { html: '', desenhadas, fim, onde: 'anos' };
      const mais = itensDoMuralHtml(props, { ate: quantas }, desenhadas);
      desenhadas += mais.memorias;
      fim = mais.fim;
      return { html: mais.html, desenhadas, fim, onde: 'anos' };
    };
  } else {
    const props: PropsDaLista = {
      memorias,
      capitulos,
      pessoas: integrantes,
      tipos,
      ordem: filtros.ordem,
      comAudio: (m) => contexto.comAudio.has(m.id),
      motivos,
      daLinha: (m, c) => (m as MemoriaDaTela & { capitulosDaLinha?: string[] }).capitulosDaLinha?.includes(c.id) ?? false,
    };
    const lista = memorias.length > 0 ? listaHtml(props, parte) : undefined;
    desenhadas = lista?.memorias ?? 0;
    blocos = lista?.blocos ?? 0;
    fim = lista?.fim ?? true;
    html = `<div class="linha linha--lista">${capa}${lista ? lista.html : vazio}</div>`;
    seguir = (quantas = PARTE) => {
      if (fim) return { html: '', desenhadas, fim, onde };
      const mais = blocosDaListaHtml(props, { ate: quantas }, corrida ? desenhadas : blocos);
      blocos += mais.blocos;
      desenhadas += mais.memorias;
      fim = mais.fim;
      return { html: mais.html, desenhadas, fim, onde };
    };
  }

  return {
    forma,
    filtros,
    html: `<div data-explorar${fim ? '' : ' data-em-partes'}>${html}</div>`,
    titulo,
    familia,
    sobrenomes,
    total: memorias.length,
    get desenhadas() {
      return desenhadas;
    },
    get fim() {
      return fim;
    },
    ids,
    anos,
    publicadas: publicadas.map((m) => m.id),
    seguir,
  };
}
