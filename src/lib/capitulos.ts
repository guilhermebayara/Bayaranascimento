// Capítulos e temas: regras puras, sem banco.
//
// Um capítulo reúne memórias que formam um momento maior. Tem dois modos:
// - reunido: alguém adiciona cada memória, e o período é calculado por elas;
// - por período (modo 'epoca' no banco): tem início e fim, e as memórias entram sozinhas pela data.
//
// Época e capítulo (decisão do Gui, 16/11/2026): o capítulo por período diz de quem é, com pessoas,
// famílias ou os dois. Entram só as memórias do período em que alguma dessas pessoas está ou que são
// de uma dessas famílias. Sem ninguém marcado, ele é uma época, que vale para a família inteira, como
// a pandemia: entra tudo o que aconteceu no período.

import { problemaNaData } from './datas';
import { alcanca } from './servidor/quem-ve';

export interface DataSolta {
  ano: number;
  mes?: number | null;
  dia?: number | null;
}

export interface Capitulo {
  id: string;
  titulo: string;
  abertura: string | null;
  /** 'epoca' é o capítulo por período; o nome ficou no banco */
  modo: 'reunido' | 'epoca';
  inicio: DataSolta | null;
  fim: DataSolta | null;
  /** capítulo maior em que este está, quando houver. No máximo dois níveis. */
  dentroDe: string | null;
  visibilidade: 'todos' | 'nucleos';
  nucleos: string[];
  criadoPor: string;
  temas: string[];
  /** de quem é o capítulo por período: as pessoas. Vazio junto com `familias` quer dizer época, de todos. */
  pessoas: string[];
  /** de quem é o capítulo por período: as famílias (ids de núcleo) */
  familias: string[];
}

export interface Tema {
  id: string;
  nome: string;
}

/** Número comparável: a parte que falta vale o começo (ou o fim) do período. */
function ordem(d: DataSolta, fimDoPeriodo: boolean): number {
  const mes = d.mes ?? (fimDoPeriodo ? 12 : 1);
  const dia = d.dia ?? (fimDoPeriodo ? 31 : 1);
  return d.ano * 10000 + mes * 100 + dia;
}

/**
 * A data cai dentro do período? Quem só sabe o ano entra se o ano inteiro
 * tocar o período. Sem fim, o período segue aberto.
 */
export function dentroDoPeriodo(data: DataSolta, inicio: DataSolta, fim: DataSolta | null): boolean {
  const comeca = ordem(data, false);
  const termina = ordem(data, true);
  if (termina < ordem(inicio, false)) return false;
  if (fim && comeca > ordem(fim, true)) return false;
  return true;
}

/** O capítulo por período sem pessoas nem famílias é uma época: vale para a família inteira. */
export function ehEpoca(c: Pick<Capitulo, 'modo'> & Partial<Pick<Capitulo, 'pessoas' | 'familias'>>): boolean {
  return c.modo === 'epoca' && (c.pessoas?.length ?? 0) + (c.familias?.length ?? 0) === 0;
}

/** O que a regra precisa saber de uma memória para dizer se ela é de um capítulo. */
export interface MemoriaParaCapitulo extends DataSolta {
  /** capítulos reunidos em que a memória foi colocada */
  capitulos: string[];
  /** quem estava */
  integrantes?: string[];
  /** as famílias da memória */
  nucleos?: string[];
}

/**
 * A memória é deste capítulo? No reunido, se foi colocada nele. No por período, se a data cai
 * dentro do período e, quando o capítulo é de alguém, se alguma dessas pessoas está nela ou se ela
 * é de uma dessas famílias. Vale para a página do capítulo, a lista de capítulos, a ficha da memória
 * e a linha do tempo.
 */
export function memoriaDoCapitulo(
  m: MemoriaParaCapitulo,
  c: Pick<Capitulo, 'id' | 'modo' | 'inicio' | 'fim'> & Partial<Pick<Capitulo, 'pessoas' | 'familias'>>,
  filhos: readonly string[] = [],
): boolean {
  if (c.modo === 'reunido') return m.capitulos.some((id) => id === c.id || filhos.includes(id));
  if (!c.inicio || !dentroDoPeriodo(m, c.inicio, c.fim)) return false;
  if (ehEpoca(c)) return true;
  const pessoas = c.pessoas ?? [];
  const familias = c.familias ?? [];
  return (m.integrantes ?? []).some((p) => pessoas.includes(p)) || (m.nucleos ?? []).some((n) => familias.includes(n));
}

