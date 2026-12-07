// A galeria de fotos (src/components/visual/Galeria.astro; docs/visual.md, "Galeria" e "Movimento"). Abre na
// foto tocada e mostra a imagem inteira. As fotos ficam numa fila que rola para o lado: no toque, a foto
// acompanha o dedo e para na seguinte (é a rolagem do próprio aparelho, com encaixe); os botões e as setas do
// teclado fazem a mesma passagem, deslizando. O botão de voltar do aparelho fecha a galeria em vez de sair da
// página.
//
// A foto que amplia no lugar (fase 4 da revisão visual): aberta por um toque numa foto da página, a foto
// cresce de onde estava até a ampliação, e o papel da galeria chega em volta dela; ao fechar, ela volta para
// o mesmo lugar, se ele ainda estiver na tela. A foto pequena é cortada para caber no quadro e a grande vem
// inteira: o corte se desfaz no caminho. Com movimento reduzido, e quando a galeria abre pelo teclado, a
// galeria aparece pronta.

const ESPERA_DA_FOTO = 350;

type Retangulo = { left: number; top: number; width: number; height: number };

/**
 * Onde a foto pequena está: o meio dela, o tamanho sem a inclinação e a inclinação da foto revelada que a
 * leva (a polaroid fica um pouco torta, e a foto sai e volta torta como ela).
 */
function lugarDa(pequena: HTMLElement) {
  const r = pequena.getBoundingClientRect();
  const giro = parseFloat(getComputedStyle(pequena.closest('.polaroid') ?? pequena).rotate) || 0;
  return { x: r.left + r.width / 2, y: r.top + r.height / 2, largura: pequena.offsetWidth || r.width, altura: pequena.offsetHeight || r.height, giro, raio: parseFloat(getComputedStyle(pequena).borderTopLeftRadius) || 0 };
}

/** O caminho da foto grande até o lugar da pequena: o deslocamento, a escala, a inclinação e o corte. */
function caminho(grande: Retangulo, pequena: ReturnType<typeof lugarDa>) {
  const escala = Math.max(pequena.largura / grande.width, pequena.altura / grande.height);
  const dx = pequena.x - (grande.left + grande.width / 2);
  const dy = pequena.y - (grande.top + grande.height / 2);
  const lado = Math.max(0, (grande.width - pequena.largura / escala) / 2);
  const alto = Math.max(0, (grande.height - pequena.altura / escala) / 2);
  return {
    transform: `translate(${dx}px, ${dy}px) rotate(${pequena.giro}deg) scale(${escala})`,
    clipPath: `inset(${alto}px ${lado}px round ${pequena.raio / escala}px)`,
  };
}

/** A foto pequena da página que abre a foto n, se ela estiver à vista. */
function fotoNaPagina(n: number, preferida?: Element | null): HTMLElement | null {
  const visivel = (el: Element) => {
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth;
  };
  const candidatos = [...document.querySelectorAll<HTMLAnchorElement>(`a[data-galeria="${n}"]`)].filter((a) => !a.closest('dialog'));
  if (preferida instanceof HTMLAnchorElement) candidatos.unshift(preferida);
  for (const link of candidatos) {
    const img = link.querySelector('img');
    if (img && visivel(img)) return img;
  }
  return null;
}

