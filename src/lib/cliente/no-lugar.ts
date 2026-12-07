// Interação sem recarregar a página ("Interação sem recarregar a página", em docs/visual.md; premissa do Gui
// de 18/11/2026). Um formulário marcado com data-no-lugar (os nomes das regiões, separados por espaço) é enviado pelo script; a rota
// responde como sempre (volta para a página, com o recado no endereço), o script lê a página que voltou e
// troca só as regiões nomeadas (os elementos com data-regiao), sem recarregar e sem perder a rolagem.
//
// Os estados são os da peça de estado (src/lib/cliente/estado.ts): o botão tocado diz na hora o que acontece
// ("Salvando…", "Liberando…"), a espera longa ganha o ponto ao lado dele, e a falha fica numa linha no fim do
// formulário, em português, com "Tentar de novo". A pessoa não sai do site por falha. O formulário leve
// (data-leve: "Como você chama" e a resposta a um pedido) vai sozinho quando a rede volta; os outros pedem a
// pessoa. Com data-guardar, o que estava nos campos fica guardado na aba quando falha, e volta com o
// formulário aberto se a pessoa sair e voltar à página.
//
// Sem script, o mesmo formulário é um formulário comum, que recarrega: é a reserva. Depois de trocar, as
// regiões novas são ligadas de novo (reações, menus e os próprios formulários no lugar), e o recado é dito ao
// leitor de tela.
//
// Com data-fica, o formulário continua na página depois de gravar, dentro da região trocada (o "Restaurar" do
// histórico da pessoa): o mesmo formulário na página nova, achado pela chave, recebe o recado de pronto na linha
// de estado dele e o foco volta para o botão dele, no mesmo ponto da página.
import { textoEnviando } from './texto-enviando';
import { FRASES, agir, dizer, linhaDe, pedir, type Linha } from './estado';
import { camposDo, devolver, type Guardado } from './guardar-formulario';
import { ligarMenus } from './menus';
import { ligarReacoes } from './reacoes';
import { apagarDaAba, chaveDaAba, gravarNaAba, lerDaAba } from './aba';

const anunciar = dizer;

// --- O que foi escrito e não foi salvo, guardado na aba, com quem está logado na chave (MEM-63) ---------
const chaveDaGuarda = (form: HTMLFormElement) => chaveDaAba('no-lugar', `${location.pathname}:${form.dataset.chave ?? form.getAttribute('action') ?? ''}`);
function guardarNaAba(form: HTMLFormElement): void {
  gravarNaAba(chaveDaGuarda(form), JSON.stringify({ quando: Date.now(), campos: camposDo(form) } satisfies Guardado));
}
function esquecerDaAba(form: HTMLFormElement): void {
  apagarDaAba(chaveDaGuarda(form));
}
/** A linha de estado de um formulário no lugar: no fim dele, a mesma em todo formulário no lugar. */
const linhaDoFormulario = (form: HTMLFormElement): Linha => {
  const ja = form.querySelector<HTMLElement>(':scope > [data-linha-de-estado="no-lugar"]');
  if (ja) return linhaDe(ja);
  const el = document.createElement('p');
  el.dataset.linhaDeEstado = 'no-lugar';
  el.hidden = true;
  form.append(el);
  return linhaDe(el);
};
/** Ao voltar à página: o texto que não foi salvo volta aos campos, o bloco abre, e a linha diz. */
function devolverDaAba(form: HTMLFormElement): void {
  let guardado: Guardado | undefined;
  try {
    const bruto = lerDaAba(chaveDaGuarda(form));
    guardado = bruto ? (JSON.parse(bruto) as Guardado) : undefined;
  } catch {
    guardado = undefined;
  }
  if (!guardado) return;
  devolver(form, guardado);
  const bloco = form.closest('details');
  if (bloco) bloco.open = true;
  linhaDoFormulario(form).mostrar('falhou', FRASES.naoSalvo, { dizer: false });
}

/** Troca cada região nomeada pela da página nova. A que sumiu da página nova sai; a que é nova não entra. */
function trocar(nomes: string[], nova: Document): Element[] {
  const trocadas: Element[] = [];
  for (const nome of nomes) {
    const atuais = [...document.querySelectorAll(`[data-regiao="${nome}"]`)];
    const novas = [...nova.querySelectorAll(`[data-regiao="${nome}"]`)];
    atuais.forEach((atual, i) => {
      const nova = novas[i];
      if (!nova) return atual.remove();
      const adotada = document.importNode(nova, true);
      atual.replaceWith(adotada);
      trocadas.push(adotada);
    });
  }
  return trocadas;
}

