// Roda no navegador. As fotos de uma memória na tela de editar (MEM-43, Gui, 2/12/2026): mudar a ordem, escolher a
// principal, tirar e acrescentar, tudo na mesma tela, gravado só com "Salvar". Mudar a ordem funciona no toque, no
// mouse e pelo teclado: os botões "Subir" e "Descer" servem aos três, e arrastar é o atalho
// de quem usa o dedo ou o mouse. Cada mudança é dita ao leitor de tela ("Foto 2 de 5").
//
// A marcação: um contêiner com `data-fotos-da-memoria` e, dentro, um item por foto (`data-foto`), com os botões
// `data-mover="-1"` e `data-mover="1"`, `data-tirar`, `data-desfazer`, a posição em `data-posicao`, o rádio
// `data-principal` e o que se arrasta em `data-alca` (no item inteiro, quando não há alça).
//
// A foto da linha do tempo é escolhida à parte, no rádio (Gui, 2/12). Ela abre a memória e a galeria (o servidor lê
// as fotos com a principal primeiro), então aqui ela fica no alto da fila, marcada com `data-e-a-principal`, e a
// ordem que a pessoa escolhe é a das outras: a tela mostra a ordem que a memória vai mostrar.

export interface FotosDaMemoria {
  /** As fotos que ficam, na ordem da tela */
  ordem(): HTMLElement[];
  /** A foto principal: a marcada, que fica no alto */
  principal(): HTMLElement | undefined;
  mover(item: HTMLElement, passo: number, foco?: HTMLElement | null): void;
  tirar(item: HTMLElement, foco?: HTMLElement | null): void;
  desfazer(item: HTMLElement, foco?: HTMLElement | null): void;
  /** Arruma as posições escritas depois de uma foto nova entrar */
  arrumar(): void;
}

