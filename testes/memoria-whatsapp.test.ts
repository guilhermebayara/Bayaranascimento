// A memória como conversa de WhatsApp (MEM-35, construída na MEM-36; src/lib/conversa-em-grupo.ts). A fila do
// grupo: as mensagens de todos na ordem do envio, a linha do dia, o nome só no primeiro balão de cada sequência e o
// rascunho de antes no fim. As permissões estão em testes/conversa-whatsapp.test.ts.
import { describe, expect, it } from 'vitest';
import { mensagensNaTela, ordemComAsApagadas, type MensagemNaTela } from '../src/lib/conversa';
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

describe('a conversa no aparelho', () => {
  it('no toque, nada da conversa fica preso na borda da tela (a banda do Safari do iPhone)', () => {
    const css = ler('src/visual/telas/papo.css');
    const semOComMouse = css.replace(/@media \(hover: hover\) and \(pointer: fine\) \{[\s\S]*?\n\}/g, '');
    expect(semOComMouse).not.toMatch(/position:\s*(sticky|fixed)/);
  });
  it('deslizar para responder respeita a rolagem do aparelho e o movimento reduzido', () => {
    const css = ler('src/visual/telas/papo.css');
    expect(css).toMatch(/@media \(hover: none\) and \(pointer: coarse\) \{\s*\.balao \{\s*touch-action: pan-y;/);
    expect(ler('src/lib/cliente/grupo.ts')).toContain('if (!calmo.matches) gesto.li.style.transform');
  });
});

describe('a ordem com as apagadas (MEM-36)', () => {
  it('cada apagada fica logo depois da mensagem que vinha antes dela, e a que sai agora também', () => {
    const antes = [{ id: 1 }, { id: 2, apagadaEm: 'x' }, { id: 3 }, { id: 4 }];
    // A 3 sai agora; a 5 é nova
    expect(ordemComAsApagadas(antes, [1, 4, undefined])).toEqual([{ nova: 0 }, { apagada: 2 }, { apagada: 3 }, { nova: 1 }, { nova: 2 }]);
    // A primeira apagada vem antes de tudo
    expect(ordemComAsApagadas([{ id: 1, apagadaEm: 'x' }, { id: 2 }], [2])).toEqual([{ apagada: 1 }, { nova: 0 }]);
    // Apagar a última: só os lugares
    expect(ordemComAsApagadas([{ id: 1 }], [])).toEqual([{ apagada: 1 }]);
  });
  it('a apagada chega à tela só como o lugar dela, sem texto, áudio nem foto, e não é citada', () => {
    const tela = mensagensNaTela(
      [{ id: 1, tipo: 'texto', texto: 'segredo', apagadaEm: 'x' }, { id: 2, tipo: 'texto', texto: 'cita', citaId: 1 }],
      new Map(),
      new Map(),
      () => undefined,
    );
    expect(tela[0]).toMatchObject({ id: 1, apagada: true });
    expect(JSON.stringify(tela[0])).not.toContain('segredo');
    expect(tela[1]).toMatchObject({ citaId: null, citacao: null });
  });
});
