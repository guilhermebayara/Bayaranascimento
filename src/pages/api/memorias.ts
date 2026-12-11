// Cria ou atualiza uma memória: a ficha, as fotos já enviadas, pessoas novas,
// núcleos, visibilidade e, se houver, o relato de quem está registrando.
import type { APIRoute } from 'astro';
import { z } from 'astro/zod';
import { lerTemas } from '../../lib/capitulos';
import { SEM_ANO } from '../../lib/datas';
import { mensagemDaPessoaPrivada } from '../../lib/memoria';
import { TIPO_OUTRO } from '../../lib/tipos';
import { AUDIOS_POR_RELATO } from '../../lib/audios';
import { MENSAGENS_POR_RELATO, paragrafos, soAcrescentou, textoDasMensagens, type Mensagem } from '../../lib/conversa';
import { pessoasComAcesso } from '../../lib/servidor/acesso';
import { arrumarTexto, codigoDaIntencao, codigoNovo, codigosDaIntencao, criarSlug, slugUnico, validarData } from '../../lib/servidor/conteudo';
import { avisosDeQuemEstava, mudancaDeQuemVe } from '../../lib/servidor/avisos';
import { erro, json, mesmaOrigem } from '../../lib/servidor/http';
import { recadoDaValidacao } from '../../lib/servidor/recados-de-validacao';
import { alcanceDaCorrecao, mudancaDeConteudo, podeEditarMemoria, podeEscreverRelato, podeMudarQuemVe, podeRemoverFoto, publicoMudou, validarFamiliasDaMemoria, validarVisibilidade } from '../../lib/servidor/permissoes';
import {
  acompanharConversa,
  atualizarMemoria,
  comandoDeCriarIntegrante,
  comandosDeAbrirLacosPrivados,
  comandosDoRelato,
  comandosDosAvisos,
  criarMemoria,
  resolverTemas,
  type Comando,
  listarCapitulos,
  idsDeMemorias,
  codigosOcupadosDePessoas,
  exesForaDoSeletor,
  sinalDosExes,
  RECADO_EX_MUDOU,
  listarIntegrantesQueVe,
  listarIntegrantesParaMarcar,
  listarNucleos,
  obterFotos,
  obterMemoria,
  obterRelato,
  obterRelatoRegistradoPor,
  listarMensagensGravadas,
  type DadosDaMemoria,
  type Memoria,
  type Relato,
  audiosQueEntram,
  comandosDasMensagens,
  comandosDosAudios,
  pessoasQueSoVoceVe,
  chaveDoEnvioUnico,
  codigoRepetido,
  comandosDoEnvio,
  comandoDaEtapa,
  comandoDasFotosSoltas,
  gravarPublicoDoRascunho,
  envioJaGravado,
  envioRepetidoNoLote,
  MemoriaMudou,
  RECADO_MEMORIA_MUDOU,
  RelatoMudou,
  refazerSeAMemoriaMudou,
} from '../../lib/servidor/repositorio';

const opcional = (maximo: number) => z.string().trim().max(maximo).optional();
const MEMORIA_NAO_ENCONTRADA = 'Memória não encontrada.';
/** A etapa sem a versão, de uma página aberta antes da revisão MEM-25 (revisão MEM-26, 1º/12/2026). */
export const RECADO_PAGINA_ANTIGA = 'Esta página foi aberta antes de uma mudança no site. Recarregue a página para continuar.';
const fichaNaoEncontrada = () => new Response(MEMORIA_NAO_ENCONTRADA, { status: 404, headers: { 'Cache-Control': 'no-store' } });

const Pedido = z.object({
  id: z.string().max(120).optional(),
  titulo: z.string().trim().min(1).max(120),
  // Sem ano, só o rascunho (ver SEM_ANO, em src/lib/datas.ts)
  ano: z.number().int().nullable().optional(),
  mes: z.number().int().min(1).max(12).optional(),
  dia: z.number().int().min(1).max(31).optional(),
  aproximada: z.boolean().default(false),
  tipo: z.string().max(60),
  tipoOutro: opcional(40),
  // ids de integrantes que já existem, ou "nova:0", "nova:1"... apontando para novasPessoas
  pessoas: z.array(z.string().max(80)).max(60).default([]),
  novasPessoas: z.array(z.object({ nome: z.string().trim().min(1).max(80), tratamento: z.enum(['ela', 'ele']).nullable().optional() })).max(20).default([]),
  lugar: opcional(120),
  // "Quem pode ver" e as famílias só vão no pedido da ação que os escolheu ("Publicar memória", "Salvar"): a
  // etapa não os manda, e o que está no banco fica como está (revisão MEM-25, ponto 2). Sem eles, a memória
  // nova nasce aberta a todos, só para quem escreve enquanto é rascunho
  nucleos: z.array(z.string().max(80)).max(20).optional(),
  visibilidade: z.enum(['todos', 'nucleos']).optional(),
  situacao: z.enum(['rascunho', 'publicada']).default('publicada'),
  // Publicar com alguém que só você vê: a escolha da pessoa depois do aviso (ver mensagemDaPessoaPrivada)
  pessoasPrivadas: z.enum(['abrir', 'sem-citar']).optional(),
  // As fotos que ficam, na ordem. Sem a lista (o formulário sem script), as fotos ficam como estão
  fotos: z.array(z.object({ id: z.number().int(), legenda: opcional(200), principal: z.boolean().default(false) })).max(30).optional(),
  // As fotos que a página mostrava quando abriu: só sai da memória a que está aqui e não está em "fotos"
  // (Y3 do PR #160). A foto que entrou depois não está em nenhuma das duas, e fica
  fotosMostradas: z.array(z.number().int()).max(60).optional(),
  // capítulos reunidos em que a memória entra, e temas como texto livre separado por vírgulas
  capitulos: z.array(z.string().max(120)).max(20).optional(),
  temas: z.string().max(500).optional(),
  relato: z
    .object({
      por: z.string().max(80),
      texto: z.string().max(20000),
      // Áudios gravados ou enviados na etapa do relato, ainda soltos (ver api/audios.ts)
      audios: z.array(z.object({ id: z.number().int().positive(), transcricao: z.string().max(20000).optional() })).max(AUDIOS_POR_RELATO).optional(),
      // O relato como conversa (src/lib/conversa.ts): as mensagens, na ordem. Na memória nova, só texto e áudio
      mensagens: z
        .array(
          z.object({
            id: z.number().int().positive().optional(),
            tipo: z.enum(['texto', 'audio']),
            texto: z.string().max(20000).optional(),
            audioId: z.number().int().positive().optional(),
          }),
        )
        .max(MENSAGENS_POR_RELATO)
        .optional(),
    })
    .optional(),
  // O código da intenção (MEM-24): o navegador gera um a cada toque em "Continuar", na seta da janela ou em
  // "Publicar memória", e o reusa ao tentar de novo depois de uma resposta perdida. A rota faz dele a chave do
  // envio (chaveDaIntencao): o mesmo pedido repetido não grava de novo e responde como o primeiro
  envio: z.string().trim().min(1).max(80).optional(),
  // A versão da memória que a página conhecia, na etapa de um rascunho (revisão MEM-25, ponto 2): a etapa que
  // chega fora de ordem, depois de outra mais nova ou depois de publicar, recebe 409 e não grava
  versao: z.number().int().min(0).optional(),
  // O sinal dos exes que o seletor escondeu quando a ficha abriu (sinalDosExes; revisão do PR 292, ponto 3)
  exesNaAbertura: z.string().max(64).optional(),
});
type PedidoLido = ReturnType<typeof Pedido.safeParse>;

