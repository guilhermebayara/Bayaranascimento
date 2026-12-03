// O script da linha do tempo (antes em src/components/explorar/Linha.astro): a página do Explorar desenha a
// linha a partir da lista leve (sessão D2) e importa este módulo, como o componente.
// A década da barra, o ano parado no alto e o destaque do capítulo. O ponto do trilho acompanha
// a memória em leitura. Sem script, a lista inteira aparece e nada disso faz falta.
//
// O Explorar troca o conteúdo sem recarregar a página (ver o script de src/pages/explorar.astro):
// a cada troca, o que escutava a janela e observava a linha anterior é desligado, e tudo começa
// de novo na linha que chegou.
let desligar = new AbortController();
const iniciar = () => {
  desligar.abort();
  desligar = new AbortController();
  const { signal } = desligar;
  const raiz = document.querySelector<HTMLElement>('[data-linha-do-tempo]');
  if (!raiz) return;
  {
  // No computador, passar o mouse por um trilho acende o capítulo inteiro e diz o nome dele ao
  // lado do cursor (pedido do Gui, 16/11/2026: capítulo longo fica fácil de identificar). O foco
  // no título do capítulo faz o mesmo. No celular, o sinal em cada memória já diz o capítulo.
  const nome = raiz.querySelector<HTMLElement>('[data-trilho-nome]');
  const dados = JSON.parse(raiz.querySelector('[data-capitulos-da-linha]')?.textContent || '{}') as Record<string, { titulo: string; periodo: string; estilo: string }>;
  if (nome && matchMedia('(hover: hover) and (pointer: fine)').matches) {
    let aceso = '';
    const acender = (id: string) => {
      if (id === aceso) return;
      for (const e of raiz.querySelectorAll('[data-vivo]')) e.removeAttribute('data-vivo');
      aceso = id;
      raiz.toggleAttribute('data-com-capitulo-vivo', Boolean(id));
      if (id) for (const e of raiz.querySelectorAll(`[data-capitulo="${CSS.escape(id)}"]`)) e.setAttribute('data-vivo', '');
    };
    const apagar = () => {
      acender('');
      nome.hidden = true;
    };
    const doTrilho = (alvo: EventTarget | null) => (alvo instanceof Element ? alvo.closest<HTMLElement>('.trilho[data-capitulo]') : null);
    raiz.addEventListener('pointermove', (evento) => {
      const trilho = doTrilho(evento.target);
      const capitulo = trilho && dados[trilho.dataset.capitulo!];
      if (!trilho || !capitulo) {
        // Sobre o título do capítulo, o capítulo acende sem o nome ao lado: ele já está escrito ali
        const marca = evento.target instanceof Element ? evento.target.closest<HTMLElement>('.marca__texto')?.closest<HTMLElement>('.marca[data-capitulo]') : null;
        if (marca) acender(marca.dataset.capitulo!);
        else if (aceso && !raiz.querySelector('.marca__titulo:focus-visible')) acender('');
        nome.hidden = true;
        return;
      }
      acender(trilho.dataset.capitulo!);
      nome.textContent = capitulo.periodo ? `${capitulo.titulo} · ${capitulo.periodo}` : capitulo.titulo;
      nome.setAttribute('style', capitulo.estilo);
      const caixa = raiz.getBoundingClientRect();
      nome.style.left = `${evento.clientX - caixa.left + 14}px`;
      nome.style.top = `${evento.clientY - caixa.top}px`;
      nome.hidden = false;
    });
    raiz.addEventListener('pointerleave', apagar);
    raiz.addEventListener('focusin', (evento) => {
      const marca = evento.target instanceof Element && evento.target.matches('.marca__titulo:focus-visible') ? evento.target.closest<HTMLElement>('.marca[data-capitulo]') : null;
      if (marca) acender(marca.dataset.capitulo!);
    });
    raiz.addEventListener('focusout', (evento) => {
      if (evento.target instanceof Element && evento.target.matches('.marca__titulo')) acender('');
    });
  }

  // O ano parado no alto leva o tom do chão que está logo embaixo dele: assim não vira uma faixa
  // de outro tom quando uma época começa ou acaba no meio do ano.
  const cabecas = [...raiz.querySelectorAll<HTMLElement>('.ano > .ano__cabeca')];
  const tom = (peca: HTMLElement, valor: string) => {
    if (valor === (peca.dataset.naEpoca ?? '')) return;
    if (valor) peca.dataset.naEpoca = valor;
    else delete peca.dataset.naEpoca;
  };
  // O tom do chão numa linha da tela, dentro de um ano: o do bloco que está ali
  const tomNaLinha = (secao: HTMLElement, linha: number): string | undefined => {
    for (const bloco of secao.querySelectorAll<HTMLElement>(':scope > .ano__itens > *')) {
      if (!bloco.getClientRects().length) continue;
      const caixa = bloco.getBoundingClientRect();
      if (caixa.top > linha || caixa.bottom <= linha) continue;
      // Na aba do alto de uma época, o chão dela começa onde a aba acaba
      const chao = bloco.querySelector<HTMLElement>('.epoca__chao');
      return (chao && chao.getBoundingClientRect().top <= linha ? bloco.dataset.chao : bloco.dataset.naEpoca) ?? '';
    }
    return undefined;
  };
  let acertarOsAnos = () => {};
  let marcado = false;
  const pedirOsAnos = () => {
    if (marcado) return;
    marcado = true;
    requestAnimationFrame(() => {
      marcado = false;
      acertarOsAnos();
    });
  };

  if (!document.documentElement.classList.contains('pino-novo')) {
    // Com sticky (mouse, e toque sem a animação ligada à rolagem): no celular o cabeçalho tem
    // fundo; enquanto está parado, acompanha o chão. Fora dali, vale o tom que veio do servidor.
    const estreita = matchMedia('(max-width: 61.99rem)');
    for (const c of cabecas) c.dataset.chaoDeCima = c.dataset.naEpoca ?? '';
    acertarOsAnos = () => {
      for (const c of cabecas) {
        const caixa = c.getBoundingClientRect();
        const secao = c.parentElement!.getBoundingClientRect();
        // Parado: o alto da seção já passou por ele, e a seção ainda não acabou
        const parado = estreita.matches && !raiz.hasAttribute('data-filtrando') && secao.top < caixa.top - 1 && secao.bottom > caixa.bottom;
        const embaixo = parado ? tomNaLinha(c.parentElement!, caixa.bottom + 1) : c.dataset.chaoDeCima!;
        if (embaixo !== undefined) tom(c, embaixo);
      }
    };
  } else if ('ResizeObserver' in window) {
    // No toque não há sticky (ver "pino-novo" em Visual.astro e em linha.css). A faixa de décadas
    // fica parada por uma animação ligada à rolagem, que precisa da altura do trecho e da faixa.
    // O ano parado é a gaveta presa à faixa: uma cópia do cabeçalho do ano em que se está, posta
    // no lugar exato dele quando ele chega ao alto. Assim só uma peça anda com a rolagem, e nada
    // liga nem desliga animação no meio do caminho (era o que fazia a faixa e o ano darem um
    // pulinho na troca de ano, no iPhone).
    const trilho = raiz.querySelector<HTMLElement>('[data-trilho]');
    const barra = trilho?.querySelector<HTMLElement>(':scope > [data-barra]');
    const gaveta = raiz.querySelector<HTMLElement>('[data-ano-parado]');
    // Onde começa o cabeçalho de cada ano, na página
    let altos: number[] = [];
    let mostrado: HTMLElement | null = null;
    const medir = () => {
      if (!trilho || !barra) return;
      // As duas medidas são lidas antes de escrever: escrever entre elas fazia o navegador refazer o layout
      // da página inteira duas vezes (as variáveis só movem a faixa, sem mudar o tamanho de nada)
      const alt = trilho.offsetHeight;
      const barraAlt = barra.offsetHeight;
      trilho.style.setProperty('--alt', `${alt}px`);
      trilho.style.setProperty('--barra-alt', `${barraAlt}px`);
      altos = cabecas.map((c) => (c.getClientRects().length ? c.getBoundingClientRect().top + scrollY : Infinity));
      // A contagem do ano pode ter mudado com o filtro: a gaveta é copiada de novo
      mostrado = null;
      pedirOsAnos();
    };
    acertarOsAnos = () => {
      if (!gaveta) return;
      const caixa = gaveta.getBoundingClientRect();
      const linha = caixa.top + scrollY + 0.5;
      // O ano em que se está: o último cabeçalho que já chegou à linha em que o ano para
      let atual: HTMLElement | null = null;
      for (let n = 0; n < altos.length; n++) if (altos[n]! <= linha) atual = cabecas[n]!;
      if (atual !== mostrado) {
        mostrado = atual;
        if (atual) {
          const copia = atual.cloneNode(true) as HTMLElement;
          for (const e of copia.querySelectorAll('[id]')) e.removeAttribute('id');
          gaveta.replaceChildren(...copia.childNodes);
        }
        gaveta.toggleAttribute('data-vazia', !atual);
      }
      if (!atual) return;
      const embaixo = tomNaLinha(atual.parentElement!, caixa.bottom + 1);
      if (embaixo !== undefined) tom(gaveta, embaixo);
    };
    const olho = new ResizeObserver(medir);
    signal.addEventListener('abort', () => olho.disconnect());
    if (trilho) olho.observe(trilho);
    medir();
  }
  addEventListener('scroll', pedirOsAnos, { passive: true, signal });
  addEventListener('resize', pedirOsAnos, { passive: true, signal });

  // A memória em leitura e a década dela: a que cruza o meio da tela
  if ('IntersectionObserver' in window) {
    const entradas = [...raiz.querySelectorAll<HTMLElement>('.entrada')];
    const itensDaBarra = [...raiz.querySelectorAll<HTMLElement>('.decadas [data-decada]')];
    // Só mexe no que muda: a memória que deixou de ser a em leitura, a que passou a ser e a década
    let emLeitura = raiz.querySelector<HTMLElement>('.entrada[data-em-leitura]');
    let decadaAqui = raiz.querySelector<HTMLElement>('.decadas [data-aqui]')?.dataset.decada;
    const marcar = (atual: HTMLElement) => {
      if (atual !== emLeitura) {
        emLeitura?.removeAttribute('data-em-leitura');
        atual.setAttribute('data-em-leitura', '');
        emLeitura = atual;
      }
      const decada = atual.closest<HTMLElement>('.ano')?.dataset.decada;
      if (decada === decadaAqui) return;
      decadaAqui = decada;
      for (const item of itensDaBarra) item.toggleAttribute('data-aqui', item.dataset.decada === decada);
    };
    signal.addEventListener('abort', () => observador.disconnect());
    const observador = new IntersectionObserver(
      (vistas) => {
        const noMeio = vistas.filter((v) => v.isIntersecting).at(-1);
        if (noMeio) marcar(noMeio.target as HTMLElement);
      },
      { rootMargin: '-45% 0px -45% 0px' },
    );
    for (const e of entradas) observador.observe(e);
    // De volta ao alto da página, a memória em leitura é a primeira
    addEventListener(
      'scroll',
      () => {
        if (scrollY < innerHeight / 2 && entradas[0] && !entradas[0].hasAttribute('data-em-leitura')) marcar(entradas[0]);
      },
      { passive: true, signal },
    );
  }
  }
};
iniciar();
document.addEventListener('explorar:trocou', iniciar);
// A linha desenhada em partes (src/lib/cliente/explorar-leve.ts): cada parte nova entra na conta
document.addEventListener('explorar:cresceu', iniciar);

export {};
