// O que o site guarda na aba (sessionStorage) para não perder o que a pessoa escreveu leva, na chave, quem está
// logado (revisão MEM-63, achado 8). Assim o texto de uma pessoa nunca volta para outra que entrar na mesma aba,
// e o que ficou guardado de antes, sem dono ou de outra pessoa, é descartado ao ler.
// Quem está logado vem do <html data-eu>, que src/layouts/Visual.astro põe em toda página.

/** Os tipos de guarda da aba. Toda chave deles tem a forma "tipo:dono=pessoa:alvo". */
export const TIPOS_DA_ABA = ['no-lugar', 'formulario', 'relato-nao-enviado', 'ficha-pendente', 'conversa-pendente'] as const;
export type TipoDaAba = (typeof TIPOS_DA_ABA)[number];

/** Quem está logado nesta página, ou vazio fora do layout do site. */
export const quemEsta = (): string => document.documentElement.dataset.eu ?? '';

/** A chave de uma guarda na aba, com o dono. Sem ninguém logado, não há chave e nada é guardado. */
export function chaveDaAba(tipo: TipoDaAba, alvo: string): string | null {
  const eu = quemEsta();
  return eu ? `${tipo}:dono=${eu}:${alvo}` : null;
}

/** Apaga da aba as guardas sem dono (do formato antigo) e as de outra pessoa. */
export function descartarAlheias(): void {
  const eu = quemEsta();
  try {
    const chaves = Array.from({ length: sessionStorage.length }, (_, i) => sessionStorage.key(i)).filter((c): c is string => c !== null);
    for (const chave of chaves) {
      const tipo = TIPOS_DA_ABA.find((t) => chave.startsWith(`${t}:`));
      if (tipo && (!eu || !chave.startsWith(`${tipo}:dono=${eu}:`))) sessionStorage.removeItem(chave);
    }
  } catch {
    // Sem sessionStorage, não há o que descartar
  }
}

/** Lê uma guarda da aba, já descartando as alheias. */
export function lerDaAba(chave: string | null): string | null {
  descartarAlheias();
  if (!chave) return null;
  try {
    return sessionStorage.getItem(chave);
  } catch {
    return null;
  }
}

export function gravarNaAba(chave: string | null, valor: string): void {
  if (!chave) return;
  try {
    sessionStorage.setItem(chave, valor);
  } catch {
    // Sem sessionStorage (navegação privada em alguns aparelhos), o texto fica só na tela
  }
}

export function apagarDaAba(chave: string | null): void {
  if (!chave) return;
  try {
    sessionStorage.removeItem(chave);
  } catch {
    // Nada a apagar
  }
}

const alvoDaNova = 'rascunho-nova-memoria';

// Título e lugar sobrevivem ao fechamento do navegador, com o mesmo dono das guardas da aba.
export function lerRascunhoDaNova(): string | null {
  try {
    localStorage.removeItem(alvoDaNova);
    const chave = chaveDaAba('formulario', alvoDaNova);
    return chave ? localStorage.getItem(chave) : null;
  } catch {
    return null;
  }
}

export function guardarRascunhoDaNova(valor: string | null): void {
  const chave = chaveDaAba('formulario', alvoDaNova);
  if (!chave) return;
  try {
    if (valor === null) localStorage.removeItem(chave);
    else localStorage.setItem(chave, valor);
  } catch {
    // Sem armazenamento, o texto continua no formulário.
  }
}
