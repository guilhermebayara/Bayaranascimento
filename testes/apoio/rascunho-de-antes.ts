// O rascunho de relato de antes do envio direto (MEM-36). Numa memória publicada, relato nenhum nasce mais
// rascunho pela rota: a primeira mensagem já entra na memória. Os rascunhos que já existiam continuam (a
// lixeira, a espera da ampliação, "Enviar agora" e "Descartar"), e os testes que conferem esses caminhos os
// plantam direto no banco, como estavam antes da construção.
import { paragrafos } from '../../src/lib/conversa';
import type { DatabaseSync } from './d1';

export function plantarRascunhoDeAntes(sqlite: DatabaseSync, r: { memoria: string; por: string; registradoPor: string; texto: string }): number {
  const feito = sqlite
    .prepare(`INSERT INTO relatos (memoria_id, por, registrado_por, texto, situacao) VALUES (?, ?, ?, ?, 'rascunho')`)
    .run(r.memoria, r.por, r.registradoPor, r.texto) as { lastInsertRowid: number | bigint };
  const id = Number(feito.lastInsertRowid);
  paragrafos(r.texto).forEach((t, ordem) => sqlite.prepare(`INSERT INTO relato_mensagens (relato_id, ordem, tipo, texto) VALUES (?, ?, 'texto', ?)`).run(id, ordem, t));
  return id;
}
