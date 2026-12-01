// A tela sem script (resposta 4A do Gui à crítica dos formulários, 30/11/2026; construção MEM-24). A ficha da
// memória e a janela do relato só gravam pelo pedido em JSON: a página traz de saída o recado "O site ainda
// não terminou de carregar. Toque para tentar de novo." (SemScript.astro) e esconde o que grava
// ([data-espera-o-script]). Quando o script carrega, esta função tira o recado e mostra a caixa e os botões.

/** O script carregou: sai o recado de quando ele não carrega, e aparece o que grava. */
export function scriptCarregou(raiz: ParentNode = document): void {
  for (const recado of raiz.querySelectorAll('[data-recado-sem-script]')) recado.remove();
  for (const el of raiz.querySelectorAll<HTMLElement>('[data-espera-o-script]')) {
    el.hidden = false;
    el.removeAttribute('data-espera-o-script');
  }
}