export function ligarGaleria() {
  const caixa = document.querySelector<HTMLDialogElement>('[data-galeria-caixa]');
  const fila = caixa?.querySelector<HTMLElement>('[data-galeria-fila]');
  if (!caixa || !fila || typeof caixa.showModal !== 'function') return;
  const total = fila.children.length;
  const conta = caixa.querySelector<HTMLElement>('[data-galeria-conta]')!;
  const passos = [...caixa.querySelectorAll<HTMLButtonElement>('[data-galeria-passo]')];
  const calmo = matchMedia('(prefers-reduced-motion: reduce)');
  let atual = 0;
  // Para onde a fila está indo, enquanto desliza por um botão ou pelo teclado
  let destino = 0;
  let deslizando = 0;
  let noHistorico = false;
  // O link tocado, para a foto voltar ao mesmo lugar
  let tocado: HTMLAnchorElement | null = null;
  let fechando = false;
  let animacoes: Animation[] = [];

  const anotar = () => {
    conta.textContent = total > 1 ? `Foto ${atual + 1} de ${total}` : 'Foto';
    for (const b of passos) {
      b.hidden = total < 2;
      // Na ponta, o botão só fica apagado (aria-disabled): desligado de verdade, ele engoliria as
      // setas do teclado de quem está com o foco nele
      b.setAttribute('aria-disabled', String(Number(b.dataset.galeriaPasso) < 0 ? destino === 0 : destino === total - 1));
    }
  };
  const ir = (n: number, deslizar = true) => {
    destino = Math.max(0, Math.min(total - 1, n));
    const suave = deslizar && !calmo.matches;
    clearTimeout(deslizando);
    if (suave) deslizando = window.setTimeout(() => (deslizando = 0), 700);
    else {
      deslizando = 0;
      atual = destino;
    }
    fila.scrollTo({ left: destino * fila.clientWidth, behavior: suave ? 'smooth' : 'instant' });
    anotar();
  };
  // A foto da vez é a que está no meio da fila: vale para o dedo, para o botão e para o teclado
  fila.addEventListener(
    'scroll',
    () => {
      const n = Math.round(fila.scrollLeft / Math.max(1, fila.clientWidth));
      if (n === atual) return;
      atual = n;
      if (!deslizando) destino = n;
      anotar();
    },
    { passive: true },
  );

  const fotoDaVez = () => fila.children[atual]?.querySelector('img') ?? null;
  const emVolta = () => [...caixa.querySelectorAll<HTMLElement>('.galeria__topo, .galeria__passos')].concat([...(fila.children[atual]?.querySelectorAll<HTMLElement>('figcaption') ?? [])]);
  const parar = () => {
    for (const a of animacoes) a.cancel();
    animacoes = [];
    caixa.removeAttribute('data-ampliando');
    for (const img of document.querySelectorAll<HTMLElement>('[data-galeria-escondida]')) {
      img.style.visibility = '';
      img.removeAttribute('data-galeria-escondida');
    }
  };
  const esconder = (img: HTMLElement) => {
    img.style.visibility = 'hidden';
    img.setAttribute('data-galeria-escondida', '');
  };
  const medidas = () => {
    const estilo = getComputedStyle(caixa);
    const tempo = parseFloat(estilo.getPropertyValue('--tempo-medio')) * 1000 || 450;
    return { tempo, curva: estilo.getPropertyValue('--curva').trim() || 'ease-out', papel: estilo.getPropertyValue('--papel').trim() };
  };

  // A foto cresce do lugar onde estava até a ampliação
  const ampliar = async (pequena: HTMLElement) => {
    const grande = fotoDaVez();
    if (!grande) return;
    const { tempo, curva, papel } = medidas();
    caixa.setAttribute('data-ampliando', '');
    esconder(grande);
    esconder(pequena);
    const chegam = [
      caixa.animate([{ backgroundColor: 'transparent' }, { backgroundColor: papel }], { duration: tempo, easing: curva }),
      ...emVolta().map((el) => el.animate([{ opacity: 0 }, { opacity: 0, offset: 0.4 }, { opacity: 1 }], { duration: tempo, easing: curva })),
    ];
    animacoes.push(...chegam);
    // A foto grande precisa ter chegado para se saber o tamanho dela; se demorar, ela só aparece
    await Promise.race([grande.decode().catch(() => {}), new Promise((ok) => setTimeout(ok, ESPERA_DA_FOTO))]);
    if (!caixa.open || fechando) return;
    const fim = grande.getBoundingClientRect();
    grande.style.visibility = '';
    grande.removeAttribute('data-galeria-escondida');
    if (grande.complete && fim.width > 0) {
      const de = caminho(fim, lugarDa(pequena));
      const raioFinal = getComputedStyle(grande).borderTopLeftRadius;
      animacoes.push(grande.animate([de, { transform: 'translate(0px, 0px) rotate(0deg) scale(1)', clipPath: `inset(0px round ${raioFinal})` }], { duration: tempo, easing: curva }));
    }
    await Promise.all(animacoes.map((a) => a.finished.catch(() => {})));
    if (!fechando) parar();
  };

  const abrir = (n: number, link?: HTMLAnchorElement | null) => {
    if (!caixa.open) {
      parar();
      caixa.showModal();
      history.pushState({ galeria: true }, '');
      noHistorico = true;
    }
    ir(n, false);
    tocado = link ?? null;
    const pequena = link && !calmo.matches ? fotoNaPagina(n, link) : null;
    if (pequena) void ampliar(pequena);
  };

  // Fecha. Se a foto da vez está à vista na página, ela volta para o lugar dela antes
  const fechar = async () => {
    if (!caixa.open || fechando) return;
    const grande = fotoDaVez();
    // Aberta pelo teclado, ela fecha como abriu, pronta
    const pequena = calmo.matches || !tocado ? null : fotoNaPagina(atual, Number(tocado.dataset.galeria) === atual ? tocado : null);
    if (!grande || !pequena || !grande.complete) {
      caixa.close();
      return;
    }
    fechando = true;
    parar();
    const { tempo, curva, papel } = medidas();
    const curto = tempo * 0.8;
    caixa.setAttribute('data-ampliando', '');
    esconder(pequena);
    const para = caminho(grande.getBoundingClientRect(), lugarDa(pequena));
    const raioDe = getComputedStyle(grande).borderTopLeftRadius;
    animacoes = [
      caixa.animate([{ backgroundColor: papel }, { backgroundColor: 'transparent' }], { duration: curto, easing: curva, fill: 'forwards' }),
      ...emVolta().map((el) => el.animate([{ opacity: 1 }, { opacity: 0, offset: 0.4 }, { opacity: 0 }], { duration: curto, fill: 'forwards' })),
      grande.animate([{ transform: 'translate(0px, 0px) rotate(0deg) scale(1)', clipPath: `inset(0px round ${raioDe})` }, para], { duration: curto, easing: curva, fill: 'forwards' }),
    ];
    await Promise.all(animacoes.map((a) => a.finished.catch(() => {})));
    fechando = false;
    caixa.close();
  };

  // A foto grande começa a chegar já no toque, antes do clique: quando a galeria abre, ela está mais perto de
  // pronta para crescer do lugar
  document.addEventListener(
    'pointerdown',
    (evento) => {
      const link = evento.target instanceof Element ? evento.target.closest<HTMLAnchorElement>('a[data-galeria]') : null;
      const img = link && !link.closest('dialog') ? fila.children[Number(link.dataset.galeria)]?.querySelector('img') : null;
      if (img) img.loading = 'eager';
    },
    { passive: true },
  );
  document.addEventListener('click', (evento) => {
    const link = evento.target instanceof Element ? evento.target.closest<HTMLAnchorElement>('a[data-galeria]') : null;
    // Abrir em outra aba continua funcionando: o link leva à imagem
    if (!link || evento.button !== 0 || evento.metaKey || evento.ctrlKey || evento.shiftKey || evento.altKey) return;
    evento.preventDefault();
    // Pelo teclado (Enter no link), a galeria aparece pronta: a foto que cresce é para quem tocou nela
    abrir(Number(link.dataset.galeria), evento.detail === 0 ? null : link);
  });
  caixa.querySelector('[data-galeria-fechar]')?.addEventListener('click', () => void fechar());
  // Tocar ou clicar no fundo, fora da foto, da legenda e dos controles, fecha a galeria (P55 do
  // QA de design de 17/11/2026). Arrastar para passar de foto não é clique, e não fecha.
  caixa.addEventListener('click', (evento) => {
    if (evento.target instanceof Element && !evento.target.closest('img, figcaption, button, [data-galeria-conta]')) void fechar();
  });
  // O Esc fecha pelo mesmo caminho, com a foto voltando ao lugar
  caixa.addEventListener('cancel', (evento) => {
    evento.preventDefault();
    void fechar();
  });
  for (const b of passos) b.addEventListener('click', () => ir(destino + Number(b.dataset.galeriaPasso)));
  caixa.addEventListener('keydown', (evento) => {
    if (evento.key !== 'ArrowRight' && evento.key !== 'ArrowLeft') return;
    evento.preventDefault();
    ir(destino + (evento.key === 'ArrowRight' ? 1 : -1));
  });
  // Se a tela muda de tamanho ou vira, a foto da vez continua no lugar
  addEventListener('resize', () => caixa.open && ir(atual, false));
  // Fechada pelo botão, pelo Esc ou pelo fundo: desfaz a entrada que a galeria pôs no histórico
  caixa.addEventListener('close', () => {
    fechando = false;
    parar();
    tocado = null;
    if (!noHistorico) return;
    noHistorico = false;
    history.back();
  });
  // O voltar do aparelho, com a galeria aberta, fecha a galeria
  addEventListener('popstate', () => {
    if (!caixa.open) return;
    noHistorico = false;
    void fechar();
  });
}
