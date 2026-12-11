// Sugestão de correção (onda 2, decisão do Gui de 17/11/2026; regras em src/lib/sugestoes.ts). Quem vê a
// memória sugere uma correção dos dados a quem a criou, ou deixa um recado a quem registrou um relato.
// Quem recebe aceita (só nos dados), recusa ou responde. Quem não vê responde como quem não existe.
import type { APIRoute } from 'astro';
import { destinatarios, limparProposta, propostaVazia, aplicarProposta, type Proposta } from '../../lib/sugestoes';
import { campo, mesmaOrigem, voltar } from '../../lib/servidor/http';
import { pessoasComAcesso, usuarioDaPessoa } from '../../lib/servidor/acesso';
import { validarData } from '../../lib/servidor/conteudo';
import { avisosDeQuemEstava } from '../../lib/servidor/avisos';
import { podeDeixarRecado, podeEditarMemoria, podeResponderSugestao, podeSugerirDados } from '../../lib/servidor/permissoes';
import {
  atualizarMemoria,
  criarSugestao,
  listarIntegrantesQueVe,
  listarRelatos,
  obterMemoria,
  obterSugestao,
  pessoasQueSoVoceVe,
  pessoasQueONaoVe,
  comandosDaResposta,
  comandosDosAvisos,
  responderSugestao,
  MemoriaMudou,
  refazerSeAMemoriaMudou,
  type Memoria,
  comoOsExesAparecem,
  type DadosDaMemoria,
} from '../../lib/servidor/repositorio';

function numero(dados: FormData, campo: string): number | undefined {
  const texto = dados.get(campo);
  if (texto === null || texto === '') return undefined;
  return typeof texto === 'string' && /^\d+$/.test(texto) ? Number(texto) : NaN;
}