/**
 * A escolha de "Quem pode ver" e das famílias num rascunho, gravada na hora em que é feita, num pedido próprio,
 * nunca junto de uma etapa (Gui, 1º/12): quem muda na última etapa e sai sem publicar não perde a escolha. Leva o
 * código da intenção e a versão que a página conhecia, como as etapas, e só vale para quem criou.
 */
const PedidoDoPublico = z.object({
  escolha: z.literal('publico'),
  id: z.string().max(120),
  versao: z.number().int().min(0),
  envio: z.string().trim().min(1).max(80),
  visibilidade: z.enum(['todos', 'nucleos']),
  nucleos: z.array(z.string().max(80)).max(20),
});

export const POST: APIRoute = async ({ request, locals }) => {
  if (!mesmaOrigem(request)) return erro(403, 'Pedido recusado.');
  // Um caminho só de gravação (resposta 4A do Gui à crítica dos formulários, 30/11/2026): a ficha grava só
  // pelo pedido em JSON, com script. O formulário comum deixou de existir, e o que chega assim é recusado
  // sem ler nada (sem script, a página mostra o recado "O site ainda não terminou de carregar.")
  if (!(request.headers.get('Content-Type') ?? '').includes('application/json')) return erro(400, 'Envio inválido.');
  let bruto: unknown;
  try {
    bruto = await request.json();
  } catch {
    return erro(400, 'Envio inválido.');
  }
  if ((bruto as { escolha?: unknown } | null)?.escolha === 'publico') return escolherOPublico(PedidoDoPublico.safeParse(bruto), locals.usuario);
  const resposta = await tratarComAMemoriaDeAgora(Pedido.safeParse(bruto), locals);
  return resposta instanceof RelatoMudou ? erro(409, RECADO_MEMORIA_MUDOU) : resposta;
};

/**
 * Grava a escolha de "Quem pode ver" de um rascunho (Gui, 1º/12). Quem não vê a memória recebe o mesmo que para
 * uma que não existe; só quem criou escolhe; a escolha velha (outra gravação mais nova, ou a memória já
 * publicada, que muda o público por "Salvar") recebe 409 sem gravar nada; o pedido repetido responde como o
 * primeiro.
 */
async function escolherOPublico(lido: ReturnType<typeof PedidoDoPublico.safeParse>, usuario: App.Locals['usuario']): Promise<Response> {
  if (!lido.success) return erro(400, recadoDaValidacao(lido.error.issues[0], 'memoria'));
  const pedido = lido.data;
  const anterior = await obterMemoria(usuario, pedido.id);
  if (!anterior) return erro(404, MEMORIA_NAO_ENCONTRADA);
  const decisao = podeEditarMemoria(usuario, anterior);
  if (!decisao.ok) return erro(403, decisao.motivo);
  if (anterior.criadaPor !== usuario.pessoa) return erro(403, 'Só quem criou muda quem pode ver.');
  const { envio: codigo, ...resto } = pedido;
  const envio = await chaveDoEnvioUnico(codigo, usuario.pessoa, pedido.id, resto);
  // A repetição devolve a versão que a primeira escolha gravou (revisão MEM-26, item 2)
  const comoAntes = () => respostaDaMemoria(pedido.id, usuario, { pessoas: [], esperam: [], status: 200, repetido: true, versao: pedido.versao + 1 });
  if (await envioJaGravado(envio)) return comoAntes();
  if (anterior.situacao !== 'rascunho' || anterior.versao !== pedido.versao) return erro(409, RECADO_MEMORIA_MUDOU);
  const nucleos = [...new Set(pedido.nucleos)];
  // A etiqueta aceita qualquer família; a lista de quem vê, só as de quem criou (MEM-41, Gui, 2/12/2026)
  const existentes = new Set((await listarNucleos()).map((n) => n.id));
  const familias = validarFamiliasDaMemoria(usuario, pedido.visibilidade, nucleos, { existentes, criadaPor: anterior.criadaPor, anterior });
  if (!familias.ok) return erro(400, familias.motivo);
  const visivel = validarVisibilidade(usuario, pedido.visibilidade, nucleos);
  if (!visivel.ok) return erro(400, visivel.motivo);
  try {
    await gravarPublicoDoRascunho(pedido.id, pedido.versao, { visibilidade: pedido.visibilidade, nucleos }, { antes: comandosDoEnvio(envio) });
  } catch (e) {
    // A mesma escolha passou junto pela conferência: a segunda responde como a primeira
    if (envioRepetidoNoLote(e)) return comoAntes();
    if (e instanceof MemoriaMudou) return erro(409, RECADO_MEMORIA_MUDOU);
    throw e;
  }
  return respostaDaMemoria(pedido.id, usuario, { pessoas: [], esperam: [], status: 200 });
}

