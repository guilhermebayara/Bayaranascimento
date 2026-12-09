// Os textos da linha de estado dos formulários (escolha do Gui no conceito MEM-22, 30/11/2026; construção
// MEM-24), num lugar só, para todas as telas dizerem o mesmo. O repouso é escrito como carimbo, em mono, com
// os pontos do meio e sem ponto final; o que deu errado é escrito por extenso, com as frases da tabela da E4
// (src/lib/cliente/estado.ts). "Guardar" é o que o site faz sozinho, a cada passo; "salvar" e "publicar" são
// os gestos da pessoa.

/** A frase da E4 para o que foi escrito e não se perdeu. */
const CONTINUA_AQUI = 'O que você escreveu continua aqui.';

export const LINHA = {
  // Repouso
  rascunho: 'Rascunho · só você vê · guardado agora',
  rascunhoAberto: 'Rascunho · só você vê · guardado',
  // Antes do primeiro "Continuar" (resposta 6 do Gui no conceito)
  semNada: 'Ainda não guardada · “Continuar” guarda como rascunho, e só você vê',
  // Uma vez, no primeiro "Continuar" que guarda
  primeiraVez: 'Guardada como rascunho. Só você vê, e dá para continuar de qualquer aparelho.',
  relatoVazio: 'Só você vê até publicar',
  // Depois de publicado, no lugar do recado que passava a cada mensagem (ponto 2 do conceito)
  naMemoria: 'Na memória · cada mensagem entra na hora',
  // Andando
  guardando: 'Guardando…',
  publicando: 'Publicando…',
  salvando: 'Salvando…',
  // "Editar memória" (MEM-43): a linha só aparece quando há o que salvar, e "Salvar" termina em "Salvo."
  mudou: 'Você mudou esta memória · falta salvar',
  /** "Mover para outra memória" com mudança por salvar (E9): a ida à outra página perderia o que a pessoa fez */
  salveAntesDeMover: 'Você mudou esta memória · salve antes de mover a foto',
  salvo: 'Salvo. A versão anterior ficou guardada no histórico da memória.',
  // A edição do capítulo e o cartão aberto de um laço na edição da pessoa (respostas 3 e 4 do conceito; MEM-23)
  capituloMudou: 'Você mudou este capítulo · falta salvar',
  lacoMudou: 'Você mudou este laço · falta salvar',
  // A linha em repouso nas telas sem rascunho (barra igual em todo formulário, Gui, 8/12): ela está sempre à
  // vista e diz o que o botão principal faz
  pessoaNova: 'Nada guardado ainda · “Continuar” cadastra a pessoa e leva aos laços',
  pergunta: '“Continuar” segue para a próxima pergunta',
  perguntaGuarda: '“Continuar” guarda o que estiver preenchido e segue',
  // O guiado de laços também tem a barra na escolha do caminho e no fim (QA do Codex F2.1, 9/12)
  caminho: 'Escolha um caminho para seguir com os laços',
  lacosGuardados: 'Os laços já estão guardados',
  // Falhas
  etapaFalhou: `Esta etapa não foi guardada. O site não respondeu agora. ${CONTINUA_AQUI}`,
  etapaSemRede: 'Sem conexão. O que você escreveu continua aqui e vai sozinho quando a internet voltar.',
  mensagemFalhou: 'A mensagem não foi guardada. O site não respondeu agora.',
  mensagemSemRede: 'A mensagem não foi guardada. Sem conexão. Vai sozinha quando a internet voltar.',
  publicarSemRede: 'Não foi publicado. Sem conexão. Confira a internet e tente de novo.',
  publicarFalhou: 'Não foi publicado. O site não respondeu agora. Tente de novo daqui a pouco.',
  salvarFalhou: `Não foi salvo. O site não respondeu agora. ${CONTINUA_AQUI}`,
  salvarSemRede: `Não foi salvo. Sem conexão. Confira a internet e tente de novo. ${CONTINUA_AQUI}`,
  // Sem script (4A): a página traz este recado de saída, e o script o troca pela caixa quando carrega
  semScript: 'O site ainda não terminou de carregar. Toque para tentar de novo.',
} as const;

/** O repouso das telas que gravam uma vez, sem rascunho: "Nada guardado ainda · vale quando tocar em “Salvar carta”" */
export const nadaAinda = (rotulo: string, { mudou = false } = {}) => `${mudou ? 'Nada mudou ainda' : 'Nada guardado ainda'} · vale quando tocar em “${rotulo}”`;
