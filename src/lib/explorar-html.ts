// O desenho do Explorar em texto (sessão D2, 03/12/2026): a linha do tempo, o mural, a lista, os controles e
// as peças deles (a foto revelada, os trilhos, o ícone do tipo), como funções puras que devolvem o HTML.
//
// O mesmo código desenha no servidor e no celular. No servidor, os componentes de src/components/explorar e
// src/components/visual passam por aqui (set:html), na página do Explorar e nas da pessoa, do capítulo e do
// tema; no celular, src/lib/cliente/explorar-leve.ts desenha a tela nova a partir da lista leve, sem pedir a
// página. Assim a tela que o toque monta é a mesma que o servidor mandaria: um desenho só, sem cópia.
//
// O que cada peça desenha e por quê está nos comentários dos componentes de antes, guardados aqui junto de
// cada função.
import { agruparPorAno } from './datas';
import { textoDoMotivo, buscaEntreAspas, type Motivo } from './busca';
import { ehEpoca, memoriaDoCapitulo } from './capitulos';
import { capitulosNosTrilhos, chaoDaEpoca, montarTrilhos, trilhosNaEpoca, trilhosNaMarca, type CapituloDaLinha, type MemoriaDaLinha } from './linha-capitulos';
import {
  FORMAS_NO_LUGAR,
  FOTOS_DO_MURAL,
  FOTOS_DO_MURAL_PADRAO,
  NOMES_DAS_FORMAS,
  NOMES_DAS_FOTOS_DO_MURAL,
  NOMES_DAS_ORDENS,
  NOMES_DOS_TAMANHOS,
  ORDENS,
  ORDEM_PADRAO,
  SEM_FILTRO,
  TAMANHOS,
  TAMANHO_PADRAO,
  acaoDeVerOResultado,
  alternarFamilia,
  ancoraDaMemoria,
  dataNaLista,
  enderecoDoExplorar,
  fotosDoMuralNoEndereco,
  itensDoMural,
  nomeCurto,
  quemNaLista,
  tamanhoNoEndereco,
  temFiltro,
  type Filtros,
  type Forma,
  type FotosDoMural,
  type Ordem,
  type Tamanho,
} from './explorar';
import { tipoDaMemoria, type Tipo } from './tipos';
import {
  SOBRENOMES_DE_REFERENCIA,
  carimboDaData,
  corDoNucleo,
  diaMesCurto,
  encolheDaAssinatura,
  estiloDoCapitulo,
  estiloDoTipo,
  formaDoId,
  giroDoId,
  iconeDoTipo,
  legendaLugarAno,
  listaCurta,
  nomeDaDecada,
  porExtensoDaAssinatura,
} from './visual';
import { enderecoDaFoto, fontesDaFoto, type Copias, type Fontes } from './copias-das-fotos';
import { rabisco } from '../visual/rabiscos';
import { simbolo, type IdDoSimbolo } from '../visual/simbolos';

// --- O texto do HTML ------------------------------------------------------------------------------------

const entidadesHtml: Readonly<Record<string, string>> = { '&': '&amp;', '"': '&quot;', '<': '&lt;', '>': '&gt;' };
const entidadeHtml = (caractere: string) => entidadesHtml[caractere];

/** O texto como conteúdo de um elemento. */
export const texto = (valor: unknown): string => String(valor ?? '').replace(/[&<>]/g, entidadeHtml);

/** Um atributo: sem valor (undefined, null, false), não sai; com true, sai sem valor; senão, entre aspas. */
export function at(nome: string, valor: unknown): string {
  if (valor === undefined || valor === null || valor === false) return '';
  if (valor === true) return ` ${nome}`;
  return ` ${nome}="${String(valor).replace(/[&"<>]/g, entidadeHtml)}"`;
}

const juntos = (partes: (string | false | null | undefined)[]) => partes.filter(Boolean).join('');

// --- As peças do sistema --------------------------------------------------------------------------------

/**
 * Os ícones dos tipos de momento: rabiscos de traço redondo, como desenhados a caneta no verso da foto
 * (src/visual/rabiscos.ts). O tipo mostra o rabisco que os administradores escolheram em /admin/tipos ou, sem
 * escolha, o de sempre; tipo sem nenhum ganha o brilho. O ícone é enfeite: o nome do tipo está sempre escrito
 * ao lado.
 */
export function iconeHtml(tipo = '', nomeDoRabisco?: string): string {
  const { desenho } = rabisco(nomeDoRabisco ?? iconeDoTipo(tipo));
  return `<svg class="icone" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${desenho}</svg>`;
}

/** Uma foto como as telas recebem: a chave, a legenda e, quando já existem, as cópias. */
export interface FotoDaTela {
  chave: string;
  legenda: string | null;
  copias?: Copias | null;
}

export interface PropsDaPolaroid {
  /** id da memória: decide a inclinação */
  id: string;
  fotos: readonly FotoDaTela[];
  legenda: string;
  /** o título da memória, numa linha acima de lugar e ano (as fotos da carta, crítica C2) */
  titulo?: string;
  /** texto alternativo da foto principal */
  alt?: string;
  /** o monte só aparece onde há espaço para ele */
  monte?: boolean;
  /** carrega logo, para a foto do alto da página */
  cedo?: boolean;
  /** sem inclinação */
  reta?: boolean;
  /** a forma de cor atrás da foto */
  forma?: boolean;
  /** o tipo de momento: memória sem foto ganha um cartão do mesmo formato, com o ícone do tipo */
  tipo?: string;
  /** um rabisco pelo nome, no lugar do rabisco do tipo (a prévia de /admin/tipos) */
  rabisco?: string;
  /** na página da memória: cada foto do monte é um link que abre a galeria naquela foto */
  galeria?: boolean;
  /** uma media query: a foto só é baixada onde ela vale, e só quando aparece (a lista do Explorar) */
  soOnde?: string;
  /** a foto principal da memória e a do palco: a cópia média, logo e com prioridade alta */
  principal?: boolean;
  /** a largura da foto na tela (o `sizes` do navegador), para ele escolher a cópia certa */
  largura?: string;
}

/** Um ponto transparente: o que o navegador mostra onde a foto não é para ser baixada. */
const VAZIA = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';

const atributosDaFonte = (f: Partial<Fontes>) => at('src', f.src) + at('srcset', f.srcset) + at('sizes', f.sizes);

/**
 * A foto-chave como foto revelada (docs/visual.md): moldura branca no formato da Instax mini, margem de baixo
 * mais larga com a legenda "lugar (ano)" em mono, e uma inclinação escolhida pelo id, sempre a mesma. Com mais
 * de uma foto, as outras aparecem atrás: o monte já diz que há mais. Memória sem foto ganha o mesmo cartão, com
 * a cor e o ícone do tipo no lugar da imagem. As fotos vêm das cópias menores quando elas existem (sessão D1b).
 */
export function polaroidHtml(p: PropsDaPolaroid): string {
  const { id, fotos, legenda, titulo, alt, monte = true, cedo = false, reta = false, forma = false, tipo = 'outro', galeria = false, soOnde, principal: ehPrincipal = false, largura = '240px' } = p;
  const [principal, ...outras] = fotos;
  const atras = monte ? outras.slice(0, 2) : [];
  const giro = reta ? 0 : giroDoId(id);
  const formaHtml = forma ? `<span class="monte__forma"${at('data-forma', formaDoId(id))} aria-hidden="true"></span>` : '';
  const legendaHtml = `<figcaption class="${titulo ? 'polaroid__legenda polaroid__legenda--com-titulo' : 'polaroid__legenda'}">${titulo ? `<span class="polaroid__titulo">${texto(titulo)}</span>` : ''}${texto(legenda)}</figcaption>`;
  if (!principal) {
    return `<div class="monte">${formaHtml}<figure class="polaroid polaroid--sem-foto"${at('style', `--giro: ${giro}deg`)}><span class="polaroid__foto" aria-hidden="true">${iconeHtml(tipo, p.rabisco)}</span>${legendaHtml}</figure></div>`;
  }
  const daFrente = fontesDaFoto(principal, ehPrincipal ? 'media' : 'pequena', largura);
  // As de trás nunca disputam a rede com a foto principal: com ela, as fontes ficam em data-* e só vão para o
  // <img> quando a principal termina de chegar (o script abaixo)
  const deTras = (foto: FotoDaTela) => {
    const f = fontesDaFoto(foto, 'pequena', largura);
    return ehPrincipal ? `${at('src', VAZIA)}${at('data-depois', '')}${at('data-src', f.src)}${at('data-srcset', f.srcset)}${at('data-sizes', f.sizes)}` : atributosDaFonte(f);
  };
  const prioridade = ehPrincipal ? `${at('fetchpriority', 'high')}${at('loading', 'eager')}` : at('loading', cedo ? 'eager' : 'lazy');
  const altDaFrente = alt ?? principal.legenda ?? '';
  const atrasHtml = atras
    .map((foto, n) =>
      galeria
        ? `<a class="monte__atras"${at('data-atras', n + 1)}${at('href', enderecoDaFoto(foto.chave))}${at('data-galeria', n + 1)} tabindex="-1" aria-hidden="true"><span><img${deTras(foto)} alt="" loading="lazy" decoding="async"></span></a>`
        : `<div class="monte__atras"${at('data-atras', n + 1)} aria-hidden="true"><span><img${deTras(foto)} alt="" loading="lazy" decoding="async"></span></div>`,
    )
    .join('');
  const frente = galeria
    ? `<a class="polaroid__foto"${at('href', enderecoDaFoto(principal.chave))} data-galeria="0"${at('aria-label', fotos.length > 1 ? `Ver as ${fotos.length} fotos` : 'Ver a foto inteira')}><img${atributosDaFonte(daFrente)}${at('alt', altDaFrente)}${prioridade} decoding="async"></a>`
    : `<span class="polaroid__foto">${
        soOnde
          ? `<img${at('src', VAZIA)}${at('data-so-onde', soOnde)}${at('data-src', daFrente.src)}${at('data-srcset', daFrente.srcset)}${at('data-sizes', daFrente.sizes)}${at('alt', altDaFrente)} decoding="async">`
          : `<img${atributosDaFonte(daFrente)}${at('alt', altDaFrente)}${prioridade} decoding="async">`
      }</span>`;
  const html = `<div class="monte">${formaHtml}${atrasHtml}<figure class="polaroid"${at('style', `--giro: ${giro}deg`)}>${frente}${legendaHtml}</figure></div>`;
  if (!(ehPrincipal && atras.length > 0)) return html;
  // As fotos de trás da pilha esperam a principal chegar (sessão D1b)
  return `${html}<script>
      (function () {
        var monte = document.currentScript.previousElementSibling;
        var frente = monte && monte.querySelector('.polaroid__foto img');
        if (!frente) return;
        var soltar = function () {
          monte.querySelectorAll('img[data-depois]').forEach(function (img) {
            if (img.dataset.sizes) img.sizes = img.dataset.sizes;
            if (img.dataset.srcset) img.srcset = img.dataset.srcset;
            if (img.dataset.src) img.src = img.dataset.src;
            delete img.dataset.depois;
          });
        };
        if (frente.complete) soltar();
        else {
          frente.addEventListener('load', soltar, { once: true });
          frente.addEventListener('error', soltar, { once: true });
        }
      })();
    </script>`;
}