/**
 * Mudar quem vê conta com os relatos que a rota leu. Se outro lote mudou a memória ou os relatos dela no
 * meio tempo (um relato novo, uma resposta ao pedido, outro salvamento), o lote volta sem gravar nada
 * (MemoriaMudou), e o pedido é tratado de novo, lendo o banco de agora: a espera sai de todo relato que
 * existe na hora do lote (revisão Y2 do PR #160, item 4b). Tratar não grava nada antes do lote: a pessoa
 * nova e o tema novo só ganham o id antes e são cadastrados no mesmo lote da memória, então a nova
 * tentativa começa do zero (Y3 do PR #160). Depois de três tentativas, a pessoa recebe o recado, com e
 * sem script.
 */
async function tratarComAMemoriaDeAgora(lido: PedidoLido, locals: App.Locals): Promise<Response | RelatoMudou> {
  // O código da memória, da pessoa nova ou do tema novo que outro pedido usou no meio tempo: o lote voltou
  // inteiro, e o site tenta de novo sozinho, com outro código. Se ainda assim falhar, a linha de estado mostra
  // o recado, com os campos como estavam (D2 da sessão Z, 22/11/2026)
  const conversa = acompanharConversa();
  for (let vez = 1; ; vez++) {
    try {
      const resposta = await refazerSeAMemoriaMudou(() => tratar(lido, locals, conversa));
      if (resposta instanceof RelatoMudou) return resposta;
      return resposta instanceof MemoriaMudou ? erro(409, RECADO_MEMORIA_MUDOU) : resposta;
    } catch (e) {
      // Os dois pedidos com a mesma chave passaram juntos pela conferência: o lote do segundo voltou na chave
      // do envio, e ele responde como o primeiro, sem gravar
      if (lido.success && envioRepetidoNoLote(e)) return comoOPrimeiro(lido.data, locals.usuario);
      if (!codigoRepetido(e)) throw e;
      if (vez >= TENTATIVAS_COM_CODIGO_NOVO) return erro(503, 'Não consegui salvar.');
    }
  }
}
const TENTATIVAS_COM_CODIGO_NOVO = 3;

const mesmasFamilias = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((n) => b.includes(n));

