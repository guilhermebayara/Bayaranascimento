// O segredo ACESSOS (docs/publicar.md): um JSON numa linha que liga cada e-mail de login ao id de uma pessoa do
// acervo. Funções puras, sem rede nem banco, testadas em testes/acessos.test.ts. Quem lê o segredo do Worker é
// src/lib/servidor/acesso.ts; a linha "Acessos" de Cuidar do acervo (MEM-68, decisão D1 do Gui, 6/12/2026)
// mostra a conferência daqui.
//
// O que nunca sai daqui para a tela: os e-mails. A conferência devolve só contas e ids.

/** O segredo como o site o leu: o mapa e-mail → id e, à parte, os valores que não são um id. */
export type LeituraDosAcessos =
  | { estado: 'vazio'; mapa: Map<string, string>; foraDoFormato: string[]; emails: 0 }
  | { estado: 'lido'; mapa: Map<string, string>; foraDoFormato: string[]; emails: number }
  /** O JSON não lê, ou não é um objeto. `posicao` é onde o JSON quebrou, quando o erro diz: nunca o trecho */
  | { estado: 'ilegivel'; mapa: Map<string, string>; foraDoFormato: string[]; emails: 0; posicao?: number };

/**
 * Lê o segredo. Vazio (sem o segredo, ou `{}`) é "vazio". Um JSON que não lê, ou que não é um objeto
 * (`[]`, `"gui"`, `null`), é "ilegível": ninguém entra, como antes, e a falha aparece na conferência e no log.
 * Uma linha com um valor que não é texto (`{"a@b.com": 3}`) fica fora do mapa, e o resto continua valendo.
 */
export function lerSegredoDeAcessos(bruto: string | undefined | null): LeituraDosAcessos {
  const texto = (bruto ?? '').trim();
  if (!texto) return { estado: 'vazio', mapa: new Map(), foraDoFormato: [], emails: 0 };
  let lido: unknown;
  try {
    lido = JSON.parse(texto);
  } catch (erro) {
    // A mensagem do JSON.parse pode trazer um pedaço do segredo (e-mails): fica só a posição
    const posicao = Number(/position (\d+)/.exec(erro instanceof Error ? erro.message : '')?.[1]);
    return { estado: 'ilegivel', mapa: new Map(), foraDoFormato: [], emails: 0, ...(Number.isFinite(posicao) ? { posicao } : {}) };
  }
  if (typeof lido !== 'object' || lido === null || Array.isArray(lido)) return { estado: 'ilegivel', mapa: new Map(), foraDoFormato: [], emails: 0 };
  const entradas = Object.entries(lido as Record<string, unknown>);
  if (entradas.length === 0) return { estado: 'vazio', mapa: new Map(), foraDoFormato: [], emails: 0 };
  const mapa = new Map<string, string>();
  const foraDoFormato: string[] = [];
  for (const [email, pessoa] of entradas) {
    if (typeof pessoa === 'string' && pessoa) mapa.set(email.toLowerCase(), pessoa);
    else foraDoFormato.push(JSON.stringify(pessoa) ?? String(pessoa));
  }
  return { estado: 'lido', mapa, foraDoFormato, emails: entradas.length };
}

/** A conferência do segredo, para a linha "Acessos": só contas e ids, nunca um e-mail. */
export interface ConferenciaDosAcessos {
  /** "vazio": nenhum e-mail; "ilegivel": o JSON não lê; "lido": leu, e as contas valem; "fora": este ambiente não confere */
  estado: 'vazio' | 'ilegivel' | 'lido' | 'fora';
  /** quantos e-mails o segredo tem */
  emails: number;
  /** quantos estão ligados a alguém do acervo */
  ligados: number;
  /** os ids do segredo sem ninguém no acervo (e os valores que não são id), sem repetir, na ordem do segredo */
  idsQueNaoExistem: string[];
}

/** Confere o segredo lido contra quem existe no acervo (fora da lixeira). */
export function conferirAcessos(leitura: LeituraDosAcessos, existe: (id: string) => boolean): ConferenciaDosAcessos {
  if (leitura.estado !== 'lido') return { estado: leitura.estado, emails: 0, ligados: 0, idsQueNaoExistem: [] };
  const ids = [...leitura.mapa.values()];
  const naoExistem = [...new Set([...ids.filter((id) => !existe(id)), ...leitura.foraDoFormato])];
  return { estado: 'lido', emails: leitura.emails, ligados: ids.filter(existe).length, idsQueNaoExistem: naoExistem };
}

/** A conferência pede ação de quem administra: o segredo não lê, ou tem id sem ninguém no acervo. */
export const acessosPedemAtencao = (c: Pick<ConferenciaDosAcessos, 'estado' | 'idsQueNaoExistem'> | undefined): boolean =>
  Boolean(c && (c.estado === 'ilegivel' || (c.estado === 'lido' && c.idsQueNaoExistem.length > 0)));

const contar = (n: number, um: string, varios: string) => (n === 1 ? `1 ${um}` : `${n} ${varios}`);

/** "1 id não existe", "2 ids não existem" */
export const fraseDosIdsQueNaoExistem = (n: number): string => (n === 1 ? '1 id não existe' : `${n} ids não existem`);

/**
 * O número "Acessos", na fileira do alto de Cuidar do acervo: quantos e-mails o segredo tem e, embaixo, se
 * todos estão ligados a alguém. A tinta de alerta só quando pede ação.
 */
export function numeroDosAcessos(c: ConferenciaDosAcessos): { valor: string; linha: string; alerta: boolean } {
  if (c.estado === 'fora') return { valor: 'Sem conferir', linha: 'Só a produção e a homologação conferem', alerta: false };
  if (c.estado === 'ilegivel') return { valor: 'Com erro', linha: 'O segredo ACESSOS não lê', alerta: true };
  if (c.estado === 'vazio') return { valor: '0', linha: 'Nenhum e-mail no segredo ACESSOS', alerta: false };
  const valor = contar(c.emails, 'e-mail', 'e-mails');
  if (c.idsQueNaoExistem.length === 0) return { valor, linha: c.emails === 1 ? 'Ligado a alguém do acervo' : 'Todos ligados a alguém do acervo', alerta: false };
  return { valor, linha: `${contar(c.ligados, 'ligado', 'ligados')} · ${fraseDosIdsQueNaoExistem(c.idsQueNaoExistem.length)}`, alerta: true };
}

/** A frase de cima do cartão "Acessos": o que o segredo tem, em palavras. */
export function fraseDosAcessos(c: ConferenciaDosAcessos): string {
  if (c.estado === 'fora') return 'A conferência do segredo ACESSOS só acontece na produção e na homologação, onde está a família de verdade.';
  if (c.estado === 'ilegivel') return 'O segredo ACESSOS não lê como JSON. Com ele assim, ninguém entra na produção, quem administra inclusive. Confira as vírgulas, as aspas e as chaves no painel do Cloudflare.';
  if (c.estado === 'vazio') return 'O segredo ACESSOS não tem nenhum e-mail.';
  const emails = contar(c.emails, 'e-mail', 'e-mails');
  const ligados = c.ligados === c.emails ? (c.emails === 1 ? 'ligado a alguém do acervo' : 'todos ligados a alguém do acervo') : `${contar(c.ligados, 'ligado', 'ligados')} a alguém do acervo`;
  return `O segredo ACESSOS tem ${emails}, ${ligados}.`;
}
