// As visitas (Gui, 10/12; docs/regras/site.md, "As visitas"): o site é medido pelo Divã, a medição de audiência do
// Gui, sem cookies, em diva.bayara.design. A Catraca vai no esqueleto (src/layouts/Visual.astro), e o <html> leva o
// modelo da rota, nunca o endereço, que carrega nomes.

/** A Catraca do Divã, sem data-outbound: no Memórias, os cliques para fora não são medidos */
export const CATRACA_DO_DIVA = 'https://diva.bayara.design/catraca.js';

/** O aviso da página Sobre, com o conteúdo que o Gui decidiu (10/12) */
export const AVISO_DAS_VISITAS =
  'O site conta as visitas com o Divã, uma ferramenta do Gui, sem cookies: guarda só o tipo de página aberta (nunca o nome de quem aparece nela) e o tipo de aparelho, e conta cada pessoa uma vez por dia sem saber quem é.';
