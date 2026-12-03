// Excluir e recuperar: memórias na lixeira, versões anteriores e fotos removidas.
import type { APIRoute } from 'astro';
import { apagada, mensagensDerivadas, textoDasMensagens, type Mensagem } from '../../lib/conversa';
import { mensagemDaPessoaPrivada } from '../../lib/memoria';
import { campo, conflitoNoFormulario, mesmaOrigem, voltar } from '../../lib/servidor/http';
import { avisarQuemEstava, comoPublicoAntigo, paraQuemPassouAVer } from '../../lib/servidor/avisos';
import { alcanceDaCorrecao, podeApagarDeVez, podeEditarMemoria, podeExcluirMemoria, podeVerVersao } from '../../lib/servidor/permissoes';
import {
  acompanharConversa,
  apagarCapituloDeVez,
  apagarMemoriaDeVez,
  atualizarMemoria,
  listarCapitulosExcluidos,
  excluirMemoria,
  comandosDasMensagens,
  idsDasPessoasExcluidas,
  listarExcluidas,
  listarIntegrantes,
  listarIntegrantesQueVe,
  listarNucleos,
  listarVersoes,
  descartarRascunhoDeRelato,
  listarRascunhosDeRelatoDescartados,
  obterMemoria,
  obterRascunhoQueFicou,
  obterRascunhoDeAntes,
  obterRelato,
  pessoasQueSoVoceVe,
  restaurarExcluida,
  restaurarFoto,
  restaurarRascunhoDeRelato,
  refazerSeAMemoriaMudou,
  MemoriaMudou,
  RECADO_MEMORIA_MUDOU,
  RelatoMudou,
  salvarRelato,
  type DadosDaMemoria,
  type Memoria,
  type Relato,
} from '../../lib/servidor/repositorio';