/**
 * Os trilhos dos capítulos na altura de uma linha da linha do tempo (src/lib/linha-capitulos.ts). Cada trilho
 * é uma linha vertical: contínua onde a memória é do capítulo, com uma parada nela, e tracejada onde a memória
 * é de fora. São enfeite: o capítulo está escrito na marca do alto do trilho e no sinal de cada memória.
 */
export function trilhosHtml(estados: readonly (string | null)[], capitulos: readonly ({ id: string; estilo: string } | null)[] = []): string {
  const trilhos = estados
    .map((estado, n) => (estado && estado !== 'ponta' ? `<i class="trilho"${at('data-n', n)}${at('data-estado', estado)}${at('data-capitulo', capitulos[n]?.id)}${at('style', `--n: ${n}; ${capitulos[n]?.estilo ?? ''}`)}></i>` : ''))
    .join('');
  return `<span class="trilhos" aria-hidden="true">${trilhos}</span>`;
}

/** O sinal do capítulo numa memória: a mesma parada do trilho, na cor do capítulo, com o nome. */
export const sinalDoCapituloHtml = (c: { id: string; titulo: string; cor: number }) => `<span class="sinal"${at('data-capitulo', c.id)}${at('style', estiloDoCapitulo(c.cor))}>${texto(c.titulo)}</span>`;

/**
 * Por que a memória foi achada, quando o título não basta: "com Vó Vivica, sua mãe", "em Sabará", e o trecho
 * do relato, do áudio ou da legenda com a palavra marcada. Dentro de um link de linha (a lista), tudo em span.
 */
export function porqueAchouHtml(motivos: readonly Motivo[] | undefined, emLinha = false): string {
  if (!motivos?.length) return '';
  const el = emLinha ? 'span' : 'p';
  const doTexto = motivos.find((m): m is Extract<Motivo, { campo: 'relato' | 'audio' | 'legenda' }> => m.campo === 'relato' || m.campo === 'audio' || m.campo === 'legenda');
  const onde = motivos.map(textoDoMotivo).join(' · ');
  const trecho = doTexto ? `<span class="achou__trecho">${texto(doTexto.trecho.antes)}<mark>${texto(doTexto.trecho.achado)}</mark>${texto(doTexto.trecho.depois)}</span>` : '';
  return `<${el} class="achou"><span class="achou__onde ficha">${texto(onde)}</span>${trecho}</${el}>`;
}

/** O estado vazio: uma frase em serifa dizendo o que ainda não há e, se couber, o que fazer. */
export const vazioHtml = (frase: string, dentro = '') => `<div class="vazio"><p class="vazio__frase">${texto(frase)}</p>${dentro}</div>`;

/** O vazio do Explorar sem busca: sem filtros, "Contar uma memória"; com filtros, "Limpar filtros". */
export const vazioDoExplorarHtml = (limpar?: string) =>
  vazioHtml(limpar ? 'Nenhuma memória passa nesses filtros.' : 'Ainda não há memórias aqui.', limpar ? `<a class="acao"${at('href', limpar)}>Limpar filtros</a>` : `<a class="acao" href="/nova">Contar uma memória</a>`);

export interface SemResultado {
  busca: string;
  /** o endereço sem a busca */
  semBusca: string;
  /** o endereço só com a busca, sem os outros filtros, quando há outros filtros ligados */
  semOsOutros?: string;
  /** "Me mostre uma memória" */
  acaso?: string;
}

/**
 * Quando a busca não acha nada no Explorar (docs/regras/explorar.md, "A busca"). Vale igual para o que não
 * existe e para o que a pessoa não vê: a frase nunca diz que há algo escondido.
 */
export function semResultadoHtml({ busca, semBusca, semOsOutros, acaso }: SemResultado): string {
  return vazioHtml(
    `Nenhuma memória com ${buscaEntreAspas(busca)}${semOsOutros ? ' nesses filtros' : ''}.`,
    `<p class="sem-resultado__dica">Confira a escrita, ou procure por um lugar, um ano ou alguém: “Sabará”, “1994”, “minha mãe”.</p><p class="sem-resultado__acoes">${semOsOutros ? `<a class="acao"${at('href', semOsOutros)}>Procurar em todas as memórias</a>` : ''}<a class="acao"${at('href', semBusca)}>Limpar a busca</a>${acaso ? `<a class="acao acao--quieta"${at('href', acaso)}>Me mostre uma memória</a>` : ''}</p>`,
  );
}

/**
 * A assinatura do nome (docs/visual.md): "MEMÓRIAS" fixo e grande, na largura inteira, e abaixo os sobrenomes
 * das famílias do que está sendo visto. O texto por extenso vai para quem não vê.
 */
export function assinaturaHtml(sobrenomes = SOBRENOMES_DE_REFERENCIA, titulo = false): string {
  const marca = titulo ? 'h1' : 'p';
  const estilo = Object.entries(encolheDaAssinatura(sobrenomes))
    .filter(([, quanto]) => quanto < 1)
    .map(([serifa, quanto]) => `--encolhe-${serifa}: ${quanto}`)
    .join('; ');
  return `<${marca} class="assinatura"${at('aria-label', porExtensoDaAssinatura(sobrenomes))}${at('style', estilo || undefined)}><span class="assinatura__memorias" aria-hidden="true">MEMÓRIAS</span><span class="assinatura__sobrenomes" aria-hidden="true">${texto(sobrenomes)}</span></${marca}>`;
}

/** Um símbolo do sistema (src/visual/simbolos.ts) como o Simbolo.astro desenha, para o HTML montado aqui */
export const simboloHtml = (id: IdDoSimbolo) =>
  `<svg class="simbolo" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"${at('data-simbolo', id)}>${simbolo(id).desenho}</svg>`;

/** As formas de ver no cartão "Como ver e filtrar" (MEM-50, B4, Gui, 3/12): o símbolo e uma linha do que é cada uma */
const FORMAS_NO_CARTAO = [
  { forma: 'linha', simbolo: 'linha-do-tempo', sobre: 'Por ano, com as décadas' },
  { forma: 'mural', simbolo: 'memorias', sobre: 'Só as fotos, lado a lado' },
  { forma: 'lista', simbolo: 'lista', sobre: 'Títulos e datas, compacto' },
] as const satisfies readonly { forma: Forma; simbolo: IdDoSimbolo; sobre: string }[];

// --- As memórias como as formas de ver desenham ---------------------------------------------------------

/** A memória que a linha do tempo, o mural e a lista desenham: a da lista leve serve, e a completa também. */
export interface MemoriaDaTela extends MemoriaDaLinha {
  id: string;
  titulo: string;
  ano: number;
  mes: number | null;
  dia: number | null;
  aproximada: boolean;
  lugar: string | null;
  tipo: string;
  tipoOutro: string | null;
  /** quem estava: os nomes saem só de quem está em `pessoas` (quem a pessoa vê) */
  integrantes: string[];
  nucleos: string[];
  restrita: boolean;
  situacao: 'rascunho' | 'publicada';
  exemplo: boolean;
  relatos: number;
  /** as fotos, na ordem da tela: a capa e as de trás do monte (no mural com todas as fotos, todas) */
  fotos: FotoDaTela[];
  quantasFotos: number;
}

/** Uma pessoa como as telas a nomeiam. */
export interface PessoaDaTela {
  id: string;
  nome: string;
  apelido?: string | null;
}

/** De que capítulos a memória é, na montagem dos trilhos: a regra da página do capítulo, ou já calculado. */
export type DaLinha = (m: MemoriaDaTela, c: CapituloDaLinha) => boolean;
const pelaRegra: DaLinha = (m, c) => memoriaDoCapitulo(m, c);

/** A época de todos: vem marcada na lista leve (deTodos) ou sai das pessoas e das famílias do capítulo. */
const deTodos = (c: CapituloDaLinha): boolean => c.deTodos ?? ehEpoca(c);

/** Até onde desenhar: tudo, ou até completar o ano (ou o bloco) em que cai a memória de número `ate`. */
export interface Parte {
  /** quantas memórias, no mínimo, desenhar; sem isto, todas */
  ate?: number;
}

/** Os blocos por ano até a parte pedida: inteiros, para o ano nunca ficar cortado entre duas partes. */
function blocosAte<T>(blocos: { ano: number; itens: T[] }[], ate?: number, desde = 0): { blocos: { ano: number; itens: T[] }[]; memorias: number; fim: boolean } {
  const saida: { ano: number; itens: T[] }[] = [];
  let conta = 0;
  let n = 0;
  for (const b of blocos) {
    if (n++ < desde) continue;
    if (ate !== undefined && conta >= ate && saida.length > 0) break;
    saida.push(b);
    conta += b.itens.length;
  }
  return { blocos: saida, memorias: conta, fim: desde + saida.length >= blocos.length };
}

