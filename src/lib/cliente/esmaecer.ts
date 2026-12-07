// O esmaecimento entre páginas só ao entrar e ao sair do modo TV (QA de 7/12, docs/historico/qa/2026-12-07-qa-natal.md).
// O `@view-transition` de src/visual/telas/explorar.css liga o esmaecimento em toda página que carrega o arquivo
// (Explorar, pessoa, capítulos e temas), e a troca entre páginas só esmaece quando as duas pedem. Ele precisa
// continuar nessas páginas, porque é delas que se entra no modo TV. Então a página que sai confere o destino:
// se nenhuma das duas é o modo TV, a troca é a de sempre, sem esmaecer.

/** O modo TV é o Explorar com `ver=tv` (src/pages/explorar.astro, `palco={forma === 'tv'}`) */
export function ehModoTv(endereco: string | URL, base?: string): boolean {
  try {
    const url = new URL(endereco, base);
    return url.pathname.replace(/\/$/, '') === '/explorar' && url.searchParams.get('ver') === 'tv';
  } catch {
    return false;
  }
}

/** Esmaece só quando a página que sai ou a que entra é o modo TV */
export function esmaeceEntre(de: string, para: string | undefined): boolean {
  return ehModoTv(de) || (para !== undefined && ehModoTv(para, de));
}

interface TrocaDePagina extends Event {
  viewTransition: { skipTransition(): void } | null;
  activation: { entry: { url: string } | null } | null;
}

export function ligarEsmaecimentoDaTv(): void {
  addEventListener('pageswap', (evento) => {
    const troca = evento as TrocaDePagina;
    if (!troca.viewTransition) return;
    if (!esmaeceEntre(location.href, troca.activation?.entry?.url ?? undefined)) troca.viewTransition.skipTransition();
  });
}
