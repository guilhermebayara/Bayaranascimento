// Todo teste de navegador roda no GitHub (QA de 7/12/2026). Antes, só interacoes-navegador rodava lá, e os outros
// envelheciam sem aviso: o de "Editar memória" ficou quebrado desde a MEM-50. Cada arquivo *-navegador é pulado
// sem a sua variável de servidor; este teste confere que o workflow roda todos eles e define cada variável.
import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const ler = (arquivo: string) => readFileSync(new URL(`../${arquivo}`, import.meta.url), 'utf8');
const workflow = ler('.github/workflows/confere.yml');
const arquivos = readdirSync(new URL('./', import.meta.url)).filter((a) => a.endsWith('-navegador.test.ts'));

describe('os testes de navegador no GitHub', () => {
  it('existem, e o workflow roda todos, um arquivo de cada vez', () => {
    expect(arquivos.length).toBeGreaterThanOrEqual(8);
    expect(workflow).toContain('npx vitest run --no-file-parallelism testes/*-navegador.test.ts');
  });

  it.each(arquivos)('%s tem a sua variável de servidor definida no workflow', (arquivo) => {
    const variaveis = [...ler(`testes/${arquivo}`).matchAll(/process\?\.env\.([A-Z0-9_]+)/g)].map((m) => m[1]);
    expect(variaveis.length).toBeGreaterThan(0);
    for (const v of variaveis) expect(workflow).toMatch(new RegExp(`^\\s+${v}: http://localhost:4321$`, 'm'));
  });
});
