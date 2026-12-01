// O lugar de contar na página da memória (MEM-30; src/components/memoria/LugarDeContar.astro). Liga a janela
// do relato (a de sempre, src/lib/cliente/conversa.ts) no pé dos relatos, com a linha de estado logo abaixo
// da caixa. Nenhuma rota muda: a janela grava em /api/relatos, com o público que a página mostrava.
//
// - Rascunho: "Publicar relato" mora na linha, e publicar leva à voz da pessoa, com "Relato publicado." junto.
// - Publicado: a mensagem nova entra na voz da pessoa, na hora, sem recarregar (escolha 6 do Gui, 1º/12), e a
//   linha diz só "Na memória · cada mensagem entra na hora", sem ação (escolha 4).
// - "Citar um trecho no meu relato", no menu de uma voz, mostra "Citar" em cada mensagem dela; tocar leva a
//   citação pronta para a caixa, sem sair da página (escolha 3).
// - A dica "Enter envia; Shift e Enter muda de linha." some no toque e fica no computador (escolha 8, no CSS).
// Nada fica preso na borda da tela: com o teclado aberto, é a rolagem do aparelho que traz a caixa para cima
// dele (a regra das peças paradas no Safari).
import { diaDe, fraseDoDia } from '../conversa';
import { LINHA } from '../linha-de-estado';
import { ligarAudioDaMensagem, ligarConversa } from './conversa';
import { linhaFixa } from './estado';
import { scriptCarregou } from './sem-script';

