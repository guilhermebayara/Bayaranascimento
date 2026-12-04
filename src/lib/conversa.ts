// O relato como conversa (escolha do Gui depois da sessão I, 18/11/2026; respostas às perguntas da
// construção no mesmo dia). Cada envio vira uma mensagem: um texto, um áudio ou uma foto, numa ordem só,
// e a memória mostra cada pessoa como uma voz. Esta parte não tem tela nem banco, para ser testada.
//
// O que o Gui decidiu:
// - Primeiro publicar: o relato nasce rascunho e entra na memória com "Publicar relato". Depois de
//   publicado, cada mensagem nova entra na hora (voltar e contar mais).
// - Mudar uma mensagem de texto é editar, com a versão anterior do relato no histórico.
// - Na memória, a conversa, com quem contou primeiro antes; cada um conta o seu.
// - A data de uma mensagem só aparece quando muda o dia ("Contou mais em 3 de dezembro de 2026").
// - Responder citando: no relato próprio, citar uma mensagem de outra pessoa da mesma memória. A citação
//   fica no relato de quem cita, e ninguém mexe no relato do outro.
import { enderecoDaFoto, fontesDaFoto, type Copias, type Medida } from './copias-das-fotos';
import { copiasDeExemplo } from './fotos-de-exemplo';

export type TipoDeMensagem = 'texto' | 'audio' | 'foto';

export interface Mensagem {
  /** o id no banco; vazio para a mensagem que ainda não foi gravada */
  id?: number;
  tipo: TipoDeMensagem;
  texto?: string;
  audioId?: number;
  fotoId?: number;
  /** a mensagem de outra pessoa que esta cita (só em mensagem de texto) */
  citaId?: number | null;
  /** quando foi enviada, "AAAA-MM-DD HH:MM:SS" em UTC, como o SQLite grava */
  enviadaEm?: string;
  /** quando o texto mudou depois de enviado ("Editada", MEM-36) */
  editadaEm?: string | null;
  /** quando saiu da conversa ("Esta mensagem foi apagada", MEM-36): o lugar fica, sem o texto, o áudio e a foto */
  apagadaEm?: string | null;
}

/** A mensagem apagada continua na fila, só como o lugar dela (MEM-36). */
export const apagada = (m: Pick<Mensagem, 'apagadaEm'>): boolean => Boolean(m.apagadaEm);

/**
 * A ordem das mensagens gravadas depois de uma gravação (MEM-36): as que ficam, na ordem da lista, e cada
 * apagada (a de antes e a que sai agora) logo depois da mensagem que vinha antes dela, para o lugar dela não
 * mudar. Devolve a fila com cada item da lista (`{ nova: i }`) e cada apagada (`{ apagada: id }`).
 */
export function ordemComAsApagadas(antes: readonly Pick<Mensagem, 'id' | 'apagadaEm'>[], ficam: readonly (number | undefined)[]): ({ nova: number } | { apagada: number })[] {
  const vivas = new Set(ficam.filter((id): id is number => id !== undefined));
  const depoisDe = new Map<number | undefined, number[]>();
  let ancora: number | undefined;
  for (const m of antes) {
    if (m.id === undefined) continue;
    // A que está na lista fica (a apagada só volta pela restauração de uma versão, com o mesmo id)
    if (vivas.has(m.id)) {
      ancora = m.id;
      continue;
    }
    depoisDe.set(ancora, [...(depoisDe.get(ancora) ?? []), m.id]);
  }
  const fila: ({ nova: number } | { apagada: number })[] = (depoisDe.get(undefined) ?? []).map((id) => ({ apagada: id }));
  ficam.forEach((id, i) => {
    fila.push({ nova: i });
    if (id !== undefined) for (const a of depoisDe.get(id) ?? []) fila.push({ apagada: a });
  });
  return fila;
}

/** Um relato tem no máximo esse tanto de mensagens: folga para uma conversa longa, sem pesar a página. */
export const MENSAGENS_POR_RELATO = 200;

/** Os parágrafos de um texto, como o relato de hoje separa: uma linha em branco entre eles. */
export const paragrafos = (texto: string): string[] =>
  texto
    // O formulário sem script manda as linhas com "\r\n"
    .replace(/\r\n?/g, '\n')
    .split(/\n[^\S\n]*\n\s*/)
    .map((p) => p.trim())
    .filter(Boolean);

/**
 * As mensagens de um relato gravado antes da conversa, sem ninguém mexer: os áudios, depois cada
 * parágrafo e, no fim, as fotos que vieram com ele. É a ordem de hoje na página (os áudios antes do
 * texto) e o que o leia-me do protótipo combinou para a passagem sem perda.
 */