export const POST: APIRoute = async ({ request, locals, rewrite }) => {
  if (!mesmaOrigem(request)) return new Response('Pedido recusado.', { status: 403 });
  const { usuario, tipos } = locals;
  const dados = await request.formData();
  const acao = campo(dados, 'acao', 30);
  const id = campo(dados, 'memoria', 120);

  if (acao === 'restaurar-excluida') {
    // Só entra na lixeira de alguém o que essa pessoa veria. Recuperar segue a regra de excluir.
    const excluida = (await listarExcluidas(usuario)).find((m) => m.id === id);
    if (!excluida) return voltar(request, '/lixeira', { erro: 'Memória não encontrada na lixeira.' });
    const decisao = podeExcluirMemoria(usuario, excluida);
    if (!decisao.ok) return voltar(request, '/', { erro: decisao.motivo });
    await restaurarExcluida(id);
    // Restaurar não tira ninguém da lixeira (resposta do Gui à P154, 17/11/2026): a página mostra o
    // recado e o caminho para o que voltou, e quem veio restaurar duas coisas continua ali
    return voltar(request, `/lixeira?restaurada=${encodeURIComponent(id)}`, { ok: excluida.situacao === 'rascunho' ? 'Rascunho restaurado.' : 'Memória restaurada.' });
  }

  // Apagar de vez (onda 2): só os administradores, item a item, e só o que eles veem na lixeira.
  // Quem não vê o item recebe o mesmo que para um item que não existe.
  if (acao === 'apagar-de-vez') {
    const decisao = podeApagarDeVez(usuario, { naLixeira: true });
    if (!decisao.ok) return voltar(request, '/lixeira', { erro: decisao.motivo });
    const excluida = (await listarExcluidas(usuario)).find((m) => m.id === id && podeExcluirMemoria(usuario, m).ok);
    if (!excluida || !(await apagarMemoriaDeVez(id, usuario))) return voltar(request, '/lixeira', { erro: 'Memória não encontrada na lixeira.' });
    return voltar(request, '/lixeira', { ok: `“${excluida.titulo}” foi apagada de vez.` });
  }
  if (acao === 'apagar-capitulo-de-vez') {
    const decisao = podeApagarDeVez(usuario, { naLixeira: true });
    if (!decisao.ok) return voltar(request, '/lixeira', { erro: decisao.motivo });
    const capitulo = (await listarCapitulosExcluidos(usuario)).find((c) => c.id === campo(dados, 'capitulo', 120));
    if (!capitulo || !(await apagarCapituloDeVez(capitulo.id, usuario))) return voltar(request, '/lixeira', { erro: 'Capítulo não encontrado na lixeira.' });
    return voltar(request, '/lixeira', { ok: `O capítulo “${capitulo.titulo}” foi apagado de vez.` });
  }

  const memoria = await obterMemoria(usuario, id);
  if (!memoria) return voltar(request, '/', { erro: 'Memória não encontrada.' });
  const pagina = `/memorias/${memoria.id}`;
  const historico = `${pagina}/historico`;

  // O rascunho que ficou para trás quando outra pessoa publicou o relato de quem não acessa o site
  // (resposta do Gui à P4 do QA de 23/11/2026): só quem o escreveu descarta, e ele vai para a lixeira dela.
  // Quem não tem esse rascunho recebe o mesmo que para um rascunho que não existe.
  // Os dois contam com o público da memória que leram: se ela mudou no meio tempo, leem de novo e refazem
  // (refazerSeAMemoriaMudou, revisão Y2 do PR #160)
  if (acao === 'descartar-relato') {
    const por = campo(dados, 'por', 120);
    // A conversa da memória manda voltar para ela ("Descartar", no aviso dos rascunhos de antes, MEM-36); a página
    // do relato, para ela mesma
    const pedida = campo(dados, 'volta', 200);
    const relatoDele = pedida.startsWith(`${pagina}#`) ? pedida : `${pagina}/relato?por=${encodeURIComponent(por)}`;
    const feito = await refazerSeAMemoriaMudou(async () => {
      const agora = await obterMemoria(usuario, id);
      // O rascunho que ficou (outra pessoa publicou primeiro) e, na conversa de uma memória publicada, qualquer
      // rascunho de relato de antes do envio direto que quem olha registrou (MEM-36): só quem registrou descarta
      const rascunho = agora && ((await obterRascunhoQueFicou(agora.id, por, usuario)) ?? (agora.situacao === 'publicada' ? await obterRascunhoDeAntes(agora.id, por, usuario) : undefined));
      if (!agora || !rascunho) return false;
      await descartarRascunhoDeRelato(rascunho, agora);
      return true;
    });
    if (feito instanceof MemoriaMudou) return voltar(request, relatoDele, { erro: RECADO_MEMORIA_MUDOU });
    if (!feito) return voltar(request, relatoDele, { erro: 'Rascunho não encontrado.' });
    return voltar(request, relatoDele, { ok: 'Rascunho descartado. Ele fica na lixeira e pode ser restaurado.' });
  }
  if (acao === 'restaurar-rascunho-de-relato') {
    const relatoId = Number(campo(dados, 'relato', 20));
    const nucleos = await listarNucleos();
    const feito = await refazerSeAMemoriaMudou(async () => {
      const agora = await obterMemoria(usuario, id);
      const rascunho = agora && (await listarRascunhosDeRelatoDescartados(usuario)).find((r) => r.id === relatoId && r.memoriaId === agora.id);
      if (!agora || !rascunho) return undefined;
      await restaurarRascunhoDeRelato(rascunho, agora, (conhecido) => paraQuemPassouAVer(comoPublicoAntigo(conhecido), agora, nucleos));
      return rascunho;
    });
    if (feito instanceof MemoriaMudou) return voltar(request, '/lixeira', { erro: RECADO_MEMORIA_MUDOU });
    if (!feito) return voltar(request, '/lixeira', { erro: 'Rascunho não encontrado na lixeira.' });
    return voltar(request, `/lixeira?rascunho-de-relato=${feito.id}&memoria=${encodeURIComponent(memoria.id)}&por=${encodeURIComponent(feito.por)}`, { ok: 'Rascunho restaurado.' });
  }

  if (acao === 'excluir') {
    const decisao = podeExcluirMemoria(usuario, memoria);
    if (!decisao.ok) return voltar(request, pagina, { erro: decisao.motivo });
    await excluirMemoria(memoria.id, usuario);
    const rascunho = memoria.situacao === 'rascunho';
    // A página Rascunhos saiu (resposta do Gui à P150, 17/11/2026): os rascunhos e a lixeira moram em "Sua conta"
    return voltar(request, rascunho ? '/conta' : '/', {
      ok: rascunho ? 'Rascunho descartado. Ele fica na lixeira e pode ser restaurado.' : `“${memoria.titulo}” foi para a lixeira. Dá para restaurar pela lixeira, em Sua conta.`,
    });
  }

  if (acao === 'restaurar-versao') {
    // A restauração sobe a versão da memória, conferida no lote: a tela "Editar memória" aberta antes dela recebe
    // o recado de hoje em vez de gravar por cima (MEM-43). Se outra gravação chegou entre a leitura e o lote, a
    // restauração lê a memória de novo e refaz a conta, com o público e as fotos de agora
    let antes = memoria;
    let restaurada: DadosDaMemoria | undefined;
    const feito = await refazerSeAMemoriaMudou(async () => {
      const agora = (await obterMemoria(usuario, id)) ?? memoria;
      const decisao = podeEditarMemoria(usuario, agora);
      if (!decisao.ok) return voltar(request, pagina, { erro: decisao.motivo });
      // Restaurar traz o título de volta: o administrador que corrige só os dados não restaura versões
      if (alcanceDaCorrecao(usuario, agora) !== 'tudo') return voltar(request, historico, { erro: 'Só quem criou a memória e quem está nela restauram uma versão, porque ela traz o título de volta.' });
      const versao = (await listarVersoes<Memoria>('memoria', agora.id))
        .find((v) => v.id === Number(campo(dados, 'versao', 12)) && podeVerVersao(usuario, agora, v.dados));
      if (!versao) return voltar(request, historico, { erro: 'Versão não encontrada.' });
      const antiga = versao.dados;
      // Quem está na lixeira (excluir pessoa) volta na versão, escondido como hoje, para restaurar a pessoa devolvê-la
      const existentes = new Set([...(await listarIntegrantes()).map((i) => i.id), ...(await idsDasPessoasExcluidas())]);
      // Volta a ficha: título, data, tipo, lugar e pessoas. Quem vê, núcleos e fotos ficam como estão hoje,
      // para uma restauração nunca abrir a memória a mais gente sem alguém decidir isso. As fotos vão na ordem
      // que a memória mostra, e a ordem fica a de hoje
      restaurada = {
        titulo: antiga.titulo,
        ano: antiga.ano,
        mes: antiga.mes ?? undefined,
        dia: antiga.dia ?? undefined,
        aproximada: Boolean(antiga.aproximada),
        tipo: tipos.some((t) => t.id === antiga.tipo) ? antiga.tipo : agora.tipo,
        tipoOutro: antiga.tipoOutro ?? undefined,
        lugar: antiga.lugar ?? undefined,
        visibilidade: agora.visibilidade,
        situacao: agora.situacao,
        nucleos: agora.nucleos,
        integrantes: (antiga.integrantes ?? []).filter((i) => existentes.has(i)),
        fotos: agora.fotos.map((f) => ({ id: f.id, legenda: f.legenda ?? undefined, principal: f.principal })),
      };
      // A mesma conferência de "Editar memória" para quem só existe num laço "só eu vejo" (revisão MEM-44, ponto 8): a
      // versão de um rascunho pode citar alguém que a memória publicada nunca mostrou. Com essa citação, nada é
      // gravado, e o recado é o da edição. A escolha ("abrir para todos" ou "sem citar") fica na tela de editar
      if (agora.situacao === 'publicada') {
        const soMinhas = await pessoasQueSoVoceVe(usuario);
        const privadas = restaurada.integrantes.filter((i) => soMinhas.has(i));
        if (privadas.length > 0) {
          const visiveis = await listarIntegrantesQueVe(usuario);
          const nomes = privadas.map((p) => visiveis.find((i) => i.id === p)?.nome ?? p);
          return voltar(request, historico, { erro: mensagemDaPessoaPrivada(nomes, true) });
        }
      }
      antes = agora;
      await atualizarMemoria(agora, restaurada, usuario, [], { conferir: true });
      return undefined;
    });
    if (feito instanceof MemoriaMudou) return voltar(request, historico, { erro: RECADO_MEMORIA_MUDOU });
    if (feito) return feito;
    // Restaurar é uma correção: quem a versão devolve a "Quem estava" recebe o aviso (QA de 23/11/2026, docs/historico/qa/2026-11-23-relatorio.md)
    await avisarQuemEstava({ ...antes, integrantes: restaurada!.integrantes }, antes.integrantes, usuario);
    return voltar(request, pagina, { ok: 'Versão restaurada. A versão que estava no ar foi para o histórico.' });
  }

  if (acao === 'restaurar-relato') {
    // Cada pessoa só mexe no relato que escreveu ou registrou
    const por = campo(dados, 'por', 80);
    const conversa = acompanharConversa();
    let destinoDoConflito = historico;
    const resultado = await refazerSeAMemoriaMudou(async () => {
      const agora = await obterMemoria(usuario, id);
      if (!agora) return voltar(request, '/', { erro: 'Memória não encontrada.' });
      destinoDoConflito = agora.situacao === 'rascunho' ? `/nova?${new URLSearchParams({ id })}` : historico;
      const relato = await obterRelato(agora.id, por, usuario);
      if (!relato || relato.registradoPor !== usuario.pessoa) return voltar(request, historico, { erro: 'Só quem escreveu o relato pode restaurar uma versão dele.' });
      const lidas = await conversa.ler(relato);
      const { audios: audiosAtuais, fotos: fotosAtuais } = lidas;
      // As apagadas ficam só como o lugar delas: não voltam sozinhas nem entram na versão de hoje
      const hoje = lidas.mensagens.filter((m) => !apagada(m));
      const versao = (await listarVersoes<Relato & { mensagens?: Mensagem[] }>('relato', String(relato.id))).find((v) => v.id === Number(campo(dados, 'versao', 12)));
      if (!versao) return voltar(request, historico, { erro: 'Versão não encontrada.' });
      // A versão traz os textos e a ordem. Dos áudios e fotos, só voltam os que ainda são do relato.
      const antigas = versao.dados.mensagens ?? mensagensDerivadas(versao.dados.texto, [], []);
      const audios = new Set(audiosAtuais.map((a) => a.id));
      const fotos = new Set(fotosAtuais.map((f) => f.id));
      const voltam = [
        ...antigas.filter((m) => (m.tipo === 'audio' ? audios.has(m.audioId!) : m.tipo === 'foto' ? fotos.has(m.fotoId!) : Boolean(m.texto?.trim()))),
        // Áudio ou foto de hoje que a versão não tinha continua, no fim.
        ...hoje.filter((m) => m.tipo !== 'texto' && !antigas.some((a) => a.tipo === m.tipo && a.audioId === m.audioId && a.fotoId === m.fotoId)),
      ];
      // Na conversa de uma memória publicada (revisão MEM-37, achado E), a mensagem que não está na versão fica no lugar
      // dela, marcada como apagada, e nenhuma reação fica sem mensagem; a que estava apagada e volta na versão volta com
      // o mesmo id. No rascunho, ninguém além de quem escreve a viu: a gravação de sempre
      const naConversa = relato.situacao === 'publicada' && agora.situacao === 'publicada';
      const junto = await comandosDasMensagens(relato.id, voltam, naConversa ? { quem: usuario.pessoa, reviver: true } : undefined);
      await salvarRelato(agora.id, por, textoDasMensagens(voltam), relato.situacao, usuario, relato, { guardar: true, mensagens: hoje }, { junto, conferir: agora.versao });
      return voltar(request, pagina, { ok: 'Texto do relato restaurado.' });
    });
    if (resultado instanceof RelatoMudou) return conflitoNoFormulario(request, rewrite, destinoDoConflito, RECADO_MEMORIA_MUDOU);
    return resultado instanceof MemoriaMudou ? voltar(request, historico, { erro: RECADO_MEMORIA_MUDOU }) : resultado;
  }

  if (acao === 'restaurar-foto') {
    try {
      const devolvida = await restaurarFoto(Number(campo(dados, 'foto', 12)), memoria, usuario);
      return devolvida ? voltar(request, pagina, { ok: 'Foto restaurada.' }) : voltar(request, historico, { erro: 'Só quem enviou a foto e quem a removeu podem restaurá-la.' });
    } catch (erro) {
      if (!(erro instanceof MemoriaMudou)) throw erro;
      return conflitoNoFormulario(request, rewrite, historico, RECADO_MEMORIA_MUDOU);
    }
  }

  return voltar(request, pagina, { erro: 'Ação desconhecida.' });
};
