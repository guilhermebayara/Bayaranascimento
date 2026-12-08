// Os cartões da navegação (MEM-50): Família, Você, o sino e o Sobre (linha G). Seguem a folha da busca (busca.ts,
// ligarFolhaDeBusca): o <dialog> do navegador, a página embaixo sem rolar, o "Fechar", o Esc, o toque fora e
// o voltar do aparelho fechando o cartão, e o foco voltando a quem abriu. Sem script, quem abre é um link
// para a página com o mesmo conteúdo (/familia, /conta, /avisos), e nada disto roda.

// A entrada do histórico que o cartão soma: o voltar do aparelho fecha o cartão, sem sair da página
const MARCA = 'cartao-da-navegacao';
// A marca da folha da busca (busca.ts): "Procurar", dentro do cartão Família, troca o cartão pela folha
const MARCA_DA_BUSCA = 'folha-da-busca';

type Estado = Record<string, unknown> | null;
const temAEntrada = () => (history.state as Estado)?.[MARCA] === true;
const semModificador = (evento: MouseEvent) => evento.button === 0 && !evento.metaKey && !evento.ctrlKey && !evento.shiftKey && !evento.altKey;

export function ligarCartoes(): void {
  const cartoes = [...document.querySelectorAll<HTMLDialogElement>('dialog.cartao-nav')];
  if (cartoes.length === 0 || typeof cartoes[0]!.showModal !== 'function') return;
  const cartao = (id: string) => cartoes.find((c) => c.dataset.cartao === id);
  // Quem abre um cartão diz isso ao leitor de tela, só com o script (sem ele, é um link comum)
  for (const quem of document.querySelectorAll<HTMLElement>('[data-abrir-cartao]')) quem.setAttribute('aria-haspopup', 'dialog');

  let quemAbriu: { id: string; elemento: HTMLElement; porToque: boolean } | null = null;
  // Fechar para abrir outra coisa no lugar (outro cartão ou a busca): a entrada do histórico fica para ela
  let trocando = false;

  const aberto = () => cartoes.find((c) => c.open);

  const abrir = (id: string, de: HTMLElement, porToque: boolean) => {
    const alvo = cartao(id);
    if (!alvo) return;
    const outro = aberto();
    if (outro && outro !== alvo) {
      trocando = true;
      // O evento "close" chega depois, fora deste instante: a marca no próprio cartão diz que ele saiu para dar
      // lugar a outro, e a entrada do histórico fica para o cartão novo
      outro.dataset.trocando = '';
      outro.close();
      trocando = false;
    }
    // Aberto de dentro de outro cartão (o Sobre, pela última linha do cartão Você), o foco volta, ao fechar, a quem
    // abriu o primeiro: o item de dentro some com o cartão dele
    const volta = outro && outro.contains(de) && quemAbriu ? quemAbriu.elemento : de;
    quemAbriu = { id, elemento: volta, porToque };
    // No computador, o cartão desce de quem abriu: o Família, alinhado ao item; o sino e o Você, ao canto deles
    const caixa = de.getBoundingClientRect();
    alvo.style.setProperty('--cartao-topo', `${Math.round(caixa.bottom + 8)}px`);
    alvo.style.setProperty('--cartao-esquerda', `${Math.round(caixa.left)}px`);
    alvo.style.setProperty('--cartao-direita', `${Math.max(0, Math.round(document.documentElement.clientWidth - caixa.right))}px`);
    if (!alvo.open) alvo.showModal();
    if (!temAEntrada()) history.pushState({ ...((history.state as Estado) ?? {}), [MARCA]: true }, '');
    if (porToque) {
      // Quem tocou ou clicou não vê a marca do foco num item que não escolheu (Gui, 3/12): o foco fica no
      // próprio cartão, e o Tab entra nele
      alvo.tabIndex = -1;
      alvo.focus({ preventScroll: true });
    } else {
      // O foco vai ao primeiro item, e não ao "Fechar": quem usa o teclado já começa no que veio buscar. O cartão
      // sem itens (o Sobre) começa no "Fechar", também pelo controle da TV (linha G, Gui, 8/12)
      // O Sobre só tem, depois da ficha, o link para o que mudou: o foco começa no "Fechar" mesmo assim
      (
        (alvo.classList.contains('cartao-nav--sobre') ? null : alvo.querySelector<HTMLElement>('.cartao-nav__corpo a[href], .cartao-nav__corpo button:not([data-fechar-cartao])')) ??
        alvo.querySelector<HTMLElement>('[data-fechar-cartao]')
      )?.focus();
    }
  };

  // Quem abre pode ser trocado no lugar (o sino, quando a pessoa responde a um aviso): o clique é ouvido na página
  document.addEventListener('click', (evento) => {
    const quem = evento.target instanceof Element ? evento.target.closest<HTMLElement>('[data-abrir-cartao]') : null;
    if (!quem || !semModificador(evento)) return;
    evento.preventDefault();
    // detail 0 é o clique do teclado (Enter ou espaço); o toque e o mouse contam pelo menos 1
    abrir(quem.dataset.abrirCartao!, quem, evento.detail > 0);
  });

  for (const c of cartoes) {
    // "Fechar", e o item Família da barra que fica na base do cartão Família
    c.addEventListener('click', (evento) => {
      const fechar = evento.target instanceof Element ? evento.target.closest('[data-fechar-cartao]') : null;
      if (!fechar) return;
      evento.preventDefault();
      c.close();
    });
    // O toque fora do cartão (no fundo) fecha, como o Esc
    c.addEventListener('click', (evento) => {
      if (evento.target === c) c.close();
    });
    // Fechar por dentro (Fechar, Esc, o toque fora) tira a entrada que o cartão somou; o foco volta a quem abriu
    c.addEventListener('close', () => {
      if (c.dataset.trocando !== undefined) {
        delete c.dataset.trocando;
        return;
      }
      if (trocando) return;
      if (temAEntrada()) history.back();
      const volta = quemAbriu?.elemento.isConnected ? quemAbriu.elemento : document.querySelector<HTMLElement>(`[data-abrir-cartao="${quemAbriu?.id}"]`);
      // A volta do foco também não marca quem abriu, quando o cartão foi aberto com o toque (o Safari marcaria)
      volta?.focus({ focusVisible: !quemAbriu?.porToque } as FocusOptions);
    });
    // Um link do cartão leva a outra página no lugar da entrada do cartão: voltar de lá volta a esta página,
    // com o cartão fechado, num toque só
    c.addEventListener('click', (evento) => {
      const link = evento.target instanceof Element ? evento.target.closest<HTMLAnchorElement>('a[href]:not([data-fechar-cartao]):not([data-abrir-busca]):not([data-abrir-cartao])') : null;
      if (!link || evento.defaultPrevented || !semModificador(evento) || !temAEntrada()) return;
      evento.preventDefault();
      location.replace(link.href);
    });
    // "Procurar", na barra da base do cartão Família: o cartão dá o lugar à folha da busca, na mesma entrada
    // do histórico, e a folha abre como se a pessoa tivesse tocado no "Procurar" da página
    c.addEventListener(
      'click',
      (evento) => {
        const lupa = evento.target instanceof Element ? evento.target.closest<HTMLElement>('[data-abrir-busca]') : null;
        const daPagina = [...document.querySelectorAll<HTMLElement>('[data-abrir-busca]')].find((l) => !l.closest('dialog') && l.getClientRects().length > 0);
        if (!lupa || !daPagina || !semModificador(evento)) return;
        evento.preventDefault();
        evento.stopImmediatePropagation();
        if (temAEntrada()) history.replaceState({ ...((history.state as Estado) ?? {}), [MARCA]: undefined, [MARCA_DA_BUSCA]: true }, '');
        trocando = true;
        c.close();
        trocando = false;
        daPagina.click();
      },
      { capture: true },
    );
  }

  // O voltar do aparelho, com um cartão aberto, fecha o cartão e fica na página
  addEventListener('popstate', () => {
    const c = aberto();
    if (c && !temAEntrada()) c.close();
  });
}
