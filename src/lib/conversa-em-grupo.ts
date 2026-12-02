// A memória como conversa de WhatsApp (MEM-35, construída na MEM-36; brief em docs/historico/briefs/memoria-whatsapp.md). As mensagens
// de todos os relatos que quem olha vê, numa fila só, na ordem em que foram mandadas, como num grupo: as dos
// outros à esquerda, com o nome de quem mandou no primeiro balão de cada sequência, e as de quem olha à
// direita. Entre um dia e outro, a linha do dia. Esta parte não tem tela nem banco, para ser testada.
//
// O que chega aqui já passou pelo filtro de quem vê (listarRelatos e conversaDosRelatos): rascunho só o de
// quem olha registrou, e o relato que espera não chega a quem passou a ver.
import { diaDe, type MensagemNaTela } from './conversa';

export interface RelatoDoGrupo {
  id: number;
  por: string;
  registradoPor: string;
  situacao: 'rascunho' | 'publicada';
}

export interface MensagemDoGrupo extends MensagemNaTela {
  relatoId: number;
  /** quem contou */
  por: string;
  /** quem mandou: diferente de `por` no relato de quem não acessa o site */
  registradoPor: string;
  /** de quem olha: à direita */
  minha: boolean;
  /** quem olha registrou: pode editar e apagar, mesmo quando é a voz de outra pessoa */
  possoMudar: boolean;
  /** ainda rascunho de antes do envio direto: só quem olha vê, e vai junto na próxima mensagem */
  guardada: boolean;
  /** "14:32", no fuso de São Paulo; vazio na mensagem de antes de a conversa guardar a hora */
  hora?: string;
  /** a linha do dia antes desta mensagem ("Hoje", "Ontem", "12 de março de 2023") */
  linhaDoDia?: string;
  /** a primeira de uma sequência da mesma pessoa: leva o nome e o retrato */
  abre: boolean;
  /** a última da sequência: leva a ponta do balão */
  fecha: boolean;
}

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

const comoData = (momento: string) => new Date(`${momento.replace(' ', 'T')}${/Z|[+-]\d\d:?\d\d$/.test(momento) ? '' : 'Z'}`);

/** A hora de um momento do SQLite (UTC), no fuso de São Paulo: "14:32". */
export function horaDe(momento: string): string {
  const data = comoData(momento);
  if (Number.isNaN(data.getTime())) return '';
  return new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit', hour12: false }).format(data);
}

/** A linha do dia, como nos aplicativos de mensagem: "Hoje", "Ontem" ou a data por extenso. */
export function linhaDoDia(dia: string, hoje: string): string {
  if (dia === hoje) return 'Hoje';
  const ontem = new Date(`${hoje}T12:00:00Z`);
  ontem.setUTCDate(ontem.getUTCDate() - 1);
  if (dia === ontem.toISOString().slice(0, 10)) return 'Ontem';
  const [ano, mes, d] = dia.split('-').map(Number);
  return `${d} de ${MESES[mes - 1]} de ${ano}`;
}

/**
 * A fila do grupo. `conversa` traz as mensagens de cada relato, na ordem dele; `enviadaEm`, a hora de cada
 * mensagem gravada, pelo id. A ordem é a do envio; a mensagem sem hora (o relato de antes da conversa) fica
 * no começo, na ordem dos relatos. Dentro de um relato, a ordem dele nunca se inverte. O rascunho de quem
 * olha vai para o fim: ainda não foi mandado.
 */
export function conversaEmGrupo(
  relatos: readonly RelatoDoGrupo[],
  conversa: ReadonlyMap<number, readonly MensagemNaTela[]>,
  enviadaEm: ReadonlyMap<number, string>,
  eu: string,
  agora: Date = new Date(),
): MensagemDoGrupo[] {
  const hoje = diaDe(agora.toISOString());
  const fila: { m: MensagemNaTela; r: RelatoDoGrupo; quando: string; guardada: boolean; n: number }[] = [];
  let n = 0;
  for (const r of relatos) {
    // O rascunho que quem olha registra: só chega aqui o dela (o filtro de quem vê já tirou os outros)
    const guardada = r.situacao === 'rascunho';
    let anterior = '';
    for (const m of conversa.get(r.id) ?? []) {
      // A hora nunca anda para trás dentro de um relato: a ordem dele vale
      const quando = [m.id ? (enviadaEm.get(m.id) ?? '') : '', anterior].sort().at(-1)!;
      anterior = quando;
      fila.push({ m, r, quando, guardada, n: n++ });
    }
  }
  fila.sort((a, b) => Number(a.guardada) - Number(b.guardada) || (a.quando < b.quando ? -1 : a.quando > b.quando ? 1 : a.n - b.n));

  let diaAnterior: string | undefined;
  return fila.map(({ m, r, quando, guardada }, i) => {
    const dia = quando && !guardada ? diaDe(quando) : undefined;
    const mudouODia = dia !== undefined && dia !== diaAnterior;
    if (dia !== undefined) diaAnterior = dia;
    const antes = fila[i - 1];
    const depois = fila[i + 1];
    const mesmaVoz = (outra: (typeof fila)[number] | undefined) => Boolean(outra && outra.r.id === r.id && outra.guardada === guardada);
    const diaDaSeguinte = depois && depois.quando && !depois.guardada ? diaDe(depois.quando) : undefined;
    return {
      ...m,
      relatoId: r.id,
      por: r.por,
      registradoPor: r.registradoPor,
      minha: r.por === eu,
      possoMudar: r.registradoPor === eu,
      guardada,
      ...(quando ? { hora: horaDe(quando) } : {}),
      ...(mudouODia ? { linhaDoDia: linhaDoDia(dia!, hoje) } : {}),
      abre: !mesmaVoz(antes) || mudouODia,
      fecha: !mesmaVoz(depois) || (diaDaSeguinte !== undefined && diaDaSeguinte !== (dia ?? diaAnterior)),
    };
  });
}

/** Quem está na conversa, para a linha do alto: "Você, Gui e Lucas Magno". Quem olha vem primeiro. */
export function quemEstaNaConversa(mensagens: readonly Pick<MensagemDoGrupo, 'por' | 'guardada'>[], eu: string, nome: (id: string) => string): string {
  const ids = [...new Set(mensagens.filter((m) => !m.guardada).map((m) => m.por))];
  const nomes = [...ids.filter((id) => id === eu).map(() => 'Você'), ...ids.filter((id) => id !== eu).map(nome)];
  return nomes.length < 2 ? nomes.join('') : `${nomes.slice(0, -1).join(', ')} e ${nomes.at(-1)}`;
}

/**
 * A onda de um áudio, desenhada: as barras saem do id, sempre as mesmas para o mesmo áudio. É aparência, e
 * não o som de verdade (a onda de verdade pede abrir o arquivo no navegador).
 */
export function barrasDaOnda(semente: number, quantas = 32): number[] {
  let x = (semente * 2654435761) >>> 0 || 1;
  return Array.from({ length: quantas }, (_, i) => {
    x = (x * 1664525 + 1013904223) >>> 0;
    const acaso = x / 4294967296;
    // Mais alta no meio, como uma fala
    const corpo = 0.35 + 0.65 * Math.sin(((i + 0.5) / quantas) * Math.PI);
    return Math.round((0.25 + 0.75 * acaso * corpo) * 100);
  });
}