/**
 * memoriaDoCapitulo em SQL. `capitulo` contém o capítulo em JSON e `filhos` a lista JSON dos ids
 * de dentro que o leitor vê. Lista vazia é comFilhos=false. A visibilidade da memória vem de quem-ve.ts.
 */
export function sqlMemoriaDoCapitulo(m = 'm', capitulo = '?2', filhos = "'[]'", modo?: Capitulo['modo'], vinculo?: string): string {
  const c = (campo: string) => `json_extract(${capitulo}, '$.${campo}')`;
  const ordem = (data: string, fim: boolean) => `COALESCE(${data}.ano, 0) * 10000 + COALESCE(${data}.mes, ${fim ? 12 : 1}) * 100 + COALESCE(${data}.dia, ${fim ? 31 : 1})`;
  const dataC = (campo: string, fim: boolean) => `${c(`${campo}.ano`)} * 10000 + COALESCE(${c(`${campo}.mes`)}, ${fim ? 12 : 1}) * 100 + COALESCE(${c(`${campo}.dia`)}, ${fim ? 31 : 1})`;
  const pertence = (v: string) => `(${v}.capitulo_id = ${c('id')} OR ${v}.capitulo_id IN (SELECT value FROM json_each(${filhos})))`;
  // Quando a consulta já juntou os vínculos, confere a mesma regra nessa linha, sem remontar
  // o conjunto inteiro para cada memória. O DISTINCT de quem chama reúne os vínculos repetidos.
  const reunido = vinculo
    ? `${vinculo}.memoria_id = ${m}.id AND ${pertence(vinculo)} AND EXISTS (SELECT 1 FROM capitulos ativo WHERE ativo.id = ${vinculo}.capitulo_id AND ativo.excluido_em IS NULL)`
    : `${m}.id IN (SELECT cm.memoria_id FROM capitulo_memorias cm JOIN capitulos ativo ON ativo.id = cm.capitulo_id
      WHERE ativo.excluido_em IS NULL AND ${pertence('cm')})`;
  const periodo = `${c('inicio.ano')} IS NOT NULL
    AND (${ordem(m, true)}) >= (${dataC('inicio', false)})
    AND (${c('fim.ano')} IS NULL OR (${ordem(m, false)}) <= (${dataC('fim', true)}))
    AND (COALESCE(json_array_length(${c('pessoas')}), 0) + COALESCE(json_array_length(${c('familias')}), 0) = 0
      OR EXISTS (SELECT 1 FROM memoria_integrantes mi WHERE mi.memoria_id = ${m}.id AND mi.integrante_id IN (SELECT value FROM json_each(${c('pessoas')})))
      OR EXISTS (SELECT 1 FROM memoria_nucleos mn2 WHERE mn2.memoria_id = ${m}.id AND mn2.nucleo_id IN (SELECT value FROM json_each(${c('familias')}))))`;
  return modo === 'reunido' ? reunido : modo === 'epoca' ? periodo : `(CASE WHEN ${c('modo')} = 'reunido' THEN ${reunido} ELSE ${periodo} END)`;
}

/**
 * A escolha "Como as memórias entram?" do formulário. No banco, época e capítulo por período são o
 * mesmo modo ('epoca'): a época é o que não tem ninguém marcado.
 */
export type ModoDoFormulario = 'reunido' | 'periodo' | 'epoca';

export function modoNoFormulario(c: (Pick<Capitulo, 'modo'> & Partial<Pick<Capitulo, 'pessoas' | 'familias'>>) | undefined): ModoDoFormulario {
  if (!c || c.modo === 'reunido') return 'reunido';
  return ehEpoca(c) ? 'epoca' : 'periodo';
}

export function lerModoDoFormulario(valor: string): ModoDoFormulario {
  return valor === 'periodo' || valor === 'epoca' ? valor : 'reunido';
}

/** "Época", "Capítulo por período" ou "Capítulo", para o selo da página. */
export function nomeDoModo(c: Pick<Capitulo, 'modo'> & Partial<Pick<Capitulo, 'pessoas' | 'familias'>>): string {
  if (ehEpoca(c)) return 'Época';
  return c.modo === 'epoca' ? 'Capítulo por período' : 'Capítulo';
}

/** Período de um capítulo reunido: da primeira à última memória que quem olha pode ver. */
export function periodoDasMemorias(memorias: DataSolta[]): { inicio: DataSolta; fim: DataSolta } | null {
  if (memorias.length === 0) return null;
  const ordenadas = [...memorias].sort((a, b) => ordem(a, false) - ordem(b, false));
  return { inicio: ordenadas[0], fim: ordenadas[ordenadas.length - 1] };
}

