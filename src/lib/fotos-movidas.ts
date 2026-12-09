// As fotos que mudaram de memória, no histórico das duas (F3.1 do QA do Codex, 9/12/2026).
//
// "Mover para outra memória" (moverFoto, em servidor/repositorio.ts) grava, no mesmo lote, uma versão do tipo
// 'foto-movida' em cada memória, com a foto, a de origem, a de destino, quem moveu e quando. O histórico de cada
// uma mostra a linha no padrão de "removida por Fulano". A outra memória só aparece pelo título para quem a vê
// hoje; para os outros, "outra memória", sem link, para o histórico não contar o título de uma memória que a
// pessoa não vê. A foto e a legenda nunca aparecem nesta linha: a foto já está na outra memória, e quem a vê
// é quem vê essa memória.

/** O que a versão 'foto-movida' guarda. */
export interface FotoMovida {
  foto: number;
  de: string;
  para: string;
}

export interface LinhaDaFotoMovida {
  /** "Uma foto foi para" ou "Uma foto veio de", antes do título ou de "outra memória" */
  inicio: string;
  /** a frase inteira, para o leitor e os testes: "Uma foto foi para “Festa”" */
  frase: string;
  /** o título da outra memória, só quando a pessoa a vê */
  titulo: string | null;
  /** o endereço da outra memória, só quando a pessoa a vê */
  endereco: string | null;
  /** "movida por Ana em" ou "movida por você em" */
  quem: string;
  criadaEm: string;
}

/**
 * As linhas do histórico de uma memória. `visiveis` traz o título das memórias que a pessoa vê hoje: a outra
 * memória que não estiver nele vira "outra memória".
 */
export function linhasDasFotosMovidas(
  memoriaId: string,
  versoes: { dados: FotoMovida; autor: string; criadaEm: string }[],
  visiveis: ReadonlyMap<string, string>,
  pessoa: string,
  nome: (id: string) => string,
): LinhaDaFotoMovida[] {
  return versoes.map((v) => {
    const saiu = v.dados.de === memoriaId;
    const outra = saiu ? v.dados.para : v.dados.de;
    const titulo = visiveis.get(outra) ?? null;
    const alvo = titulo ? `“${titulo}”` : 'outra memória';
    const inicio = saiu ? 'Uma foto foi para' : 'Uma foto veio de';
    return {
      inicio,
      frase: `${inicio} ${alvo}`,
      titulo,
      endereco: titulo ? `/memorias/${outra}` : null,
      quem: v.autor === pessoa ? 'movida por você em' : `movida por ${nome(v.autor)} em`,
      criadaEm: v.criadaEm,
    };
  });
}

/** As outras memórias citadas nas versões, para buscar só as que a pessoa vê. */
export function outrasMemorias(memoriaId: string, versoes: { dados: FotoMovida }[]): string[] {
  return [...new Set(versoes.map((v) => (v.dados.de === memoriaId ? v.dados.para : v.dados.de)))];
}
