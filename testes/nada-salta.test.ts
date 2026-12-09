// Nada salta na abertura (QA do Codex, 9/12/2026): o que a página traz pronto para o script não sair do lugar.
// A medida no navegador está em testes/nada-salta-navegador.test.ts; aqui, o que se confere pela fonte.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const ler = (arquivo: string) => readFileSync(new URL(`../${arquivo}`, import.meta.url), 'utf8');

describe('nada salta na abertura', () => {
  it('a contagem da memória nova nasce com o número de etapas do formulário', () => {
    const nova = ler('src/pages/nova.astro');
    const etapas = (nova.match(/<section data-etapa="/g) ?? []).length;
    expect(nova).toContain(`const ETAPAS_DA_NOVA = ${etapas};`);
    expect(nova).toMatch(/<section data-etapa="O que aconteceu">/);
  });
  it('sem script, volta a aparecer o que nasce escondido para o script', () => {
    const pagina = ler('src/components/formularios/Pagina.astro');
    expect(pagina).toMatch(/<noscript>[\s\S]*\[data-so-sem-script\]\[hidden\] \{ display: block !important; \}[\s\S]*<\/noscript>/);
    expect(ler('src/pages/capitulos/[id]/editar.astro')).toContain('<label class="campo" data-busca-de-memoria data-so-com-script>');
    expect(ler('src/pages/pessoas/[id]/editar.astro')).toContain('<label class="campo" data-so-sem-script hidden>');
    expect(ler('src/components/FichaDoIntegrante.astro')).toContain('<div class="recado" data-nome-repetido data-so-sem-script hidden>');
  });
});
