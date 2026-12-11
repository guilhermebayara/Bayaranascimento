// "Sua conta": junta, para quem está logado, as listas de src/lib/conta.ts. A tela é src/pages/conta.astro.
import { administracao, fraseDaLixeira, pendenciasDaAdministracao, separarQuemEntrou, seusLacos, seusRascunhos, type PessoaComAcesso, type SituacaoDaAdministracao } from '../conta';
import { coresDasPessoas } from '../familias';
import { emMegabytes, LIMITE_DO_PLANO, situacaoDoBanco } from '../tamanho-do-banco';
import { AJUSTE_DOS_CENTROS } from '../centros-da-arvore';
import { situacaoDaTranscricaoAgora } from './transcricao';
import { AJUSTE_DOS_NAO_DUPLICADOS } from '../juntar';
import { possiveisDuplicados } from '../nomes-parecidos';
import { fraseDoEspaco, notaDosSemMedida, situacaoDoEspaco } from '../espaco-dos-arquivos';
import { conferenciaDosAcessos, lerAcessos, pessoasComAcesso, semLogin } from './acesso';
import { ambiente, bucketDeFotos, ehHomologacao } from './ambiente';
import { podeEspelhar } from './espelho';
import { podeExcluirMemoria, type Usuario } from './permissoes';
import {
  listarCapitulos,
  listarCapitulosExcluidos,
  listarPessoasRestauraveis,
  listarExcluidas,
  listarIntegrantes,
  listarIntegrantesQueVe,
  listarLacosDoCoracao,
  memoriasDaConta,
  relatosDaConta,
  resumoDaLixeira,
  listarNucleos,
  listarRascunhosDeRelatoDescartados,
  listarTipos,
  espacoDosArquivos,
  espacoDosArquivosGuardado,
  guardarEspacoDosArquivos,
  haFotoSolta,
  lerAjuste,
  contarFotosSoltas,
  medirArquivosDeAntes,
  obterCarta,
  tamanhoDoBanco,
  listarPedidosDeExclusao,
  ultimaCopiaMensal,
  quemJaEntrou,
} from './repositorio';

/**
 * O que gera as pendências da administração: a carta, o banco e a cópia mensal. Só a produção recebe a
 * cópia do script do Drive, e só lá ela é conferida. As fotos soltas e os cadastros duplicados entram
 * quando as listas existirem (onda 2): até lá, null.
 *
 * `leve` é a conta do número do retrato, em toda página de quem administra (causa 1c da medição M1): as
 * mesmas pendências, sem somar o tamanho de todos os arquivos (vale a soma guardada pela última conta
 * inteira, de até HORAS_DO_ESPACO_GUARDADO atrás) e sem contar as fotos sem memória (basta saber se há
 * uma). A conta inteira fica na página da Administração, que guarda a soma de novo.
 */
async function situacaoDasPendencias(usuario: Usuario, { leve = false }: { leve?: boolean } = {}): Promise<Pick<SituacaoDaAdministracao, 'carta' | 'banco' | 'espaco' | 'copiaMensal' | 'fotosSoltas' | 'duplicados' | 'exclusoes' | 'acessos'>> {
  const conferida = ambiente() === 'producao';
  const [carta, bytes, ultima, arquivos, fotosSoltas, integrantes, naoSao, pedidos, acessos] = await Promise.all([
    obterCarta(),
    tamanhoDoBanco(),
    conferida ? ultimaCopiaMensal() : Promise.resolve(null),
    leve ? espacoDosArquivosGuardado() : espacoDosArquivos(),
    leve ? haFotoSolta().then((ha) => (ha ? 1 : 0)) : contarFotosSoltas(),
    // Só quem o administrador vê: a conta nunca denuncia quem está num laço privado de outra pessoa
    listarIntegrantesQueVe(usuario),
    lerAjuste(AJUSTE_DOS_NAO_DUPLICADOS),
    listarPedidosDeExclusao(),
    // O segredo ACESSOS conferido contra quem existe no acervo (D1, 6/12/2026): só contas e ids
    conferenciaDosAcessos(),
  ]);
  // A conta inteira guarda a soma para o número do retrato das próximas páginas
  if (!leve) await guardarEspacoDosArquivos(arquivos).catch(() => undefined);
  // Os possíveis cadastros duplicados, pelas comparações baratas (src/lib/nomes-parecidos.ts)
  const duplicados = possiveisDuplicados(integrantes, new Set(Array.isArray(naoSao) ? (naoSao as string[]) : [])).length;
  const banco = situacaoDoBanco(bytes);
  const espaco = situacaoDoEspaco(arquivos.bytes, arquivos.semMedida);
  return {
    carta: carta ? { escritaEm: carta.escritaEm } : null,
    banco: banco && { bytes: banco.bytes, passouDoAviso: banco.passouDoAviso },
    espaco: espaco && { bytes: espaco.bytes, passouDoAviso: espaco.passouDoAviso },
    copiaMensal: { conferida, ultima },
    fotosSoltas,
    duplicados,
    // Só o pedido de quem o administrador vê
    exclusoes: pedidos.filter((p) => integrantes.some((i) => i.id === p.pessoa)).length,
    acessos,
  };
}