export function mensagensDerivadas(texto: string, audios: readonly number[], fotos: readonly number[]): Mensagem[] {
  return [
    ...audios.map((audioId) => ({ tipo: 'audio' as const, audioId })),
    ...paragrafos(texto).map((t) => ({ tipo: 'texto' as const, texto: t })),
    ...fotos.map((fotoId) => ({ tipo: 'foto' as const, fotoId })),
  ];
}

/**
 * As mensagens que valem para um relato: as gravadas, sem as que apontam para um áudio ou uma foto que
 * saiu do relato, e com os áudios e as fotos dele que ainda não têm mensagem no fim (um áudio ligado por
 * outro caminho não some). Sem mensagem gravada, a leitura deriva a conversa, inclusive em cópias antigas.
 */
export function mensagensDoRelato(gravadas: readonly Mensagem[], texto: string, audios: readonly number[], fotos: readonly number[]): Mensagem[] {
  if (gravadas.length === 0) return mensagensDerivadas(texto, audios, fotos);
  const temAudio = new Set(audios);
  const temFoto = new Set(fotos);
  // A apagada fica, como o lugar dela (MEM-36), e não conta como a mensagem do áudio ou da foto que ela tinha
  const validas = gravadas.filter((m) => apagada(m) || (m.tipo === 'audio' ? temAudio.has(m.audioId!) : m.tipo === 'foto' ? temFoto.has(m.fotoId!) : Boolean(m.texto?.trim())));
  const comAudio = new Set(validas.filter((m) => m.tipo === 'audio' && !apagada(m)).map((m) => m.audioId));
  const comFoto = new Set(validas.filter((m) => m.tipo === 'foto' && !apagada(m)).map((m) => m.fotoId));
  return [
    ...validas,
    ...audios.filter((a) => !comAudio.has(a)).map((audioId) => ({ tipo: 'audio' as const, audioId })),
    ...fotos.filter((f) => !comFoto.has(f)).map((fotoId) => ({ tipo: 'foto' as const, fotoId })),
  ];
}

/**
 * O texto do relato, que o resto do site continua lendo (o trecho da abertura, as novidades, a imagem de
 * compartilhar, o histórico): as mensagens de texto, na ordem, com uma linha em branco entre elas.
 */
export const textoDasMensagens = (mensagens: readonly Mensagem[]): string =>
  mensagens
    .filter((m) => m.tipo === 'texto' && !apagada(m) && m.texto?.trim())
    .map((m) => m.texto!.trim())
    .join('\n\n');

const mesma = (a: Mensagem, b: Mensagem) =>
  a.tipo === b.tipo && (a.id !== undefined && b.id !== undefined ? a.id === b.id : true) && (a.texto ?? '').trim() === (b.texto ?? '').trim() && a.audioId === b.audioId && a.fotoId === b.fotoId && (a.citaId ?? null) === (b.citaId ?? null);

/**
 * Só acrescentou mensagens no fim, sem mudar, mover nem apagar nenhuma: é o "voltar e contar mais", que
 * não guarda versão no histórico. Editar, mover ou apagar guarda (o relato de antes vai para o histórico).
 */
export function soAcrescentou(antes: readonly Mensagem[], depois: readonly Mensagem[]): boolean {
  if (depois.length < antes.length) return false;
  return antes.every((m, i) => mesma(m, depois[i]));
}

const formatoDoDia = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' });

/** O dia de um momento do SQLite (UTC), no fuso de São Paulo: "2026-12-03". */
export function diaDe(momento: string): string {
  const data = new Date(`${momento.replace(' ', 'T')}${/Z|[+-]\d\d:?\d\d$/.test(momento) ? '' : 'Z'}`);
  if (Number.isNaN(data.getTime())) return momento.slice(0, 10);
  return formatoDoDia.format(data);
}

/**
 * Onde entra a linha "Contou mais em 3 de dezembro de 2026": antes da primeira mensagem de cada dia
 * depois do primeiro. Quem contou tudo de uma vez não vê data nenhuma. Devolve o índice e o dia.
 */
export function quebrasDeDia(mensagens: readonly Pick<Mensagem, 'enviadaEm'>[]): Map<number, string> {
  const quebras = new Map<number, string>();
  let anterior: string | undefined;
  mensagens.forEach((m, i) => {
    if (!m.enviadaEm) return;
    const dia = diaDe(m.enviadaEm);
    if (anterior !== undefined && dia !== anterior) quebras.set(i, dia);
    anterior = dia;
  });
  return quebras;
}

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
/** "Contou mais em 3 de dezembro de 2026" */
export function fraseDoDia(dia: string): string {
  const [ano, mes, d] = dia.split('-').map(Number);
  return `Contou mais em ${d} de ${MESES[mes - 1]} de ${ano}`;
}

