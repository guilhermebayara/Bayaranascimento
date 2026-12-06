// O segredo ACESSOS (docs/publicar.md): um JSON numa linha que liga cada e-mail de login ao id de uma pessoa do
// acervo. Funções puras, sem rede nem banco, testadas em testes/acessos.test.ts. Quem lê o segredo do Worker é
// src/lib/servidor/acesso.ts; a linha "Acessos" de Cuidar do acervo (MEM-68, decisão D1 do Gui, 6/12/2026)
// mostra a conferência daqui.
//
// O que nunca sai daqui para a tela: os e-mails. A conferência devolve só contas e ids.

/**
 * O segredo como o site o leu: o mapa e-mail → id (o que o login usa), os ids de cada linha, na ordem do segredo
 * (para a conferência contar linha por linha), os valores que não são um id e quantas linhas repetem um e-mail
 * que já apareceu antes, com outras maiúsculas (revisão MEM-69, defeito 1).
 */
type Linhas = { mapa: Map<string, string>; ids: string[]; foraDoFormato: string[]; repetidos: number };
export type LeituraDosAcessos =
  | (Linhas & { estado: 'vazio'; emails: 0 })
  | (Linhas & { estado: 'lido'; emails: number })
  /** O JSON não lê, ou não é um objeto. `posicao` é onde o JSON quebrou, quando o erro diz: nunca o trecho */
  | (Linhas & { estado: 'ilegivel'; emails: 0; posicao?: number });

const semLinhas = (): Linhas => ({ mapa: new Map(), ids: [], foraDoFormato: [], repetidos: 0 });

/**
 * Lê o segredo. Vazio (sem o segredo, ou `{}`) é "vazio". Um JSON que não lê, ou que não é um objeto
 * (`[]`, `"gui"`, `null`), é "ilegível": ninguém entra, como antes, e a falha aparece na conferência e no log.
 * Uma linha com um valor que não é um id (`{"a@b.com": 3}`, `""` ou só espaços) fica fora do mapa, e o resto
 * continua valendo. O mesmo e-mail em duas linhas, com maiúsculas diferentes, fica com a última para o login,
 * como o JSON faria, e a conferência conta a repetição como pendência.
 */
export function lerSegredoDeAcessos(bruto: string | undefined | null): LeituraDosAcessos {
  const texto = (bruto ?? '').trim();
  if (!texto) return { estado: 'vazio', ...semLinhas(), emails: 0 };
  let lido: unknown;
  try {
    lido = JSON.parse(texto);
  } catch (erro) {
    // A mensagem do JSON.parse pode trazer um pedaço do segredo (e-mails): fica só a posição
    const posicao = Number(/position (\d+)/.exec(erro instanceof Error ? erro.message : '')?.[1]);
    return { estado: 'ilegivel', ...semLinhas(), emails: 0, ...(Number.isFinite(posicao) ? { posicao } : {}) };
  }
  if (typeof lido !== 'object' || lido === null || Array.isArray(lido)) return { estado: 'ilegivel', ...semLinhas(), emails: 0 };
  const entradas = Object.entries(lido as Record<string, unknown>);
  if (entradas.length === 0) return { estado: 'vazio', ...semLinhas(), emails: 0 };
  const linhas = semLinhas();
  const vistos = new Set<string>();
  for (const [email, pessoa] of entradas) {
    const chave = email.toLowerCase();
    if (vistos.has(chave)) linhas.repetidos++;
    vistos.add(chave);
    if (typeof pessoa === 'string' && pessoa.trim() !== '') {
      linhas.mapa.set(chave, pessoa);
      linhas.ids.push(pessoa);
    } else {
      linhas.foraDoFormato.push(JSON.stringify(pessoa) ?? String(pessoa));
    }
  }
  return { estado: 'lido', ...linhas, emails: entradas.length };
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
  /** quantas linhas repetem um e-mail que já apareceu, com outras maiúsculas: só a última vale para entrar */
  emailsRepetidos: number;
}

/** A conferência de quando não há o que contar (o segredo vazio, ilegível, ou um ambiente que não confere). */
export const conferenciaSemContas = (estado: ConferenciaDosAcessos['estado']): ConferenciaDosAcessos => ({ estado, emails: 0, ligados: 0, idsQueNaoExistem: [], emailsRepetidos: 0 });

/**
 * Confere o segredo lido contra quem existe no acervo (fora da lixeira). "Ligados" são os e-mails que entram de
 * verdade: cada e-mail uma vez só, com o id da última linha dele. Os ids que não existem vêm de todas as linhas,
 * para a repetição não esconder um id que sumiu. Assim, com e-mail repetido, os ligados nunca somam o total.
 */
