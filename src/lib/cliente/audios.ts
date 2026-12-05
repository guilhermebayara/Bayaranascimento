// Roda no navegador. O envio de um áudio do relato para /api/audios, pronto para ir quantas vezes precisar: o
// código do envio é o mesmo em toda tentativa, e a rota responde com o áudio que já gravou quando a fila manda
// de novo o que ficou sem resposta (MEM-62). A falha sai como Falha (estado.ts), em português.
import { enviarArquivo, type NomeDoEnvio } from './estado-envios';

export interface AudioEnviado {
  id: number;
  src: string;
  duracao?: number | null;
}

export const AUDIO: NomeDoEnvio = { um: 'áudio', artigo: 'o', plural: 'áudios' };

export function audioParaEnviar(arquivo: Blob, nome: string, memoria: string | null | undefined, duracao: number | null): (aoAndar?: (fracao: number) => void) => Promise<AudioEnviado> {
  const envio = crypto.randomUUID();
  return (aoAndar) => {
    const dados = new FormData();
    dados.append('audio', arquivo, nome);
    if (memoria) dados.append('memoria', memoria);
    if (duracao) dados.append('duracao', String(duracao));
    dados.append('envio', envio);
    return enviarArquivo<AudioEnviado>('/api/audios', dados, aoAndar);
  };
}