/** O começo de um texto citado, numa linha: até umas vinte palavras, com reticências quando corta. */
export function trechoDaCitacao(texto: string, palavras = 20): string {
  const todas = texto.trim().split(/\s+/);
  return todas.length <= palavras ? todas.join(' ') : `${todas.slice(0, palavras).join(' ')}…`;
}

/** O que a citação mostra de uma mensagem que não é texto. */
export const resumoDaMensagem = (m: Pick<Mensagem, 'tipo' | 'texto'>): string => (m.tipo === 'texto' ? trechoDaCitacao(m.texto ?? '') : m.tipo === 'audio' ? 'Um áudio' : 'Uma foto');

/**
 * A mensagem como a tela recebe: com o endereço do áudio e da foto, a transcrição, a legenda e a citação
 * já resolvida (quem disse e o começo), só quando quem olha vê a mensagem citada.
 */
export interface MensagemNaTela {
  id?: number;
  tipo: TipoDeMensagem;
  texto?: string;
  audio?: { id: number; src: string; duracao: number | null; transcricao: string | null };
  /** src abre a foto inteira; mostrar é o que aparece na conversa (a cópia pequena, quando existe) */
  foto?: { id: number; src: string; mostrar?: string; legenda: string | null; galeria?: number; medida?: Medida };
  citaId?: number | null;
  citacao?: { quem: string; resumo: string } | null;
  /** a linha "Contou mais em ..." antes desta mensagem */
  contouMais?: string | null;
  /** o dia em que foi mandada, no fuso de São Paulo: a página da memória refaz as linhas "Contou mais em ..."
   * quando a mensagem nova entra na voz, sem recarregar (MEM-30) */
  dia?: string;
  /** "Editada" ao lado da hora (MEM-36) */
  editada?: boolean;
  /** só o lugar: sem texto, sem o endereço do áudio e sem a foto (MEM-36, ponto 5 da lista fechada) */
  apagada?: boolean;
}

/**
 * Monta as mensagens para a tela. `citada` resolve uma mensagem citada para quem olha (quem disse e o
 * começo), ou nada quando ela não existe mais ou quem olha não a vê: aí a citação some.
 */
export function mensagensNaTela(
  mensagens: readonly Mensagem[],
  audios: ReadonlyMap<number, { chave: string; duracao: number | null; transcricao: string | null }>,
  fotos: ReadonlyMap<number, { chave: string; legenda: string | null; galeria?: number; copias?: Copias | null }>,
  citada: (id: number) => { quem: string; resumo: string } | undefined,
): MensagemNaTela[] {
  const quebras = quebrasDeDia(mensagens);
  return mensagens.flatMap((m, i): MensagemNaTela[] => {
    const base = { ...(m.id ? { id: m.id } : {}), tipo: m.tipo, contouMais: quebras.has(i) ? fraseDoDia(quebras.get(i)!) : null, ...(m.enviadaEm ? { dia: diaDe(m.enviadaEm) } : {}) };
    // A apagada chega só como o lugar dela: nada do que dizia, nem o endereço do áudio ou da foto
    if (apagada(m)) return [{ ...base, apagada: true }];
    const editada = m.tipo === 'texto' && Boolean(m.editadaEm) ? { editada: true } : {};
    // Qualquer mensagem responde a qualquer mensagem (MEM-36); para quem não vê a citada, a citação some inteira
    const citacao = m.citaId ? (citada(m.citaId) ?? null) : null;
    const cita = { citaId: citacao ? m.citaId : null, citacao };
    if (m.tipo === 'audio') {
      const a = audios.get(m.audioId!);
      return a ? [{ ...base, ...cita, audio: { id: m.audioId!, src: `/audios/${a.chave}`, duracao: a.duracao, transcricao: a.transcricao } }] : [];
    }
    if (m.tipo === 'foto') {
      const f = fotos.get(m.fotoId!);
      if (!f) return [];
      const mostrar = fontesDaFoto(f, 'pequena').src;
      const src = enderecoDaFoto(f.chave);
      // A medida da cópia pequena: a página reserva o lugar da foto, e nada salta quando a imagem chega (MEM-36)
      const medida = (f.copias ?? copiasDeExemplo(f.chave))?.pequena;
      return [{ ...base, ...cita, foto: { id: m.fotoId!, src, ...(mostrar !== src ? { mostrar } : {}), legenda: f.legenda, ...(f.galeria !== undefined ? { galeria: f.galeria } : {}), ...(medida ? { medida } : {}) } }];
    }
    return [{ ...base, ...editada, ...cita, texto: m.texto ?? '' }];
  });
}
