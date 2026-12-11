// A lista leve do Explorar (sessão D2, 03/12/2026; docs/regras/explorar.md, "A lista leve").
//
// A página do Explorar traz, junto com o pedaço da tela que o servidor desenha, tudo o que o celular precisa
// para filtrar, ordenar, trocar a forma de ver, trocar a família e sortear sem pedir a página de novo: as
// memórias que a pessoa vê, cada uma projetada por paraOLeitor (src/lib/servidor/quem-ve.ts), e os nomes das
// pessoas, das famílias, dos capítulos e dos temas que ela vê. Nada daqui sai sem passar por quem vê o quê:
// - as memórias vêm de lerParaAListaLeve (sqlVeMemoria: o rascunho só de quem criou, a restrita só de quem é
//   da família, nada da lixeira) e saem por paraOLeitor, campo a campo;
// - as pessoas são as de listarIntegrantesQueVe (sem quem só existe num laço privado de outra pessoa);
// - os capítulos são os de listarCapitulos (podeVerCapitulo), sem as pessoas e as famílias de quem é cada um:
//   de que capítulos cada memória é já vem calculado em paraOLeitor;
// - os temas são os de listarTemasVisiveis.
//
// O pacote fica guardado no cache do Cloudflare (o do data center, que só o próprio servidor lê), por pessoa e
// pela marca do pacote: toda gravação que possa mudar um campo da lista troca a chave. O pacote guardado nunca é mais velho que a
// marca da chave dele. Ver "Onde a lista leve fica guardada" em docs/regras/explorar.md.
import { pessoasParaLeitura } from '../ex-casal';
import { ehEpoca } from '../capitulos';
import type { Tipo } from '../tipos';
import { buscarNoAcervo } from './busca';
import { parentescosDeQuemOlha } from './parentesco-de-quem-olha';
import type { Usuario } from './permissoes';
import { FOTOS_NA_LISTA_LEVE, paraOLeitor, type MemoriaParaOLeitor } from './quem-ve';
import { comoOsExesAparecem, lerParaAListaLeve, listarCapitulos, listarIntegrantesQueVe, listarNucleos, listarTemasVisiveis, pessoasQueONaoVe } from './repositorio';
import { guardadoPorMarca } from './guardado-por-marca';
import type { BuscaDoPacote, PacoteDoExplorar } from '../explorar-pacote';

/** Por quanto tempo o pacote pode ficar no cache: a marca já o troca a cada gravação; isto só limpa o que sobrou. */
export const VALIDADE_DO_PACOTE = 6 * 60 * 60;

/** Monta o pacote do Explorar para quem olha, direto do banco. */
export async function montarPacote(usuario: Usuario, todasAsFotos = false): Promise<PacoteDoExplorar> {
  const [{ memorias, relatos }, capitulos, temas, todos, nucleos, naoVe, exes] = await Promise.all([
    lerParaAListaLeve(usuario),
    listarCapitulos(usuario),
    listarTemasVisiveis(usuario),
    listarIntegrantesQueVe(usuario),
    listarNucleos(),
    pessoasQueONaoVe(usuario),
    comoOsExesAparecem(usuario),
  ]);
  const integrantes = pessoasParaLeitura(todos, exes);
  // O código da pessoa costuma conter o nome. O celular recebe outra referência para as marcas discretas.
  const discretos = new Map(integrantes.filter(i => exes.has(i.id)).map((i, n) => [i.id, `:discreto:${n}`]));

  const visto = {
    naoVe,
    capitulosQueVe: new Set(capitulos.map((c) => c.id)),
    temasQueVe: new Set(temas.map((t) => t.id)),
    capitulos,
    relatosVistos: new Set(relatos.map((r) => r.id)),
    comAudio: new Set(relatos.filter((r) => r.comAudio).map((r) => r.memoria)),
    contei: new Set(relatos.filter((r) => r.por === usuario.pessoa).map((r) => r.memoria)),
  };
  const lista: MemoriaParaOLeitor[] = memorias.map((m) => {
    const ficha = paraOLeitor(m, visto, todasAsFotos && m.situacao === 'publicada');
    ficha.integrantes = ficha.integrantes.filter(id => exes.get(id) !== 'fora').map(id => discretos.get(id) ?? id);
    return ficha;
  });
  // As pessoas do filtro "Quem estava junto" são as que estão em alguma memória que a pessoa vê, cada uma com o
  // que é para quem olha ("sua mãe"), pela regra de Pessoas
  const presentes = new Set(lista.flatMap((m) => m.integrantes));
  const parentescos = await parentescosDeQuemOlha(usuario, integrantes.filter((i) => presentes.has(i.id)));
  return {
    eu: usuario.pessoa,
    memorias: lista,
    pessoas: integrantes.map((i) => ({ id: discretos.get(i.id) ?? i.id, nome: i.nome, apelido: i.apelido, ...(parentescos.has(i.id) ? { parentesco: parentescos.get(i.id)! } : {}) })),
    nucleos: nucleos.map((n) => ({ id: n.id, nome: n.nome, sobrenomes: [...n.sobrenomes] })),
    // O capítulo de cima só vai quando a pessoa o vê; senão, o de dentro fica como ficaria sem ele, igual à página
    // do capítulo (achado B da revisão MEM-47)
    capitulos: capitulos.map((c) => ({ id: c.id, titulo: c.titulo, modo: c.modo, inicio: c.inicio, fim: c.fim, dentroDe: c.dentroDe && visto.capitulosQueVe.has(c.dentroDe) ? c.dentroDe : null, deTodos: ehEpoca(c) })),
    temas: temas.map((t) => ({ id: t.id, nome: t.nome })),
  };
}

