// A fila de gravação da nova memória (src/lib/cliente/fila-de-gravacao.ts; revisão MEM-26, 1º/12/2026, item 2),
// com o transporte simulado. O caminho do relatório: a etapa A sai; enquanto ela espera a resposta, a etapa B
// chega; a resposta de A se perde. Antes da correção, B tomava o lugar de A na fila, e a página mandava A(5) e
// depois B(5): se A tinha gravado, B recebia 409 e a edição mais recente ficava por guardar. Agora a etapa sem
// resposta vai de novo, igual, antes de qualquer outra, e não sai da fila até ter resposta; B sai depois, com a
// versão que A gravou.
import { describe, expect, it } from 'vitest';
import { FilaDeGravacao, type Envio, type TipoDaFalha } from '../src/lib/cliente/fila-de-gravacao';

type Intencao = { nome: string; versao?: number; publico?: boolean };
type Resultado = { versao: number };

/** Uma fila com o transporte simulado: cada envio responde como a lista `respostas` manda, na ordem */
function montar(respostas: (TipoDaFalha | 'ok' | { esperar: Promise<void>; depois: TipoDaFalha | 'ok' })[], { comId = true } = {}) {
  let versaoConhecida = 5;
  let versaoDoBanco = 5;
  const enviados: string[] = [];
  const falhas: string[] = [];
  let vazias = 0;
  const fila = new FilaDeGravacao<Intencao, Resultado>({
    podeMandarOPublico: () => comId,
    preparar: (i) => {
      i.versao = versaoConhecida;
    },
    mandar: async (i): Promise<Envio<Resultado>> => {
      enviados.push(`${i.nome}(${i.versao})`);
      let r = respostas.shift() ?? 'ok';
      if (typeof r === 'object') {
        await r.esperar;
        r = r.depois;
      }
      // A resposta perdida: o servidor gravou, e o navegador não fica sabendo
      if (r === 'sem-rede' && i.versao === versaoDoBanco) versaoDoBanco++;
      if (r !== 'ok') return { ok: false, falha: r };
      // A repetição responde com a versão que a primeira gravou
      const gravou = i.versao! + 1;
      if (i.versao === versaoDoBanco) versaoDoBanco = gravou;
      return { ok: true, resultado: { versao: gravou } };
    },
    aoGravar: (_i, r) => {
      versaoConhecida = r.versao;
    },
    aoFalhar: (i, f) => {
      falhas.push(`${i.nome}:${f}`);
    },
    aoEsvaziar: () => {
      vazias++;
    },
  });
  return { fila, enviados, falhas, vazias: () => vazias };
}

describe('a fila de gravação da nova memória (revisão MEM-26, item 2)', () => {
  it('B chega enquanto A espera, e a resposta de A se perde: A vai de novo, igual, antes de B, e B sai com a versão que A gravou', async () => {
    let soltar!: () => void;
    const espera = new Promise<void>((r) => (soltar = r));
    const { fila, enviados, falhas } = montar([{ esperar: espera, depois: 'sem-rede' }]);
    const correndo = fila.pedirEtapa({ nome: 'A' });
    // B chega com A em trânsito: não toma o lugar de A
    void fila.pedirEtapa({ nome: 'B' });
    expect(fila.etapa?.nome).toBe('B');
    soltar();
    await correndo;
    expect(falhas).toEqual(['A:sem-rede']);
    expect(fila.incerta?.nome).toBe('A');
    // A rede voltou: A, igual (a mesma versão), e depois B, com a versão que A gravou
    await fila.rodar();
    expect(enviados).toEqual(['A(5)', 'A(5)', 'B(6)']);
    expect(fila.vazia).toBe(true);
  });

  it('a etapa sem resposta não sai da fila até ter resposta, e passa na frente da escolha do público e da etapa nova', async () => {
    const { fila, enviados } = montar(['sem-rede', 'sem-rede', 'ok', 'ok', 'ok']);
    await fila.pedirEtapa({ nome: 'A' });
    void fila.pedirPublico({ nome: 'P' });
    await fila.pedirEtapa({ nome: 'B' });
    expect(fila.incerta?.nome).toBe('A');
    await fila.rodar();
    // A duas vezes sem resposta, a terceira grava; depois a escolha do público e a etapa B
    expect(enviados).toEqual(['A(5)', 'A(5)', 'A(5)', 'P(6)', 'B(7)']);
    expect(fila.vazia).toBe(true);
  });

  it('a recusa sai da fila; a falha do site volta para a vaga dela, se nenhuma mais nova chegou', async () => {
    const { fila, enviados, falhas } = montar(['recusa', 'servidor', 'ok']);
    await fila.pedirEtapa({ nome: 'A' });
    expect(fila.vazia).toBe(true);
    await fila.pedirEtapa({ nome: 'B' });
    expect(fila.etapa?.nome).toBe('B');
    await fila.rodar();
    expect(enviados).toEqual(['A(5)', 'B(5)', 'B(5)']);
    expect(falhas).toEqual(['A:recusa', 'B:servidor']);
  });

  it('a escolha do público espera a memória criada', async () => {
    const { fila, enviados } = montar([], { comId: false });
    await fila.pedirPublico({ nome: 'P' });
    expect(enviados).toEqual([]);
    expect(fila.publico?.nome).toBe('P');
  });
});
