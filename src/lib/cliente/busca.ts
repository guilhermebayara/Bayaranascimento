// A busca do site, no navegador (docs/regras/explorar.md, "A busca"). Sem script, a lupa do topo é um link para
// /busca, e a caixa é um formulário comum que recarrega a página com a busca no endereço.
//
// Com script, a lupa abre a busca por cima da página (a folha, um <dialog>), e o resultado agrupado vem da rota
// /busca/resultado enquanto se digita. O voltar do aparelho com a folha aberta fecha a folha e fica na página:
// abrir a folha soma uma entrada no histórico, e fechar por "Fechar", pelo Esc ou pelo toque fora tira essa
// entrada. A página /busca usa a mesma caixa e o mesmo resultado, com o endereço acompanhando a busca.

// O estado da busca é o da peça de feedback de estado (src/lib/cliente/estado.ts): a espera curta não aparece; a
// partir de 400 ms, "Procurando…"; sem conexão, a busca vai sozinha quando a rede volta; o servidor fora pede a
// pessoa, com "Tentar de novo".
import { FRASES, Falha, agir, linhaDe, pedir } from './estado';

// --- O resultado enquanto se digita ---------------------------------------------------------------

/** A pausa na digitação antes de pedir o resultado. */
const ESPERA_DA_DIGITACAO = 280;

/** A busca como vai no endereço: aparada, com um espaço só entre as palavras. */
const limpa = (texto: string) => texto.trim().replace(/\s+/g, ' ');

/**
 * Liga a caixa ao resultado: enquanto se digita, pede /busca/resultado e troca a região do resultado. O
 * Enter (o "Buscar" do teclado) pede na hora e fecha o teclado. `naPagina`: o endereço acompanha a busca.
 */
function ligarResultado(onde: HTMLElement, { naPagina }: { naPagina: boolean }) {
  const formulario = onde.querySelector<HTMLFormElement>('form[data-caixa-busca]')!;
  const campo = formulario.querySelector<HTMLInputElement>('input[name="q"]')!;
  const limpar = formulario.querySelector<HTMLAnchorElement>('[data-limpar-busca]')!;
  const linha = linhaDe(onde.querySelector<HTMLElement>('[data-estado-da-busca]')!);
  const regiao = () => onde.querySelector<HTMLElement>('[data-busca-resultado]');
  let espera: ReturnType<typeof setTimeout> | undefined;
  let pedido = 0;
  let ultima = limpa(campo.value);

  const atualizar = async (forcar = false) => {
    clearTimeout(espera);
    const busca = limpa(campo.value);
    if (busca === ultima && !forcar) return;
    ultima = busca;
    const endereco = new URL('/busca/resultado', location.origin);
    if (busca) endereco.searchParams.set('q', busca);
    const meu = ++pedido;
    regiao()?.setAttribute('aria-busy', 'true');
    await agir({
      linha,
      demorando: 'Procurando…',
      // A busca é leve: sem rede, ela vai sozinha quando a internet voltar, e a busca mais nova a substitui
      leve: true,
      chave: `busca:${naPagina ? 'pagina' : 'folha'}`,
      vale: () => meu === pedido,
      fazer: async () => {
        const html = await (await pedir(endereco, { headers: { Accept: 'text/html' } })).text();
        const modelo = document.createElement('template');
        modelo.innerHTML = html;
        const nova = modelo.content.querySelector<HTMLElement>('[data-busca-resultado]');
        if (!nova) throw new Falha('servidor', FRASES.servidor);
        if (meu !== pedido) return '';
        regiao()?.replaceWith(nova);
        if (naPagina) {
          const daPagina = new URL('/busca', location.origin);
          if (busca) daPagina.searchParams.set('q', busca);
          const volta = new URL(location.href).searchParams.get('volta');
          if (volta) daPagina.searchParams.set('volta', volta);
          history.replaceState(history.state, '', daPagina);
          document.title = busca ? `“${busca}” · Procurar | Memórias Bayara e Bracarense` : 'Procurar | Memórias Bayara e Bracarense';
        }
        return busca ? (nova.dataset.resumo ?? '') : '';
      },
      // Achou ou não achou, o resultado troca, e o leitor de tela ouve o resumo
      dizerFeito: (resumo) => resumo || null,
      aoFalhar: () => regiao()?.removeAttribute('aria-busy'),
    });
  };
  campo.addEventListener('input', () => {
    limpar.hidden = !campo.value;
    clearTimeout(espera);
    espera = setTimeout(() => void atualizar(), ESPERA_DA_DIGITACAO);
  });
  // O Enter pede na hora, mesmo com a busca igual, e fecha o teclado do celular com o resultado à vista
  formulario.addEventListener('submit', (evento) => {
    evento.preventDefault();
    void atualizar(true);
    campo.blur();
  });
  limpar.addEventListener('click', (evento) => {
    evento.preventDefault();
    campo.value = '';
    limpar.hidden = true;
    void atualizar();
    campo.focus();
  });
  // Os exemplos de antes de digitar escrevem na caixa, em vez de sair da folha
  onde.addEventListener('click', (evento) => {
    const exemplo = evento.target instanceof Element ? evento.target.closest<HTMLAnchorElement>('[data-exemplo]') : null;
    if (!exemplo) return;
    evento.preventDefault();
    campo.value = exemplo.dataset.exemplo ?? '';
    limpar.hidden = !campo.value;
    void atualizar();
    campo.focus();
  });
  return { campo, linha };
}