async function tratar(lido: PedidoLido, locals: App.Locals, conversa: ReturnType<typeof acompanharConversa>): Promise<Response> {
  const { usuario } = locals;
  if (!lido.success) return erro(400, recadoDaValidacao(lido.error.issues[0], 'memoria'));
  const pedido = lido.data;

  // Edição: a memória precisa existir, ser visível para a pessoa e poder ser alterada por ela. Quem não vê a
  // memória recebe o mesmo que para uma que não existe, também no pedido repetido (ponto 5 da lista fechada)
  const anterior = pedido.id ? await obterMemoria(usuario, pedido.id) : undefined;
  if (pedido.id && !anterior) return erro(404, MEMORIA_NAO_ENCONTRADA);
  if (anterior) {
    const decisao = podeEditarMemoria(usuario, anterior);
    if (!decisao.ok) return erro(403, decisao.motivo);
  }
  // O mesmo envio já gravou (a resposta do primeiro se perdeu, ou o outro ganhou a corrida enquanto esta
  // tentativa esperava): nada é conferido nem gravado, e a resposta é a do primeiro
  const envio = await chaveDaIntencao(pedido, usuario.pessoa);
  if (envio && (await envioJaGravado(envio))) return comoOPrimeiro(pedido, usuario);
  // A etapa de um rascunho vale para a versão que a página conhecia, e só enquanto a memória é rascunho. A
  // etapa velha (outra mais nova gravou antes, ou a memória já foi publicada) recebe o recado de hoje, sem
  // gravar nada. O lote confere de novo, na mesma transação (comandoDaEtapa)
  // Na memória publicada, a versão vem da tela "Editar memória" (MEM-43, Gui, 2/12): a ficha, as fotos e quem vê
  // valem para a versão que a página leu. A página aberta antes de outra gravação recebe o recado de hoje, sem
  // gravar nada, e o lote confere a versão de novo, na mesma transação (atualizarMemoria, conferir)
  const edicao = anterior?.situacao === 'publicada' && pedido.situacao === 'publicada' && pedido.versao !== undefined;
  if (edicao && anterior.versao !== pedido.versao) return erro(409, RECADO_MEMORIA_MUDOU);
  const etapa = pedido.versao !== undefined && !edicao;
  // A gravação de rascunho numa memória que já existe é sempre uma etapa, e a etapa leva a versão. A que chega
  // sem ela vem de uma aba aberta antes desta regra, que mandava o formulário inteiro, com o público: ela é
  // recusada sem gravar nada, e a linha pede para recarregar a página (revisão MEM-26, item 1)
  if (anterior && pedido.situacao === 'rascunho' && !etapa) return erro(409, RECADO_PAGINA_ANTIGA);
  if (etapa && (!anterior || anterior.situacao !== 'rascunho' || anterior.versao !== pedido.versao || pedido.situacao !== 'rascunho')) {
    return erro(409, RECADO_MEMORIA_MUDOU);
  }

  // O tipo começa sem marcação no formulário. Um rascunho pode ser salvo sem ele; para publicar, é obrigatório.
  const rascunhoSemTipo = !pedido.tipo && pedido.situacao === 'rascunho';
  if (!rascunhoSemTipo && !locals.tipos.some((t) => t.id === pedido.tipo)) return erro(400, 'Escolha o tipo de momento.');
  // Numa memória publicada, a tela não tem a etapa do relato: cada pessoa escreve o seu pela tela de relato,
  // com as regras dela (o público que a página mostrava, o relato que nasce esperando, os avisos). O relato
  // que chega por aqui, só por pedido forjado, é recusado (D6 da sessão Z)
  const comRelato = Boolean(pedido.relato && (pedido.relato.texto.trim() || pedido.relato.audios?.length || pedido.relato.mensagens?.length));
  if (anterior?.situacao === 'publicada' && comRelato) {
    if (conversa.jaLeu) throw new RelatoMudou();
    return erro(400, 'Envio inválido.');
  }
  // Uma memória publicada não volta a ser rascunho
  const situacao = anterior?.situacao === 'publicada' ? 'publicada' : pedido.situacao;
  if (situacao === 'publicada' && !pedido.tipo) return erro(400, 'Escolha o tipo de momento.');
  // O ano também: o rascunho pode ser salvo só com o título, e para publicar o ano é obrigatório
  // (resposta do Gui à P132 do QA de design, 17/11/2026). Ano informado é conferido sempre.
  const ano = pedido.ano || undefined;
  if (ano === undefined && situacao === 'publicada') return erro(400, 'Informe o ano, mesmo que seja aproximado.');
  const erroData = ano === undefined ? undefined : validarData(ano, pedido.mes, pedido.dia);
  if (erroData) return erro(400, erroData);

  // "Quem pode ver" e as famílias: só a ação que os escolheu os grava. Num rascunho, é a escolha, que grava na
  // hora num pedido próprio (escolherOPublico): a etapa e "Publicar memória" usam o que está gravado, mesmo
  // que mandem outro (a aba aberta antes da escolha não repõe o público antigo; revisão MEM-26, item 3). Na
  // criação e na correção de uma memória publicada, o pedido traz a escolha, quando houve
  const podeTrazerOPublico = !anterior || anterior.situacao === 'publicada';
  const escolheuOPublico = podeTrazerOPublico && (pedido.visibilidade !== undefined || pedido.nucleos !== undefined);
  const visibilidade = (escolheuOPublico ? pedido.visibilidade : undefined) ?? anterior?.visibilidade ?? 'todos';
  // As famílias (MEM-41, Gui, 2/12/2026): numa memória aberta a todos, a etiqueta, em que qualquer família pode ser
  // marcada; numa restrita, quem vê, só entre as famílias de quem criou. Sem a escolha, ficam as do banco. Com ou
  // sem a escolha, quem entra em "Quem estava" soma as dele no lote (somarFamilias, abaixo; revisão MEM-42)
  const nucleos = [...new Set((escolheuOPublico ? pedido.nucleos : undefined) ?? anterior?.nucleos ?? [])];
  if (escolheuOPublico) {
    if (anterior) {
      const quemVe = podeMudarQuemVe(usuario, anterior, visibilidade, nucleos);
      if (!quemVe.ok) return erro(403, quemVe.motivo);
    }
    const existentes = new Set((await listarNucleos()).map((n) => n.id));
    const familias = validarFamiliasDaMemoria(usuario, visibilidade, nucleos, { existentes, criadaPor: anterior?.criadaPor ?? usuario.pessoa, anterior });
    if (!familias.ok) return erro(400, familias.motivo);
    const visivel = validarVisibilidade(usuario, visibilidade, nucleos);
    if (!visivel.ok) return erro(400, visivel.motivo);
  }

  // Pessoas novas: cadastro mínimo, reaproveitando quem já existe com o mesmo nome
  // Só se marca quem a pessoa vê: quem só existe num laço privado de outra pessoa não pode ser marcado
  // nem reaproveitado pelo nome (C1, 17/11/2026). Os ids de todos só servem para o id novo não repetir.
  const integrantesAtuais = await listarIntegrantesQueVe(usuario);
  const foraDoSeletor = anterior?.integrantes.length || pedido.novasPessoas.length ? await exesForaDoSeletor(usuario) : new Set<string>();
  const marcaveis = new Set(integrantesAtuais.map((i) => i.id));
  // "nova" é o endereço do formulário de cadastro, então não pode ser id de ninguém, e quem está na lixeira
  // continua com o código (revisão AA2)
  const idsIntegrantes = await codigosOcupadosDePessoas();
  // As pessoas novas só ganham o id aqui: o cadastro é gravado depois de todas as conferências, para um
  // pedido recusado não deixar ninguém cadastrado pela metade (QA de 23/11/2026, docs/historico/qa/2026-11-23-relatorio.md)
  const idsNovas: string[] = [];
  const aCadastrar: { id: string; nome: string; tratamento: 'ela' | 'ele' | null }[] = [];
  for (const nova of pedido.novasPessoas) {
    const base = criarSlug(nova.nome);
    const jaExiste = integrantesAtuais.find((i) => !foraDoSeletor.has(i.id) && criarSlug(i.nome) === base) ?? aCadastrar.find((c) => criarSlug(c.nome) === base);
    if (jaExiste) {
      idsNovas.push(jaExiste.id);
      continue;
    }
    const id = slugUnico(base, idsIntegrantes);
    aCadastrar.push({ id, nome: nova.nome, tratamento: nova.tratamento ?? null });
    idsIntegrantes.add(id);
    idsNovas.push(id);
  }
  const resolver = (ref: string): string | undefined => {
    const nova = /^nova:(\d+)$/.exec(ref);
    if (nova) return idsNovas[Number(nova[1])];
    return marcaveis.has(ref) ? ref : undefined;
  };
  const integrantes: string[] = [];
  for (const ref of pedido.pessoas) {
    const id = resolver(ref);
    if (!id) return erro(400, 'Uma das pessoas marcadas não existe no acervo.');
    if (!integrantes.includes(id)) integrantes.push(id);
  }
  // Numa edição, quem já estava marcado e a pessoa não vê continua: o formulário nem mostrou essa marca. Vale
  // também para o ex que ela deixou discreto ou fora, que o seletor não oferece (QA do Codex, A2, 9/12)
  // Se a escolha de como um ex aparece mudou com a ficha aberta, a ficha pode não ter mostrado uma marca que agora
  // apareceria, ou o contrário: recusa, em vez de apagar ou manter uma marca sem a pessoa ver
  if (anterior?.integrantes.length && pedido.exesNaAbertura !== undefined && pedido.exesNaAbertura !== (await sinalDosExes(foraDoSeletor))) {
    return erro(409, RECADO_EX_MUDOU);
  }
  for (const id of anterior?.integrantes ?? []) if ((!marcaveis.has(id) || foraDoSeletor.has(id)) && !integrantes.includes(id)) integrantes.push(id);

  // Fotos: entram as que a pessoa acabou de enviar e as que já eram desta memória. Sem a lista, ficam as que
  // a memória tem agora, lidas nesta tentativa (anterior é lido de novo a cada vez)
  const pedidas = pedido.fotos ?? (anterior?.fotos ?? []).map((f) => ({ id: f.id, legenda: f.legenda ?? undefined, principal: f.principal }));
  const fotosNoBanco = await obterFotos(pedidas.map((f) => f.id));
  const soltas: number[] = [];
  for (const foto of pedidas) {
    const registro = fotosNoBanco.find((f) => f.id === foto.id);
    // A foto presa a um relato em rascunho espera o relato: não entra pelo formulário da memória
    const solta = registro && registro.memoriaId === null && registro.relatoId === null && registro.enviadaPor === usuario.pessoa;
    const desta = registro && anterior && registro.memoriaId === anterior.id;
    if (!solta && !desta) return erro(400, 'Uma das fotos não foi encontrada. Tente enviar de novo.');
    if (solta) soltas.push(foto.id);
  }
  let fotos = pedidas.map((f) => ({ ...f }));

  // Só sai da memória a foto que a pessoa viu e tirou (Y3 do PR #160): a que a página mostrava e não está
  // mais na lista. A que entrou depois (por um relato, por "Acrescentar fotos") fica, no fim da ordem e como
  // estava. A página de antes, que não diz o que mostrava, não tira foto nenhuma (e não mexe nas outras, D7)
  const mostradas = new Set(pedido.fotosMostradas ?? []);
  const mantidas = new Set(fotos.map((f) => f.id));
  const removidas = (anterior?.fotos ?? []).filter((f) => mostradas.has(f.id) && !mantidas.has(f.id));
  const naoVistas = (anterior?.fotos ?? []).filter((f) => !mantidas.has(f.id) && !mostradas.has(f.id));
  const temPrincipal = fotos.some((f) => f.principal);
  for (const f of naoVistas) fotos.push({ id: f.id, legenda: f.legenda ?? undefined, principal: f.principal && !temPrincipal });

  // O administrador que não criou a memória nem está nela corrige só os dados (decisão do Gui, 16/11/2026)
  if (anterior && alcanceDaCorrecao(usuario, anterior) === 'dados') {
    // As fotos que a página não mostrava ficam como estão: a conferência é só sobre as que a pessoa viu
    const vistas = pedido.fotosMostradas ? anterior.fotos.filter((f) => mostradas.has(f.id)) : anterior.fotos;
    const conteudo = mudancaDeConteudo({ ...anterior, fotos: vistas }, { titulo: pedido.titulo, nucleos, fotos: pedidas });
    if (!conteudo.ok) return erro(403, conteudo.motivo);
    // E ele não muda nem a principal nem a ordem, qualquer que seja a lista mandada (uma parte das fotos em
    // "fotosMostradas", por pedido forjado ou pela página aberta antes de quem criou trocar a principal): as
    // fotos ficam como estão no banco, sem as que ele tirou (D4 da sessão Z)
    const tiradas = new Set(removidas.map((f) => f.id));
    fotos = anterior.fotos.filter((f) => !tiradas.has(f.id)).map((f) => ({ id: f.id, legenda: f.legenda ?? undefined, principal: f.principal }));
  }
  // A página de antes, que não diz o que mostrava (o pedido em JSON sem "fotosMostradas"), não mexe nas fotos
  // da memória: elas ficam como estão no banco, sem tirar nenhuma e sem mudar ordem, legenda ou principal, e
  // só entram as novas que a pessoa enviou, no fim. Assim "Salvo" não promete o que não foi
  // feito com as fotos (D7 da sessão Z)
  if (anterior && !pedido.fotosMostradas) {
    const daMemoria = new Set(anterior.fotos.map((f) => f.id));
    fotos = [
      ...anterior.fotos.map((f) => ({ id: f.id, legenda: f.legenda ?? undefined, principal: f.principal })),
      ...pedidas.filter((f) => !daMemoria.has(f.id)).map((f) => ({ ...f, principal: false })),
    ];
  }
  // Memória com foto sempre tem principal: sem nenhuma, a primeira vira a principal, também quando a pessoa
  // tirou a única que via e ficou a que outra pessoa acrescentou (D8 da sessão Z)
  if (fotos.length > 0 && !fotos.some((f) => f.principal)) fotos[0].principal = true;

  // As fotos tiradas vão para a lixeira; quem tira é quem enviou ou um administrador
  for (const foto of removidas) {
    const decisao = podeRemoverFoto(usuario, foto.enviadaPor);
    if (!decisao.ok) return erro(403, decisao.motivo);
  }

  // Capítulos: só os reunidos que a pessoa vê. Os que ela não vê e já estavam continuam.
  let capitulos: string[] | undefined;
  if (pedido.capitulos) {
    const visiveis = new Set((await listarCapitulos(usuario)).filter((c) => c.modo === 'reunido').map((c) => c.id));
    if (pedido.capitulos.some((c) => !visiveis.has(c))) return erro(400, 'Um dos capítulos marcados não existe.');
    const ocultos = (anterior?.capitulos ?? []).filter((c) => !visiveis.has(c));
    capitulos = [...new Set([...pedido.capitulos, ...ocultos])];
  }
  const dados: DadosDaMemoria = {
    titulo: pedido.titulo,
    ano: ano ?? SEM_ANO,
    mes: pedido.mes,
    dia: pedido.mes ? pedido.dia : undefined,
    aproximada: pedido.aproximada,
    tipo: pedido.tipo,
    tipoOutro: pedido.tipo === TIPO_OUTRO ? pedido.tipoOutro || undefined : undefined,
    lugar: pedido.lugar || undefined,
    visibilidade,
    situacao,
    nucleos,
    integrantes,
    capitulos,
    temas: undefined,
    fotos,
  };

  // Relato de quem está registrando (ou de alguém sem acesso, registrado por ela)
  const textoDoRelato = pedido.relato ? arrumarTexto(pedido.relato.texto) : '';
  let relatoPor: string | undefined;
  let relatoAnterior: Relato | undefined;
  const audiosDoRelato = pedido.relato?.audios;
  if (pedido.relato && (textoDoRelato || audiosDoRelato?.length)) {
    relatoPor = resolver(pedido.relato.por);
    if (!relatoPor) return erro(400, 'Não encontrei a pessoa que contou o relato.');
    // Conferido antes de salvar: o relato recusado não deixa a memória salva sem ele (QA de 23/11/2026, docs/historico/qa/2026-11-23-relatorio.md)
    relatoAnterior = anterior ? await obterRelato(anterior.id, relatoPor, usuario) : undefined;
    const decisao = podeEscreverRelato(usuario, relatoPor, relatoAnterior, await pessoasComAcesso());
    if (!decisao.ok) return erro(403, decisao.motivo);
  }

  // Memória com alguém que só você vê (docs/regras/integrantes.md): o site nunca publica revelando por tabela uma
  // pessoa que só existe num laço "só eu vejo". Sem escolha, nada é salvo e a pessoa decide: abrir a
  // pessoa para todos, publicar sem citá-la ou continuar em rascunho (que salva sem esta conferência).
  // "Abrir" entra no lote da memória: se ele perde, o laço continua "só eu vejo" (Y3 do PR #160)
  // Quem está contando entra na mesma conferência (revisão MEM-25, ponto 3): o relato publicado com a memória
  // creditaria por tabela a pessoa que só existe no laço. "Abrir" abre o laço dela também; "publicar sem
  // citar" publica a memória e deixa o relato dela em rascunho, só com quem escreve
  let lacosAbertos: Comando[] = [];
  let relatoSemCitar = false;
  if (situacao === 'publicada') {
    const soMinhas = await pessoasQueSoVoceVe(usuario);
    const privadas = [...new Set([...integrantes, ...(relatoPor ? [relatoPor] : [])])].filter((i) => soMinhas.has(i));
    if (privadas.length > 0) {
      if (pedido.pessoasPrivadas === 'abrir') lacosAbertos = comandosDeAbrirLacosPrivados(usuario, privadas);
      else if (pedido.pessoasPrivadas === 'sem-citar') {
        for (const p of privadas) if (integrantes.includes(p)) integrantes.splice(integrantes.indexOf(p), 1);
        relatoSemCitar = Boolean(relatoPor && privadas.includes(relatoPor));
      } else {
        const nomes = privadas.map((p) => integrantesAtuais.find((i) => i.id === p)?.nome ?? p);
        return json({ erro: mensagemDaPessoaPrivada(nomes, anterior?.situacao === 'publicada'), codigo: 'pessoa-privada', pessoas: privadas.map((id, n) => ({ id, nome: nomes[n] })) }, 409);
      }
    }
  }

  // Tudo conferido. Nada é gravado antes do lote: as pessoas novas e os temas novos só ganham o id aqui, e o
  // cadastro deles vai no mesmo lote da memória, junto com o laço aberto, o relato e os avisos. Se o lote
  // perde a corrida (MemoriaMudou), nada fica, e a nova tentativa começa do zero (Y3 do PR #160)
  const temasNovos = pedido.temas === undefined ? undefined : await resolverTemas(lerTemas(pedido.temas), usuario);
  dados.temas = temasNovos?.ids;
  const antesDaFicha: Comando[] = [...(envio ? comandosDoEnvio(envio) : []), ...(etapa && anterior ? [comandoDaEtapa(anterior.id)] : []), ...aCadastrar.map((nova) => comandoDeCriarIntegrante(nova.id, nova.nome, usuario.pessoa, nova.tratamento)), ...(temasNovos?.comandos ?? []), ...lacosAbertos];

  let id = anterior?.id ?? '';
  // Um código no endereço, e não o título: ver codigoNovo. Com a chave do envio, o código sai dela
  // (codigoDaIntencao), para o pedido repetido depois de uma resposta perdida achar a memória que o primeiro criou
  if (!anterior) id = envio ? codigoDaIntencao(envio, await idsDeMemorias()) : codigoNovo(await idsDeMemorias());
  // Avisos: quem entrou agora em "Quem estava" de uma memória publicada (src/lib/avisos.ts)
  const marcadosAntes = anterior?.situacao === 'publicada' ? anterior.integrantes : [];
  const avisos = comandosDosAvisos(await avisosDeQuemEstava({ id, situacao, visibilidade: dados.visibilidade, nucleos, integrantes, criadaPor: anterior?.criadaPor ?? usuario.pessoa }, marcadosAntes, usuario));

  // Relato de quem está registrando: no mesmo lote, com os áudios e as mensagens dele. Relato já publicado
  // continua publicado; os demais acompanham a situação da memória. Um lote só: se ele falha, nada fica, o
  // áudio continua solto e a nova tentativa cria a memória uma vez (D1, revisões do PR #160)
  let doRelato: Comando[] | undefined;
  if (relatoPor) {
    const existente = relatoAnterior;
    const situacaoDoRelato = existente?.situacao === 'publicada' ? 'publicada' : relatoSemCitar ? 'rascunho' : situacao;
    // As mensagens de antes, para o histórico. O pedido sem a lista (só o texto) acrescenta os parágrafos no fim
    const { mensagens: antesDoRelato, audios: audiosAtuais } = await conversa.ler(existente);
    const mensagens: Mensagem[] = pedido.relato?.mensagens
      ? pedido.relato.mensagens.map((m) => ({ ...(m.id ? { id: m.id } : {}), tipo: m.tipo, ...(m.tipo === 'texto' ? { texto: arrumarTexto(m.texto ?? '') } : { audioId: m.audioId }) }))
      : [...antesDoRelato, ...paragrafos(textoDoRelato).map((t) => ({ tipo: 'texto' as const, texto: t }))];
    const texto = pedido.relato?.mensagens ? textoDasMensagens(mensagens) : textoDasMensagens(mensagens) || textoDoRelato;
    // O relato de quem registra: o id, se já existe, ou a consulta que o acha no lote em que nasce. O relato
    // registrado por outra pessoa não recebe os áudios nem as mensagens de quem salva
    const meu = !existente ? { memoriaId: id, por: relatoPor, registradoPor: usuario.pessoa } : existente.registradoPor === usuario.pessoa ? existente.id : undefined;
    const relatoId = typeof meu === 'number' ? meu : null;
    // Os áudios: só os que a pessoa enviou para esta memória e ainda estão soltos ou neste relato. Sem a
    // lista, os do relato ficam como estão
    const aceitos = meu && audiosDoRelato ? await audiosQueEntram(relatoId, id, audiosDoRelato, usuario) : undefined;
    const ficaram = new Set((aceitos ?? audiosAtuais).map((a) => a.id));
    // Só as mensagens de áudio que ficaram mesmo no relato
    const validas = mensagens.filter((m) => (m.tipo === 'audio' ? ficaram.has(m.audioId!) : Boolean(m.texto?.trim())));
    // O relato que nasce sem nada que fique (só o áudio, que outro pedido igual levou no meio tempo) não nasce
    // vazio: a memória é gravada sem ele (fila da revisão Z2, sessão AA)
    if (existente || validas.length > 0) doRelato = [
      ...comandosDoRelato(id, relatoPor, texto, situacaoDoRelato, usuario, existente, { guardar: !soAcrescentou(antesDoRelato, mensagens), mensagens: antesDoRelato }, { subir: !anterior }),
      ...(meu && aceitos ? comandosDosAudios(meu, id, aceitos) : []),
      ...(meu ? await comandosDasMensagens(meu, validas) : []),
    ];
  }

  // Quem vê mudou numa memória publicada: ao ampliar, os relatos que já existiam esperam o sim de quem
  // os registrou (docs/regras/ampliar.md, "Ampliar quem vê uma memória com relatos"). Salvar sem mudar o
  // público não toca em relato nenhum, e a mudança grava a memória, os relatos e os pedidos numa
  // transação só (revisão Y do PR #160)
  let esperam: { por: string }[] = [];
  const depoisDaFicha = [...(soltas.length ? [comandoDasFotosSoltas(id, soltas)] : []), ...(doRelato ?? []), ...avisos];
  if (anterior) {
    const publicoAntes = { visibilidade: anterior.visibilidade, nucleos: anterior.nucleos };
    const publicoDepois = { visibilidade: dados.visibilidade, nucleos };
    // Só quem criou grava o público, e só quando ele mudou de fato. Numa memória aberta a todos, marcar ou
    // tirar famílias grava só as marcas, se ela ainda estiver aberta na hora do lote. Quem não criou nunca
    // regrava o público que leu: se quem criou o mudou no meio tempo, vale o de quem criou (revisão Y2 do PR #160)
    const mudou = anterior.criadaPor === usuario.pessoa && publicoMudou(publicoAntes, publicoDepois);
    const marcas = !mudou && anterior.visibilidade === 'todos' && dados.visibilidade === 'todos' && !mesmasFamilias(anterior.nucleos, nucleos);
    const mudanca =
      mudou && anterior.situacao === 'publicada'
        ? await mudancaDeQuemVe(id, publicoAntes, publicoDepois, usuario, anterior.criadaPor)
        : { comandos: [], esperam: [] };
    esperam = mudanca.esperam;
    // O relato da ficha usa a versão que a rota leu, inclusive quando já existia.
    await atualizarMemoria(anterior, dados, usuario, removidas.map((f) => f.id), {
      antes: antesDaFicha,
      junto: [...mudanca.comandos, ...depoisDaFicha],
      quemVe: mudou ? 'mudou' : marcas ? 'marcas' : 'nao',
      // A etapa e a edição conferem a versão que a página conhecia (igual à lida, conferida acima); a etapa, também
      // que a memória ainda é rascunho
      conferir: comRelato || etapa || edicao,
      conferirLegendas: true,
      // O administrador que corrige só os dados grava só as colunas que pode mudar (revisão MEM-25, ponto 6)
      soDados: alcanceDaCorrecao(usuario, anterior) === 'dados',
      // Quem entrou em "Quem estava" neste pedido traz as famílias dela, com ou sem lista à mão: a lista vale para
      // o resto (revisão MEM-42, ponto 3). O pedido que restringe a memória não soma nada
      somarFamilias: dados.visibilidade === 'todos',
    });
  } else {
    await criarMemoria(id, dados, usuario, { antes: antesDaFicha, junto: depoisDaFicha, somarFamilias: dados.visibilidade === 'todos' });
  }

  // "esperam": de quem são os relatos que passaram a esperar, para quem ampliou ver ao salvar. Os ids criados
  // vão junto, para a página guardá-los sem recarregar e a etapa seguinte não criar de novo (MEM-24)
  return respostaDaMemoria(id, usuario, { pessoas: idsNovas, relatoPor, esperam: esperam.map((r) => r.por), status: anterior ? 200 : 201 });
}

