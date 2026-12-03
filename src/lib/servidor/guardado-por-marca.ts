// O que se monta por pessoa e se guarda no cache do data center pela marca do acervo (correção da revisão
// MEM-47, achado A; docs/regras/explorar.md, "Onde a lista leve fica guardada").
//
// A marca de mudança do acervo (src/lib/servidor/marca-da-copia.ts) sobe a cada gravação em qualquer tabela do
// acervo. Com a marca igual, o banco é o mesmo, e o que a pessoa vê também. A invariante desta peça: o que fica
// guardado sob uma marca nunca é mais velho que ela. Para isso:
// - a marca é lida agora, sem a guarda por pedido (lerAgora, em ambiente.ts), antes de qualquer leitura da
//   montagem;
// - o middleware pode ler a marca antes do aquecimento e confirmá-la ao usar o cache. Se mudou, o pedido
//   não guarda nada. Sem essa primeira leitura, antes de montar o pedido esquece o que já leu: toda leitura da
//   montagem vai ao banco depois da marca. Uma gravação no meio deixa o guardado mais novo que a marca, e a
//   marca nova, que essa gravação subiu, já tem outra chave;
// - o guardado é usado só com a marca de agora: acertar a chave não lê mais nada.
// O Explorar usa para o pacote da lista leve; o Início (MEM-48) pode usar para o dele, com outro nome.
import { apelidosDoPedido, esquecerAsLeiturasDoPedido, guardarApelidosDoPedido, guardarMarcaAntesDoAquecimento, lerAgora, marcaAntesDoAquecimento, type MarcaDoPedido } from './ambiente';
import { TABELA_DA_MARCA } from './marca-da-copia';
import { listarMeusApelidos } from './repositorio';
import type { Usuario } from './permissoes';

declare const __VERSAO_DO_SITE__: string | undefined;

/** A versão do código: o que foi guardado por outra versão do site nunca é usado. */
export const VERSAO_DO_SITE = typeof __VERSAO_DO_SITE__ === 'string' ? __VERSAO_DO_SITE__ : 'local';

const paraHex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');

/** O cache do data center, quando existe (no Cloudflare; nos testes e fora dele, não). */
function cacheDoServidor(): Cache | undefined {
  const c = (globalThis as { caches?: { default?: Cache } }).caches;
  return c?.default;
}

/** A marca de mudança do acervo agora, ou nada se a tabela ainda não existe. */
export async function marcaDeAgora(tipo: MarcaDoPedido['tipo']): Promise<number | undefined> {
  try {
    return (await lerAgora<{ valor: number }>(`SELECT ${tipo === 'pacote' ? 'valor - fora_do_pacote' : 'valor'} AS valor FROM ${TABELA_DA_MARCA} WHERE id = 1`))?.valor;
  } catch {
    return undefined;
  }
}

/** A primeira marca delimita as leituras que o middleware vai adiantar para a página. */
export async function abrirLeiturasPorMarca(tipo: MarcaDoPedido['tipo']) {
  if (!cacheDoServidor()) return;
  const marca = await marcaDeAgora(tipo);
  esquecerAsLeiturasDoPedido();
  guardarMarcaAntesDoAquecimento({ tipo, valor: marca ?? null });
}

export interface GuardadoPorMarca<T> {
  /** O nome do que se guarda, no endereço da chave (só letras, números e hífen). */
  nome: string;
  tipoDeMarca?: MarcaDoPedido['tipo'];
  /** Quem olha: a pessoa inteira como o pedido a vê, com o papel e as famílias. */
  usuario: Usuario;
  /** Entradas do cálculo que podem mudar sem gravação no acervo. Entram no resumo da chave. */
  contexto?: readonly (string | boolean | number | null)[];
  /** O endereço do site: produção, homologação e cada prévia têm o seu. */
  origem: string;
  /** Por quanto tempo pode ficar no cache, em segundos: a marca já troca a chave; isto só limpa o que sobrou. */
  validade: number;
  /** Monta do banco. Toda leitura dela vai ao banco depois da marca. */
  montar: () => Promise<T>;
}

/**
 * O que `montar` devolve para quem olha: do cache, quando já foi montado com a marca de agora para esta pessoa,
 * e senão do banco (e guardado). A chave leva o endereço do site, o nome, a versão do código, um resumo da pessoa
 * (sem o nome dela) e a marca. Sem cache, ou sem a marca, monta sem guardar. Qualquer falha do cache cai no banco.
 */
export async function guardadoPorMarca<T>({ nome, usuario, origem, validade, montar, contexto = [], tipoDeMarca = 'acervo' }: GuardadoPorMarca<T>): Promise<T> {
  const cache = cacheDoServidor();
  if (!cache) return montar();
  const marca = await marcaDeAgora(tipoDeMarca);
  if (marca === undefined) return montar();
  const inicial = marcaAntesDoAquecimento();
  async function descartarAquecimento() {
    esquecerAsLeiturasDoPedido();
    if (apelidosDoPedido()) guardarApelidosDoPedido(await listarMeusApelidos(usuario.pessoa));
  }
  // A própria resposta já precisa refletir uma restrição feita durante o aquecimento.
  if (inicial && (inicial.tipo !== tipoDeMarca || inicial.valor !== marca)) {
    await descartarAquecimento();
    return montar();
  }
  let chave: Request | undefined;
  try {
    const quem = paraHex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify([usuario.pessoa, usuario.admin, [...usuario.nucleos].sort(), usuario.nome, ...contexto]))));
    chave = new Request(`${origem}/__${nome}/${encodeURIComponent(VERSAO_DO_SITE)}/${quem}/${marca}`);
    const guardado = await cache.match(chave);
    if (guardado) return (await guardado.json()) as T;
  } catch {
    // sem cache: monta do banco
  }
  // O que o pedido leu antes da marca (o aquecimento do começo) pode ser mais velho que ela: a montagem lê de novo
  if (inicial === undefined) await descartarAquecimento();
  const montado = await montar();
  if (chave) {
    try {
      await cache.put(chave, new Response(JSON.stringify(montado), { headers: { 'Content-Type': 'application/json', 'Cache-Control': `max-age=${validade}` } }));
    } catch {
      // guardar é só um atalho
    }
  }
  return montado;
}
