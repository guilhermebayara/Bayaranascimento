// A navegação do site (MEM-50, conceito B3 escolhido pelo Gui em 3/12; docs/regras/site.md, "A navegação").
// Sem tela e sem banco: o que cada item da barra e dos cartões diz e quando ele fica marcado.
import type { IdDoSimbolo } from '../visual/simbolos';

/** As seções do esqueleto (Visual.astro, prop secao) */
export type Secao = 'painel' | 'explorar' | 'capitulos' | 'arvore' | 'conceito' | 'conta' | 'administracao' | 'circulo' | 'pessoas' | 'nova' | 'familia' | 'avisos';

/** "Memórias" fica marcada no Explorar, nos capítulos, nos temas e na memória (secao 'explorar' ou 'capitulos') */
export const SECOES_DE_MEMORIAS: readonly Secao[] = ['explorar', 'capitulos'];
/** "Família" fica marcada na árvore, em Pessoas, no círculo e na página /familia */
export const SECOES_DA_FAMILIA: readonly Secao[] = ['arvore', 'pessoas', 'circulo', 'familia'];

export interface ItemDeCartao {
  href: string;
  simbolo: IdDoSimbolo;
  nome: string;
  /** Em uma linha, o que há dentro (Gui, 3/12) */
  descricao: string;
  secao: Secao;
}

/** O cartão Família (e a página /familia, sem script). "Seu círculo social" só para quem tem página no acervo. */
export function itensDaFamilia(temPagina: boolean): ItemDeCartao[] {
  return [
    { href: '/arvore', simbolo: 'arvore', nome: 'Árvore da família', descricao: 'Quem é filho, neto e primo de quem.', secao: 'arvore' },
    { href: '/pessoas', simbolo: 'pessoa', nome: 'Pessoas', descricao: 'Cada pessoa com a página e as memórias dela.', secao: 'pessoas' },
    ...(temPagina ? [{ href: '/circulo', simbolo: 'circulo', nome: 'Seu círculo social', descricao: 'As pessoas mais perto de você, em volta do seu retrato.', secao: 'circulo' } satisfies ItemDeCartao] : []),
  ];
}

/** O aria-current de um item da barra: 'page' na própria página; 'true' quando a página é da seção dele. */
export function marcaDoItem(href: string, caminho: string, secao: Secao | undefined, secoes: readonly Secao[]): 'page' | 'true' | undefined {
  if (caminho === href.replace(/\/$/, '') || (href === '/' && caminho === '')) return 'page';
  return secao && secoes.includes(secao) ? 'true' : undefined;
}