/** Como um período se sobrepõe a outro: inteiro, em parte, ou nada. */
export function sobreposicao(
  dentro: { inicio: DataSolta; fim: DataSolta | null },
  fora: { inicio: DataSolta; fim: DataSolta | null },
): 'inteiro' | 'parte' | 'nada' {
  const a0 = ordem(dentro.inicio, false);
  const a1 = dentro.fim ? ordem(dentro.fim, true) : Infinity;
  const b0 = ordem(fora.inicio, false);
  const b1 = fora.fim ? ordem(fora.fim, true) : Infinity;
  if (a1 < b0 || a0 > b1) return 'nada';
  return a0 >= b0 && a1 <= b1 ? 'inteiro' : 'parte';
}

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const curta = (d: DataSolta, comDia: boolean) => (d.mes ? `${comDia && d.dia ? `${d.dia} de ` : ''}${MESES[d.mes - 1]} de ${d.ano}` : String(d.ano));

/**
 * "2019 a 2021", "mar de 2020 em diante", "2026". `comDia` mostra o dia, quando há ("11 de mar de 2020
 * em diante"): vale para as datas do próprio capítulo por período e da época. O período do capítulo
 * reunido vem das memórias e fica sem o dia.
 */
export function formatarPeriodo(inicio: DataSolta | null, fim: DataSolta | null, aberto = false, comDia = false): string {
  if (!inicio) return '';
  if (!fim) return aberto ? `${curta(inicio, comDia)} em diante` : curta(inicio, comDia);
  const a = curta(inicio, comDia);
  const b = curta(fim, comDia);
  return a === b ? a : `${a} a ${b}`;
}

/**
 * As datas do capítulo por período e da época, como chegam do formulário: o ano, e o mês e o dia
 * opcionais, como as outras datas do site (pedido do Gui, 18/11/2026: para alguns capítulos, o dia faz
 * diferença). O início é obrigatório e o fim pode ficar em aberto. Devolve o erro, se houver.
 */
export function lerPeriodoDoCapitulo(
  campos: Record<'inicioAno' | 'inicioMes' | 'inicioDia' | 'fimAno' | 'fimMes' | 'fimDia', number | undefined>,
  anoAtual: number,
  epoca: boolean,
): { inicio: DataSolta; fim: DataSolta | undefined } | { erro: string } {
  const invalida = `Confira as datas. Os anos precisam estar entre 1800 e ${anoAtual}.`;
  const ler = (prefixo: 'inicio' | 'fim'): DataSolta | undefined | { erro: string } => {
    const ano = campos[`${prefixo}Ano`];
    const mes = campos[`${prefixo}Mes`];
    const dia = campos[`${prefixo}Dia`];
    if (ano === undefined) return mes || dia ? { erro: invalida } : undefined;
    if (!Number.isInteger(ano) || ano < 1800 || ano > anoAtual) return { erro: invalida };
    if (mes !== undefined && (!Number.isInteger(mes) || mes < 1 || mes > 12)) return { erro: invalida };
    if (dia !== undefined && !Number.isInteger(dia)) return { erro: invalida };
    const problema = problemaNaData(ano, mes, dia);
    if (problema) return { erro: problema };
    return { ano, mes: mes ?? null, dia: dia ?? null };
  };
  const inicio = ler('inicio');
  const fim = ler('fim');
  if (inicio && 'erro' in inicio) return inicio;
  if (fim && 'erro' in fim) return fim;
  if (!inicio) return { erro: epoca ? 'Uma época precisa de um ano de início.' : 'Um capítulo por período precisa de um ano de início.' };
  // Só compara o que as duas datas sabem: "2020" e "mar de 2020" não se contradizem
  const ordemComum = (d: DataSolta, outra: DataSolta) =>
    d.ano * 10000 + (d.mes && outra.mes ? d.mes : 0) * 100 + (d.mes && outra.mes && d.dia && outra.dia ? d.dia : 0);
  if (fim && ordemComum(fim, inicio) < ordemComum(inicio, fim)) return { erro: 'O período não pode terminar antes de começar.' };
  return { inicio, fim };
}

export interface QuemOlha {
  pessoa: string;
  admin: boolean;
  nucleos: string[];
}

/** O capítulo tem visibilidade própria, que vale para título e abertura. As memórias mantêm cada uma a sua. */
export function podeVerCapitulo(usuario: QuemOlha, c: Pick<Capitulo, 'visibilidade' | 'nucleos'>): boolean {
  return alcanca(c, usuario.nucleos);
}

