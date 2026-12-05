// Reações (onda 2, decisão do Gui de 17/11/2026; refeitas no padrão das redes em 18/11/2026; src/lib/reacoes.ts).
// Na memória, em cada mensagem da conversa (MEM-36: uma por pessoa em cada mensagem, como no WhatsApp) e em
// cada foto. Só reage quem vê o item; quem não vê recebe o mesmo que para um
// item que não existe. O script da página pede JSON e redesenha as reações no lugar, sem recarregar; sem
// script, o formulário comum volta para o mesmo ponto da página. "Entrar em Quem estava", depois de "eu
// estava lá", põe a própria pessoa na memória, com a versão de antes no histórico.
import type { APIRoute } from 'astro';
import { apagada } from '../../lib/conversa';
import { ehAlvo, ehSimbolo, ofereceEntrar, resumoDasReacoes } from '../../lib/reacoes';
import { veORelato, type Usuario } from '../../lib/servidor/permissoes';
import { campo, mesmaOrigem, responder } from '../../lib/servidor/http';
import { alternarReacao, atualizarMemoria, quererReacao, disseQueEstava, fichaComoEsta, listarIntegrantes, listarIntegrantesQueVe, listarReacoes, obterMemoria, obterMensagem, pessoasQueONaoVe } from '../../lib/servidor/repositorio';

export const POST: APIRoute = async ({ request, locals }) => {
  if (!mesmaOrigem(request)) return new Response('Pedido recusado.', { status: 403 });
  const { usuario } = locals;
  const dados = await request.formData();
  const memoria = await obterMemoria(usuario, campo(dados, 'memoria', 120));
  if (!memoria || memoria.situacao !== 'publicada') return responder(request, '/', { erro: 'Memória não encontrada.' });
  const pagina = `/memorias/${memoria.id}`;
  const volta = campo(dados, 'volta', 200).startsWith(pagina) ? campo(dados, 'volta', 200) : pagina;
  const acao = campo(dados, 'acao', 20);
  const temPagina = async () => (await listarIntegrantesQueVe(usuario)).some((i) => i.id === usuario.pessoa);

  if (acao === 'entrar') {
    // Só a própria pessoa, só quem tem página no acervo e só depois de dizer "eu estava lá"
    if (!(await temPagina()) || memoria.integrantes.includes(usuario.pessoa) || !(await disseQueEstava(memoria.id, usuario))) return responder(request, volta, { erro: 'Não foi possível entrar em Quem estava.' });
    await atualizarMemoria(memoria, { ...fichaComoEsta(memoria), integrantes: [...memoria.integrantes, usuario.pessoa] }, usuario, []);
    return responder(request, volta, { ok: 'Você entrou em Quem estava.' });
  }

  if (acao !== 'reagir') return responder(request, pagina, { erro: 'Ação desconhecida.' });
  const simbolo = campo(dados, 'simbolo', 10);
  const alvo = campo(dados, 'alvo', 10);
  // A memória inteira é o alvo 0
  const alvoId = alvo === 'memoria' ? 0 : Number(campo(dados, 'alvoId', 12));
  if (!ehSimbolo(simbolo) || !ehAlvo(alvo)) return responder(request, volta, { erro: 'Reação desconhecida.' });
  // A memória já foi conferida. A mensagem (MEM-36) precisa ser desta memória, publicada, não apagada e de um
  // relato que a pessoa vê: a que não se vê recebe o mesmo que a que não existe. A foto, uma da memória (as que
  // ela vê)
  const existe =
    alvo === 'memoria' ||
    (alvo === 'mensagem' ? await mensagemQueVe(alvoId, memoria.id, usuario) : memoria.fotos.some((f) => f.id === alvoId));
  if (!existe) return responder(request, pagina, { erro: alvo === 'mensagem' ? 'Mensagem não encontrada.' : 'Foto não encontrada.' });
  // O script diz o estado que quer ("marcar" ou "desmarcar"): o mesmo toque mandado de novo não desfaz o primeiro
  // (MEM-62). Sem script, o formulário comum alterna
  const quero = campo(dados, 'quero', 10);
  const marcou = quero === 'marcar' || quero === 'desmarcar' ? await quererReacao(memoria.id, alvo, alvoId, simbolo, usuario, quero === 'marcar') : await alternarReacao(memoria.id, alvo, alvoId, simbolo, usuario);

  // Para o script: o resumo novo do item, para redesenhar no lugar, e se a oferta de entrar em Quem estava aparece
  const chave = `${alvo}:${alvoId}`;
  const [reacoes, todos] = await Promise.all([listarReacoes(memoria.id, usuario, new Set([chave])), listarIntegrantes()]);
  const nome = (id: string) => todos.find((i) => i.id === id)?.apelido ?? todos.find((i) => i.id === id)?.nome ?? 'alguém';
  const entrar = simbolo === 'estava' && (await temPagina()) && ofereceEntrar(await disseQueEstava(memoria.id, usuario), memoria.integrantes.includes(usuario.pessoa));
  return responder(request, volta, {}, { marcou, resumo: resumoDasReacoes(reacoes.get(chave), usuario.pessoa, nome), ofereceEntrar: entrar });
};

/** A mensagem que a pessoa vê, nesta memória: publicada, não apagada, num relato que ela vê (ponto 6 da MEM-36) */
async function mensagemQueVe(id: number, memoriaId: string, usuario: Usuario): Promise<boolean> {
  if (!Number.isInteger(id) || id <= 0) return false;
  const mensagem = await obterMensagem(id);
  return Boolean(mensagem && !apagada(mensagem) && mensagem.memoriaId === memoriaId && mensagem.situacao === 'publicada' && veORelato(mensagem, usuario, await pessoasQueONaoVe(usuario)));
}
