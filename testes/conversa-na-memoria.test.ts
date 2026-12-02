// A conversa na página da memória (MEM-36, a memória como conversa de WhatsApp; docs/visual.md, "Página da
// memória"): a seção "Conversa" no lugar dos relatos, num quadro recuado de borda a borda no celular e na coluna de
// leitura no computador, com o título colado nele, e os balões com o retrato redondo de quem mandou.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const ler = (c: string) => readFileSync(c, 'utf-8');

describe('a conversa na página da memória', () => {
  const conversa = ler('src/components/memoria/ConversaEmGrupo.astro');
  const pagina = ler('src/pages/memorias/[id].astro');
  const css = ler('src/visual/telas/memoria.css');
  const papo = ler('src/visual/telas/papo.css');
  it('a seção "Conversa" fica entre "Quem estava" e a parede, com o título colado no quadro', () => {
    expect(conversa).toMatch(/<h2 class="parte__titulo" id="conversa-titulo">Conversa<\/h2>/);
    expect(pagina.indexOf('id="quem-estava"')).toBeLessThan(pagina.indexOf('<ConversaEmGrupo'));
    expect(pagina.indexOf('<ConversaEmGrupo')).toBeLessThan(pagina.indexOf('<Parede'));
  });
  it('a parte depois de "Quem estava" ganha o espaço entre partes, mesmo com a região sem caixa no meio', () => {
    expect(css).toMatch(/\.parte \+ \.parte,[^{]*\.regiao \+ \.parte,\s*\* \+ \.regiao > \.parte:first-child \{\s*margin-top: var\(--e-8\);/);
  });
  it('o quadro tem uma borda de dentro só, igual no alto, na fila e na caixa, e fica na coluna de leitura no computador', () => {
    expect(papo).toContain('--papo-borda: var(--e-3);');
    expect(papo).toMatch(/\.papo__quadro \{[^}]*max-width: 48rem;/);
  });
});

describe('o retrato de quem mandou, no balão', () => {
  const balao = ler('src/components/memoria/Balao.astro');
  it('fica redondo, o padrão de mensagens, e quem faleceu ganha o tom suave', () => {
    expect(balao).toContain('<Retrato nome={quem} foto={retrato} familia={familia} falecido={falecido} redondo />');
    expect(ler('src/components/memoria/ConversaEmGrupo.astro')).toContain('falecido={faleceu(m.por)}');
  });
});
