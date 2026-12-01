// A conversa na página da memória (observação do Gui depois da sessão K, construída na sessão L,
// 18/11/2026): o título colado nas vozes, as vozes num container de conversa e a coluna estreita na TV.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const ler = (c: string) => readFileSync(c, 'utf-8');

describe('os relatos na página da memória', () => {
  // Desde a MEM-30 (a proposta B da E3, escolha do Gui de 1º/12/2026), os relatos moram em
  // src/components/memoria/Vozes.astro, com o CSS em telas/vozes.css: a conversa editada, sem o container
  // recuado e sem balões, e o lugar de contar no pé
  const pagina = ler('src/components/memoria/Vozes.astro');
  const css = ler('src/visual/telas/memoria.css');
  const vozes = ler('src/visual/telas/vozes.css');
  it('a seção dos relatos é a conversa, e o título fica colado nas vozes', () => {
    expect(pagina).toMatch(/<section class="parte vozes" aria-labelledby="relatos" data-vozes>/);
    expect(vozes).toMatch(/\.vozes > \.parte__titulo \{\s*margin-bottom: var\(--e-3\);/);
  });
  it('a parte depois de "Quem estava" ganha o espaço entre partes, mesmo com a região sem caixa no meio', () => {
    expect(css).toMatch(/\.parte \+ \.parte,[^{]*\.regiao \+ \.parte,\s*\* \+ \.regiao > \.parte:first-child \{\s*margin-top: var\(--e-8\);/);
  });
  it('as vozes ficam na largura de uma conversa também na TV, com um fio entre uma voz e a seguinte e as mensagens juntas', () => {
    expect(vozes).toMatch(/\.vozes__fio \{[^}]*max-width: 48rem;/);
    expect(vozes).toMatch(/\.vozes \.voz \{[^}]*border-top: 1px solid var\(--fio\);/);
    expect(vozes).toMatch(/\.vozes \.voz > \.voz__mensagens \{[^}]*gap: var\(--e-3\);/);
    // Sem balão: o texto corre na largura da coluna, no tamanho de leitura
    expect(vozes).toMatch(/\.vozes \.voz \.msg__texto \{[^}]*background: none;[^}]*font-size: var\(--t-leitura\);/);
    // O container recuado de antes saiu do CSS da memória
    expect(css).not.toContain('.parte--conversa');
  });
});

describe('o retrato de quem contou, na conversa (decisão do Gui depois do QA de 18/11/2026)', () => {
  const voz = ler('src/components/conversa/Voz.astro');
  it('fica redondo, o padrão de mensagens, e quem faleceu ganha o tom suave, sem o texto', () => {
    expect(voz).toContain('<Retrato nome={nome} foto={retrato} familia={familia} falecido={falecido} redondo />');
    expect(voz).toContain('{falecido && <span class="so-leitor">, já faleceu</span>}');
  });
  it('a memória e a página do relato dizem quem já faleceu', () => {
    expect(ler('src/components/memoria/Vozes.astro')).toContain('falecido={faleceu(relato.por)}');
    expect(ler('src/pages/memorias/[id]/relato.astro')).toContain('falecido={Boolean(achar(r.por) && jaFaleceu(achar(r.por)!))}');
  });
});