export function ligarOrdemDasFotos(lista: HTMLElement, aoMudar: () => void = () => {}): FotosDaMemoria {
  const voz = lista.parentElement?.querySelector<HTMLElement>('[data-voz-das-fotos]');
  const itens = () => [...lista.querySelectorAll<HTMLElement>(':scope > [data-foto]')];
  const ficam = () => itens().filter((i) => i.dataset.tirada === undefined);
  const dizer = (texto: string) => {
    if (!voz) return;
    voz.textContent = '';
    requestAnimationFrame(() => (voz.textContent = texto));
  };

  const marcada = (item: HTMLElement) => item.querySelector<HTMLInputElement>('[data-principal]')?.checked ?? false;
  /** A principal, que fica no alto; as outras andam só entre elas */
  const principal = () => ficam().find(marcada);
  const primeiraQueAnda = () => (principal() ? 1 : 0);

  /** A principal no alto, a posição escrita em cada foto e os botões que não levam a lugar nenhum. */
  const arrumar = () => {
    let fila = ficam();
    // Memória com foto sempre tem principal: tirada a marcada, a primeira que fica passa a ser
    if (fila.length && !fila.some(marcada)) {
      const radio = fila[0].querySelector<HTMLInputElement>('[data-principal]');
      if (radio) radio.checked = true;
    }
    const alto = fila.find(marcada);
    const primeira = itens()[0];
    if (alto && primeira && primeira !== alto) {
      // Mexer no item tira o foco dele: o foco volta para onde estava
      const foco = alto.contains(document.activeElement) ? (document.activeElement as HTMLElement) : null;
      primeira.before(alto);
      foco?.focus();
      fila = ficam();
    }
    fila.forEach((item, i) => {
      const posicao = item.querySelector<HTMLElement>('[data-posicao]');
      if (posicao) posicao.textContent = item === alto ? `${i + 1} de ${fila.length} · abre a memória` : `${i + 1} de ${fila.length}`;
      for (const b of item.querySelectorAll<HTMLButtonElement>('[data-mover]')) {
        const passo = Number(b.dataset.mover);
        b.disabled = item === alto || (passo < 0 && i <= (alto ? 1 : 0)) || (passo > 0 && i === fila.length - 1);
      }
    });
    for (const item of itens()) item.toggleAttribute('data-e-a-principal', item === alto);
    // Só uma foto anda (ou nenhuma): a alça some
    lista.toggleAttribute('data-uma-so', fila.length - (alto ? 1 : 0) < 2);
  };

  const nome = (item: HTMLElement) => (item.querySelector<HTMLInputElement>('input[data-legenda]')?.value ?? item.dataset.legenda ?? '').trim();
  const lidaComo = (item: HTMLElement) => {
    const fila = ficam();
    const n = nome(item);
    return `Foto ${fila.indexOf(item) + 1} de ${fila.length}${n ? `, “${n}”` : ''}`;
  };

  /** Anda uma foto na fila. O foco fica no botão tocado, que andou junto com a foto. */
  const mover = (item: HTMLElement, passo: number, foco?: HTMLElement | null) => {
    const fila = ficam();
    const de = fila.indexOf(item);
    if (marcada(item)) return;
    const para = Math.max(primeiraQueAnda(), Math.min(fila.length - 1, de + passo));
    if (de === para) return;
    const alvo = fila[para];
    if (passo < 0) alvo.before(item);
    else alvo.after(item);
    arrumar();
    foco?.focus({ preventScroll: false });
    // O botão que chegou à ponta fica desligado: o foco passa para o outro, em vez de se perder
    if (foco instanceof HTMLButtonElement && foco.disabled) item.querySelector<HTMLButtonElement>(`[data-mover="${-Number(foco.dataset.mover)}"]`)?.focus();
    dizer(`${lidaComo(item)}.`);
    aoMudar();
  };

  const tirar = (item: HTMLElement, foco?: HTMLElement | null) => {
    item.dataset.tirada = '';
    arrumar();
    (foco ?? item.querySelector<HTMLElement>('[data-desfazer]'))?.focus();
    dizer('Foto tirada. Ela sai quando você salvar.');
    aoMudar();
  };
  const desfazer = (item: HTMLElement, foco?: HTMLElement | null) => {
    delete item.dataset.tirada;
    arrumar();
    (foco ?? item.querySelector<HTMLElement>('[data-tirar]'))?.focus();
    dizer(`${lidaComo(item)} voltou.`);
    aoMudar();
  };

  lista.addEventListener('click', (evento) => {
    const alvo = evento.target as HTMLElement;
    const item = alvo.closest<HTMLElement>('[data-foto]');
    if (!item) return;
    const botaoMover = alvo.closest<HTMLButtonElement>('[data-mover]');
    if (botaoMover) return mover(item, Number(botaoMover.dataset.mover), botaoMover);
    if (alvo.closest('[data-tirar]')) return tirar(item);
    if (alvo.closest('[data-desfazer]')) return desfazer(item);
  });
  // Outra foto marcada para a linha do tempo sobe para o alto, e o foco fica no rádio dela
  lista.addEventListener('change', (evento) => {
    const alvo = evento.target as HTMLElement;
    if (!alvo.matches('[data-principal]')) return;
    const item = alvo.closest<HTMLElement>('[data-foto]')!;
    arrumar();
    alvo.focus();
    dizer(`${lidaComo(item)}. Ela abre a memória e aparece na linha do tempo.`);
    aoMudar();
  });

  // --- Arrastar: o dedo ou o mouse levam a foto até o lugar novo ---------------------------------------
  // Pela alça (data-alca), quando há uma; sem alça, pelo item inteiro, e só com o mouse: no toque, o item inteiro
  // arrastável brigaria com a rolagem da página, e os botões continuam lá.
  // O arrasto só começa depois de o ponteiro andar um pouco: um toque parado continua sendo um toque, e o clique que
  // vem depois de um arrasto não conta. A principal não se arrasta, e ninguém passa à frente dela.
  // Na lista travada (`data-travadas`: o administrador que só corrige os dados), nada se arrasta, como não há "Subir" e
  // "Descer": o "Salvar" não leva uma ordem que a rota recusaria junto com a correção (revisão MEM-44)
  let arrastando: { item: HTMLElement; id: number; antes: number; x: number; y: number; andou: boolean } | undefined;
  let acabouDeArrastar = false;
  lista.addEventListener('pointerdown', (evento) => {
    const alvo = evento.target as HTMLElement;
    const item = alvo.closest<HTMLElement>('[data-foto]');
    if (lista.dataset.travadas !== undefined) return;
    if (!item || item.dataset.tirada !== undefined || marcada(item) || evento.button !== 0) return;
    const alca = alvo.closest('[data-alca]');
    const temAlca = item.querySelector('[data-alca]');
    if (temAlca ? !alca : evento.pointerType !== 'mouse' || alvo.closest('input, label, a, button')) return;
    // Na alça, o dedo não rola a página; com o mouse, a foto não sai arrastada pelo navegador como imagem
    evento.preventDefault();
    arrastando = { item, id: evento.pointerId, antes: ficam().indexOf(item), x: evento.clientX, y: evento.clientY, andou: false };
  });
  lista.addEventListener('pointermove', (evento) => {
    if (!arrastando || evento.pointerId !== arrastando.id) return;
    const { item } = arrastando;
    if (!arrastando.andou) {
      if (Math.hypot(evento.clientX - arrastando.x, evento.clientY - arrastando.y) < 6) return;
      arrastando.andou = true;
      item.dataset.arrastando = '';
      lista.setPointerCapture(evento.pointerId);
    }
    const sob = ficam().find((outro) => {
      if (outro === item || marcada(outro)) return false;
      const r = outro.getBoundingClientRect();
      return evento.clientX >= r.left && evento.clientX <= r.right && evento.clientY >= r.top && evento.clientY <= r.bottom;
    });
    if (!sob) return;
    const fila = ficam();
    if (fila.indexOf(sob) > fila.indexOf(item)) sob.after(item);
    else sob.before(item);
    arrumar();
  });
  const soltar = (evento: PointerEvent) => {
    if (!arrastando || evento.pointerId !== arrastando.id) return;
    const { item, antes, andou } = arrastando;
    arrastando = undefined;
    if (!andou) return;
    delete item.dataset.arrastando;
    acabouDeArrastar = true;
    setTimeout(() => (acabouDeArrastar = false), 0);
    if (ficam().indexOf(item) !== antes) {
      dizer(`${lidaComo(item)}.`);
      aoMudar();
    }
  };
  lista.addEventListener(
    'click',
    (evento) => {
      if (!acabouDeArrastar) return;
      evento.stopPropagation();
      evento.preventDefault();
    },
    true,
  );
  lista.addEventListener('pointerup', soltar);
  lista.addEventListener('pointercancel', soltar);

  arrumar();
  return { mover, tirar, desfazer, arrumar, ordem: ficam, principal };
}