/**
 * Quantas pendências da administração somam no número do retrato do topo: só para quem administra. Pela
 * conta leve, que diz as mesmas pendências sem ler o acervo inteiro (ver situacaoDasPendencias).
 */
export async function contarPendenciasDaAdministracao(usuario: Usuario): Promise<number> {
  if (!usuario.admin) return 0;
  return pendenciasDaAdministracao(await situacaoDasPendencias(usuario, { leve: true }), new Date()).length;
}

/** O e-mail com que a pessoa entra. Fora da produção não há login, e não há e-mail. Só os administradores mudam. */
function emailDe(pessoa: string): string | undefined {
  if (semLogin()) return undefined;
  for (const [email, quem] of lerAcessos()) if (quem === pessoa) return email;
  return undefined;
}

/**
 * O que a página da lixeira mostra a cada pessoa (src/pages/lixeira.astro): para quem administra, as
 * memórias excluídas que ela restauraria, os capítulos e as pessoas excluídos; para todos, os rascunhos de
 * relato que a pessoa descartou. A frase da lixeira de "Sua conta" conta daqui, para dizer o mesmo que a
 * página (achado da W2, revisão Y2 do PR #160: as pessoas excluídas ficavam fora da conta).
 */
export async function itensDaLixeira(usuario: Usuario) {
  const [excluidas, capitulos, pessoas, relatos] = await Promise.all([
    listarExcluidas(usuario),
    usuario.admin ? listarCapitulosExcluidos(usuario) : Promise.resolve([]),
    usuario.admin ? listarPessoasRestauraveis(usuario) : Promise.resolve([]),
    listarRascunhosDeRelatoDescartados(usuario),
  ]);
  return { memorias: excluidas.filter((m) => podeExcluirMemoria(usuario, m).ok), capitulos, pessoas, relatos, todasAsMemorias: excluidas };
}

export async function montarConta(usuario: Usuario) {
  const eu = usuario.pessoa;
  // Contagens no banco e só o começo de cada lista, mantendo a ordem e todos os rascunhos de quem pede.
  const [memorias, relatosDaPessoa, capitulos, lacos, lixeira, integrantes, pendencias, capitulosNaLixeira, pessoasNaLixeira] = await Promise.all([
    memoriasDaConta(usuario),
    relatosDaConta(usuario),
    listarCapitulos(usuario),
    listarLacosDoCoracao(usuario),
    resumoDaLixeira(usuario),
    listarIntegrantes(),
    contarPendenciasDaAdministracao(usuario),
    usuario.admin ? listarCapitulosExcluidos(usuario) : Promise.resolve([]),
    usuario.admin ? listarPessoasRestauraveis(usuario) : Promise.resolve([]),
  ]);
  const publicadas = memorias.criadas;
  const rascunhos = memorias.rascunhos;
  const relatos = [...relatosDaPessoa.publicados, ...relatosDaPessoa.rascunhos];
  const minhaLixeira = lixeira.minhas;
  return {
    /** "Seus dados e sua página": editáveis em /pessoas/<id>/editar; a página como os outros veem, em /pessoas/<id> */
    dados: integrantes.find((i) => i.id === eu),
    email: emailDe(eu),
    rascunhos: seusRascunhos(eu, rascunhos, relatos),
    lixeira: minhaLixeira,
    /**
     * a frase da lixeira: quem administra lê a conta do que a página da lixeira mostra (itensDaLixeira: memórias, capítulos e
     * pessoas); os demais, a do que é deles. Nos dois, o rascunho de relato que a pessoa descartou, que a lixeira mostra a ela
     * (revisão Y do PR #160)
     */
    fraseDaLixeira: fraseDaLixeira(
      usuario.admin,
      (usuario.admin ? lixeira.memorias + capitulosNaLixeira.length + pessoasNaLixeira.length : minhaLixeira.length) + lixeira.relatos,
    ),
    criou: {
      memorias: publicadas,
      relatos: relatosDaPessoa.publicados.map((r) => ({ ...r, emNomeDe: r.por === eu ? null : r.por })),
      fotos: memorias.fotos,
      capitulos: capitulos.filter((c) => c.criadoPor === eu),
    },
    totais: { ...memorias.totais, relatos: relatosDaPessoa.total },
    lacos: seusLacos(eu, lacos),
    /** quem administra vê o atalho para a Administração (src/pages/admin/index.astro) */
    administra: usuario.admin,
    /** quantas pendências a administração tem, para o atalho de quem administra (0 para os outros) */
    pendenciasDaAdministracao: pendencias,
    /** o título de cada memória que a pessoa vê, para dizer de qual memória é um relato */
    titulos: new Map([...publicadas, ...rascunhos, ...relatos.map((r) => ({ id: r.memoriaId, titulo: r.titulo }))].map((m) => [m.id, m.titulo])),
    integrantes,
  };
}

