// Roda no navegador. As fotos de uma memória na tela de editar (MEM-43, Gui, 2/12/2026): mudar a ordem, escolher a
// principal, tirar e acrescentar, tudo na mesma tela, gravado só com "Salvar". Mudar a ordem funciona no toque, no
// mouse e pelo teclado: os botões "Antes" e "Depois" (ou "Subir" e "Descer") servem aos três, e arrastar é o atalho
// de quem usa o dedo ou o mouse. Cada mudança é dita ao leitor de tela ("Foto 2 de 5").
//
// A marcação: um contêiner com `data-fotos-da-memoria` e, dentro, um item por foto (`data-foto`), com os botões
// `data-mover="-1"` e `data-mover="1"`, `data-tirar`, `data-desfazer`, a posição em `data-posicao`, e o que se
// arrasta em `data-alca` (no item inteiro, quando não há alça). `data-principal-e-a-primeira` no contêiner diz que a
// principal é sempre a primeira da fila (a proposta B); sem ele, a principal é o rádio de cada foto (a proposta A).

export interface FotosDaMemoria {
  /** As fotos que ficam, na ordem da tela */
  ordem(): HTMLElement[];
  /** A foto principal: a marcada, ou a primeira */
  principal(): HTMLElement | undefined;
  /** Para os controles que ficam fora da foto (o painel da foto escolhida, na proposta B) */
  mover(item: HTMLElement, passo: number, foco?: HTMLElement | null): void;
  paraOComeco(item: HTMLElement, foco?: HTMLElement | null): void;
  tirar(item: HTMLElement, foco?: HTMLElement | null): void;
  desfazer(item: HTMLElement, foco?: HTMLElement | null): void;
  /** Arruma as posições escritas depois de uma foto nova entrar */
  arrumar(): void;
}

export function ligarOrdemDasFotos(lista: HTMLElement, aoMudar: () => void = () => {}): FotosDaMemoria {
  const primeiraEPrincipal = lista.dataset.principalEAPrimeira !== undefined;
  const voz = lista.parentElement?.querySelector<HTMLElement>('[data-voz-das-fotos]');
  const itens = () => [...lista.querySelectorAll<HTMLElement>(':scope > [data-foto]')];
  const ficam = () => itens().filter((i) => i.dataset.tirada === undefined);
  const dizer = (texto: string) => {
    if (!voz) return;
    voz.textContent = '';
    requestAnimationFrame(() => (voz.textContent = texto));
  };

  /** A posição escrita em cada foto, os botões que não levam a lugar nenhum e a marca da principal. */
  const arrumar = () => {
    const fila = ficam();
    fila.forEach((item, i) => {
      const posicao = item.querySelector<HTMLElement>('[data-posicao]');
      if (posicao) posicao.textContent = `${i + 1} de ${fila.length}`;
      for (const b of item.querySelectorAll<HTMLButtonElement>('[data-mover]')) {
        const passo = Number(b.dataset.mover);
        b.disabled = (passo < 0 && i === 0) || (passo > 0 && i === fila.length - 1);
      }
    });
    if (primeiraEPrincipal) for (const item of itens()) item.toggleAttribute('data-e-a-principal', item === fila[0]);
    else if (fila.length && !fila.some((i) => i.querySelector<HTMLInputElement>('[data-principal]')?.checked)) {
      // Memória com foto sempre tem principal: tirada a marcada, a primeira que fica passa a ser
      const radio = fila[0].querySelector<HTMLInputElement>('[data-principal]');
      if (radio) radio.checked = true;
    }
    lista.toggleAttribute('data-uma-so', fila.length < 2);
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
    const para = Math.max(0, Math.min(fila.length - 1, de + passo));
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

  const paraOComeco = (item: HTMLElement, foco?: HTMLElement | null) => {
    const fila = ficam();
    if (fila[0] !== item) fila[0].before(item);
    arrumar();
    foco?.focus();
    dizer(`${lidaComo(item)}. Ela aparece na linha do tempo.`);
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
  lista.addEventListener('change', (evento) => {
    if ((evento.target as HTMLElement).matches('[data-principal]')) aoMudar();
  });

  // --- Arrastar: o dedo ou o mouse levam a foto até o lugar novo ---------------------------------------
  // Pela alça (data-alca), quando há uma; sem alça, pelo item inteiro, e só com o mouse: no toque, o item inteiro
  // arrastável brigaria com a rolagem da página, e os botões continuam lá.
  // O arrasto só começa depois de o ponteiro andar um pouco: um toque parado continua sendo um toque (na proposta B,
  // tocar na foto a escolhe), e o clique que vem depois de um arrasto não conta
  let arrastando: { item: HTMLElement; id: number; antes: number; x: number; y: number; andou: boolean } | undefined;
  let acabouDeArrastar = false;
  lista.addEventListener('pointerdown', (evento) => {
    const alvo = evento.target as HTMLElement;
    const item = alvo.closest<HTMLElement>('[data-foto]');
    if (!item || item.dataset.tirada !== undefined || evento.button !== 0) return;
    const alca = alvo.closest('[data-alca]');
    const temAlca = item.querySelector('[data-alca]');
    if (temAlca ? !alca : evento.pointerType !== 'mouse' || alvo.closest('input, label, a, button:not([data-escolher])')) return;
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
      if (outro === item) return false;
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
  return {
    mover,
    paraOComeco,
    tirar,
    desfazer,
    arrumar,
    ordem: ficam,
    principal: () => (primeiraEPrincipal ? ficam()[0] : ficam().find((i) => i.querySelector<HTMLInputElement>('[data-principal]')?.checked)),
  };
}