/** A lupa do topo abre a folha da busca por cima da página. */
export function ligarFolhaDeBusca() {
  const folha = document.querySelector<HTMLDialogElement>('dialog.folha-busca');
  if (!folha || typeof folha.showModal !== 'function') return;
  document.documentElement.classList.add('com-busca');
  const { campo } = ligarResultado(folha, { naPagina: false });
  let quemAbriu: HTMLElement | null = null;
  // A entrada do histórico que a folha soma: o voltar do aparelho fecha a folha, sem sair da página
  const MARCA = 'folha-da-busca';
  const temAEntrada = () => (history.state as { [MARCA]?: boolean } | null)?.[MARCA] === true;

  const abrir = (lupa: HTMLElement) => {
    quemAbriu = lupa;
    if (!folha.open) folha.showModal();
    if (!temAEntrada()) history.pushState({ ...(history.state ?? {}), [MARCA]: true }, '');
    campo.focus();
    campo.select();
  };
  for (const lupa of document.querySelectorAll<HTMLAnchorElement>('[data-abrir-busca]')) {
    lupa.addEventListener('click', (evento) => {
      if (evento.button !== 0 || evento.metaKey || evento.ctrlKey || evento.shiftKey || evento.altKey) return;
      evento.preventDefault();
      abrir(lupa);
    });
  }
  folha.querySelector('[data-fechar-busca]')?.addEventListener('click', (evento) => {
    evento.preventDefault();
    folha.close();
  });
  // O Esc fecha a folha mesmo com o texto escrito: no campo de busca, o navegador só apagaria o texto
  campo.addEventListener('keydown', (evento) => {
    if (evento.key !== 'Escape') return;
    evento.preventDefault();
    folha.close();
  });
    // O toque fora do cartão (no fundo da folha) fecha, como o Esc
  folha.addEventListener('click', (evento) => {
    if (evento.target === folha) folha.close();
  });
  // Fechar por dentro (Fechar, Esc, o toque fora) tira a entrada que a folha somou; o foco volta à lupa
  folha.addEventListener('close', () => {
    if (temAEntrada()) history.back();
    quemAbriu?.focus();
  });
  // O voltar do aparelho, com a folha aberta, fecha a folha e fica na página
  addEventListener('popstate', () => {
    if (folha.open && !temAEntrada()) folha.close();
  });
  // Um link do resultado leva a outra página no lugar da entrada da folha: voltar de lá volta a esta página,
  // com a folha fechada, num toque só
  folha.addEventListener('click', (evento) => {
    const link = evento.target instanceof Element ? evento.target.closest<HTMLAnchorElement>('a[href]:not([data-exemplo]):not([data-limpar-busca])') : null;
    if (!link || evento.defaultPrevented || evento.button !== 0 || evento.metaKey || evento.ctrlKey || evento.shiftKey || evento.altKey) return;
    if (!temAEntrada()) return;
    evento.preventDefault();
    location.replace(link.href);
  });
}

/** A página /busca (quem chega pelo endereço, ou sem script e depois com): o resultado troca no lugar. */
export function ligarPaginaDeBusca() {
  const pagina = document.querySelector<HTMLElement>('main [data-pagina-de-busca]');
  if (!pagina) return;
  document.documentElement.classList.add('com-busca');
  ligarResultado(pagina, { naPagina: true });
}