/**
 * Um capítulo pode ficar dentro de outro, com no máximo dois níveis: o de fora
 * não pode estar dentro de ninguém, e o de dentro não pode ter capítulos próprios.
 */
export function validarAninhamento(capitulo: { id?: string; temFilhos: boolean }, pai: Pick<Capitulo, 'id' | 'dentroDe'> | undefined): string | undefined {
  if (!pai) return undefined;
  if (pai.id === capitulo.id) return 'Um capítulo não pode ficar dentro dele mesmo.';
  if (pai.dentroDe) return 'Esse capítulo já está dentro de outro. São no máximo dois níveis.';
  if (capitulo.temFilhos) return 'Este capítulo já tem capítulos dentro dele, então não pode entrar em outro.';
  return undefined;
}

/**
 * De quem é o capítulo por período, como chegou do formulário: sem repetição, e só pessoas e
 * famílias que existem no acervo. Devolve o erro, se houver.
 */
export function lerDeQuem(
  pedido: { pessoas: string[]; familias: string[] },
  existentes: { pessoas: Set<string>; familias: Set<string> },
): { pessoas: string[]; familias: string[] } | { erro: string } {
  const pessoas = [...new Set(pedido.pessoas.map((p) => p.trim()).filter(Boolean))];
  const familias = [...new Set(pedido.familias.map((f) => f.trim()).filter(Boolean))];
  if (pessoas.length > 60 || familias.length > 20) return { erro: 'São pessoas ou famílias demais para um capítulo.' };
  if (pessoas.some((p) => !existentes.pessoas.has(p))) return { erro: 'Uma das pessoas marcadas não está no acervo.' };
  if (familias.some((f) => !existentes.familias.has(f))) return { erro: 'Uma das famílias marcadas não existe.' };
  return { pessoas, familias };
}

/** "Viagens, casas onde moramos" → nomes limpos, sem repetição. */
export function lerTemas(texto: string): string[] {
  const vistos = new Set<string>();
  const nomes: string[] = [];
  for (const parte of texto.split(/[,;\n]/)) {
    const nome = parte.trim().replace(/\s+/g, ' ').slice(0, 40);
    const chave = nome.toLowerCase();
    if (nome && !vistos.has(chave)) {
      vistos.add(chave);
      nomes.push(nome);
    }
  }
  return nomes.slice(0, 12);
}

// --- A página do capítulo (respostas do Gui ao QA de design de 17/11/2026) ----------------------

/**
 * As formas de ver as memórias na página do capítulo (P69): a linha do tempo do Explorar, que é o padrão,
 * o mural e a lista. A escolha fica no endereço, em `ver`, como na página da pessoa. Os marcos numerados
 * saíram (uma linha do tempo só, Gui, 19/11 e 8/12): o endereço antigo `?ver=marcos` cai na linha do tempo.
 */
export const FORMAS_DO_CAPITULO = ['linha', 'mural', 'lista'] as const;
export type FormaDoCapitulo = (typeof FORMAS_DO_CAPITULO)[number];
export const NOMES_DAS_FORMAS_DO_CAPITULO: Record<FormaDoCapitulo, string> = { linha: 'Linha do tempo', mural: 'Mural de fotos', lista: 'Lista' };

export function lerFormaDoCapitulo(p: URLSearchParams): FormaDoCapitulo {
  const ver = p.get('ver');
  return FORMAS_DO_CAPITULO.find((f) => f === ver) ?? 'linha';
}

/** O endereço da página do capítulo em cada forma de ver. A linha do tempo, que é o padrão, não vai no endereço. */
export function enderecoDoCapitulo(id: string, forma: FormaDoCapitulo = 'linha', mais: Record<string, string | undefined> = {}): string {
  const p = new URLSearchParams();
  if (forma !== 'linha') p.set('ver', forma);
  for (const [nome, valor] of Object.entries(mais)) if (valor) p.set(nome, valor);
  return `/capitulos/${id}${p.size > 0 ? `?${p}` : ''}`;
}

/** O título da parte das memórias (P71): a época não é capítulo. */
export function tituloDasMemorias(c: Pick<Capitulo, 'modo'> & Partial<Pick<Capitulo, 'pessoas' | 'familias'>>, quantas: number): string {
  if (quantas === 0) return 'Memórias';
  return ehEpoca(c) ? 'Memórias da época' : 'Memórias do capítulo';
}