/**
 * A página Cuidar do acervo, a Administração (decisão do Gui, 18/11/2026: ela sai de "Sua conta" e ganha página
 * própria; MEM-52, 4/12/2026: o painel com os números no alto): os atalhos, a situação do acervo, as pendências,
 * o banco, o espaço das fotos e áudios e quem já entrou. Só para quem administra; para os outros, nada.
 */
/**
 * "Já entraram", em Cuidar do acervo (Gui, 4/12/2026): quem tem acesso ao site e já entrou alguma vez, só para
 * quem administra. A única leitura nova é a tabela `acessos` (quemJaEntrou: uma linha por pessoa que entrou,
 * só o id); quem tem acesso vem dos ids do segredo ACESSOS (pessoasComAcesso, sem os e-mails), e as duas listas
 * passam pelas pessoas que o administrador vê, que a página já leu para as pendências. A cor da pílula é a da
 * primeira família da pessoa, sem ler os casais. Nenhuma data, nenhuma conta de visitas.
 */
export async function quemJaEntrouNoAcervo(usuario: Usuario): Promise<{ entraram: PessoaComAcesso[]; faltam: PessoaComAcesso[] } | undefined> {
  if (!usuario.admin) return undefined;
  const [comAcesso, entraram, integrantes, nucleos] = await Promise.all([pessoasComAcesso(), quemJaEntrou(), listarIntegrantesQueVe(usuario), listarNucleos()]);
  const corDe = coresDasPessoas(integrantes, [], nucleos.map((n) => n.id));
  const pessoas = integrantes.filter((i) => comAcesso.has(i.id)).map((i) => ({ id: i.id, nome: i.apelido ?? i.nome, familia: corDe(i.id) }));
  return separarQuemEntrou(pessoas, entraram);
}

export async function montarAdministracao(usuario: Usuario) {
  if (!usuario.admin) return undefined;
  // Quem administra abre a página: os arquivos de antes da contagem são medidos aos poucos, só lendo o tamanho
  try {
    await medirArquivosDeAntes(async (chave) => (await bucketDeFotos().head(chave))?.size ?? null);
  } catch {
    // Medir é um extra: um erro do bucket nunca derruba a página
  }
  // "Já entraram" vai junto das pendências, no mesmo Promise.all: as leituras que as duas dividem saem uma vez só
  const [pendentes, jaEntraram] = await Promise.all([situacaoDasPendencias(usuario), quemJaEntrouNoAcervo(usuario)]);
  const situacao: SituacaoDaAdministracao = {
    ...pendentes,
    tipos: (await listarTipos()).length,
    familias: (await listarNucleos()).length,
    transcricao: await situacaoDaTranscricaoAgora(),
    centros: ((c) => (Array.isArray(c) && c.length ? c.length : null))(await lerAjuste(AJUSTE_DOS_CENTROS)),
  };
  const banco = situacao.banco ? situacaoDoBanco(situacao.banco.bytes) : undefined;
  const arquivos = await espacoDosArquivos();
  const espaco = situacaoDoEspaco(arquivos.bytes, arquivos.semMedida);
  const hoje = new Date();
  return {
    administracao: administracao(usuario, { podeEspelhar: podeEspelhar(), copiaParaOEspelho: !ehHomologacao() }, situacao),
    /** a situação do acervo para a administração, e o que dela pede ação (src/lib/conta.ts) */
    situacao,
    pendencias: pendenciasDaAdministracao(situacao, hoje),
    hoje,
    banco: banco && `${banco.texto} de ${emMegabytes(LIMITE_DO_PLANO)}`,
    /** o banco passou do tamanho de aviso (docs/regras/infraestrutura.md, "Aviso de tamanho do banco") */
    bancoEmAviso: Boolean(banco?.passouDoAviso),
    /** o espaço das fotos e áudios: a medida, a porcentagem, o aviso a partir de 7 GB e o que falta medir */
    espaco: espaco && { frase: fraseDoEspaco(espaco), porcento: espaco.porcento, emAviso: espaco.passouDoAviso, nota: notaDosSemMedida(espaco.semMedida) },
    /** quem tem acesso e já entrou alguma vez, e quem ainda não (Gui, 4/12/2026): sem datas nem e-mails */
    jaEntraram: jaEntraram ?? { entraram: [], faltam: [] },
  };
}
