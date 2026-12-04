import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { join } from 'node:path';

const require = createRequire(import.meta.url);

/** Usa o Playwright do projeto, ou o instalado globalmente na máquina. */
export function carregarPlaywright() {
  try {
    return require('playwright');
  } catch {
    const pasta = execFileSync('npm', ['root', '-g'], { encoding: 'utf8' }).trim();
    return require(join(pasta, 'playwright'));
  }
}
