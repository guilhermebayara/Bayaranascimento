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
// pela marca de mudança do acervo (src/lib/servidor/marca-da-copia.ts): qualquer gravação em qualquer tabela do
// acervo sobe a marca, e o pacote guardado deixa de valer na hora. Com a marca igual, o banco é o mesmo, e o que
// a pessoa vê também. Ver "Onde a lista leve fica guardada" em docs/regras/explorar.md.
import { ehEpoca } from '../capitulos';
import type { Tipo } from '../tipos';
import { banco } from './ambiente';
import { buscarNoAcervo } from './busca';
import { parentescosDeQuemOlha } from './parentesco-de-quem-olha';
import type { Usuario } from './permissoes';
import { paraOLeitor, type MemoriaParaOLeitor } from './quem-ve';
import { lerParaAListaLeve, listarCapitulos, listarIntegrantesQueVe, listarMemorias, listarNucleos, listarTemasVisiveis, pessoasQueONaoVe } from './repositorio';
import { TABELA_DA_MARCA } from './marca-da-copia';
import type { BuscaDoPacote, PacoteDoExplorar } from '../explorar-pacote';

declare const __VERSAO_DO_SITE__: string | undefined;

/** A versão do código: um pacote guardado por outra versão do site nunca é usado. */
export const VERSAO_DO_SITE = typeof __VERSAO_DO_SITE__ === 'string' ? __VERSAO_DO_SITE__ : 'local';

/** Por quanto tempo o pacote pode ficar no cache: a marca já o troca a cada gravação; isto só limpa o que sobrou. */
export const VALIDADE_DO_PACOTE = 6 * 60 * 60;

/** Monta o pacote do Explorar para quem olha, direto do banco. */
export async function montarPacote(usuario: Usuario): Promise<PacoteDoExplorar> {
  const [{ memorias, relatos }, capitulos, temas, integrantes, nucleos, naoVe] = await Promise.all([
    lerParaAListaLeve(usuario),
    listarCapitulos(usuario),
    listarTemasVisiveis(usuario),
    listarIntegrantesQueVe(usuario),
    listarNucleos(),
    pessoasQueONaoVe(usuario),
  ]);
  const visto = {
    naoVe,
    capitulosQueVe: new Set(capitulos.map((c) => c.id)),
    temasQueVe: new Set(temas.map((t) => t.id)),
    capitulos,
    relatosVistos: new Set(relatos.map((r) => r.id)),
    comAudio: new Set(relatos.filter((r) => r.comAudio).map((r) => r.memoria)),
    contei: new Set(relatos.filter((r) => r.por === usuario.pessoa).map((r) => r.memoria)),
  };
  const lista: MemoriaParaOLeitor[] = memorias.map((m) => paraOLeitor(m, visto));
  // As pessoas do filtro "Quem estava junto" são as que estão em alguma memória que a pessoa vê, cada uma com o
  // que é para quem olha ("sua mãe"), pela regra de Pessoas
  const presentes = new Set(lista.flatMap((m) => m.integrantes));
  const parentescos = await parentescosDeQuemOlha(usuario, integrantes.filter((i) => presentes.has(i.id)));
  return {
    eu: usuario.pessoa,
    memorias: lista,
    pessoas: integrantes.map((i) => ({ id: i.id, nome: i.nome, apelido: i.apelido, ...(parentescos.has(i.id) ? { parentesco: parentescos.get(i.id)! } : {}) })),
    nucleos: nucleos.map((n) => ({ id: n.id, nome: n.nome, sobrenomes: [...n.sobrenomes] })),
    capitulos: capitulos.map((c) => ({ id: c.id, titulo: c.titulo, modo: c.modo, inicio: c.inicio, fim: c.fim, dentroDe: c.dentroDe, deTodos: ehEpoca(c) })),
    temas: temas.map((t) => ({ id: t.id, nome: t.nome })),
  };
}

const paraHex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');

/** O cache do data center, quando existe (no Cloudflare; nos testes e fora dele, não). */
function cacheDoServidor(): Cache | undefined {
  const c = (globalThis as { caches?: { default?: Cache } }).caches;
  return c?.default;
}

/** A marca de mudança do acervo, ou nada se a tabela ainda não existe. */
async function marcaDoAcervo(): Promise<number | undefined> {
  try {
    const linha = await banco().prepare(`SELECT valor FROM ${TABELA_DA_MARCA} WHERE id = 1`).first<{ valor: number }>();
    return linha?.valor;
  } catch {
    return undefined;
  }
}

/**
 * O pacote do Explorar para quem olha: do cache, quando a marca do acervo é a mesma da última montagem para
 * esta pessoa, e senão do banco (e guardado). A chave leva o endereço do site (produção, homologação e cada
 * prévia têm o seu), a versão do código, a pessoa inteira como o pedido a vê (com o papel e as famílias dela)
 * e a marca. Qualquer falha do cache cai no banco.
 */
export async function pacoteDoExplorar(usuario: Usuario, origem: string): Promise<PacoteDoExplorar> {
  const cache = cacheDoServidor();
  // A marca é lida antes de montar: uma gravação no meio deixa o pacote mais novo que a marca, nunca mais velho
  const marca = cache ? await marcaDoAcervo() : undefined;
  if (!cache || marca === undefined) return montarPacote(usuario);
  let chave: Request | undefined;
  try {
    const quem = paraHex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify([usuario.pessoa, usuario.admin, [...usuario.nucleos].sort(), usuario.nome]))));
    chave = new Request(`${origem}/__lista-leve/${encodeURIComponent(VERSAO_DO_SITE)}/${quem}/${marca}`);
    const guardado = await cache.match(chave);
    if (guardado) return (await guardado.json()) as PacoteDoExplorar;
  } catch {
    // sem cache: monta do banco
  }
  const pacote = await montarPacote(usuario);
  if (chave) {
    try {
      await cache.put(chave, new Response(JSON.stringify(pacote), { headers: { 'Content-Type': 'application/json', 'Cache-Control': `max-age=${VALIDADE_DO_PACOTE}` } }));
    } catch {
      // guardar é só um atalho
    }
  }
  return pacote;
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

/** As fotos todas de cada memória publicada que a pessoa vê, para o mural com todas as fotos (só no servidor). */
export async function fotosDeCadaMemoria(usuario: Usuario) {
  const memorias = await listarMemorias(usuario);
  return new Map(memorias.map((m) => [m.id, m.fotos.map((f) => ({ chave: f.chave, legenda: f.legenda, copias: f.copias }))]));
}

/**
 * O texto que vai na página para o celular: o pacote, os tipos de momento do site (o nome, a cor e o rabisco
 * escolhidos) e a busca. Os tipos saem campo a campo, sem nada além do que a tela desenha.
 */
export function textoParaOCelular({ pacote, tipos, busca }: { pacote: PacoteDoExplorar; tipos: readonly Tipo[]; busca?: BuscaDoPacote }): string {
  const dosTipos = tipos.map((t) => ({ id: t.id, rotulo: t.rotulo, cor: t.cor, corDaPaleta: t.corDaPaleta ?? null, icone: t.icone ?? null }));
  return JSON.stringify({ pacote, tipos: dosTipos, busca }).replace(/</g, '\\u003c');
}
