// A memória como conversa de grupo (MEM-35, prévia; src/lib/conversa-em-grupo.ts). A fila do grupo: as
// mensagens de todos na ordem do envio, a linha do dia, o nome só no primeiro balão de cada sequência e o
// rascunho de antes no fim. A página de antes continua sendo a que os outros testes conferem: a prévia fica
// atrás de import.meta.env.VITEST, como as vozes de exemplo do Natal.
import { describe, expect, it } from 'vitest';
import type { MensagemNaTela } from '../src/lib/conversa';
import { barrasDaOnda, conversaEmGrupo, horaDe, linhaDoDia, quemEstaNaConversa } from '../src/lib/conversa-em-grupo';

const fs = 'node:fs';
const { readFileSync } = (await import(/* @vite-ignore */ fs)) as { readFileSync: (caminho: URL, codificacao: string) => string };
const ler = (caminho: string) => readFileSync(new URL(`../${caminho}`, import.meta.url), 'utf8');

const texto = (id: number, t: string): MensagemNaTela => ({ id, tipo: 'texto', texto: t });
const agora = new Date('2026-12-02T15:00:00Z');

describe('a fila do grupo', () => {
  const relatos = [
    { id: 1, por: 'gui', registradoPor: 'gui', situacao: 'publicada' as const },
    { id: 2, por: 'giovanna', registradoPor: 'giovanna', situacao: 'publicada' as const },
    { id: 3, por: 'vo-bela', registradoPor: 'giovanna', situacao: 'publicada' as const },
  ];
  const conversa = new Map([
    [1, [texto(10, 'Primeira do Gui'), texto(13, 'Terceira, do Gui, no dia seguinte')]],
    [2, [texto(11, 'Segunda, da Giovanna'), texto(12, 'Logo depois, da Giovanna')]],
    [3, [texto(14, 'A da Vó Bela')]],
  ]);
  const quando = new Map([
    [10, '2026-12-01 13:00:00'],
    [11, '2026-12-01 13:05:00'],
    [12, '2026-12-01 13:06:00'],
    [13, '2026-12-02 12:00:00'],
    [14, '2026-12-02 12:30:00'],
  ]);
  const fila = conversaEmGrupo(relatos, conversa, quando, 'giovanna', agora);

  it('intercala as mensagens de todos na ordem do envio, como num grupo', () => {
    expect(fila.map((m) => m.id)).toEqual([10, 11, 12, 13, 14]);
  });
  it('as de quem olha ficam à direita, e as que ela registrou por outra pessoa, à esquerda, mas são dela para mudar', () => {
    expect(fila.map((m) => m.minha)).toEqual([false, true, true, false, false]);
    expect(fila.map((m) => m.possoMudar)).toEqual([false, true, true, false, true]);
  });
  it('a linha do dia entra quando o dia muda: "Ontem" e "Hoje"', () => {
    expect(fila.map((m) => m.linhaDoDia)).toEqual(['Ontem', undefined, undefined, 'Hoje', undefined]);
  });
  it('o nome e o retrato só no primeiro balão de cada sequência da mesma pessoa', () => {
    expect(fila.map((m) => m.abre)).toEqual([true, true, false, true, true]);
    expect(fila.map((m) => m.fecha)).toEqual([true, false, true, true, true]);
  });
  it('a hora sai no fuso de São Paulo', () => {
    expect(fila[0]!.hora).toBe('10:00');
    expect(horaDe('2026-12-02 02:30:00')).toBe('23:30');
  });
  it('dentro de um relato a ordem dele nunca se inverte, e a mensagem sem hora fica no começo', () => {
    const semHora = conversaEmGrupo([relatos[0]!, relatos[1]!], new Map([[1, [{ tipo: 'texto', texto: 'antiga' } as MensagemNaTela]], [2, [texto(11, 'nova')]]]), quando, 'giovanna', agora);
    expect(semHora.map((m) => m.texto)).toEqual(['antiga', 'nova']);
    expect(semHora[0]!.hora).toBeUndefined();
    const trocada = conversaEmGrupo([relatos[0]!], new Map([[1, [texto(13, 'a'), texto(10, 'b')]]]), quando, 'giovanna', agora);
    expect(trocada.map((m) => m.texto)).toEqual(['a', 'b']);
  });
  it('o rascunho de antes do envio direto vai para o fim, marcado, sem linha do dia', () => {
    const comRascunho = conversaEmGrupo(
      [{ id: 2, por: 'giovanna', registradoPor: 'giovanna', situacao: 'rascunho' }, relatos[0]!],
      new Map([[2, [texto(11, 'guardada')]], [1, [texto(13, 'do Gui')]]]),
      quando,
      'giovanna',
      agora,
    );
    expect(comRascunho.map((m) => [m.texto, m.guardada])).toEqual([['do Gui', false], ['guardada', true]]);
    expect(comRascunho[1]!.linhaDoDia).toBeUndefined();
    expect(quemEstaNaConversa(comRascunho, 'giovanna', (id) => id)).toBe('gui');
  });
  it('quem está na conversa: quem olha vem primeiro, como "Você"', () => {
    expect(quemEstaNaConversa(fila, 'giovanna', (id) => ({ gui: 'Gui', 'vo-bela': 'Vó Bela' })[id] ?? id)).toBe('Você, Gui e Vó Bela');
  });
  it('a linha do dia mais antiga sai por extenso', () => {
    expect(linhaDoDia('2023-03-12', '2026-12-02')).toBe('12 de março de 2023');
  });
  it('a onda desenhada é sempre a mesma para o mesmo áudio', () => {
    expect(barrasDaOnda(7)).toEqual(barrasDaOnda(7));
    expect(barrasDaOnda(7)).not.toEqual(barrasDaOnda(8));
    expect(barrasDaOnda(7).every((b) => b >= 1 && b <= 100)).toBe(true);
  });
});

describe('a prévia não chega aos testes de antes nem à produção', () => {
  it('a página só troca os relatos pela conversa em grupo fora dos testes, e a de antes continua em ?conversa=antes', () => {
    expect(ler('src/pages/memorias/[id].astro')).toContain("const comoGrupo = !import.meta.env.VITEST && Astro.url.searchParams.get('conversa') !== 'antes';");
  });
  it('a reação em mensagem só existe onde há acervo de exemplo, e confere quem vê a mensagem', () => {
    const rota = ler('src/pages/api/reacoes.ts');
    expect(rota).toContain("if (!ehSimbolo(simbolo) || !temAcervoDeExemplo()) return responder(request, volta, { erro: 'Reação desconhecida.' });");
    expect(rota).toContain("mensagem.situacao !== 'publicada' || !veORelato(mensagem, usuario, await pessoasQueONaoVe(usuario))");
  });
  it('no toque, nada da conversa fica preso na borda da tela (a banda do Safari do iPhone)', () => {
    const css = ler('src/visual/telas/papo.css');
    const semOComMouse = css.replace(/@media \(hover: hover\) and \(pointer: fine\) \{[\s\S]*?\n\}/g, '');
    expect(semOComMouse).not.toMatch(/position:\s*(sticky|fixed)/);
  });
});