/**
 * Fora da ordem do tempo, a linha e a lista são um bloco só, corrido: aí a parte é cortada no meio do bloco, de
 * `desde` (quantas memórias já foram desenhadas) até `ate` memórias a mais. A primeira parte traz o bloco com as
 * primeiras; as seguintes, só os itens, que entram no fim dele.
 */
function pedacoDaCorrida<T>(blocos: { ano: number; itens: T[] }[], ate?: number, desde = 0): { blocos: { ano: number; itens: T[] }[]; memorias: number; fim: boolean } {
  const bloco = blocos[0];
  if (!bloco) return { blocos: [], memorias: 0, fim: true };
  const itens = ate === undefined ? bloco.itens.slice(desde) : bloco.itens.slice(desde, desde + Math.max(1, ate));
  return { blocos: itens.length ? [{ ano: bloco.ano, itens }] : [], memorias: itens.length, fim: desde + itens.length >= bloco.itens.length };
}

// --- A linha do tempo -----------------------------------------------------------------------------------

export interface PropsDaLinha {
  /** as memórias que a pessoa vê, já filtradas e na ordem pedida */
  memorias: MemoriaDaTela[];
  /** os capítulos que a pessoa pode ver */
  capitulos: (CapituloDaLinha & { deTodos?: boolean })[];
  /** as pessoas que a pessoa vê: os nomes de quem estava */
  pessoas: readonly PessoaDaTela[];
  nucleos: readonly { id: string; nome: string }[];
  tipos: readonly Tipo[];
  ordem: Ordem;
  /** os trilhos, as épocas e a faixa de décadas aparecem (mostraTrilhos, em src/lib/explorar.ts) */
  trilhos: boolean;
  /**
   * A faixa de décadas aparece mesmo sem os trilhos: as páginas da pessoa, do tema, do capítulo e do laço têm a
   * lista inteira, na ordem do tempo, só sem os trilhos (uma linha do tempo só, Gui, 19/11 e 8/12). Sem isto, segue `trilhos`.
   */
  decadas?: boolean;
  /** para limpar os filtros, quando nada passa neles */
  limpar?: string;
  /** o fecho, depois da última memória */
  fecho?: { comecoDoAcervo: boolean };
  /** por que cada memória foi achada, quando há busca (src/lib/busca.ts) */
  motivos?: ReadonlyMap<string, Motivo[]>;
  /** de que capítulos cada memória é (sem isto, memoriaDoCapitulo) */
  daLinha?: DaLinha;
  /** o alto da linha: a capa do Explorar ou o que a página puser */
  capa?: string;
  /** no lugar do vazio de sempre, quando nada passa: a busca sem resultado */
  vazio?: string;
}

/** O que a linha do tempo calcula sobre a lista inteira, para cada parte ser desenhada igual. */
function montagemDaLinha(p: PropsDaLinha) {
  const peloTempo = p.ordem === 'recentes' || p.ordem === 'antigas';
  const anos = peloTempo ? agruparPorAno(p.memorias) : p.memorias.length ? [{ ano: 0, itens: p.memorias }] : [];
  // As épocas são o chão; sem os trilhos, as épocas também saem
  const capitulos = p.capitulos.map((c) => ({ ...c, deTodos: deTodos(c) }));
  const daLinha = p.daLinha ?? pelaRegra;
  const montagem = montarTrilhos(
    p.memorias,
    capitulos.filter((c) => p.trilhos || !c.deTodos),
    (m, c) => daLinha(m as MemoriaDaTela, c),
  );
  const posicaoDe = new Map(p.memorias.map((m, i) => [m.id, i]));
  const decadaDe = (ano: number) => Math.floor(ano / 10) * 10;
  const decadas = [...new Set(anos.map((a) => decadaDe(a.ano)))];
  const primeiroDaDecada = new Set(decadas.map((d) => anos.find((a) => decadaDe(a.ano) === d)!.ano));
  const pessoa = new Map(p.pessoas.map((i) => [i.id, i]));
  return { peloTempo, anos, montagem, posicaoDe, decadaDe, decadas, primeiroDaDecada, pessoa };
}

/**
 * Os anos da linha do tempo, de `desde` até a parte pedida. Na ordem do tempo, `desde` é o número do bloco (o ano);
 * fora dela, quantas memórias já foram desenhadas, e a parte seguinte traz só as entradas (pedacoDaCorrida).
 */
export function anosDaLinhaHtml(p: PropsDaLinha, parte: Parte = {}, desde = 0, montada = montagemDaLinha(p)): { html: string; blocos: number; memorias: number; fim: boolean } {
  const { peloTempo, anos, montagem, posicaoDe, decadaDe, primeiroDaDecada, pessoa } = montada;
  const nomeDe = (id: string) => pessoa.get(id)?.apelido ?? pessoa.get(id)?.nome;
  const paraOPresente = p.ordem === 'antigas';
  const capituloDe = (id: string) => montagem.capitulos.find((c) => c.id === id)!;
  const epocaDe = (id: string) => montagem.epocas.find((e) => e.id === id)!;
  const chao = (epocas: number) => (epocas > 0 ? String(Math.min(epocas, 3)) : undefined);
  const chaoEm = (posicao: number) => chao(montagem.linhas[posicao]!.epocas);
  const chaoDeCima = (posicao: number) => chao(montagem.linhas[posicao]!.epocasDeCima);
  const noTrilho = (posicao: number) => capitulosNosTrilhos(montagem, Math.min(posicao, p.memorias.length - 1)).map((c) => (c ? { id: c.id, estilo: estiloDoCapitulo(c.cor) } : null));
  const epocasDoAno = (itens: { id: string }[]) => {
    const posicoes = itens.map((m) => posicaoDe.get(m.id)!);
    return montagem.epocas.filter((e) => posicoes.some((x) => e.primeira <= x && x <= e.ultima));
  };
  const pontaDeBaixo = paraOPresente ? 'Fim' : 'Começo';
  const primeiraMemoria = anos[0]?.itens[0]?.id;
  const soItens = !peloTempo && desde > 0;
  const { blocos, memorias, fim } = peloTempo ? blocosAte(anos, parte.ate, desde) : pedacoDaCorrida(anos, parte.ate, desde);

  const html = blocos
    .map(({ ano, itens }) => {
      const primeira = posicaoDe.get(itens[0]!.id)!;
      const ancora = peloTempo && primeiroDaDecada.has(ano) ? `<div class="decada__ancora"${at('id', `decada-${decadaDe(ano)}`)}></div>` : '';
      const passa = primeira > 0 ? `<div class="ano__passa"${at('data-na-epoca', chaoDeCima(primeira))}>${trilhosHtml(montagem.linhas[primeira]!.chega, noTrilho(primeira))}</div>` : '';
      const epocas = epocasDoAno(itens);
      const cabeca = peloTempo
        ? `<header class="ano__cabeca"${at('data-chave', `a:${ano}`)}${at('data-ano', ano)}${at('data-na-epoca', chaoDeCima(primeira))}><h2 class="ano__numero"${at('id', `ano-${ano}`)}>${ano}</h2><p class="rotulo suave" data-contagem>${itens.length} ${itens.length === 1 ? 'memória' : 'memórias'}</p>${
            epocas.length > 0 ? `<p class="ano__epocas ficha suave"><span class="so-leitor">Épocas: </span>${epocas.map((e) => `<span>${texto(e.titulo)}</span>`).join('')}</p>` : ''
          }</header>`
        : '';
      const entradas = itens
        .map((m) => {
          const tipo = tipoDaMemoria([...p.tipos], m);
          const nomes = m.integrantes.map(nomeDe).filter((n): n is string => Boolean(n));
          const restritaA = m.restrita ? m.nucleos.map((id) => p.nucleos.find((n) => n.id === id)?.nome).filter(Boolean) : [];
          const destino = m.situacao === 'rascunho' ? `/nova?id=${m.id}` : `/memorias/${m.id}`;
          const quando = peloTempo ? diaMesCurto(m) : carimboDaData(m);
          const posicao = posicaoDe.get(m.id)!;
          const linha = montagem.linhas[posicao]!;
          const abreEpoca = linha.epocaAbre
            .map(epocaDe)
            .map((e) => {
              const lados = chaoDaEpoca(montagem, posicao, e.id, 'abre');
              return `<div class="epoca epoca--abre"${at('data-na-epoca', chao(lados.fora))}${at('data-chao', chao(lados.dentro))}>${trilhosHtml(trilhosNaEpoca(montagem, posicao, 'abre'), noTrilho(posicao))}<p class="epoca__aba"><span class="rotulo suave">Época</span><a class="epoca__titulo serifa"${at('href', `/capitulos/${e.id}`)}>${texto(e.titulo)}</a><span class="ficha suave">${texto(e.periodo)}</span></p><span class="epoca__chao"></span></div>`;
            })
            .join('');
          const abre = linha.abre
            .map(capituloDe)
            .map(
              (c) =>
                `<div class="marca marca--abre"${at('data-n', c.trilho)}${at('data-capitulo', c.id)}${at('data-na-epoca', chaoEm(posicao))}${at('style', `--n: ${c.trilho}; ${estiloDoCapitulo(c.cor)}`)}>${trilhosHtml(trilhosNaMarca(montagem, posicao, c.id, 'abre'), noTrilho(posicao))}<p class="marca__texto"><span class="rotulo suave">Capítulo</span><a class="marca__titulo serifa"${at('href', `/capitulos/${c.id}`)}>${texto(c.titulo)}</a><span class="ficha suave">${texto(c.periodo)}</span></p></div>`,
            )
            .join('');
          const ficha = juntos([
            nomes.length > 0 && `<span>${texto(listaCurta(nomes))}</span>`,
            m.relatos > 0 && `<span>${m.relatos} ${m.relatos === 1 ? 'relato' : 'relatos'}</span>`,
            m.quantasFotos > 1 && `<span>${m.quantasFotos} fotos</span>`,
            restritaA.length > 0 && `<span>só ${texto(restritaA.join(' e '))}</span>`,
            m.situacao === 'rascunho' && '<span>rascunho</span>',
            m.exemplo && '<span>exemplo</span>',
          ]);
          const sinais =
            linha.capitulos.length > 0
              ? `<p class="entrada__capitulos ficha"><span class="so-leitor">Capítulos: </span>${linha.capitulos.map(capituloDe).map(sinalDoCapituloHtml).join('')}</p>`
              : '';
          const entrada = `<article class="entrada entrada--com-foto"${at('id', ancoraDaMemoria(m.id))}${at('data-chave', `m:${m.id}`)}${at('data-ano', m.ano)}${at('data-tipo', m.tipo)}${at('data-na-epoca', chaoEm(posicao))}${at('data-em-leitura', m.id === primeiraMemoria ? '' : undefined)}${at('style', estiloDoTipo(m.tipo))}>${trilhosHtml(linha.trilhos, noTrilho(posicao))}<span class="entrada__ponto" aria-hidden="true"></span><p class="entrada__quando rotulo">${iconeHtml(m.tipo)}${quando ? `<span>${texto(quando)}</span>` : ''}<span>${texto(tipo.rotulo)}</span>${m.aproximada && peloTempo ? '<span>data aproximada</span>' : ''}</p><div class="entrada__foto">${polaroidHtml({ id: m.id, fotos: m.fotos, legenda: legendaLugarAno(m.lugar, m.ano), alt: '', cedo: m.id === primeiraMemoria, forma: true, tipo: m.tipo, largura: '(min-width: 1600px) 330px, (min-width: 1000px) 215px, 160px' })}</div><div class="entrada__texto"><h3 class="entrada__titulo"><a${at('href', destino)}>${texto(m.titulo)}</a></h3><p class="entrada__ficha ficha suave">${ficha}</p>${porqueAchouHtml(p.motivos?.get(m.id))}${sinais}</div></article>`;
          const fecha = linha.fecha
            .map(capituloDe)
            .map(
              (c) =>
                `<div class="marca marca--fecha"${at('data-n', c.trilho)}${at('data-capitulo', c.id)}${at('data-na-epoca', chaoEm(posicao))}${at('style', `--n: ${c.trilho}; ${estiloDoCapitulo(c.cor)}`)}>${trilhosHtml(trilhosNaMarca(montagem, posicao, c.id, 'fecha'), noTrilho(posicao))}<p class="marca__texto ficha suave">${pontaDeBaixo} do capítulo “${texto(c.titulo)}”</p></div>`,
            )
            .join('');
          const fechaEpoca = linha.epocaFecha
            .map(epocaDe)
            .map((e) => {
              const lados = chaoDaEpoca(montagem, posicao, e.id, 'fecha');
              return `<div class="epoca epoca--fecha"${at('data-na-epoca', chao(lados.fora))}${at('data-chao', chao(lados.dentro))}>${trilhosHtml(trilhosNaEpoca(montagem, posicao, 'fecha'), noTrilho(posicao + 1))}<p class="epoca__aba ficha suave">${pontaDeBaixo} da época “${texto(e.titulo)}”</p></div>`;
            })
            .join('');
          return abreEpoca + abre + entrada + fecha + fechaEpoca;
        })
        .join('');
      if (soItens) return entradas;
      const secao = `<section class="${peloTempo ? 'ano miolo grade' : 'ano miolo grade ano--corrida'}"${at('aria-labelledby', peloTempo ? `ano-${ano}` : undefined)}${at('aria-label', peloTempo ? undefined : 'Memórias')}${at('data-decada', peloTempo ? decadaDe(ano) : undefined)}>${passa}${cabeca}<div class="ano__itens">${entradas}</div></section>`;
      return ancora + secao;
    })
    .join('');
  return { html, blocos: blocos.length, memorias, fim };
}

