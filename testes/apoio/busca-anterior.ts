// A pontuação e os motivos no código anterior à redução de trabalho da MEM-59.
import { normalizar, palavras, PESOS, termos, trechoEmVolta, type Achado, type Campo, type DocumentoDaBusca, type Motivo } from '../../src/lib/busca';

const FORMAS_DO_PARENTESCO: Record<string, string[]> = {
  avo: ['vo', 'vovo'], bisavo: ['bisa', 'biso'], mae: ['mamae'], pai: ['papai'], tia: ['titia'], tio: ['titio'],
};

function acha(termo: string, palavra: string): boolean {
  if (termo.length <= 2 || /^\d+$/.test(termo)) return palavra === termo;
  return palavra.startsWith(termo) || singular(palavra).startsWith(singular(termo));
}

/**
 * O singular simples, para "natal" achar o capítulo "Natais" e "casamentos" achar "Casamento". Só as
 * terminações mais comuns do português; o que não reconhece fica como está.
 */
function singular(palavra: string): string {
  if (palavra.length <= 3) return palavra;
  const trocas: [RegExp, string][] = [
    [/ais$/, 'al'],
    [/eis$/, 'el'],
    [/ois$/, 'ol'],
    [/uis$/, 'ul'],
    [/(oes|aes)$/, 'ao'],
    [/ns$/, 'm'],
    [/([rsz])es$/, '$1'],
    [/s$/, ''],
  ];
  for (const [de, para] of trocas) if (de.test(palavra)) return palavra.replace(de, para);
  return palavra;
}

/** A primeira palavra do texto que o termo acha, com a posição; ou nada. */
function achaNoTexto(termo: string, texto: string): { inicio: number; fim: number } | undefined {
  const normal = normalizar(texto);
  for (const p of palavras(normal)) if (acha(termo, p.palavra)) return { inicio: p.inicio, fim: p.inicio + p.palavra.length };
  return undefined;
}

const achaEmAlgum = (termo: string, textos: (string | null | undefined)[]) => textos.some((t) => t && achaNoTexto(termo, t));

/** As palavras de um parentesco ("sua avó") com as outras formas dele ("vó", "vovó"). */
function palavrasDoParentesco(parentesco: string): string[] {
  const base = palavras(normalizar(parentesco)).map((p) => p.palavra);
  return [...base, ...base.flatMap((p) => FORMAS_DO_PARENTESCO[p] ?? [])];
}

function acharNaMemoria(doc: DocumentoDaBusca, procurados: string[]): Achado | undefined {
  if (procurados.length === 0) return undefined;
  let pontos = 0;
  const motivos = new Map<string, Motivo>();
  for (const termo of procurados) {
    let melhor: { campo: Campo; motivo?: Motivo } | undefined;
    const tentar = (campo: Campo, ok: boolean, motivo?: () => Motivo) => {
      if (ok && (!melhor || PESOS[campo] > PESOS[melhor.campo])) melhor = { campo, motivo: motivo?.() };
    };
    tentar('titulo', achaEmAlgum(termo, [doc.titulo]));
    for (const p of doc.pessoas) {
      const pelaPessoa = achaEmAlgum(termo, [p.nome, ...p.outrosNomes]) || (p.parentesco !== undefined && palavrasDoParentesco(p.parentesco).some((w) => acha(termo, w)));
      tentar('pessoa', pelaPessoa, () => ({ campo: 'pessoa', nome: p.nome, parentesco: p.parentesco }));
    }
    tentar('lugar', achaEmAlgum(termo, [doc.lugar]), () => ({ campo: 'lugar', texto: doc.lugar! }));
    for (const c of doc.capitulos) tentar('capitulo', achaEmAlgum(termo, [c]), () => ({ campo: 'capitulo', texto: c }));
    for (const t of doc.temas) tentar('tema', achaEmAlgum(termo, [t]), () => ({ campo: 'tema', texto: t }));
    tentar('tipo', achaEmAlgum(termo, [doc.tipo]), () => ({ campo: 'tipo', texto: doc.tipo! }));
    tentar('ano', /^\d{4}$/.test(termo) && String(doc.ano) === termo);
    if (!melhor || PESOS[melhor.campo] < PESOS.legenda) {
      // Só vale ler os textos quando nada de mais peso achou a palavra; a legenda pesa mais que o relato
      for (const t of [...doc.textos].sort((a, b) => PESOS[b.campo] - PESOS[a.campo])) {
        const onde = achaNoTexto(termo, t.texto);
        if (onde) {
          tentar(t.campo, true, () => ({ campo: t.campo, por: t.por, trecho: trechoEmVolta(t.texto, onde.inicio, onde.fim) }));
          break;
        }
      }
    }
    if (!melhor) return undefined;
    pontos += PESOS[melhor.campo];
    // Um motivo por campo e por pessoa: "com Vó Vivica" não se repete para "vó" e "vivica"
    if (melhor.motivo) {
      const chave = melhor.motivo.campo === 'pessoa' ? `pessoa:${melhor.motivo.nome}` : melhor.motivo.campo === 'relato' || melhor.motivo.campo === 'audio' || melhor.motivo.campo === 'legenda' ? 'texto' : melhor.motivo.campo;
      if (!motivos.has(chave)) motivos.set(chave, melhor.motivo);
    }
  }
  const ordem: Motivo['campo'][] = ['pessoa', 'lugar', 'capitulo', 'tema', 'tipo', 'legenda', 'relato', 'audio'];
  return { id: doc.id, pontos, motivos: [...motivos.values()].sort((a, b) => ordem.indexOf(a.campo) - ordem.indexOf(b.campo)) };
}

/** Todas as memórias que respondem à busca, das que mais respondem para as que menos. */
export function buscarAntes(docs: DocumentoDaBusca[], busca: string): Achado[] {
  const procurados = termos(busca);
  if (procurados.length === 0) return [];
  return docs
    .map((d) => acharNaMemoria(d, procurados))
    .filter((a): a is Achado => Boolean(a))
    .sort((a, b) => b.pontos - a.pontos);
}
