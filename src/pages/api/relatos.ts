// Escreve ou edita um relato em uma memória que a pessoa vê. Na conversa de uma memória publicada (MEM-36, a
// memória como conversa de WhatsApp; docs/regras/relatos.md, "A conversa"), cada mensagem entra na hora: o relato
// que nasce já nasce publicado, a mensagem que sai da lista fica no lugar, marcada como apagada, e o texto que
// muda ganha a marca de editada.
import type { APIRoute } from 'astro';
import { z } from 'astro/zod';
import { pessoasComAcesso } from '../../lib/servidor/acesso';
import { arrumarTexto } from '../../lib/servidor/conteudo';
import { avisosDeRelatoNovo, comoPublicoAntigo, paraQuemPassouAVer } from '../../lib/servidor/avisos';
import { erro, json, mesmaOrigem } from '../../lib/servidor/http';
import { recadoDaValidacao, recadoDoTetoDoRelato } from '../../lib/servidor/recados-de-validacao';
import { chaveDoPublico, podeEscreverRelato, publicoDaChave, relatoQueNasce, veORelato, type Publico, type Usuario } from '../../lib/servidor/permissoes';
import { AUDIOS_POR_RELATO } from '../../lib/audios';
import { MENSAGENS_POR_RELATO, apagada, mensagensDerivadas, soAcrescentou, textoDasMensagens, type Mensagem } from '../../lib/conversa';
import {
  acompanharConversa,
  audiosQueEntram,
  chaveDoEnvioUnico,
  comandosDasFotosDoRelato,
  comandosDasMensagens,
  comandosDosAudios,
  comandosDosAvisos,
  fotosQueEntram,
  listarIntegrantesQueVe,
  listarMensagensDosRelatos,
  listarNucleos,
  marcaDoRelato,
  conversaDeAgora,
  envioJaGravado,
  EnvioRepetido,
  MemoriaMudou,
  obterMemoria,
  obterMensagem,
  obterRelato,
  obterRelatoRegistradoPor,
  pessoasQueONaoVe,
  publicosQueAMemoriaJaTeve,
  RECADO_MEMORIA_MUDOU,
  RelatoMudou,
  refazerSeAMemoriaMudou,
  salvarRelato,
  type Memoria,
  type RelatoNoLote,
} from '../../lib/servidor/repositorio';

const Pedido = z.object({
  memoria: z.string().max(120),
  por: z.string().max(80),
  // Com áudio, o texto é opcional: o relato pode ser só a voz de quem contou
  texto: z.string().trim().max(20000).default(''),
  situacao: z.enum(['rascunho', 'publicada']).default('publicada'),
  // Só o formulário com script manda a lista. Sem ela, os áudios do relato ficam como estão.
  audios: z
    .array(z.object({ id: z.number().int().positive(), transcricao: z.string().max(20000).optional() }))
    .max(AUDIOS_POR_RELATO)
    .optional(),
  // Fotos pelo relato (docs/regras/relatos.md): as que a pessoa enviou neste formulário e as que já vieram
  // com o relato, na ordem. Só o formulário com script manda a lista; sem ela, as fotos ficam como estão.
  fotos: z
    .array(z.object({ id: z.number().int().positive(), legenda: z.string().max(200).optional() }))
    .max(30)
    .optional(),
  // O relato como conversa (src/lib/conversa.ts): as mensagens, na ordem. Com elas, o texto, os áudios e as
  // fotos saem delas, e o que veio à parte não vale. Só a janela de escrever com script manda.
  mensagens: z
    .array(
      z.object({
        id: z.number().int().positive().optional(),
        tipo: z.enum(['texto', 'audio', 'foto']),
        texto: z.string().max(20000).optional(),
        audioId: z.number().int().positive().optional(),
        fotoId: z.number().int().positive().optional(),
        citaId: z.number().int().positive().nullable().optional(),
        transcricao: z.string().max(20000).optional(),
        legenda: z.string().max(200).optional(),
      }),
    )
    .max(MENSAGENS_POR_RELATO)
    .optional(),
  // Quem via a memória quando a página abriu (chaveDoPublico): o relato que nasce depois de ela abrir para
  // mais gente nasce só para esse público e espera o sim de quem escreveu (Y3 do PR #160)
  publico: z.string().max(2000).optional(),
  // O código da intenção (D3 da sessão Z; MEM-24): a janela gera um a cada gravação (a seta, "Publicar relato")
  // e o reusa ao tentar de novo depois de uma resposta perdida. O mesmo pedido repetido não grava de novo
  envio: z.string().trim().min(1).max(80).optional(),
  // A marca da conversa que a janela leu (revisão MEM-31 da MEM-30; marcaDaConversa): vazia quando ainda não
  // havia relato. A conversa que mudou desde então (a outra aba, o celular esquecido) recebe 409 e nada grava.
  // A página de antes, sem o campo, fica só com a comparação entre a leitura e o lote
  marca: z.string().max(64).optional(),
});