/**
 * A chave do envio (migração 109, MEM-24): o resumo do código da intenção com quem envia e, numa memória que
 * já existe, a memória e o pedido inteiro. Na criação, a chave não leva o pedido: a etapa que ficou sem rede
 * pode chegar depois com o que a pessoa escreveu a mais, e precisa achar a memória que o primeiro pedido criou,
 * e não criar outra.
 */
async function chaveDaIntencao(pedido: z.infer<typeof Pedido>, pessoa: string): Promise<string | undefined> {
  if (!pedido.envio) return undefined;
  const { envio, ...resto } = pedido;
  return pedido.id ? chaveDoEnvioUnico(envio, pessoa, pedido.id, resto) : chaveDoEnvioUnico(envio, pessoa, 'memoria-nova');
}

/**
 * O pedido repetido responde como o primeiro, sem gravar: a memória que ele gravou, com os ids de agora. Na
 * criação, a memória é achada pelo código que sai da chave (codigosDaIntencao), só entre as que quem envia
 * criou e vê. Quem não vê mais a memória recebe o mesmo que para uma que não existe.
 */
async function comoOPrimeiro(pedido: z.infer<typeof Pedido>, usuario: App.Locals['usuario']): Promise<Response> {
  const envio = await chaveDaIntencao(pedido, usuario.pessoa);
  let id = pedido.id;
  if (!id && envio) {
    for (const codigo of codigosDaIntencao(envio)) {
      const achada = await obterMemoria(usuario, codigo);
      if (achada?.criadaPor === usuario.pessoa) {
        id = codigo;
        break;
      }
    }
  }
  if (!id) return erro(404, MEMORIA_NAO_ENCONTRADA);
  // As pessoas novas: o primeiro pedido cadastrou cada uma (ou achou quem já tinha o nome); a repetição as
  // acha pelo nome, entre quem quem envia vê, como o primeiro
  const integrantes = pedido.novasPessoas.length ? await listarIntegrantesParaMarcar(usuario) : [];
  const pessoas = pedido.novasPessoas.map((n) => integrantes.find((i) => criarSlug(i.nome) === criarSlug(n.nome))?.id ?? '');
  const ref = pedido.relato?.por;
  const nova = ref ? /^nova:(\d+)$/.exec(ref) : null;
  const relatoPor = nova ? pessoas[Number(nova[1])] || undefined : ref;
  // A versão que o primeiro pedido gravou, e não a de agora: se outra aba gravou depois, a próxima etapa desta
  // página leva a versão velha e recebe 409, em vez de gravar por cima (revisão MEM-26, item 2). A etapa sobe a
  // versão em um; a criação nasce na zero e sobe um com o relato que nasce junto
  const comRelatoNaCriacao = Boolean(pedido.relato && (pedido.relato.texto.trim() || pedido.relato.audios?.length || pedido.relato.mensagens?.length));
  const gravada = pedido.versao !== undefined ? pedido.versao + 1 : !pedido.id ? (comRelatoNaCriacao ? 1 : 0) : undefined;
  return respostaDaMemoria(id, usuario, { pessoas, relatoPor, esperam: [], status: 200, repetido: true, versao: gravada });
}

