// As pessoas cadastradas pelo nome em "Quem estava", na nova memória que grava a cada passo (MEM-24; revisão
// MEM-25, ponto 4). A gravação de uma etapa devolve o id de cada pessoa nova, na ordem do pedido, e a página o
// guarda para a etapa seguinte mandar a pessoa, e não o nome de novo. A associação vale para o nome que foi
// mandado: se a pessoa mudou o nome no campo enquanto a etapa esperava a resposta, o id fica de fora, e a
// próxima etapa manda o nome novo, que é outra pessoa (e outra autoria em "Quem está contando").

/** A pessoa nova como ela foi no pedido: a linha da tela e o nome que estava nela. */
export interface NomeEnviado<L> {
  linha: L;
  nome: string;
}

/** O id que já vale para uma linha, com o nome a que ele pertence. */
export interface PessoaResolvida {
  id: string;
  nome: string;
}

/**
 * Guarda o id devolvido para cada linha mandada, só quando o campo ainda tem o nome que foi mandado.
 * `ids`: os ids da resposta, na ordem de `enviadas`; `nomeAgora`: o que o campo da linha tem agora.
 */
export function associarIds<L extends object>(
  enviadas: readonly NomeEnviado<L>[],
  ids: readonly (string | undefined)[] | undefined,
  nomeAgora: (linha: L) => string,
  resolvidas: WeakMap<L, PessoaResolvida>,
): void {
  enviadas.forEach(({ linha, nome }, i) => {
    const id = ids?.[i];
    if (id && nomeAgora(linha).trim() === nome) resolvidas.set(linha, { id, nome });
  });
}