/** O fecho, depois da última memória: a página diz que acabou e oferece o que fazer. */
export const fechoDaLinhaHtml = (fecho: { comecoDoAcervo: boolean }) =>
  `<footer class="linha__fecho miolo"><div class="linha__fecho-dentro">${fecho.comecoDoAcervo ? '<p class="linha__fecho-frase serifa">Aqui começa o acervo.</p>' : ''}<p class="linha__fecho-acoes"><a class="acao" href="/nova">Contar uma memória</a><a class="acao acao--quieta" href="#conteudo">Voltar ao começo</a></p></div></footer>`;

/**
 * A linha do tempo do Explorar. A ideia da tela: o ano como divisória de fichário e as fotos-chave como fotos
 * reveladas; a ficha de cada memória fica numa linha mono. Os capítulos aparecem como trilhos à esquerda das
 * memórias (src/lib/linha-capitulos.ts), e as épocas de todos, como o chão. Os trilhos, as épocas e a faixa de
 * décadas só aparecem quando a ordem é a do tempo e nenhum filtro quebra a continuidade (`trilhos`). Fora da
 * ordem do tempo, a lista é corrida, sem a divisória dos anos.
 *
 * Em partes (D2): com `parte.ate`, só os primeiros anos saem, e o fecho fica para quando a última parte chegar.
 * O que a linha calcula sobre a lista inteira (os trilhos, as décadas, as contas dos anos) é o mesmo em toda
 * parte, para a tela desenhada em partes ser a mesma desenhada de uma vez.
 */
export function linhaHtml(p: PropsDaLinha, parte: Parte = {}): { html: string; blocos: number; memorias: number; fim: boolean } {
  const montada = montagemDaLinha(p);
  const { anos, decadas, montagem } = montada;
  const faixa =
    (p.decadas ?? p.trilhos) && decadas.length > 1
      ? `<nav class="decadas" aria-label="Ir para a década"><div class="decadas__dentro miolo"><ul>${decadas.map((d, i) => `<li${at('data-decada', d)}${at('data-aqui', i === 0 ? '' : undefined)}><a${at('href', `#decada-${d}`)}>${d}</a></li>`).join('')}</ul></div></nav>`
      : '';
  const dados = JSON.stringify(Object.fromEntries(montagem.capitulos.map((c) => [c.id, { titulo: c.titulo, periodo: c.periodo, estilo: estiloDoCapitulo(c.cor) }]))).replace(/</g, '\\u003c');
  const vazio = p.memorias.length === 0 ? `<div class="miolo">${p.vazio ?? vazioDoExplorarHtml(p.limpar)}</div>` : '';
  const anosHtml = anosDaLinhaHtml(p, parte, 0, montada);
  const fecho = p.fecho && anosHtml.fim ? fechoDaLinhaHtml(p.fecho) : '';
  const html = `<div class="linha" data-linha-do-tempo${at('data-filtrando', p.trilhos ? undefined : '')}${at('style', `--trilhos: ${p.trilhos ? montagem.quantos : 0}`)}>${p.capa ?? ''}<div class="linha__trilho" data-trilho data-resultado${at('data-sem-memorias', anos.length === 0 ? '' : undefined)}><div class="parada" data-barra data-preso>${faixa}<div class="parada__ano" data-ano-parado data-vazia aria-hidden="true"></div></div><p class="trilho-nome ficha" data-trilho-nome hidden aria-hidden="true"></p><script type="application/json" data-capitulos-da-linha>${dados}</script>${vazio}${anosHtml.html}</div>${fecho}</div>`;
  return { html, blocos: anosHtml.blocos, memorias: anosHtml.memorias, fim: anosHtml.fim };
}

// --- O mural --------------------------------------------------------------------------------------------

/** A largura de cada foto do mural na tela, para o navegador escolher a cópia certa (sessão D1b). */
export const LARGURA_NO_MURAL: Record<Tamanho, string> = {
  pequenas: '(min-width: 1600px) 135px, (min-width: 1000px) 115px, 100px',
  medias: '(min-width: 1600px) 180px, 160px',
  grandes: '(min-width: 1600px) 300px, 270px',
};

/** O que o mural desenha de cada memória: a página da pessoa, do capítulo e do tema mandam a memória completa. */
export interface MemoriaDoMural {
  id: string;
  titulo: string;
  ano: number;
  mes: number | null;
  dia: number | null;
  aproximada: boolean;
  tipo: string;
  fotos: FotoDaTela[];
}

export interface PropsDoMural {
  /** as memórias, já filtradas e na ordem pedida */
  memorias: MemoriaDoMural[];
  ordem: Ordem;
  tamanho: Tamanho;
  /** só a capa de cada memória (o padrão) ou todas as fotos */
  fotos?: FotosDoMural;
}

/** O tamanho das fotos guardado no aparelho vale desde o primeiro desenho, sem o mural pular. */
const SCRIPT_DO_TAMANHO = `<script>
  (function () {
    try {
      var tamanho = localStorage.getItem('mural-tamanho');
      var mural = document.currentScript.previousElementSibling;
      if (mural && ['pequenas', 'medias', 'grandes'].indexOf(tamanho) >= 0 && mural.getAttribute('data-tamanho') !== tamanho) {
        mural.setAttribute('data-tamanho', tamanho);
        var largura = mural.getAttribute('data-largura-' + tamanho);
        mural.querySelectorAll('img[sizes]').forEach(function (img) {
          img.sizes = largura;
        });
      }
    } catch (e) {}
  })();
</script>`;

