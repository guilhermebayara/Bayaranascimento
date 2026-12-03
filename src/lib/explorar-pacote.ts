// O pacote do Explorar (sessão D2, 03/12/2026; docs/regras/explorar.md, "A lista leve"): o que a página do
// Explorar manda ao celular para ele filtrar, ordenar, trocar a forma de ver, trocar a família e sortear sem
// pedir a página de novo. Quem o monta é src/lib/servidor/lista-leve.ts, só com o que a pessoa vê; aqui ficam
// o formato e o que o celular e o servidor calculam igual a partir dele.
import type { Motivo } from './busca';
import type { DataSolta } from './capitulos';
import type { Contexto } from './explorar';
import type { MemoriaParaOLeitor } from './servidor/quem-ve';

export interface PacoteDoExplorar {
  /** quem olha: "você já contou" e "falta o seu relato" valem para essa pessoa */
  eu: string;
  /** as memórias que a pessoa vê, publicadas e os rascunhos dela, cada uma por paraOLeitor, na ordem da linha */
  memorias: MemoriaParaOLeitor[];
  /** as pessoas que ela vê: os nomes de quem estava e as opções de "Quem estava junto" */
  pessoas: { id: string; nome: string; apelido: string | null; parentesco?: string }[];
  /** todas as famílias (o filtro de família vale para qualquer uma, decisão do Gui de 16/11/2026) */
  nucleos: { id: string; nome: string; sobrenomes: string[] }[];
  /** os capítulos que ela pode ver, sem de quem é cada um: de que capítulos cada memória é vem na memória */
  capitulos: { id: string; titulo: string; modo: 'reunido' | 'epoca'; inicio: DataSolta | null; fim: DataSolta | null; dentroDe: string | null; deTodos: boolean }[];
  /** os temas que ela vê */
  temas: { id: string; nome: string }[];
}

/** O que a busca achou, quando o endereço tem uma: para a palavra, os ids e o porquê de cada um. */
export interface BuscaDoPacote {
  q: string;
  achados: { id: string; motivos: Motivo[] }[];
}

/**
 * O contexto dos filtros (src/lib/explorar.ts, `passa`) a partir do pacote: de que capítulos cada memória é
 * (com os de dentro), quais têm áudio e em quais quem olha já contou. É o que contextoDoExplorar
 * (src/lib/servidor/explorar.ts) calcula no banco, já calculado em paraOLeitor.
 */
export function contextoDoPacote(pacote: PacoteDoExplorar, busca?: BuscaDoPacote): Contexto {
  const capitulos = new Map(pacote.memorias.map((m) => [m.id, new Set(m.capitulosDoFiltro)]));
  return {
    eu: pacote.eu,
    doCapitulo: (memoria, capitulo) => Boolean(capitulos.get(memoria)?.has(capitulo)),
    comAudio: new Set(pacote.memorias.filter((m) => m.comAudio).map((m) => m.id)),
    contaram: new Map(pacote.memorias.filter((m) => m.contei).map((m) => [m.id, new Set([pacote.eu])])),
    busca: busca && new Set(busca.achados.map((a) => a.id)),
  };
}