/**
 * A faixa de recados do alto (data-recados): o recado que a página nova mostra no alto toma o lugar da faixa
 * de agora. Toda página com formulário no lugar tem a faixa, vazia e escondida quando não há recado. O
 * leitor de tela já ouve o recado por anunciar: a faixa nova entra sem o papel de região viva, para não ser
 * dita duas vezes.
 */
function trocarRecados(nova: Document): void {
  const atuais = [...document.querySelectorAll('[data-recados]')];
  const novas = [...nova.querySelectorAll('[data-recados]')].map((r) => document.importNode(r, true));
  if (!atuais.length || !novas.length) return;
  for (const recado of novas) for (const comPapel of [recado, ...recado.querySelectorAll('[role]')]) comPapel.removeAttribute('role');
  atuais[0]!.replaceWith(...novas);
  for (const sobra of atuais.slice(1)) sobra.remove();
}

/** Põe o foco num elemento que não é de foco, sem rolar a página. */
function focar(alvo: HTMLElement): void {
  if (!alvo.matches('a[href], button, input, select, textarea, [tabindex]')) alvo.tabIndex = -1;
  alvo.focus({ preventScroll: true });
}

/**
 * O título da seção onde um elemento está: o primeiro título (h1 a h6) que é filho direto, ou filho do
 * cabeçalho, do contêiner mais próximo que tem um, subindo a partir do pai do elemento. No bilhete do relato,
 * o nome de quem contou; fora dele, o título da parte da página ("Relatos").
 */
function tituloDaSecao(de: Element): HTMLElement | null {
  for (let pai = de.parentElement; pai; pai = pai.parentElement) {
    const titulo = pai.querySelector<HTMLElement>(':scope > :is(h1, h2, h3, h4, h5, h6), :scope > header :is(h1, h2, h3, h4, h5, h6)');
    if (titulo && !de.contains(titulo)) return titulo;
  }
  return null;
}

function ligar(form: HTMLFormElement): void {
  // Ligado uma vez só: a página da pessoa chama ligarNoLugar de novo, e com dois ouvintes cada toque mandava
  // o pedido duas vezes e dizia o recado duas vezes (a marca vazia contava como "não ligado"; revisão Z2)
  if (form.dataset.noLugarLigado !== undefined) return;
  form.dataset.noLugarLigado = '';
  if (form.dataset.guardar !== undefined) devolverDaAba(form);
  form.addEventListener('submit', (evento) => {
    evento.preventDefault();
    const botao = (evento as SubmitEvent).submitter as HTMLButtonElement | null;
    const dados = new FormData(form);
    if (botao?.name) dados.set(botao.name, botao.value);
    const botoes = [...form.querySelectorAll<HTMLButtonElement>('button')];
    // Um segundo toque durante a espera não manda de novo
    if (form.getAttribute('aria-busy') === 'true') return;
    const rotulo = botao?.textContent ?? '';
    void agir({
      linha: linhaDoFormulario(form),
      controle: botao,
      leve: form.dataset.leve !== undefined,
      chave: form.dataset.chave ? `no-lugar:${form.dataset.chave}` : undefined,
      vale: () => document.contains(form),
      fazer: async () => {
        // O tocado: os botões travados, e o botão diz o que está acontecendo, como em todo formulário (enviando.ts)
        for (const b of botoes) b.disabled = true;
        form.setAttribute('aria-busy', 'true');
        if (botao) botao.textContent = textoEnviando(rotulo);
        try {
          const resposta = await pedir(form.action, { method: 'POST', body: dados, headers: { Accept: 'text/html' } });
          const pagina = await resposta.text();
          esquecerDaAba(form);
          aplicar(form, new URL(resposta.url), new DOMParser().parseFromString(pagina, 'text/html'));
        } finally {
          for (const b of botoes) b.disabled = false;
          form.removeAttribute('aria-busy');
          if (botao && document.contains(botao)) botao.textContent = rotulo;
        }
      },
      // O que estava nos campos fica guardado na aba, para não se perder se a pessoa sair
      aoFalhar: () => {
        if (form.dataset.guardar !== undefined) guardarNaAba(form);
      },
    });
  });
}

