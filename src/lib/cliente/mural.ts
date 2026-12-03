// O script do mural (antes em src/components/explorar/Mural.astro), importado também pela página do Explorar.
// O verso abre em leque para a direita da foto; perto da borda direita da tela, para a esquerda.
// O mural pode ser trocado sem recarregar a página: por isso quem escuta é o documento.
if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
  const acertar = (alvo: EventTarget | null) => {
    const item = alvo instanceof Element ? alvo.closest<HTMLElement>('[data-mural] .mural__foto') : null;
    if (!item) return;
    const caixa = item.getBoundingClientRect();
    item.toggleAttribute('data-para-a-esquerda', innerWidth - caixa.right < caixa.width * 0.45);
  };
  document.addEventListener('pointerover', (evento) => acertar(evento.target));
  document.addEventListener('focusin', (evento) => acertar(evento.target));
}

export {};