/** Os itens do mural, de `desde` (a posição da memória) até a parte pedida. */
export function itensDoMuralHtml(p: PropsDoMural, parte: Parte = {}, desde = 0): { html: string; memorias: number; fim: boolean } {
  const { memorias, ordem, tamanho, fotos = 'capas' } = p;
  const peloTempo = ordem === 'recentes' || ordem === 'antigas';
  const decadaDe = (ano: number) => Math.floor(ano / 10) * 10;
  const naDecada = (decada: number) => memorias.filter((m) => decadaDe(m.ano) === decada).length;
  const cedo = new Set(memorias.slice(0, 8).map((m) => m.id));
  const posicao = new Map(memorias.map((m, i) => [m.id, i]));
  const fimDaParte = parte.ate === undefined ? memorias.length : Math.min(memorias.length, desde + parte.ate);
  const trecho = memorias.slice(desde, fimDaParte);
  const html = itensDoMural(trecho, fotos)
    .map(({ m, foto, n }) => {
      const i = posicao.get(m.id)!;
      const anterior = memorias[i - 1];
      const abreAno = n === 0 && peloTempo && anterior?.ano !== m.ano;
      const abreDecada = n === 0 && peloTempo && (!anterior || decadaDe(anterior.ano) !== decadaDe(m.ano)) ? decadaDe(m.ano) : null;
      const decada =
        abreDecada !== null
          ? `<li class="mural__decada"${at('id', `decada-${abreDecada}`)}${at('data-chave', `d:${abreDecada}`)}${at('data-ano', m.ano)}><p><span class="rotulo">${texto(nomeDaDecada(abreDecada).rotulo)}</span><strong${at('data-letras', nomeDaDecada(abreDecada).numero.length)}>${texto(nomeDaDecada(abreDecada).numero)}</strong><span class="ficha">${naDecada(abreDecada)} ${naDecada(abreDecada) === 1 ? 'memória' : 'memórias'}</span></p></li>`
          : '';
      const diaMes = diaMesCurto(m);
      return `${decada}<li class="mural__foto"${at('style', estiloDoTipo(m.tipo))}${at('data-chave', n === 0 ? `m:${m.id}` : `f:${m.id}:${n}`)}${at('data-ano', m.ano)}>${abreAno ? `<span class="mural__aba" aria-hidden="true">${m.ano}</span>` : ''}<a${at('href', `/memorias/${m.id}`)}>${polaroidHtml({ id: m.id, fotos: foto ? [foto] : [], legenda: m.titulo, alt: n === 0 ? '' : (foto?.legenda ?? ''), monte: false, cedo: n === 0 && cedo.has(m.id), tipo: m.tipo, largura: LARGURA_NO_MURAL[tamanho] })}<span class="mural__verso"><span class="so-leitor">, </span>${m.aproximada ? '<span>por volta de</span>' : ''}${diaMes ? `<span>${texto(diaMes)}</span>` : ''}<span>${m.ano}</span></span></a></li>`;
    })
    .join('');
  return { html, memorias: trecho.length, fim: fimDaParte >= memorias.length };
}

/**
 * O mural de fotos (docs/regras/explorar.md, "Explorar"): a caixa de fotografias aberta na mesa. Uma
 * superfície só de fotos reveladas, de ponta a ponta; um toque abre a memória. Memória sem foto entra como
 * cartão, na cor do tipo de momento. A década é um cartão no meio das fotos; o ano é uma aba na primeira foto
 * de cada ano; na margem de cada foto vai só o título. Nas ordens que não seguem a data, saem os cartões e as
 * abas, e a ficha do verso passa a ser o lugar da data.
 */
export function muralHtml(p: PropsDoMural, parte: Parte = {}): { html: string; memorias: number; fim: boolean } {
  const itens = itensDoMuralHtml(p, parte);
  const html = `<ul class="mural miolo" aria-label="Fotos das memórias" data-mural data-resultado${at('data-tamanho', p.tamanho)}${at('data-fotos', p.fotos ?? 'capas')}${at('data-largura-pequenas', LARGURA_NO_MURAL.pequenas)}${at('data-largura-medias', LARGURA_NO_MURAL.medias)}${at('data-largura-grandes', LARGURA_NO_MURAL.grandes)}>${itens.html}</ul>${SCRIPT_DO_TAMANHO}`;
  return { ...itens, html };
}

// --- A lista --------------------------------------------------------------------------------------------

export interface PropsDaLista {
  /** as memórias que a pessoa vê, já filtradas e na ordem pedida */
  memorias: MemoriaDaTela[];
  /** os capítulos que a pessoa pode ver */
  capitulos: (CapituloDaLinha & { deTodos?: boolean })[];
  pessoas: readonly PessoaDaTela[];
  tipos: readonly Tipo[];
  ordem: Ordem;
  /** a memória tem áudio em algum relato publicado que a pessoa vê */
  comAudio: (m: MemoriaDaTela) => boolean;
  /** por que cada memória foi achada, quando há busca */
  motivos?: ReadonlyMap<string, Motivo[]>;
  /** de que capítulos cada memória é (sem isto, memoriaDoCapitulo) */
  daLinha?: DaLinha;
}

/** Onde a foto-chave da lista existe: a mesma regra do CSS (telas/lista.css). Fora dela, o arquivo nem é baixado. */
const COM_MOUSE = '(min-width: 62rem) and (hover: hover) and (pointer: fine)';

function montagemDaLista(p: PropsDaLista) {
  const peloTempo = p.ordem === 'recentes' || p.ordem === 'antigas';
  const blocos = peloTempo ? agruparPorAno(p.memorias) : p.memorias.length ? [{ ano: 0, itens: p.memorias }] : [];
  const daLinha = p.daLinha ?? pelaRegra;
  const montagem = montarTrilhos(
    p.memorias,
    p.capitulos.filter((c) => !deTodos(c)),
    (m, c) => daLinha(m as MemoriaDaTela, c),
  );
  const capitulosDe = new Map(montagem.linhas.map((l) => [l.id, l.capitulos.map((id) => montagem.capitulos.find((c) => c.id === id)!)]));
  const pessoa = new Map(p.pessoas.map((i) => [i.id, i]));
  return { peloTempo, blocos, capitulosDe, pessoa };
}

/**
 * Os blocos da lista, de `desde` até a parte pedida: na ordem do tempo, `desde` é o número do bloco (o ano); fora
 * dela, quantas memórias já foram desenhadas, e a parte seguinte traz só as linhas (pedacoDaCorrida).
 */
export function blocosDaListaHtml(p: PropsDaLista, parte: Parte = {}, desde = 0, montada = montagemDaLista(p)): { html: string; blocos: number; memorias: number; fim: boolean } {
  const { peloTempo, capitulosDe, pessoa } = montada;
  const soItens = !peloTempo && desde > 0;
  const { blocos, memorias, fim } = peloTempo ? blocosAte(montada.blocos, parte.ate, desde) : pedacoDaCorrida(montada.blocos, parte.ate, desde);
  const html = blocos
    .map(({ ano, itens }) => {
      const cabeca = peloTempo
        ? `<header class="lista__cabeca"${at('data-chave', `a:${ano}`)}${at('data-ano', ano)}><h2 class="lista__ano"${at('id', `lista-ano-${ano}`)}>${ano}</h2><p class="rotulo suave">${itens.length} ${itens.length === 1 ? 'memória' : 'memórias'}</p></header>`
        : '';
      const linhas = itens
        .map((m) => {
          const tipo = tipoDaMemoria([...p.tipos], m);
          const quem = quemNaLista(m.integrantes.flatMap((id) => (pessoa.has(id) ? [nomeCurto(pessoa.get(id)!)] : [])));
          const data = dataNaLista(m, peloTempo);
          const dele = capitulosDe.get(m.id) ?? [];
          const rascunho = m.situacao === 'rascunho';
          const quemHtml =
            quem.nomes.length > 0 ? `<span class="so-leitor">com </span><span class="lista__nomes">${texto(quem.nomes.join(', '))}</span>${quem.mais > 0 ? `<span class="lista__mais"> +${quem.mais}</span>` : ''}` : '';
          const sinais = juntos([
            p.comAudio(m) &&
              '<span class="lista__audio"><svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M4 10v4M8 6.5v11M12 9v6M16 4.5v15M20 10v4"></path></svg><span class="so-leitor">com áudio</span></span>',
            m.relatos > 0 && `<span class="lista__relatos">${m.relatos} ${m.relatos === 1 ? 'relato' : 'relatos'}</span>`,
            rascunho && '<span>rascunho</span>',
          ]);
          const capitulo = dele[0]
            ? `<span class="lista__capitulo"${at('style', estiloDoCapitulo(dele[0].cor))}><span class="so-leitor">capítulo </span><span class="lista__capitulo-nome">${texto(dele[0].titulo)}</span>${dele.length > 1 ? `<span> +${dele.length - 1}</span>` : ''}</span>`
            : '<span class="lista__capitulo"></span>';
          const achou = p.motivos?.get(m.id) ? `<span class="lista__achou">${porqueAchouHtml(p.motivos.get(m.id), true)}</span>` : '';
          const foto =
            m.quantasFotos > 0 && m.fotos.length > 0
              ? `<div class="lista__foto" aria-hidden="true">${polaroidHtml({ id: m.id, fotos: m.fotos.slice(0, 1), legenda: legendaLugarAno(m.lugar, m.ano), alt: '', monte: false, tipo: m.tipo, soOnde: COM_MOUSE, largura: '(min-width: 1600px) 175px, 125px' })}</div>`
              : '';
          return `<li class="lista__item"${at('data-chave', `m:${m.id}`)}${at('data-ano', m.ano)}${at('style', estiloDoTipo(m.tipo))}><a class="lista__linha"${at('href', rascunho ? `/nova?id=${m.id}` : `/memorias/${m.id}`)}><span class="lista__tipo">${iconeHtml(m.tipo)}<span class="so-leitor">${texto(tipo.rotulo)}: </span></span><span class="lista__titulo">${texto(m.titulo)}</span><span class="lista__data ficha"><span class="so-leitor">, </span>${texto(data)}</span><span class="lista__resto ficha"><span class="lista__lugar">${texto(m.lugar ?? '')}</span><span class="lista__quem">${quemHtml}</span><span class="lista__sinais">${sinais}</span>${capitulo}</span>${achou}${foto}</a></li>`;
        })
        .join('');
      if (soItens) return linhas;
      return `<section class="lista__bloco"${at('aria-labelledby', peloTempo ? `lista-ano-${ano}` : undefined)}${at('aria-label', peloTempo ? undefined : 'Memórias')}>${cabeca}<ul class="lista__linhas">${linhas}</ul></section>`;
    })
    .join('');
  return { html, blocos: blocos.length, memorias, fim };
}