/** A resposta chegou: troca as regiões, acerta o foco e diz o recado. */
function aplicar(form: HTMLFormElement, endereco: URL, nova: Document): void {
  const erro = endereco.searchParams.get('erro');
  const ok = endereco.searchParams.get('ok');
  // O foco volta para a região que mudou: o botão tocado pode ter saído da tela
  const regiaoDoForm = form.closest('[data-regiao]');
  const nomeDaRegiao = regiaoDoForm?.getAttribute('data-regiao');
  // O título da seção onde a região estava, guardado antes da troca: se a região inteira sair, o foco vai
  // para ele (ou para o recado no alto, abaixo)
  const titulo = tituloDaSecao(regiaoDoForm ?? form);
  // Onde estava o botão na tela, para o formulário que fica voltar ao mesmo ponto (data-fica)
  const botaoDoForm = (f: HTMLFormElement) => f.querySelector<HTMLElement>('button[type="submit"], button:not([type])');
  const alturaAntes = form.dataset.fica !== undefined ? botaoDoForm(form)?.getBoundingClientRect().top : undefined;
  const trocadas = trocar((form.dataset.noLugar ?? '').split(/\s+/).filter(Boolean), nova);
  for (const regiao of trocadas) {
    ligarNoLugar(regiao);
    ligarReacoes(regiao);
    ligarMenus(regiao);
  }
  // O recado de erro fica à vista no formulário. Se a troca levou o formulário embora (a resposta ao
  // pedido para liberar, que volta com o pedido de agora), vai para o mesmo formulário na página nova,
  // achado pela chave dele (data-chave)
  const chave = form.dataset.chave;
  const onde = document.contains(form) ? form : chave ? document.querySelector<HTMLFormElement>(`form[data-chave="${CSS.escape(chave)}"]`) : null;
  // O formulário que fica (data-fica) e voltou na página nova: o foco volta para o botão dele, onde a pessoa estava
  const ficou = onde && onde !== form && onde.dataset.fica !== undefined ? onde : null;
  let regiaoSumiu = false;
  if (ficou) {
    // A lista pode ter ganhado uma linha acima (a versão que estava no ar): a página rola o mesmo tanto, e o
    // botão fica no mesmo ponto da tela, com o foco nele
    const botao = botaoDoForm(ficou);
    if (botao && alturaAntes !== undefined) window.scrollBy(0, botao.getBoundingClientRect().top - alturaAntes);
    focar(botao ?? ficou);
  }
  else if (nomeDaRegiao && !document.contains(form)) {
    const regiao = document.querySelector<HTMLElement>(`[data-regiao="${nomeDaRegiao}"]`);
    // A região sem caixa (.regiao, display: contents) não recebe foco: ele vai para o que ela embrulha
    const alvo = regiao && getComputedStyle(regiao).display === 'contents' ? regiao.querySelector<HTMLElement>(':scope > *') : regiao;
    if (alvo) focar(alvo);
    else regiaoSumiu = true;
  }
  anunciar(erro ?? ok ?? 'Pronto.');
  // O recado de pronto do formulário que fica: na linha de estado dele, como o "Salvo" de todo formulário,
  // sem ser dito de novo
  if (ok && !erro && ficou) linhaDoFormulario(ficou).mostrar('feito', ok, { dizer: false });
  if (erro && onde) {
    onde.querySelector('.recado-no-lugar')?.remove();
    onde.prepend(Object.assign(document.createElement('p'), { className: 'recado-no-lugar campo__erro', textContent: erro }));
    // O formulário que mora num bloco que abre e fecha ("Como você chama") volta fechado na página nova:
    // o bloco abre, para o recado ficar à vista (revisão Z2)
    const bloco = onde.closest('details');
    if (bloco) bloco.open = true;
  }
  // Sem formulário onde mostrar (o pedido respondido saiu da lista, a sugestão aceita sumiu), o recado vai
  // para a faixa de recados do alto, o mesmo lugar onde a página o mostra depois de recarregar (decisão do
  // Gui, 22/11/2026)
  if ((erro || ok) && !onde) trocarRecados(nova);
  // A troca levou embora a região inteira em que estava o botão tocado (o "Liberar" no bilhete): o foco não
  // fica perdido no corpo da página. Vai para o recado no alto, quando há recado; senão, para o título da
  // seção onde a região estava ("Sem recarregar", em docs/regras/formularios.md; sessão AA)
  if (regiaoSumiu) {
    const recado = [...document.querySelectorAll<HTMLElement>('[data-recados]')].find((r) => !r.hidden && r.textContent?.trim());
    const alvo = recado ?? (titulo && document.contains(titulo) ? titulo : null);
    if (alvo) focar(alvo);
  }
}

export function ligarNoLugar(raiz: ParentNode = document): void {
  if (raiz instanceof HTMLFormElement && raiz.matches('form[data-no-lugar]')) ligar(raiz);
  for (const form of raiz.querySelectorAll<HTMLFormElement>('form[data-no-lugar]')) ligar(form);
}