/**
 * O que a linha de "Aconteceu neste período" diz de cada capítulo (P73): só a exceção. No acervo
 * real, o raro é o que atravessa a borda do capítulo (resposta do Gui à 46-N9, 17/11/2026): o que
 * aconteceu em parte é marcado, e o que coube inteiro no período fica sem nada.
 */
export function detalheDoCruzamento(como: 'inteiro' | 'parte'): string | undefined {
  return como === 'parte' ? 'em parte neste período' : undefined;
}

// --- Editar capítulo: as memórias (P78 do QA de design de 17/11/2026) ---------------------------

/** As memórias para marcar: as que já estão no capítulo primeiro, sem mexer na ordem dentro de cada grupo. */
export function ordemDeMarcar<M extends { capitulos: string[] }>(memorias: M[], capitulo: string): M[] {
  return [...memorias.filter((m) => m.capitulos.includes(capitulo)), ...memorias.filter((m) => !m.capitulos.includes(capitulo))];
}

const semAcento = (texto: string) => texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/**
 * O que a linha da busca leva fora da vista, além do título e da data: os nomes de quem estava e o lugar (T4 da QA
 * de UX de 6/12/2026, MEM-67). O nome de quem quem olha não vê chega vazio e fica de fora.
 */
export function textoDaBusca(nomes: (string | undefined)[], lugar: string | null): string {
  return [...nomes, lugar].filter(Boolean).join(' · ');
}

/** A busca de memória acha por qualquer pedaço do título, da data, de quem estava ou do lugar, sem ligar para acento nem maiúscula. Cada palavra do termo precisa aparecer. */
export function achaNaBusca(texto: string, termo: string): boolean {
  const onde = semAcento(texto);
  const palavras = semAcento(termo).split(/\s+/).filter(Boolean);
  return palavras.length > 0 && palavras.every((p) => onde.includes(p));
}

// --- A linha de um capítulo no sumário e na página do tema (P83) --------------------------------

/**
 * O período e a conta das memórias de um capítulo, entre as que quem olha pode ver: o que a linha
 * do sumário mostra. No reunido contam as memórias dele e as dos capítulos de dentro.
 */
export function resumoDoCapitulo<M extends MemoriaParaCapitulo>(c: Capitulo, capitulos: Capitulo[], memorias: M[]): { periodo: string; ordem: number; memorias: number } {
  const ids = new Set([c.id, ...capitulos.filter((x) => x.dentroDe === c.id).map((x) => x.id)]);
  const dele = memorias.filter((m) => memoriaDoCapitulo(m, c, [...ids]));
  const p = c.modo === 'epoca' ? (c.inicio ? { inicio: c.inicio, fim: c.fim } : null) : periodoDasMemorias(dele);
  return {
    periodo: p ? formatarPeriodo(p.inicio, p.fim, c.modo === 'epoca', c.modo === 'epoca') : '',
    // O dia do capítulo por período entra como fração, para dois do mesmo mês seguirem a ordem do dia
    ordem: p ? p.inicio.ano * 100 + (p.inicio.mes ?? 0) + (c.modo === 'epoca' && p.inicio.mes ? (p.inicio.dia ?? 0) / 100 : 0) : 999999,
    memorias: dele.length,
  };
}

/** Junta nomes como numa frase: "Bayara", "Bayara e Bracarense", "Bayara, Nascimento e Bracarense". */
function emFrase(nomes: string[]): string {
  return nomes.length > 1 ? `${nomes.slice(0, -1).join(', ')} e ${nomes.at(-1)}` : (nomes[0] ?? '');
}

/**
 * O valor de sempre do recolhido do capítulo (resposta 8A do Gui à crítica dos formulários; MEM-23): onde o
 * capítulo se encaixa, os temas, quando há, e quem vê, numa linha. "Solto · toda a família vê" é o capítulo
 * que ninguém mexeu. Vale no servidor, que escreve a linha, e no navegador, que a acompanha.
 */
export function valorDoRecolhido(escolha: { maior?: string; temas: string; so: boolean; familias: string[] }): string {
  const temas = escolha.temas.split(',').map((t) => t.trim()).filter(Boolean).join(', ');
  const quemVe = !escolha.so ? 'toda a família vê' : escolha.familias.length === 0 ? 'só as famílias marcadas veem' : `só ${emFrase(escolha.familias)} ${escolha.familias.length > 1 ? 'veem' : 'vê'}`;
  return [escolha.maior ? `Dentro de “${escolha.maior}”` : 'Solto', ...(temas ? [`temas: ${temas}`] : []), quemVe].join(' · ');
}