/**
 * A lista (pedido do Gui, 17/11/2026): uma memória por linha, no modelo do "Já rolou" da agenda da @bsurda. O
 * ano grande abre cada bloco, e a linha traz a data, o título, o lugar, o sinal na cor do tipo de momento, quem
 * estava, o sinal de áudio, a conta dos relatos e o capítulo. No computador, a foto-chave aparece ao lado da
 * linha quando o mouse ou o foco do teclado passa por ela; no celular ela não aparece nem é baixada.
 */
export function listaHtml(p: PropsDaLista, parte: Parte = {}): { html: string; blocos: number; memorias: number; fim: boolean } {
  const montada = montagemDaLista(p);
  const blocos = blocosDaListaHtml(p, parte, 0, montada);
  return { ...blocos, html: `<div class="lista miolo" data-lista data-resultado${at('data-sem-anos', montada.peloTempo ? undefined : '')}>${blocos.html}</div>` };
}

// --- Os controles ---------------------------------------------------------------------------------------

export interface Opcao {
  id: string;
  nome: string;
  /** em "Quem estava junto": o que a pessoa é para quem olha ("sua mãe") */
  parentesco?: string;
}

export interface PropsDosControles {
  filtros: Filtros;
  forma: Forma;
  nucleos: Opcao[];
  tipos: Opcao[];
  pessoas: Opcao[];
  capitulos: Opcao[];
  temas: Opcao[];
  /** quantas memórias passam nos filtros, na forma de ver em uso */
  quantas: number;
  /** os filtros ligados, um por ficha, com os filtros sem ele (filtrosLigados) */
  ligados: { texto: string; sem: Filtros }[];
  /** no mural: o tamanho das fotos em uso */
  tamanho?: Tamanho;
  /** no mural: só as capas ou todas as fotos */
  fotos?: FotosDoMural;
}

/** A escolha do mural (pedido do Gui, 18/11/2026): só a foto-chave de cada memória (as capas) ou todas as fotos. */
export function quaisFotosHtml(atual: FotosDoMural, endereco: (fotos: FotosDoMural) => string): string {
  return `<div class="controle controle--fotos"><p class="controle__nome rotulo suave" id="controle-quais-fotos">Mostrar</p><nav class="linha__opcoes linha__opcoes--duas" aria-labelledby="controle-quais-fotos">${FOTOS_DO_MURAL.map((f) => `<a${at('href', endereco(f))}${at('data-opcao', f)}${at('aria-current', f === atual ? 'page' : undefined)}>${texto(NOMES_DAS_FOTOS_DO_MURAL[f])}</a>`).join('')}</nav></div>`;
}

/**
 * Os controles do Explorar, proposta A do conceito da sessão D, "cada coisa no seu lugar" (decisão do Gui,
 * 18/11/2026): as famílias em pílula; as formas de ver em abas, com as duas saídas ao lado; "Filtros", uma
 * ferramenta só, e a ordem à parte, num seletor do sistema. Tudo é link ou formulário comum: funciona sem
 * script, e o que foi escolhido fica no endereço. A ordem dos <details> é a mesma nas três formas de ver: a
 * troca copia quais estavam abertos pela posição.
 */
export function controlesHtml(p: PropsDosControles): string {
  const { filtros, forma, nucleos, tipos, pessoas, capitulos, temas, quantas, ligados, tamanho = TAMANHO_PADRAO, fotos = FOTOS_DO_MURAL_PADRAO } = p;
  const verOResultado = acaoDeVerOResultado(quantas);
  const doAno = filtros.de ?? filtros.decada;
  const ateOAno = filtros.ate ?? (filtros.decada === null ? null : filtros.decada + 9);
  const doMural = forma === 'mural' ? { ...tamanhoNoEndereco(tamanho), ...fotosDoMuralNoEndereco(fotos) } : {};
  const para = (f: Filtros) => enderecoDoExplorar(f, forma, doMural);
  const ordemDasFamilias = nucleos.map((n) => n.id);
  const filtrando = temFiltro({ ...filtros, familias: [] });
  const semFiltros: Filtros = { ...SEM_FILTRO, familias: filtros.familias, ordem: filtros.ordem };
  const nome = (lista: Opcao[], id: string) => lista.find((o) => o.id === id)?.nome ?? id;
  const resumoDe = (lista: Opcao[], ids: string[], vazio: string) => (ids.length === 0 ? vazio : ids.length <= 2 ? ids.map((id) => nome(lista, id)).join(' e ') : `${ids.length} marcados`);
  const periodo = doAno !== null && ateOAno !== null ? (doAno === ateOAno ? `${doAno}` : `de ${doAno} a ${ateOAno}`) : doAno !== null ? `de ${doAno} em diante` : ateOAno !== null ? `até ${ateOAno}` : null;
  const grupos = [
    { nome: 'Tipo de momento', campo: 'tipo', opcoes: tipos, marcados: filtros.tipos, resumo: resumoDe(tipos, filtros.tipos, 'Qualquer um'), dica: null, icone: true },
    { nome: 'Quem estava junto', campo: 'pessoa', opcoes: pessoas, marcados: filtros.pessoas, resumo: resumoDe(pessoas, filtros.pessoas, 'Qualquer pessoa'), dica: 'A memória precisa ter todas as pessoas marcadas.', icone: false },
    { nome: 'Capítulo', campo: 'capitulo', opcoes: capitulos, marcados: filtros.capitulos, resumo: resumoDe(capitulos, filtros.capitulos, 'Qualquer um'), dica: null, icone: false },
    { nome: 'Tema', campo: 'tema', opcoes: temas, marcados: filtros.temas, resumo: resumoDe(temas, filtros.temas, 'Qualquer um'), dica: null, icone: false },
  ].filter((g) => (g.campo === 'tipo' ? g.opcoes.length > 1 : g.opcoes.length > 0));
  const rapidos = [
    { campo: 'foto', texto: 'com foto', marcado: filtros.comFoto },
    { campo: 'audio', texto: 'com áudio', marcado: filtros.comAudio },
    { campo: 'contou', texto: 'você já contou', marcado: filtros.contou },
    { campo: 'falta', texto: 'falta o seu relato', marcado: filtros.falta },
  ];

  // As famílias, as formas (Capítulos mora dentro de Memórias, MEM-50: a quarta forma, que leva à página dos
  // capítulos) e a ordem: as mesmas opções na fileira do computador e no cartão do celular (comoVerHtml)
  const familias: OpcaoDeVer[] =
    nucleos.length > 0
      ? [
          { opcao: '', nome: 'Família completa', href: enderecoDoExplorar({ ...filtros, familias: [] }, forma, doMural), atual: filtros.familias.length === 0, familia: 'tudo', marca: 'page' },
          ...nucleos.map((n): OpcaoDeVer => ({
            opcao: n.id,
            nome: n.nome,
            href: enderecoDoExplorar({ ...filtros, familias: alternarFamilia(filtros.familias, n.id, ordemDasFamilias) }, forma, doMural),
            atual: filtros.familias.includes(n.id),
            familia: corDoNucleo(n.id, ordemDasFamilias),
            marca: 'true',
          })),
        ]
      : [];
  const formas = formasDoExplorar((f) => enderecoDoExplorar(filtros, f, f === 'mural' ? { ...tamanhoNoEndereco(tamanho), ...fotosDoMuralNoEndereco(fotos) } : {}), forma);
  const ordens: OpcaoDeVer[] = ORDENS.map((o) => ({ opcao: o, nome: NOMES_DAS_ORDENS[o], href: para({ ...filtros, ordem: o }), atual: o === filtros.ordem }));

  const ocultos = juntos([
    forma !== 'linha' && `<input type="hidden" name="ver"${at('value', forma)}>`,
    doMural.tamanho && `<input type="hidden" name="tamanho"${at('value', doMural.tamanho)}>`,
    doMural.fotos && `<input type="hidden" name="fotos"${at('value', doMural.fotos)}>`,
    filtros.familias.map((id) => `<input type="hidden" name="nucleo"${at('value', id)}>`).join(''),
    filtros.ordem !== ORDEM_PADRAO && `<input type="hidden" name="ordem"${at('value', filtros.ordem)}>`,
  ]);
  const rapidosHtml = `<fieldset class="filtros__rapidos"><legend class="rotulo suave">Só as memórias</legend><div class="filtros__fichas">${rapidos
    .map((r) => `<label class="ficha-de-filtro"><input type="checkbox"${at('name', r.campo)} value="1"${at('checked', r.marcado)}><span>${texto(r.texto)}</span></label>`)
    .join('')}</div></fieldset>`;
  const gruposHtml = grupos
    .map(
      (g) =>
        `<details class="filtros__grupo"><summary><span class="filtros__grupo-nome">${texto(g.nome)}</span><span class="${g.marcados.length === 0 ? 'filtros__grupo-valor suave' : 'filtros__grupo-valor'}">${texto(g.resumo)}</span></summary>${g.dica ? `<p class="ficha suave">${texto(g.dica)}</p>` : ''}<ul class="filtros__lista">${g.opcoes
          .map(
            (o) =>
              `<li${at('style', g.icone ? estiloDoTipo(o.id) : undefined)}><label class="escolha"><input type="checkbox"${at('name', g.campo)}${at('value', o.id)}${at('checked', g.marcados.includes(o.id))}>${g.icone ? iconeHtml(o.id) : ''}${
                o.parentesco ? `<span class="escolha__nome">${texto(o.nome)}<small class="escolha__parentesco suave">${texto(o.parentesco)}</small></span>` : `<span>${texto(o.nome)}</span>`
              }</label></li>`,
          )
          .join('')}</ul></details>`,
    )
    .join('');
  const periodoHtml = `<details class="filtros__grupo"><summary><span class="filtros__grupo-nome">Período</span><span class="${periodo ? 'filtros__grupo-valor' : 'filtros__grupo-valor suave'}">${texto(periodo ?? 'Qualquer ano')}</span></summary><div class="filtros__periodo"><label class="campo"><span class="campo__rotulo">Do ano</span><input class="campo__entrada" type="text" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" name="de"${at('value', doAno ?? '')}></label><label class="campo"><span class="campo__rotulo">Até o ano</span><input class="campo__entrada" type="text" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" name="ate"${at('value', ateOAno ?? '')}></label></div></details>`;
  const acoes = `<p class="filtros__acoes"><button class="botao sem-troca" type="submit">Mostrar memórias</button>${
    verOResultado ? `<button class="botao so-com-troca" type="button" data-ver-resultado>${texto(verOResultado)}</button>` : '<span class="so-com-troca">Nenhuma memória passa nesses filtros.</span>'
  }${filtrando ? `<a class="acao acao--quieta"${at('href', para(semFiltros))}>Limpar filtros</a>` : ''}</p>`;
  // O mesmo formulário em dois lugares: no painel "Filtrar" da fileira (o computador e quem está sem script) e na
  // etapa dos filtros do cartão “Como ver e filtrar” (o celular com o script, Gui, 4/12)
  const formulario = (classe: string, marca: string) =>
    `<form class="${classe}" method="get" action="/explorar" ${marca}>${ocultos}${rapidosHtml}<div class="filtros__grupos">${gruposHtml}${periodoHtml}</div>${acoes}</form>`;
  const filtrar = `<details class="filtros"><summary${at('aria-describedby', ligados.length > 0 ? 'filtros-quantos' : undefined)}>${simboloHtml('filtrar')}<span>Filtrar</span>${
    ligados.length > 0 ? `<b class="filtros__quantos" id="filtros-quantos"${at('aria-label', ligados.length === 1 ? '1 ligado' : `${ligados.length} ligados`)}>${ligados.length}</b>` : ''
  }</summary>${formulario('filtros__cartao', 'data-filtros')}</details>`;
  const ligadosHtml =
    ligados.length > 0
      ? `<ul class="controles__ligados" aria-label="Filtros ligados">${ligados.map((l) => `<li><a class="ficha-ligada"${at('href', para(l.sem))}${at('aria-label', `Tirar o filtro “${l.texto}”`)}>${texto(l.texto)}</a></li>`).join('')}<li class="controles__limpar"><a class="acao acao--quieta"${at('href', para(semFiltros))}>Limpar filtros</a></li></ul>`
      : '';
  const tamanhoHtml =
    forma === 'mural'
      ? `<div class="controles__tamanho"><div class="controle controle--tamanho"><p class="rotulo suave" id="controle-tamanho">Fotos</p><nav class="linha__opcoes linha__opcoes--curtas" aria-labelledby="controle-tamanho">${TAMANHOS.map(
          (t) =>
            `<a${at('href', enderecoDoExplorar(filtros, forma, { ...tamanhoNoEndereco(t), ...fotosDoMuralNoEndereco(fotos) }))}${at('data-opcao', t)}${at('data-tamanho-das-fotos', t)}${at('aria-current', t === tamanho ? 'page' : undefined)}><span class="opcao__texto"${at('data-texto', NOMES_DOS_TAMANHOS[t])}>${texto(NOMES_DOS_TAMANHOS[t])}</span></a>`,
        ).join('')}</nav></div>${quaisFotosHtml(fotos, (f) => enderecoDoExplorar(filtros, forma, { ...tamanhoNoEndereco(tamanho), ...fotosDoMuralNoEndereco(f) }))}</div>`
      : '';
  const nomesDasFamilias = filtros.familias.map((id) => nucleos.find((n) => n.id === id)?.nome ?? id);
  const deQuem = nomesDasFamilias.length === 0 ? 'Família completa' : nomesDasFamilias.length <= 2 ? nomesDasFamilias.join(' e ') : `${nomesDasFamilias.length} famílias`;
  const resumo = [NOMES_DAS_FORMAS[forma], deQuem, ORDENS_NO_RESUMO[filtros.ordem], ligados.length === 1 ? '1 filtro' : ligados.length > 1 ? `${ligados.length} filtros` : ''].filter(Boolean).join(' · ');
  const quantosLigados = ligados.length > 0 ? `<span class="como-ver__ligados">${ligados.length === 1 ? '1 ligado' : `${ligados.length} ligados`}</span>` : '';
  const { botao, fileira, modelo } = comoVerHtml({
    resumo,
    formas,
    familias,
    deQuem,
    ordens,
    linhas: [
      { nome: 'Filtrar por pessoa, tipo ou lugar', simbolo: 'filtrar', abrirFiltros: true, extra: quantosLigados },
      { nome: NOMES_DAS_FORMAS.acaso, simbolo: 'ao-acaso', href: enderecoDoExplorar(filtros, 'acaso') },
      { nome: 'Passar no modo TV', simbolo: 'tv', href: enderecoDoExplorar(filtros, 'tv') },
    ],
    tv: enderecoDoExplorar(filtros, 'tv'),
    filtrar,
    filtrosNoCartao: formulario('filtros__cartao como-ver__filtros', 'data-filtros-do-cartao'),
  });
  return `<div class="controles">${botao}${fileira}${ligadosHtml}${tamanhoHtml}${modelo}</div>`;
}