/**
 * O pacote do Explorar para quem olha: do cache, quando já foi montado com a marca de agora para esta pessoa, e
 * senão do banco (e guardado), por guardadoPorMarca (src/lib/servidor/guardado-por-marca.ts): o pacote guardado
 * nunca é mais velho que a marca da chave dele.
 */
export function pacoteDoExplorar(usuario: Usuario, origem: string, todasAsFotos = false): Promise<PacoteDoExplorar> {
  return guardadoPorMarca({ nome: todasAsFotos ? 'mural-todas-as-fotos' : 'lista-leve', contexto: ['exes-1'], tipoDeMarca: 'pacote', usuario, origem, validade: VALIDADE_DO_PACOTE, montar: () => montarPacote(usuario, todasAsFotos) });
}

/**
 * O que a busca do endereço acha (src/lib/servidor/busca.ts, a mesma de /busca), só entre as memórias do pacote:
 * os ids e o porquê de cada um. O celular filtra a lista leve com eles enquanto a busca não muda.
 */
export async function buscaDoPacote(usuario: Usuario, tipos: readonly Tipo[], q: string, pacote: PacoteDoExplorar): Promise<BuscaDoPacote> {
  const noPacote = new Set(pacote.memorias.map((m) => m.id));
  const { achados } = await buscarNoAcervo(usuario, tipos, q);
  return { q, achados: achados.filter((a) => noPacote.has(a.id)).map((a) => ({ id: a.id, motivos: a.motivos })) };
}

/**
 * O texto que vai na página para o celular: o pacote, os tipos de momento do site (o nome, a cor e o rabisco
 * escolhidos) e a busca. Os tipos saem campo a campo, sem nada além do que a tela desenha.
 */
export function textoParaOCelular({ pacote, tipos, busca }: { pacote: PacoteDoExplorar; tipos: readonly Tipo[]; busca?: BuscaDoPacote }): string {
  const dosTipos = tipos.map((t) => ({ id: t.id, rotulo: t.rotulo, cor: t.cor, corDaPaleta: t.corDaPaleta ?? null, icone: t.icone ?? null }));
  // A versão integral serve ao HTML do mural. O contrato do JSON é sempre o da lista leve.
  const memorias = pacote.memorias.map(m => m.fotos.length > FOTOS_NA_LISTA_LEVE ? { ...m, fotos: m.fotos.slice(0, FOTOS_NA_LISTA_LEVE) } : m);
  return JSON.stringify({ pacote: { ...pacote, memorias }, tipos: dosTipos, busca }).replace(/</g, '\\u003c');
}