export const POST: APIRoute = async ({ request, locals }) => {
  if (!mesmaOrigem(request)) return erro(403, 'Pedido recusado.');
  // Um caminho só de gravação (resposta 4A do Gui à crítica dos formulários, 30/11/2026): a janela grava só
  // pelo pedido em JSON, com script. O formulário comum deixou de existir, e o que chega assim é recusado
  // sem ler nada (sem script, a página mostra o recado "O site ainda não terminou de carregar.")
  if (!(request.headers.get('Content-Type') ?? '').includes('application/json')) return erro(400, 'Envio inválido.');
  let bruto: unknown;
  try {
    bruto = await request.json();
  } catch {
    return erro(400, 'Envio inválido.');
  }
  const resposta = await tratarComAMemoriaDeAgora(bruto, locals);
  return resposta instanceof RelatoMudou ? erro(409, RECADO_MEMORIA_MUDOU) : resposta;
};

/**
 * A versão da memória é conferida no lote. Ao refazer a conta, a conversa lida no primeiro pedido
 * protege a edição: a comparação vale sempre (sem o envio sem script, nada só acrescenta no fim).
 */
async function tratarComAMemoriaDeAgora(bruto: unknown, locals: App.Locals): Promise<Response | RelatoMudou> {
  const conversa = acompanharConversa();
  const resposta = await refazerSeAMemoriaMudou(() => tratar(bruto, locals, conversa));
  if (resposta instanceof RelatoMudou) return resposta;
  return resposta instanceof MemoriaMudou ? erro(409, RECADO_MEMORIA_MUDOU) : resposta;
}

/**
 * Quem via a memória quando a página do relato abriu. A página manda (chaveDoPublico). A página de antes,
 * sem o campo, conta como o público mais fechado que a memória já teve desde que o relato começou: como a
 * página não diz quando abriu, só dá para saber quando quem vê a memória nunca mudou; senão, conta como só
 * a família de quem escreve (decisão do Gui, 22/11/2026).
 */
async function publicoQueAPaginaMostrava(chave: string | undefined, memoria: Memoria, usuario: Usuario): Promise<Publico> {
  const daPagina = chave ? publicoDaChave(chave) : undefined;
  if (daPagina) return daPagina;
  if ((await publicosQueAMemoriaJaTeve(memoria)).size === 1) return memoria;
  return { visibilidade: 'nucleos', nucleos: usuario.nucleos };
}

/**
 * O público que a página mandou precisa ser um que ela pode ter mostrado (D5 da sessão Z): todos, famílias
 * de quem escreve, famílias da memória restrita, ou um público que a memória já teve (a página aberta antes
 * de quem criou mudar quem vê). O que a tela não oferece é recusado. Numa memória aberta a todos, as famílias
 * da memória são só a etiqueta do filtro (MEM-41) e não entram: a etiqueta nunca faz papel de acesso, nem
 * para restringir o relato (Gui, 7/12; teste em testes/nucleos-etiqueta.test.ts).
 */
async function aPaginaPodeTerMostrado(chave: string, memoria: Memoria, usuario: Usuario): Promise<boolean> {
  const publico = publicoDaChave(chave);
  if (!publico) return false;
  if (publico.visibilidade === 'todos') return true;
  const daMemoria = memoria.visibilidade === 'nucleos' ? memoria.nucleos : [];
  const conhecidas = new Set([...daMemoria, ...usuario.nucleos]);
  if (publico.nucleos.every((n) => conhecidas.has(n))) return true;
  return (await publicosQueAMemoriaJaTeve(memoria)).has(chaveDoPublico(publico));
}