/** O resumo do botão é curto: "Linha do tempo · Família completa · Mais recentes" (o quadro B4) */
export const ORDENS_NO_RESUMO: Record<Ordem, string> = { recentes: 'Mais recentes', antigas: 'Mais antigas', entraram: 'Entraram por último', contadas: 'Mais contadas' };

/** Uma opção de "Como ver e filtrar" e da fileira: o endereço, se é a de agora e, no cartão, o símbolo e o que é. */
export interface OpcaoDeVer {
  /** o valor de data-opcao; sem ele, a opção é navegação comum (Capítulos, que leva a /capitulos) */
  opcao?: string;
  nome: string;
  href: string;
  atual: boolean;
  simbolo?: IdDoSimbolo;
  sobre?: string;
  /** a cor da família, nas pílulas das famílias */
  familia?: string;
  /** o valor de aria-current da opção marcada: "page" para a forma, "true" para a família e a ordem */
  marca?: 'page' | 'true';
}

/** Uma linha no fim do cartão: uma saída ("Passar no modo TV") ou, no Explorar, o filtro. */
export interface LinhaDoComoVer {
  nome: string;
  simbolo: IdDoSimbolo;
  href?: string;
  /** a linha que troca o conteúdo do cartão pela etapa dos filtros (só onde a lista tem filtro, hoje o Explorar) */
  abrirFiltros?: boolean;
  extra?: string;
}

export interface PropsDoComoVer {
  /** o que está valendo, no botão: "Linha do tempo · Mais recentes" */
  resumo: string;
  /** o nome da parte das formas no cartão: "Como ver" ou "Como ver · As 10 memórias da época" */
  rotulo?: string;
  formas: OpcaoDeVer[];
  /** só no Explorar: de qual família */
  familias?: OpcaoDeVer[];
  /** o nome da escolha na pílula da fileira: "Família completa", "Bayara e Nascimento" ou "3 famílias" */
  deQuem?: string;
  ordens?: OpcaoDeVer[];
  linhas?: LinhaDoComoVer[];
  /** o "Modo TV" da fileira do computador */
  tv?: string;
  /** só no Explorar: o painel dos filtros, que a fileira mostra antes da ordem */
  filtrar?: string;
  /** só no Explorar: o formulário dos filtros da etapa do cartão, a mesma peça do painel da fileira */
  filtrosNoCartao?: string;
}

const opcaoHtml = (o: OpcaoDeVer, dentro: string, classe?: string) =>
  `<a${at('class', classe)}${at('href', o.href)}${at('data-opcao', o.opcao)}${at('data-familia', o.familia)}${at('aria-current', o.atual ? (o.marca ?? 'page') : undefined)}>${dentro}</a>`;
const comTexto = (nome: string) => `<span class="opcao__texto"${at('data-texto', nome)}>${texto(nome)}</span>`;

/**
 * "Como ver e filtrar" (MEM-50 no Explorar; linha C, MEM-51, em toda lista: o capítulo, a época, o tema, a vida da
 * pessoa e /capitulos). Uma peça só, em três partes que andam juntas:
 * - o botão, na largura inteira, com o resumo do que está valendo. Só aparece no celular e com o script; o toque
 *   abre o cartão que nasce da barra (CartaoDaNavegacao id="como-ver", em cada página);
 * - a fileira do computador: o segmento das formas, as famílias (só no Explorar) e, à direita, a ordem no seletor
 *   do sistema, "Modo TV" e o filtro (só no Explorar). Sem script, ela aparece em toda largura, e cada opção é
 *   um link comum, que guarda a escolha no endereço;
 * - o conteúdo do cartão, num <template data-como-ver> que acompanha cada troca (src/lib/cliente/explorar-troca.ts,
 *   ligarComoVer): as formas, as famílias, a ordem e as linhas do fim. Onde a lista tem filtro, o cartão tem uma
 *   segunda etapa, a dos filtros (Gui, 4/12: tudo o que o cartão oferece acontece dentro dele): "Voltar" no alto,
 *   o formulário do painel "Filtrar" e, embaixo, a ação que leva às memórias, com a conta.
 */
