// A memória completa (do banco, src/lib/servidor/repositorio.ts) como o desenho do Explorar a recebe
// (src/lib/explorar-html.ts): as mesmas memórias que a lista leve leva ao celular, com os mesmos nomes.
import type { MemoriaDaTela } from '../../lib/explorar-html';
import type { Memoria } from '../../lib/servidor/repositorio';

export const memoriaDaTela = (m: Memoria): MemoriaDaTela => ({
  ...m,
  restrita: m.visibilidade === 'nucleos',
  quantasFotos: m.fotos.length,
});