async function tratar(bruto: unknown, locals: App.Locals, conversa: ReturnType<typeof acompanharConversa>): Promise<Response> {
  const { usuario } = locals;
  const lido = Pedido.safeParse(bruto);
  if (!lido.success) return erro(400, recadoDaValidacao(lido.error.issues[0], 'relato'));
  const { memoria: memoriaId, por, mensagens } = lido.data;
  // A versão precisa ser lida antes das mensagens.
  const memoria = await obterMemoria(usuario, memoriaId);
  // A lista da janela pode editar as mídias: com ela, os áudios e as fotos saem das mensagens
  const audios = mensagens
    ? mensagens.filter((m) => m.tipo === 'audio' && m.audioId).map((m) => ({ id: m.audioId!, ...(m.transcricao?.trim() ? { transcricao: m.transcricao } : {}) }))
    : lido.data.audios;
  const fotos = mensagens ? mensagens.filter((m) => m.tipo === 'foto' && m.fotoId).map((m) => ({ id: m.fotoId!, ...(m.legenda?.trim() ? { legenda: m.legenda } : {}) })) : lido.data.fotos;
  const limiteDeAudios = recadoDoTetoDoRelato('audios', AUDIOS_POR_RELATO);
  if (audios && audios.length > AUDIOS_POR_RELATO) return erro(400, limiteDeAudios);

  // Quem não vê a memória recebe o mesmo que para uma memória inexistente
  if (!memoria) return erro(404, 'Memória não encontrada.');
  if (!(await listarIntegrantesQueVe(usuario)).some((i) => i.id === por)) return erro(400, 'Pessoa não encontrada.');
  if (lido.data.publico !== undefined && !(await aPaginaPodeTerMostrado(lido.data.publico, memoria, usuario))) return erro(400, 'Envio inválido.');

  const existente = await obterRelato(memoriaId, por, usuario);
  const decisao = podeEscreverRelato(usuario, por, existente, await pessoasComAcesso());
  if (!decisao.ok) {
    // Uma pessoa registra por cada pessoa em cada memória (resposta 4 do Gui, 2/12): o segundo envio pela mesma Vó
    // Bela recebe o recado com o nome de quem registrou, só quando quem envia vê aquele relato
    if (existente && por !== usuario.pessoa && existente.registradoPor !== usuario.pessoa && veORelato(existente, usuario, await pessoasQueONaoVe(usuario))) {
      const quem = (await listarIntegrantesQueVe(usuario)).find((i) => i.id === existente.registradoPor);
      return erro(403, `Esse relato já foi registrado por ${quem?.apelido ?? quem?.nome ?? 'outra pessoa'}, e só quem registrou pode alterar.`);
    }
    return erro(403, decisao.motivo);
  }
  // Numa memória publicada, relato nenhum nasce rascunho (MEM-36): a primeira mensagem já entra na memória. O
  // rascunho que já existe (de antes do envio direto) continua podendo ser gravado como rascunho pela página do
  // relato, até acabar
  if (memoria.situacao === 'publicada' && lido.data.situacao === 'rascunho' && existente?.situacao !== 'rascunho') return erro(400, 'Envio inválido.');
  // Em memória ainda em rascunho, o relato também fica em rascunho. Relato publicado não volta atrás.
  let situacao = lido.data.situacao;
  if (memoria.situacao === 'rascunho') situacao = 'rascunho';
  if (existente?.situacao === 'publicada') situacao = 'publicada';
  // A chave do envio (migração 109): o resumo do código da intenção com quem envia, o relato e o que foi
  // pedido. O mesmo pedido repetido não grava de novo e responde como o primeiro, com os ids das mensagens; o
  // mesmo código com outro conteúdo grava (revisão Z2). Nem o código nem o texto ficam na tabela
  const { envio: codigo, ...pedido } = lido.data;
  const envio = codigo ? await chaveDoEnvioUnico(codigo, usuario.pessoa, memoriaId, por, pedido) : undefined;
  // A resposta do pedido repetido: o relato, as mensagens e a marca de um estado só, o de agora, lidos de novo
  // (revisão MEM-32), e não as leituras guardadas no começo deste pedido, de antes da gravação que se repete
  const repetirResposta = async () => {
    const { relato: agora, mensagens: gravadas, marca } = await conversaDeAgora(memoriaId, por, usuario);
    return json({ url: noRelato(memoriaId, agora?.id), situacao: agora?.situacao ?? situacao, editado: true, repetido: true, mensagens: gravadas, marca }, 200);
  };
  // O reenvio da própria mensagem nunca vira conflito (revisão MEM-32; a rede ruim, a resposta que se perde e a
  // janela que manda de novo). A nova tentativa, depois de perder a versão para a primeira cópia do mesmo pedido,
  // encontra a conversa que ela mesma mudou: antes de responder conflito, confere se a intenção já foi gravada
  let lidos: Awaited<ReturnType<typeof conversa.ler>>;
  try {
    lidos = await conversa.ler(existente);
  } catch (e) {
    if (e instanceof RelatoMudou && envio && (await envioJaGravado(envio))) return repetirResposta();
    throw e;
  }
  const { audios: audiosAtuais, marca: marcaLida } = lidos;
  // As mensagens que contam: a apagada fica só como o lugar dela e não volta pela lista
  const antes = lidos.mensagens.filter((m) => !apagada(m));
  // Se a leitura já trouxe a mensagem que completou a conversa, o código que gravou junto com ela também existe.
  if (envio && await envioJaGravado(envio)) return repetirResposta();
  // A conversa de partida da janela: se ela não é a que o banco tem agora, outra gravação chegou antes (a outra
  // aba, o celular esquecido), e esta perde, com o recado de hoje, sem gravar nada (Gui, 28/11). A leitura que a
  // marca confere é a mesma que o lote confere pela versão da memória: o que mudar depois dela faz o lote voltar,
  // e a nova tentativa relê e compara de novo (acompanharConversa). A espera do relato que nasce (relatoQueNasce)
  // não entra na marca: quando só o público mudou, a conta continua a de sempre
  if (lido.data.marca !== undefined && lido.data.marca !== marcaLida) throw new RelatoMudou();
  const texto = mensagens ? textoDasMensagens(mensagens) : lido.data.texto;
  // O relato precisa de texto ou de pelo menos um áudio; na conversa, de pelo menos uma mensagem. Na conversa de
  // uma memória publicada, apagar a última mensagem pode (MEM-36): o relato fica sem mensagem nenhuma, some da
  // conversa e das contas e continua no banco, para o histórico
  const apagandoAUltima = existente?.situacao === 'publicada' && memoria.situacao === 'publicada' && mensagens?.length === 0;
  if (mensagens) {
    if (!apagandoAUltima && !mensagens.some((m) => (m.tipo === 'texto' ? m.texto?.trim() : true))) return erro(400, 'Mande pelo menos uma mensagem: um texto, um áudio ou uma foto.');
  } else {
    const temAudio = (audios ?? audiosAtuais).length > 0;
    if (!texto.trim() && !temAudio) return erro(400, 'Escreva o relato ou grave um áudio antes de salvar.');
  }

  // As mensagens de antes, para o histórico: só acrescentar no fim (voltar e contar mais) não guarda versão
  const guardar = !mensagens || !soAcrescentou(antes, mensagens.map(paraMensagem));
  // O relato que nasce depois de a memória abrir para mais gente do que a página mostrava nasce só para esse
  // público e espera o sim de quem escreveu, com o pedido de quem criou a memória (relatoQueNasce). O
  // relato que já existia entrou na conta da ampliação
  let nasce: { soParaNucleos: string[]; de: string; paraQuem: string } | undefined;
  if (!existente && memoria.situacao === 'publicada') {
    const mostrava = await publicoQueAPaginaMostrava(lido.data.publico, memoria, usuario);
    const { soParaNucleos } = relatoQueNasce(mostrava, memoria, usuario.pessoa, memoria.criadaPor);
    if (soParaNucleos) nasce = { soParaNucleos, de: memoria.criadaPor, paraQuem: paraQuemPassouAVer(comoPublicoAntigo(soParaNucleos), memoria, await listarNucleos()) };
  }
  const id = existente?.id ?? null;
  const relato: RelatoNoLote = id ?? { memoriaId, por, registradoPor: usuario.pessoa };
  const [audiosAceitos, fotosDoRelato] = await Promise.all([
    audios ? audiosQueEntram(id, memoriaId, audios, usuario) : undefined,
    fotosQueEntram(id, memoriaId, situacao, fotos, usuario),
  ]);
  const audiosDoRelato = audiosAceitos ?? audiosAtuais;
  // Cada áudio fica com a ordem da última vez em que aparece na lista.
  const audiosQueFicam = [...new Set(audiosDoRelato.map((a) => a.id).reverse())].reverse();
  const textoArrumado = arrumarTexto(texto);
  const validas = mensagens
    ? await mensagensValidas(mensagens, existente?.id, memoriaId, usuario, new Set(audiosQueFicam), new Set(fotosDoRelato.ficam))
    : mensagensDerivadas(textoArrumado, audiosQueFicam, fotosDoRelato.ficam);
  // O aviso de relato novo sai uma vez por pessoa em cada memória, quando o relato nasce (na conversa, com a
  // primeira mensagem; MEM-36), e só para quem vê o relato naquele instante: o que nasce esperando só avisa o
  // público dele. O relato que espera já existente guarda a espera dele (existente.soParaNucleos)
  const avisos = situacao === 'publicada' && existente?.situacao !== 'publicada'
    ? await avisosDeRelatoNovo(memoria, { por, registradoPor: usuario.pessoa, soParaNucleos: nasce?.soParaNucleos ?? existente?.soParaNucleos ?? null }, usuario)
    : [];
  const junto = [
    ...(audiosAceitos ? comandosDosAudios(relato, memoriaId, audiosAceitos) : []),
    ...(fotosDoRelato.ligar ? comandosDasFotosDoRelato(relato, memoriaId, situacao, fotosDoRelato.aceitas, usuario) : []),
    // Na conversa (o relato já publicado), a mensagem que sai fica marcada como apagada, e a que muda, como editada
    ...await comandosDasMensagens(relato, validas, existente?.situacao === 'publicada' && situacao === 'publicada' ? { quem: usuario.pessoa } : undefined),
    ...comandosDosAvisos(avisos, relato),
  ];
  try {
    await salvarRelato(memoriaId, por, textoArrumado, situacao, usuario, existente, { guardar, ...(mensagens ? { mensagens: antes } : {}) }, { conferir: memoria.versao, nasce, envio, junto });
  } catch (e) {
    // O mesmo envio de novo (o toque duplo sem script): o primeiro já gravou, e este responde como ele, sem gravar
    if (!(e instanceof EnvioRepetido)) throw e;
    return repetirResposta();
  }
  const salvo = await obterRelatoRegistradoPor(memoriaId, por, usuario);
  // As mensagens gravadas, com os ids: a janela os guarda, e a próxima gravação não cria de novo as que não tinham
  const gravadas = salvo && mensagens ? ((await listarMensagensDosRelatos([salvo])).get(salvo.id) ?? []) : undefined;
  // A marca da conversa gravada: a janela a manda na próxima gravação, para seguir mandando mensagens em sequência
  return json({ url: noRelato(memoriaId, salvo?.id), situacao, editado: Boolean(existente), ...(gravadas ? { mensagens: gravadas } : {}), marca: await marcaDoRelato(salvo) }, existente ? 200 : 201);
}