export const POST: APIRoute = async ({ request, locals }) => {
  if (!mesmaOrigem(request)) return new Response('Pedido recusado.', { status: 403 });
  const { usuario } = locals;
  const dados = await request.formData();
  const acao = campo(dados, 'acao', 20);
  const memoria = await obterMemoria(usuario, campo(dados, 'memoria', 120));
  if (!memoria || memoria.situacao !== 'publicada') return voltar(request, '/', { erro: 'Memória não encontrada.' });
  const pagina = `/memorias/${memoria.id}`;
  const sugerir = `${pagina}/sugerir`;
  const sugestoes = `${pagina}/sugestoes`;
  const texto = campo(dados, 'texto', 2000) || null;

  if (acao === 'sugerir-dados') {
    const decisao = podeSugerirDados(usuario, memoria);
    if (!decisao.ok) return voltar(request, pagina, { erro: decisao.motivo });
    // Só entra quem quem sugere vê e que não existe só para ela: a sugestão nunca revela uma pessoa privada
    const [visiveis, soDela, exes] = await Promise.all([listarIntegrantesQueVe(usuario), pessoasQueSoVoceVe(usuario), comoOsExesAparecem(usuario)]);
    const pode = (id: string) => visiveis.some((i) => i.id === id) && !soDela.has(id) && !exes.has(id);
    const pedida: Proposta = {
      ano: numero(dados, 'ano'),
      mes: numero(dados, 'mes'),
      dia: numero(dados, 'dia'),
      lugar: campo(dados, 'lugar', 120) || undefined,
      entram: dados.getAll('entram').map(String).filter(Boolean),
      saem: dados.getAll('saem').map(String).filter(Boolean),
    };
    if (pedida.ano !== undefined || pedida.mes !== undefined || pedida.dia !== undefined) {
      pedida.ano ??= memoria.ano;
      pedida.mes ??= memoria.mes;
      pedida.dia ??= memoria.dia;
      const erro = validarData(pedida.ano, pedida.mes ?? undefined, pedida.dia ?? undefined);
      if (erro) return voltar(request, sugerir, { erro });
    }
    const podeRetirar = (id: string) => visiveis.some(i => i.id === id) && exes.get(id) !== 'fora';
    const proposta = limparProposta(pedida, memoria, pode, podeRetirar);
    if (propostaVazia(proposta) && !texto) return voltar(request, sugerir, { erro: 'Diga o que mudaria, ou escreva um recado.' });
    await criarSugestao({ memoriaId: memoria.id, relatoId: null, para: memoria.criadaPor, tipo: 'dados', proposta: propostaVazia(proposta) ? null : proposta, texto }, usuario, memoria, await pessoasComAcesso());
    return voltar(request, pagina, { ok: 'Sugestão enviada. Quem criou a memória e quem está nela recebem um aviso, e o primeiro que responder decide.' });
  }

  if (acao === 'recado') {
    const relato = (await listarRelatos(usuario, memoria.id)).find((r) => r.id === Number(campo(dados, 'relato', 12)));
    const decisao = relato ? podeDeixarRecado(usuario, relato, true) : podeDeixarRecado(usuario, { registradoPor: '', situacao: '' }, false);
    // O recado tem página própria, que parte do menu do relato (observação do Gui, 18/11/2026)
    if (!relato || !decisao.ok) return voltar(request, pagina, { erro: decisao.ok ? 'Relato não encontrado.' : decisao.motivo });
    if (!texto) return voltar(request, `${pagina}/recado?relato=${relato.id}`, { erro: 'Escreva o recado.' });
    await criarSugestao({ memoriaId: memoria.id, relatoId: relato.id, para: relato.registradoPor, tipo: 'recado', proposta: null, texto }, usuario, memoria, await pessoasComAcesso());
    return voltar(request, pagina, { ok: 'Recado enviado. Quem escreveu o relato recebe um aviso.' });
  }

  // Responder: só quem recebeu, e só a sugestão desta memória
  const responder = async (memoria: Memoria) => {
    const sugestao = await obterSugestao(Number(campo(dados, 'sugestao', 12)));
    if (!sugestao || sugestao.memoriaId !== memoria.id) return voltar(request, sugestoes, { erro: 'Sugestão não encontrada.' });
    const decisao = podeResponderSugestao(usuario, sugestao, destinatarios(sugestao, memoria, await pessoasComAcesso()));
    if (!decisao.ok) return voltar(request, sugestoes, { erro: decisao.motivo });

    if (acao === 'aceitar') {
      if (sugestao.tipo !== 'dados' || !sugestao.proposta) return voltar(request, sugestoes, { erro: 'Esta sugestão é só um recado: responda ou recuse.' });
      const editar = podeEditarMemoria(usuario, memoria);
      if (!editar.ok) return voltar(request, sugestoes, { erro: editar.motivo });
      // Quem aceita só marca quem ela vê, e nunca quem só ela vê (a memória está publicada)
      const [visiveis, soDela] = await Promise.all([listarIntegrantesQueVe(usuario), pessoasQueSoVoceVe(usuario)]);
      // Uma proposta guardada antes da conferência também precisa respeitar quem a enviou.
      const autora = sugestao.proposta.saem?.length ? await usuarioDaPessoa(sugestao.de, true) : undefined;
      const ocultosDaAutora = autora ? await pessoasQueONaoVe(autora) : undefined;
      const saem = sugestao.proposta.saem?.filter(id => ocultosDaAutora && !ocultosDaAutora.has(id) && visiveis.some(i => i.id === id));
      const novo = aplicarProposta({ ...sugestao.proposta, saem }, memoria);
      if (sugestao.proposta.ano !== undefined) {
        const erro = validarData(novo.ano, novo.mes ?? undefined, novo.dia ?? undefined);
        if (erro) return voltar(request, sugestoes, { erro });
      }
      const integrantes = novo.integrantes.filter((id) => memoria.integrantes.includes(id) || (visiveis.some((i) => i.id === id) && !soDela.has(id)));
      const ficha: DadosDaMemoria = {
        titulo: memoria.titulo,
        ano: novo.ano,
        mes: novo.mes ?? undefined,
        dia: novo.dia ?? undefined,
        aproximada: memoria.aproximada,
        tipo: memoria.tipo,
        tipoOutro: memoria.tipoOutro ?? undefined,
        lugar: novo.lugar ?? undefined,
        visibilidade: memoria.visibilidade,
        situacao: memoria.situacao,
        nucleos: memoria.nucleos,
        integrantes,
        fotos: memoria.fotos.map((f) => ({ id: f.id, legenda: f.legenda ?? undefined, principal: f.principal })),
      };
      const avisos = await avisosDeQuemEstava({ ...memoria, integrantes }, memoria.integrantes, usuario);
      await atualizarMemoria(memoria, ficha, usuario, [], {
        conferir: true,
        soDados: true,
        antes: comandosDaResposta(sugestao, 'aceita', texto, usuario),
        junto: comandosDosAvisos(avisos),
      });
      return voltar(request, sugestoes, { ok: 'Sugestão aceita. A memória mudou, e a versão de antes ficou no histórico.' });
    }
    if (acao === 'recusar') {
      await responderSugestao(sugestao, 'recusada', texto, usuario);
      return voltar(request, sugestoes, { ok: 'Sugestão recusada.' });
    }
    if (acao === 'responder') {
      if (!texto) return voltar(request, sugestoes, { erro: 'Escreva a resposta.' });
      await responderSugestao(sugestao, 'respondida', texto, usuario);
      return voltar(request, sugestoes, { ok: 'Resposta enviada.' });
    }
    return voltar(request, pagina, { erro: 'Ação desconhecida.' });
  };

  let primeiraTentativa = true;
  const resposta = await refazerSeAMemoriaMudou(async () => {
    const atual = primeiraTentativa ? memoria : await obterMemoria(usuario, memoria.id);
    primeiraTentativa = false;
    if (!atual || atual.situacao !== 'publicada') return voltar(request, '/', { erro: 'Memória não encontrada.' });
    return responder(atual);
  });
  return resposta instanceof MemoriaMudou ? voltar(request, sugestoes, { erro: resposta.message }) : resposta;
};
