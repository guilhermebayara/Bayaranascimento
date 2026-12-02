// As contas dos relatos na página da memória (MEM-30; src/components/memoria/Vozes.astro), sem tela, para
// os testes. Tudo parte da lista que já passou pelo filtro de quem vê (listarRelatos): os rascunhos são só os
// que quem olha registrou, e o relato que espera não chega a quem passou a ver.
import type { Relato } from './servidor/repositorio';

type RelatoDaConta = Pick<Relato, 'id' | 'por' | 'registradoPor' | 'situacao'>;

export type EstadoDoLugar = 'branco' | 'rascunho' | 'publicado';

/**
 * O lugar de contar de quem olha. O relato que a janela edita é o que a própria pessoa registrou sobre ela
 * mesma. O que outra pessoa registrou em nome dela é uma voz como as outras, e a janela não aparece: a página
 * do relato (com ?por=) explica, com o rascunho que ficou.
 */
export function estadoDoLugar<R extends RelatoDaConta>(relatos: R[], pessoa: string): { meu?: R; registraramPorMim: boolean; estado: EstadoDoLugar } {
  const meu = relatos.find((r) => r.por === pessoa && r.registradoPor === pessoa);
  const registraramPorMim = relatos.some((r) => r.por === pessoa && r.registradoPor !== pessoa);
  return { meu, registraramPorMim, estado: !meu ? 'branco' : meu.situacao === 'rascunho' ? 'rascunho' : 'publicado' };
}

/**
 * As vozes da conversa: só os relatos publicados, na ordem em que foram contados. Rascunho nenhum vira voz:
 * o de quem olha fica na janela, no pé, e o que ela registra por outra pessoa vira uma linha, sem as mensagens.
 * O relato que coube inteiro na abertura não repete a voz dos outros, mas a voz de quem olha aparece sempre,
 * mesmo repetindo o texto da abertura (Gui, 1º/12, MEM-33). Só a dela: a lista já passou pelo filtro de quem vê.
 */
export function vozesDaConversa<R extends RelatoDaConta>(relatos: R[], meu: R | undefined, semRepetir: boolean): { vozes: R[]; rascunhosPorOutros: R[] } {
  return {
    vozes: relatos.filter((r) => r.situacao === 'publicada' && (!semRepetir || r.id === meu?.id)),
    rascunhosPorOutros: relatos.filter((r) => r.situacao === 'rascunho' && r.id !== meu?.id && r.por !== meu?.por),
  };
}

/** Quantas pessoas contaram: as vozes que quem olha vê, uma por pessoa. */
export function contaDeQuemContou(vozes: Pick<Relato, 'por'>[]): number {
  return new Set(vozes.map((r) => r.por)).size;
}

export function textoDoSinal(contaram: number): string {
  return contaram === 1 ? '1 pessoa contou.' : `${contaram} pessoas contaram.`;
}