/** A memória, no relato que acabou de ser gravado: publicar leva a ele (crítica C1, resposta do Gui de 22/11/2026) */
const noRelato = (memoriaId: string, relatoId: number | undefined) => `/memorias/${memoriaId}${relatoId ? `#relato-${relatoId}` : ''}`;

/**
 * As mensagens que ficam: só as que apontam para um áudio ou uma foto que está mesmo no relato. Qualquer mensagem
 * responde a qualquer mensagem (MEM-36): a citação vale em texto, foto ou áudio, e aponta para uma mensagem
 * publicada desta memória, de outra pessoa ou da própria, que quem escreve vê e que não foi apagada.
 */
async function mensagensValidas(
  mensagens: { id?: number; tipo: Mensagem['tipo']; texto?: string; audioId?: number; fotoId?: number; citaId?: number | null }[],
  relatoId: number | undefined,
  memoriaId: string,
  usuario: Usuario,
  audiosFicaram: ReadonlySet<number>,
  fotosFicaram: ReadonlySet<number>,
): Promise<Mensagem[]> {
  const naoVe = await pessoasQueONaoVe(usuario);
  const citaveis = new Map<number, boolean>();
  for (const id of new Set(mensagens.map((m) => m.citaId).filter((c): c is number => Boolean(c)))) {
    const citada = await obterMensagem(id);
    citaveis.set(id, Boolean(citada && !apagada(citada) && citada.memoriaId === memoriaId && citada.situacao === 'publicada' && veORelato(citada, usuario, naoVe)));
  }
  return mensagens
    .map(paraMensagem)
    .filter((m) => (m.tipo === 'audio' ? audiosFicaram.has(m.audioId!) : m.tipo === 'foto' ? fotosFicaram.has(m.fotoId!) : Boolean(m.texto?.trim())))
    .map((m) => ({ ...m, citaId: m.citaId && citaveis.get(m.citaId) ? m.citaId : null }));
}

/** A mensagem como o banco guarda, sem a transcrição e a legenda, que moram no áudio e na foto */
function paraMensagem(m: { id?: number; tipo: Mensagem['tipo']; texto?: string; audioId?: number; fotoId?: number; citaId?: number | null }): Mensagem {
  return {
    ...(m.id ? { id: m.id } : {}),
    tipo: m.tipo,
    ...(m.tipo === 'texto' ? { texto: arrumarTexto(m.texto ?? '') } : {}),
    ...(m.tipo === 'audio' ? { audioId: m.audioId } : {}),
    ...(m.tipo === 'foto' ? { fotoId: m.fotoId } : {}),
    citaId: m.citaId ?? null,
  };
}