export function comoVerHtml(p: PropsDoComoVer): { botao: string; fileira: string; modelo: string } {
  const { resumo, rotulo = 'Como ver', formas, familias = [], deQuem, ordens = [], linhas = [], tv, filtrar, filtrosNoCartao } = p;
  const botao = `<button class="como-ver" type="button" data-abrir-cartao="como-ver" aria-haspopup="dialog"><span class="como-ver__icone">${simboloHtml('filtrar')}</span><span class="como-ver__texto"><span class="como-ver__nome">Como ver e filtrar</span><span class="como-ver__resumo">${texto(resumo)}</span></span><span class="como-ver__seta">${simboloHtml('seguir')}</span></button>`;

  // A fileira: o segmento, as famílias e as ferramentas da direita
  const segmento = `<div class="fileira__formas"><p class="so-leitor" id="controle-forma">Forma de ver</p><div class="controle__linha"><nav class="segmento" aria-labelledby="controle-forma">${formas.map((o) => opcaoHtml(o, comTexto(o.nome))).join('')}</nav></div></div>`;
  // As famílias, numa pílula só com a escolhida e o ponto da cor dela: o seletor do sistema (o mesmo da ordem)
  // abre "De qual família", com as opções do cartão do celular. Sem script, o <details> abre igual, e cada
  // opção é um link. A escolha aceita mais de uma família: o seletor fica aberto entre um toque e outro.
  const escolhidas = familias.filter((o) => o.atual);
  const familiaEscolhida = escolhidas.length === 1 ? escolhidas[0]! : null;
  const nomeDaEscolha = deQuem ?? familiaEscolhida?.nome ?? 'Família completa';
  const familiasNaFileira =
    familias.length > 0
      ? `<div class="fileira__familias"><details class="ordenar ordenar--familia" data-menu="familia"><summary><span class="so-leitor">Família: </span><span class="ordenar__atual ordenar__atual--pilula"${at('data-familia', familiaEscolhida?.familia ?? 'tudo')}>${texto(nomeDaEscolha)}</span></summary><div class="ordenar__menu"><p class="rotulo suave" id="controle-familia">De qual família</p><nav class="linha__opcoes linha__opcoes--etiquetas" aria-labelledby="controle-familia">${familias.map((o) => opcaoHtml(o, comTexto(o.nome))).join('')}</nav></div></details></div>`
      : '';
  const atual = ordens.find((o) => o.atual);
  const ordem = atual
    ? `<details class="ordenar" data-menu="ordem"><summary><span class="so-leitor" id="controle-ordem">Ordem</span><span class="ordenar__atual">${texto(atual.nome)}</span></summary><nav class="ordenar__menu" aria-labelledby="controle-ordem">${ordens.map((o) => opcaoHtml({ ...o, marca: 'true' }, texto(o.nome))).join('')}</nav></details>`
    : '';
  const tvHtml = tv ? `<a class="acao acao--quieta fileira__tv"${at('href', tv)}>${simboloHtml('tv')}<span>Modo TV</span></a>` : '';
  const fileira = `<div${at('class', filtrar ? 'fileira fileira--com-filtros' : 'fileira')}>${segmento}${familiasNaFileira}<div class="fileira__ferramentas">${ordem}${tvHtml}${filtrar ?? ''}</div></div>`;

  // O cartão
  const formasNoCartao = formas
    .map((o) =>
      opcaoHtml(
        o,
        `<span class="como-ver__forma-icone">${simboloHtml(o.simbolo ?? 'linha-do-tempo')}</span><span class="como-ver__forma-nome">${texto(o.nome)}</span>${o.sobre ? `<span class="como-ver__forma-sobre">${texto(o.sobre)}</span>` : ''}`,
        'como-ver__forma',
      ),
    )
    .join('');
  const familiasNoCartao =
    familias.length > 0
      ? `<section class="como-ver__parte" aria-labelledby="como-ver-familia"><h3 class="rotulo suave" id="como-ver-familia">De qual família</h3><nav class="linha__opcoes linha__opcoes--etiquetas como-ver__familias" aria-labelledby="como-ver-familia">${familias.map((o) => opcaoHtml(o, texto(o.nome))).join('')}</nav></section>`
      : '';
  const ordensNoCartao =
    ordens.length > 0
      ? `<section class="como-ver__parte" aria-labelledby="como-ver-ordem"><h3 class="rotulo suave" id="como-ver-ordem">Em que ordem</h3><nav class="linha__opcoes linha__opcoes--etiquetas como-ver__ordens" aria-labelledby="como-ver-ordem">${ordens.map((o) => opcaoHtml({ ...o, marca: 'true' }, texto(o.nome))).join('')}</nav></section>`
      : '';
  const linha = (l: LinhaDoComoVer) =>
    `<span class="como-ver__linha-icone">${simboloHtml(l.simbolo)}</span><span class="como-ver__linha-nome">${texto(l.nome)}</span>${l.extra ?? ''}<span class="como-ver__seta">${simboloHtml('seguir')}</span>`;
  const mais =
    linhas.length > 0
      ? `<ul class="como-ver__mais">${linhas
          .map((l) => `<li>${l.abrirFiltros ? `<button class="como-ver__linha" type="button" data-abrir-filtros>${linha(l)}</button>` : `<a class="como-ver__linha"${at('href', l.href)}>${linha(l)}</a>`}</li>`)
          .join('')}</ul>`
      : '';
  const ver = `<section class="como-ver__parte" aria-labelledby="como-ver-forma"><h3 class="rotulo suave" id="como-ver-forma">${texto(rotulo)}</h3><nav class="como-ver__formas" aria-labelledby="como-ver-forma">${formasNoCartao}</nav></section>${familiasNoCartao}${ordensNoCartao}${mais}`;
  // A etapa dos filtros: o mesmo cartão, com o conteúdo trocado. Nasce escondida; o script mostra uma etapa por vez
  const etapaDosFiltros = filtrosNoCartao
    ? `<section class="como-ver__etapa" data-etapa="filtros" aria-labelledby="como-ver-filtros" hidden><div class="como-ver__etapa-alto"><button class="cartao-nav__fechar" type="button" data-voltar-ao-ver>${simboloHtml('voltar')}Voltar</button><h3 class="como-ver__etapa-nome" id="como-ver-filtros" tabindex="-1">Filtrar</h3></div>${filtrosNoCartao}</section>`
    : '';
  const cartao = `<div class="como-ver__etapa" data-etapa="ver">${ver}</div>${etapaDosFiltros}`;
  return { botao, fileira, modelo: `<template data-como-ver>${cartao}</template>` };
}

/** As formas que levam aos capítulos: a quarta forma do Explorar e de /capitulos, que é navegação comum */
export const FORMA_DOS_CAPITULOS = { nome: 'Capítulos', simbolo: 'capitulos', sobre: 'Memórias juntadas como num livro' } as const satisfies { nome: string; simbolo: IdDoSimbolo; sobre: string };

/** As quatro formas de ver do Explorar, com os endereços dados, para o Explorar e para /capitulos */
export function formasDoExplorar(endereco: (f: (typeof FORMAS_NO_LUGAR)[number]) => string, atual: Forma | 'capitulos'): OpcaoDeVer[] {
  return [
    ...FORMAS_NO_CARTAO.map((f) => ({ opcao: f.forma, nome: NOMES_DAS_FORMAS[f.forma], href: endereco(f.forma), atual: f.forma === atual, simbolo: f.simbolo, sobre: f.sobre })),
    { nome: FORMA_DOS_CAPITULOS.nome, href: '/capitulos', atual: atual === 'capitulos', simbolo: FORMA_DOS_CAPITULOS.simbolo, sobre: FORMA_DOS_CAPITULOS.sobre },
  ];
}

/** As ordens das listas de dentro de outras páginas: as duas do tempo (as outras ficam no Explorar, linha C) */
export const ORDENS_DAS_LISTAS = ['recentes', 'antigas'] as const satisfies readonly Ordem[];
export type OrdemDaLista = (typeof ORDENS_DAS_LISTAS)[number];
export const lerOrdemDaLista = (p: URLSearchParams): OrdemDaLista => (p.get('ordem') === 'antigas' ? 'antigas' : 'recentes');
/** A ordem no endereço: a padrão, das mais recentes, não vai */
export const ordemNoEndereco = (o: OrdemDaLista): Record<string, string | undefined> => ({ ordem: o === 'antigas' ? 'antigas' : undefined });

/**
 * Os controles de uma lista dentro de outra página (linha C, MEM-51, Gui, 4/12): o capítulo, a época, o tema e a
 * vida da pessoa. A mesma peça do Explorar (comoVerHtml), sem as famílias e sem os capítulos: as formas de ver da
 * lista, as duas ordens do tempo e "Passar no modo TV" com o filtro da página. "extra" é o que fica à vista
 * embaixo, como "Quais fotos" no mural.
 */
export function controlesDaListaHtml(p: { rotulo: string; formas: OpcaoDeVer[]; ordem: OrdemDaLista; enderecoDaOrdem: (o: OrdemDaLista) => string; tv?: string; extra?: string }): string {
  const ordens = ORDENS_DAS_LISTAS.map((o): OpcaoDeVer => ({ opcao: o, nome: NOMES_DAS_ORDENS[o], href: p.enderecoDaOrdem(o), atual: o === p.ordem }));
  const resumo = [p.formas.find((f) => f.atual)?.nome, ORDENS_NO_RESUMO[p.ordem]].filter(Boolean).join(' · ');
  const { botao, fileira, modelo } = comoVerHtml({
    resumo,
    rotulo: p.rotulo,
    formas: p.formas,
    ordens,
    tv: p.tv,
    linhas: p.tv ? [{ nome: 'Passar no modo TV', simbolo: 'tv', href: p.tv }] : [],
  });
  return `<div class="controles controles--lista">${botao}${fileira}${p.extra ?? ''}${modelo}</div>`;
}