/**
 * A resposta de cada gravação da ficha: a memória como ficou e os ids que a página precisa para a próxima
 * etapa não criar de novo (o que o conceito MEM-22 apontou): o id de cada pessoa nova, na ordem do pedido;
 * as fotos que estão na memória agora, para a página saber o que mostra (fotosMostradas); e as mensagens
 * gravadas do relato de quem salva, com o id de cada uma.
 */
async function respostaDaMemoria(
  id: string,
  usuario: App.Locals['usuario'],
  { pessoas, relatoPor, esperam, status, repetido, versao }: { pessoas: string[]; relatoPor?: string; esperam: string[]; status: number; repetido?: boolean; versao?: number },
): Promise<Response> {
  const memoria = await obterMemoria(usuario, id);
  if (!memoria) return erro(404, MEMORIA_NAO_ENCONTRADA);
  const situacao = memoria.situacao;
  const relato = relatoPor ? await obterRelatoRegistradoPor(id, relatoPor, usuario) : undefined;
  const mensagens = relato ? ((await listarMensagensGravadas([relato.id])).get(relato.id) ?? []).map((m) => ({ id: m.id, tipo: m.tipo, ...(m.audioId ? { audioId: m.audioId } : {}) })) : undefined;
  return json(
    {
      id,
      situacao,
      url: situacao === 'rascunho' ? `/nova?id=${id}` : `/memorias/${id}`,
      esperam,
      pessoas,
      fotos: memoria.fotos.map((f) => f.id),
      // A versão de agora: a próxima etapa a leva, e a etapa velha que chegar depois recebe 409
      versao: versao ?? memoria.versao,
      ...(mensagens ? { mensagens } : {}),
      ...(repetido ? { repetido: true } : {}),
    },
    status,
  );
}

