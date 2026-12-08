// A versão do site e do sistema visual (docs/regras/site.md, "Versão e nomes", Gui, 8/12), e o que o selo do
// rodapé, o cartão Sobre, a última linha do cartão Você e o recado do Início mostram (conceito da linha G,
// direção GA "Carimbo" com o ícone Copa, Gui, 8/12).
//
// A versão do site tem uma fonte só: o "version" do package.json. A thread que faz a rodada para a main sobe o
// número lá, e tudo o que mostra a versão lê daqui. O changelog (docs/changelog.md) precisa ter a entrada da
// versão: testes/versao.test.ts confere.
import pacote from '../../package.json';

/** As cores das copas: o pastel da paleta de cada flor (tokens.css) */
export type CorDaCopa = 'verde' | 'manteiga' | 'rosa' | 'uva' | 'branco';

export interface Flor {
  /** O nome que aparece: "Ipê", "Ipê-amarelo" */
  nome: string;
  /** A cor da copa no ícone */
  cor: CorDaCopa;
}

/** O nome de cada MAIOR, na série de árvores brasileiras. A próxima entra com o Gui, quando houver uma 2.0. */
export const NOMES_DA_MAIOR: Record<number, string> = { 1: 'Ipê' };

/**
 * As flores do Ipê, uma por MENOR (Gui, 8/12): a 1.0 é o Ipê em folha, em verde-pastel; cada versão menor faz a
 * árvore florescer numa cor da paleta. A ordem é a do conceito (linha G); o coordenador pode trocá-la antes de
 * cada rodada, e registra a escolha em docs/regras/site.md. Acabando as flores, a MENOR segue só com o número.
 */
export const FLORES_DO_IPE: readonly Flor[] = [
  { nome: 'Ipê', cor: 'verde' },
  { nome: 'Ipê-amarelo', cor: 'manteiga' },
  { nome: 'Ipê-rosa', cor: 'rosa' },
  { nome: 'Ipê-roxo', cor: 'uva' },
  { nome: 'Ipê-branco', cor: 'branco' },
];

/** O sistema visual tem numeração própria (docs/visual.md, no alto): Verso, série de pigmentos do Brasil */
export const VERSO = { versao: '1.0.0', nome: 'Urucum' } as const;

/** A frase do Sobre, escrita pelo Gui (8/12) */
export const FRASE_DO_SOBRE = 'O acervo das famílias Bayara e Bracarense, contado por quem estava lá.';

export interface Versao {
  /** "1.0.0" */
  numero: string;
  maior: number;
  menor: number;
  /** O nome da MAIOR: "Ipê" */
  arvore: string;
  /** A flor da MENOR, ou a árvore sem flor quando as flores acabaram */
  flor: Flor;
  /** Esta MENOR fez a árvore florescer: há flor nova para anunciar no Início */
  floresceu: boolean;
}

const FORMATO = /^(\d+)\.(\d+)\.(\d+)$/;

/** Lê um número de versão ("1.1.0"). Devolve undefined se não for MAIOR.MENOR.CORREÇÃO. */
export function lerVersao(numero: string): Versao | undefined {
  const m = FORMATO.exec(numero);
  if (!m) return undefined;
  const maior = Number(m[1]);
  const menor = Number(m[2]);
  const arvore = NOMES_DA_MAIOR[maior] ?? `Versão ${maior}`;
  // As flores são as do Ipê. Uma árvore nova (2.0) ganha as dela quando entrar; até lá, fica em folha.
  const flores = maior === 1 ? FLORES_DO_IPE : [{ nome: arvore, cor: 'verde' as const }];
  const flor = flores[menor] ?? { nome: arvore, cor: flores[flores.length - 1]!.cor };
  return { numero, maior, menor, arvore, flor, floresceu: menor > 0 && menor < flores.length };
}

/** A versão do site agora, a do package.json */
export const VERSAO_DO_SITE: Versao = lerVersao(pacote.version)!;

/** "Sistema visual Verso 1.0 · Urucum": a MAIOR.MENOR e o nome do pigmento */
export const linhaDoVerso = (): string => `Sistema visual Verso ${VERSO.versao.split('.').slice(0, 2).join('.')} · ${VERSO.nome}`;

/** A variável da cor da copa, para o estilo do ícone (--copa) */
export const corDaCopa = (cor: CorDaCopa): string => (cor === 'branco' ? 'var(--branco)' : `var(--${cor}-pastel)`);

/** A chave do cookie que lembra a última versão anunciada no Início, neste aparelho */
export const COOKIE_DA_VERSAO_VISTA = 'versao-vista';

/** O que o cookie guarda: a MAIOR.MENOR anunciada. A CORREÇÃO não anuncia nada. */
export const marcaDaVersao = (v: Versao): string => `${v.maior}.${v.menor}`;

/** O recado "O Ipê-amarelo floresceu" aparece uma vez: quando a MENOR floresceu e este aparelho ainda não a viu */
export const mostraORecadoDaVersao = (v: Versao, vista: string | undefined): boolean => v.floresceu && vista !== marcaDaVersao(v);

// --- O changelog, para a página do Sobre -------------------------------------------------------------

export interface EntradaDoChangelog {
  numero: string;
  nome: string;
  data: string;
  /** Os parágrafos e os itens, em texto simples */
  linhas: { tipo: 'paragrafo' | 'item'; texto: string }[];
}

/** O markdown do changelog em texto simples: sem crase, sem negrito, e os links viram só o texto */
const simples = (texto: string) =>
  texto
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .trim();

/**
 * As entradas do site em docs/changelog.md (a seção "## Site"), da mais nova para a mais antiga. Cada entrada
 * abre com "### 1.0.0 Ipê (8/12/2026)".
 */
export function entradasDoSite(markdown: string): EntradaDoChangelog[] {
  const secao = markdown.split(/^## /m).find((s) => s.startsWith('Site'));
  if (!secao) return [];
  const entradas: EntradaDoChangelog[] = [];
  for (const bloco of secao.split(/^### /m).slice(1)) {
    const [cabeca = '', ...resto] = bloco.split('\n');
    const m = /^(\d+\.\d+\.\d+)\s+(.+?)\s*\(([^)]+)\)\s*$/.exec(cabeca.trim());
    if (!m) continue;
    const linhas: EntradaDoChangelog['linhas'] = [];
    for (const paragrafo of resto.join('\n').split(/\n\s*\n/)) {
      const texto = paragrafo.trim();
      if (!texto) continue;
      if (/^[-*] /m.test(texto)) {
        for (const item of texto.split(/\n(?=[-*] )/)) linhas.push({ tipo: 'item', texto: simples(item.replace(/^[-*] /, '').replace(/\n\s*/g, ' ')) });
      } else linhas.push({ tipo: 'paragrafo', texto: simples(texto.replace(/\n\s*/g, ' ')) });
    }
    entradas.push({ numero: m[1]!, nome: m[2]!, data: m[3]!, linhas });
  }
  return entradas;
}

/**
 * O simulador de versão ("?versao=1.1.0"), para ver o selo, o Sobre e o recado do Início de uma flor que ainda não
 * entrou: só nas prévias, no computador e na homologação. Na produção não responde nunca, com qualquer valor (a
 * guarda confere: scripts/confere-producao.mjs, regra 17). Quem chama passa o ambiente do pedido.
 */
export function versaoSimulada(valor: string | null | undefined, ambiente: string): Versao | undefined {
  if (ambiente === 'producao') return undefined;
  if (!['previa', 'homologa', 'desenvolvimento'].includes(ambiente)) return undefined;
  return lerVersao(valor ?? '');
}