export function conferirAcessos(leitura: LeituraDosAcessos, existe: (id: string) => boolean): ConferenciaDosAcessos {
  if (leitura.estado !== 'lido') return conferenciaSemContas(leitura.estado);
  const naoExistem = [...new Set([...leitura.ids.filter((id) => !existe(id)), ...leitura.foraDoFormato])];
  const ligados = [...leitura.mapa.values()].filter(existe).length;
  return { estado: 'lido', emails: leitura.emails, ligados, idsQueNaoExistem: naoExistem, emailsRepetidos: leitura.repetidos };
}

/** A conferência pede ação de quem administra: o segredo não lê, ou tem id sem ninguém no acervo. */
export const acessosPedemAtencao = (c: Pick<ConferenciaDosAcessos, 'estado' | 'idsQueNaoExistem' | 'emailsRepetidos'> | undefined): boolean =>
  Boolean(c && (c.estado === 'ilegivel' || (c.estado === 'lido' && (c.idsQueNaoExistem.length > 0 || c.emailsRepetidos > 0))));

const contar = (n: number, um: string, varios: string) => (n === 1 ? `1 ${um}` : `${n} ${varios}`);

/** "1 id não existe", "2 ids não existem" */
export const fraseDosIdsQueNaoExistem = (n: number): string => (n === 1 ? '1 id não existe' : `${n} ids não existem`);

/** "1 e-mail repetido", "2 e-mails repetidos" */
export const fraseDosEmailsRepetidos = (n: number): string => (n === 1 ? '1 e-mail repetido' : `${n} e-mails repetidos`);

/** O que pede ação, em pedaços curtos: os ids que não existem e os e-mails repetidos */
const problemas = (c: ConferenciaDosAcessos): string[] => [
  ...(c.idsQueNaoExistem.length > 0 ? [fraseDosIdsQueNaoExistem(c.idsQueNaoExistem.length)] : []),
  ...(c.emailsRepetidos > 0 ? [fraseDosEmailsRepetidos(c.emailsRepetidos)] : []),
];

/**
 * O número "Acessos", na fileira do alto de Cuidar do acervo: quantos e-mails o segredo tem e, embaixo, se
 * todos estão ligados a alguém. A tinta de alerta só quando pede ação.
 */
export function numeroDosAcessos(c: ConferenciaDosAcessos): { valor: string; linha: string; alerta: boolean } {
  if (c.estado === 'fora') return { valor: 'Sem conferir', linha: 'Só a produção e a homologação conferem', alerta: false };
  if (c.estado === 'ilegivel') return { valor: 'Com erro', linha: 'O segredo ACESSOS não lê', alerta: true };
  if (c.estado === 'vazio') return { valor: '0', linha: 'Nenhum e-mail no segredo ACESSOS', alerta: false };
  const valor = contar(c.emails, 'e-mail', 'e-mails');
  const pedem = problemas(c);
  if (pedem.length === 0) return { valor, linha: c.emails === 1 ? 'Ligado a alguém do acervo' : 'Todos ligados a alguém do acervo', alerta: false };
  return { valor, linha: [contar(c.ligados, 'ligado', 'ligados'), ...pedem].join(' · '), alerta: true };
}

/** A frase de cima do cartão "Acessos": o que o segredo tem, em palavras. */
export function fraseDosAcessos(c: ConferenciaDosAcessos): string {
  if (c.estado === 'fora') return 'A conferência do segredo ACESSOS só acontece na produção e na homologação, onde está a família de verdade.';
  if (c.estado === 'ilegivel') return 'O segredo ACESSOS não lê como JSON. Com ele assim, ninguém entra na produção, quem administra inclusive. Confira as vírgulas, as aspas e as chaves no painel do Cloudflare.';
  if (c.estado === 'vazio') return 'O segredo ACESSOS não tem nenhum e-mail.';
  const emails = contar(c.emails, 'e-mail', 'e-mails');
  const todos = c.ligados === c.emails && problemas(c).length === 0;
  const ligados = todos ? (c.emails === 1 ? 'ligado a alguém do acervo' : 'todos ligados a alguém do acervo') : `${contar(c.ligados, 'ligado', 'ligados')} a alguém do acervo`;
  const repetidos =
    c.emailsRepetidos === 0
      ? ''
      : c.emailsRepetidos === 1
        ? ' Um e-mail aparece em mais de uma linha, com maiúsculas diferentes, e só a última vale para entrar: deixe uma linha só.'
        : ` ${c.emailsRepetidos} e-mails aparecem em mais de uma linha, com maiúsculas diferentes, e só a última de cada um vale para entrar: deixe uma linha só para cada.`;
  return `O segredo ACESSOS tem ${emails}, ${ligados}.${repetidos}`;
}