export function ligarContarNaMemoria(): void {
  const vozes = document.querySelector<HTMLElement>('[data-vozes]');
  if (!vozes) return;
  vozes.classList.add('vozes--com-script');
  ligarCitar(vozes);
  const bloco = vozes.querySelector<HTMLElement>('[data-contar]');
  const janela = bloco?.querySelector<HTMLElement>('[data-conversa]');
  if (!bloco || !janela) return;
  scriptCarregou(janela);

  const campo = janela.querySelector<HTMLTextAreaElement>('[data-campo]')!;
  const escrever = janela.querySelector<HTMLElement>('[data-escrever]')!;
  const lista = janela.querySelector<HTMLElement>('[data-mensagens]')!;
  const toque = matchMedia('(hover: none) and (pointer: coarse)');
  const calmo = matchMedia('(prefers-reduced-motion: reduce)');

  // A caixa à vista: no celular, com o teclado aberto, a caixa e a linha de estado ficam acima dele
  const pe = janela.querySelector<HTMLElement>('[data-linha-de-estado]') ?? escrever;
  const trazer = () => pe.scrollIntoView({ block: toque.matches ? 'end' : 'nearest', behavior: calmo.matches ? 'instant' : 'smooth' });
  const abrir = (focar = true) => {
    if (focar) campo.focus({ preventScroll: true });
    trazer();
  };
  campo.addEventListener('focus', () => window.setTimeout(trazer, 300));
  window.visualViewport?.addEventListener('resize', () => document.activeElement === campo && trazer());

  // A linha de estado, logo abaixo da caixa, com a única ação de decisão dentro dela
  const linha = linhaFixa(janela.querySelector<HTMLElement>('[data-linha-de-estado]')!);
  const jaPublicado = janela.dataset.publicado === 'true';
  const temMensagem = () => Boolean(lista.querySelector('[data-msg]'));
  linha.repouso(jaPublicado ? 'publicado' : temMensagem() ? 'guardado' : 'pendente', jaPublicado ? LINHA.naMemoria : temMensagem() ? LINHA.rascunhoAberto : LINHA.relatoVazio);
  const conversa = ligarConversa(janela, undefined, { linha });

  const publicar = janela.querySelector<HTMLButtonElement>('[data-publicar]');
  if (publicar) {
    linha.acao(publicar);
    const mostrarPublicar = () => {
      publicar.hidden = !temMensagem() && !campo.value.trim();
      bloco.dataset.estado = temMensagem() ? 'rascunho' : 'branco';
    };
    new MutationObserver(mostrarPublicar).observe(lista, { childList: true });
    campo.addEventListener('input', mostrarPublicar);
    mostrarPublicar();
    publicar.addEventListener('click', async () => {
      if (conversa.ocupado()) await new Promise((r) => setTimeout(r, 400));
      publicar.disabled = true;
      const destino = await conversa.publicar();
      if (!destino) {
        publicar.disabled = false;
        return;
      }
      // Publicar deixa a pessoa na memória, na voz dela, com "Relato publicado." junto (resposta 7A do Gui, 30/11)
      const ir = new URL(destino, location.href);
      ir.searchParams.set('ok', 'Relato publicado.');
      ir.searchParams.delete('cita');
      const voz = /^#relato-(\d+)$/.exec(ir.hash)?.[1];
      if (voz) ir.searchParams.set('voz', voz);
      // A mesma página com outra âncora não recarregaria: o endereço muda pelo ?ok=, e a página vem de novo
      location.assign(ir);
    });
  }

  // Depois de publicado, a voz de quem olha acompanha a janela, na hora: cada mensagem nova, editada, movida
  // ou apagada aparece nela, acima. As da janela ficam recolhidas, e "Mostrar aqui, para editar" as traz
  const relato = bloco.dataset.relato;
  const voz = relato ? document.getElementById(`relato-${relato}`) : null;
  if (voz && jaPublicado) {
    const mensagensDaVoz = voz.querySelector<HTMLElement>('.voz__mensagens')!;
    let marcado = 0;
    const espelhar = () => {
      marcado = 0;
      espelharNaVoz(lista, mensagensDaVoz, voz.querySelector('.voz__quem .mao')?.textContent ?? '');
      // A voz que coube na abertura aparece com a primeira mensagem nova, e a linha passa a apontar para ela
      if (voz.hidden) {
        voz.hidden = false;
        const onde = bloco.querySelector<HTMLElement>('[data-ja-onde]');
        if (onde) {
          const ir = Object.assign(document.createElement('a'), { href: `#relato-${relato}`, textContent: 'na sua voz' });
          onde.replaceChildren(ir, ', acima.');
        }
      }
      const quantas = lista.querySelectorAll('[data-msg]').length;
      const texto = bloco.querySelector<HTMLElement>('[data-ja-quantas]');
      if (texto) texto.textContent = quantas === 1 ? 'A mensagem que você já mandou está' : `As ${quantas} mensagens que você já mandou estão`;
    };
    new MutationObserver(() => {
      if (!marcado) marcado = requestAnimationFrame(espelhar);
    }).observe(lista, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-id', 'data-nao-guardada', 'data-transcricao', 'hidden'], characterData: true });
  }
  const mostrar = bloco.querySelector<HTMLButtonElement>('[data-mostrar-as-minhas]');
  if (mostrar) {
    mostrar.hidden = false;
    mostrar.addEventListener('click', () => {
      bloco.classList.add('lugar--com-as-minhas');
      mostrar.hidden = true;
      lista.querySelector<HTMLElement>('[data-msg] summary')?.focus();
    });
  }

  // Os atalhos ("Contar como foi" no alto, o sinal dos relatos, "Contar mais" no menu da voz) trazem a caixa
  for (const ir of document.querySelectorAll<HTMLAnchorElement>('[data-ir-contar]')) {
    ir.addEventListener('click', (evento) => {
      evento.preventDefault();
      ir.closest('details')?.removeAttribute('open');
      history.replaceState(history.state, '', '#contar');
      abrir();
    });
  }
  // "Citar": a citação escolhida vai para a caixa (ligarConversa cuida do botão); aqui, a caixa vem à vista
  for (const b of vozes.querySelectorAll<HTMLButtonElement>('.voz [data-citar]')) {
    b.addEventListener('click', () => {
      b.closest('.voz')?.classList.remove('voz--escolhendo');
      trazer();
    });
  }
  // Quem chega por "#contar" (o atalho do alto, o cartão do Início, o redirecionamento) encontra a caixa pronta.
  // No toque, sem abrir o teclado sozinho
  if (location.hash === '#contar') abrir(!toque.matches);
}

/**
 * "Citar" mora no menu da voz (escolha 3 do Gui, 1º/12). Os links "Citar" de cada mensagem viram botões, que
 * só aparecem na voz escolhida pelo menu ("Citar um trecho no meu relato"). A citação é montada a partir do que
 * a página mostra, e a rota confere de novo, ao gravar, que a mensagem pode ser citada.
 */
function ligarCitar(vozes: HTMLElement): void {
  for (const citar of vozes.querySelectorAll<HTMLAnchorElement>('.voz a.msg__citar')) {
    const id = new URL(citar.href).searchParams.get('cita') ?? '';
    const botao = Object.assign(document.createElement('button'), { type: 'button', className: citar.className, textContent: 'Citar' });
    botao.dataset.citar = id;
    botao.dataset.quem = citar.closest('.voz')?.querySelector('.voz__quem .mao')?.textContent ?? '';
    citar.replaceWith(botao);
  }
  for (const escolher of vozes.querySelectorAll<HTMLButtonElement>('[data-escolher-trecho]')) {
    escolher.hidden = false;
    escolher.addEventListener('click', () => {
      const voz = escolher.closest('.voz')!;
      escolher.closest('details')?.removeAttribute('open');
      for (const outra of vozes.querySelectorAll('.voz--escolhendo')) if (outra !== voz) outra.classList.remove('voz--escolhendo');
      voz.classList.add('voz--escolhendo');
      voz.querySelector<HTMLElement>('.msg__citar')?.focus();
    });
  }
}

/**
 * Refaz as mensagens da voz a partir das da janela: a mesma ordem, os mesmos textos, áudios e fotos, sem os
 * controles de editar. As linhas "Contou mais em …" são refeitas pelo dia de cada mensagem; a que acabou de
 * ser mandada é de hoje. A mensagem que ainda não foi guardada fica tracejada, como na janela.
 */
export function espelharNaVoz(lista: HTMLElement, voz: HTMLElement, de: string): void {
  const hoje = diaDe(new Date().toISOString());
  const novas: HTMLElement[] = [];
  let anterior: string | undefined;
  for (const li of lista.querySelectorAll<HTMLElement>(':scope > [data-msg]')) {
    const dia = li.dataset.dia ?? hoje;
    if (anterior !== undefined && dia !== anterior) {
      const linhaDoDia = document.createElement('li');
      linhaDoDia.className = 'msg-dia ficha suave';
      linhaDoDia.textContent = fraseDoDia(dia);
      novas.push(linhaDoDia);
    }
    anterior = dia;
    const copia = li.cloneNode(true) as HTMLElement;
    copia.classList.remove('msg--nova');
    copia.removeAttribute('data-msg');
    copia.dataset.espelho = '';
    // A âncora da mensagem mora na voz (a janela não repete o id)
    if (copia.dataset.id) copia.id = `mensagem-${copia.dataset.id}`;
    for (const fora of copia.querySelectorAll('.msg__menu, [data-edicao], [data-transcricao-painel], audio')) fora.remove();
    for (const escondido of copia.querySelectorAll<HTMLElement>('[data-texto][hidden], .msg__texto[hidden]')) escondido.hidden = false;
    // A transcrição guardada continua à vista, em "Ler a transcrição"
    if (copia.dataset.transcricao && !copia.querySelector('[data-transcricao-lida]')) {
      const ler = document.createElement('details');
      ler.className = 'msg__transcricao';
      ler.innerHTML = '<summary>Ler a transcrição</summary><div></div>';
      for (const p of copia.dataset.transcricao.split(/\n{2,}/)) ler.lastElementChild!.append(Object.assign(document.createElement('p'), { textContent: p }));
      copia.querySelector('.msg__corpo')?.append(ler);
    }
    const audio = copia.querySelector<HTMLElement>('[data-audio]');
    if (audio) {
      delete audio.dataset.ligado;
      audio.classList.remove('msg__audio--com-script', 'msg__audio--tocando');
      audio.querySelector<HTMLButtonElement>('[data-tocar]')?.setAttribute('aria-label', de ? `Ouvir o áudio de ${de}` : 'Ouvir o áudio');
      ligarAudioDaMensagem(audio);
    }
    novas.push(copia);
  }
  // Um áudio da voz que está tocando para quando a voz é refeita
  for (const tocando of voz.querySelectorAll('audio')) tocando.pause();
  voz.replaceChildren(...novas);
}
