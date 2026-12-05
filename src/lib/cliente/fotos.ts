// Roda no navegador. Reduz a foto antes de enviar: fotos de celular chegam
// com vários megabytes, e o site não precisa de mais que isso para exibir bem.
// Os originais continuam onde estavam (iCloud, celular).
//
// No envio, o navegador também faz as duas cópias menores (sessão D1b, src/lib/copias-das-fotos.ts): a
// pequena e a média, em WebP onde o navegador sabe gerar e em JPEG onde não sabe (o Safari do iPhone).
// Elas sobem junto com a foto. Se algo der errado com as cópias, a foto sobe sozinha e a tela usa a original.
import { QUALIDADE_DA_COPIA, TAMANHOS, medidaDaCopia, type FormatoDaCopia, type Tamanho } from '../copias-das-fotos';
import { linhaDe, type Linha } from './estado';
import { criarFila, enviarArquivo, type Fila, type NomeDoEnvio } from './estado-envios';

const LADO_MAXIMO = 2400;
const QUALIDADE = 0.85;

type Fonte = ImageBitmap | HTMLCanvasElement;

/** Desenha a fonte numa tela nova de largura × altura, com a redução de melhor qualidade do navegador. */
function desenhar(fonte: Fonte, largura: number, altura: number): HTMLCanvasElement {
  const tela = document.createElement('canvas');
  tela.width = largura;
  tela.height = altura;
  const contexto = tela.getContext('2d')!;
  contexto.imageSmoothingQuality = 'high';
  contexto.drawImage(fonte, 0, 0, largura, altura);
  return tela;
}

const paraBlob = (tela: HTMLCanvasElement, tipo: string, qualidade: number) => new Promise<Blob | null>((resolver) => tela.toBlob(resolver, tipo, qualidade));

/**
 * As duas cópias, a partir da foto já reduzida. WebP quando o navegador gera WebP de verdade (o Safari
 * devolve PNG quando não sabe: aí vai JPEG). A pequena sai da média, que fica mais nítida que reduzir de
 * uma vez só.
 */
export async function fazerCopias(fonte: Fonte): Promise<{ formato: FormatoDaCopia; pequena: Blob; media: Blob } | null> {
  try {
    const telas = {} as Record<Tamanho, HTMLCanvasElement>;
    let anterior: Fonte = fonte;
    for (const tamanho of [...TAMANHOS].reverse()) {
      const [largura, altura] = medidaDaCopia(fonte.width, fonte.height, tamanho);
      telas[tamanho] = desenhar(anterior, largura, altura);
      anterior = telas[tamanho];
    }
    let formato: FormatoDaCopia = 'webp';
    let media = await paraBlob(telas.media, 'image/webp', QUALIDADE_DA_COPIA.webp);
    if (media?.type !== 'image/webp') {
      formato = 'jpg';
      media = await paraBlob(telas.media, 'image/jpeg', QUALIDADE_DA_COPIA.jpg);
    }
    const pequena = await paraBlob(telas.pequena, formato === 'webp' ? 'image/webp' : 'image/jpeg', QUALIDADE_DA_COPIA[formato]);
    return media && pequena ? { formato, pequena, media } : null;
  } catch {
    return null;
  }
}

/** A foto reduzida para guardar e, quando deu, as duas cópias. */
export async function prepararFotoComCopias(arquivo: Blob): Promise<{ foto: Blob; copias: Awaited<ReturnType<typeof fazerCopias>> }> {
  try {
    // "from-image" respeita a rotação gravada pela câmera
    const imagem = await createImageBitmap(arquivo, { imageOrientation: 'from-image' });
    const escala = Math.min(1, LADO_MAXIMO / Math.max(imagem.width, imagem.height));
    const tela = desenhar(imagem, Math.round(imagem.width * escala), Math.round(imagem.height * escala));
    imagem.close();
    const reduzida = await paraBlob(tela, 'image/jpeg', QUALIDADE);
    if (reduzida) return { foto: reduzida, copias: await fazerCopias(tela) };
  } catch {
    // Navegador não conseguiu abrir a imagem: tenta enviar como está
  }
  return { foto: arquivo, copias: null };
}

export interface FotoEnviada {
  id: number;
  src: string;
  /** a foto reduzida, para a tela mostrar sem baixar de novo */
  pronta: Blob;
}

/**
 * O envio de uma foto, pronto para ir quantas vezes precisar: a redução e as cópias são feitas uma vez, e o
 * código do envio é o mesmo em toda tentativa. Quando a resposta da primeira se perde e a fila manda de novo, a
 * rota acha a foto que já gravou e responde com ela (MEM-62). A falha sai como Falha (estado.ts), em português.
 */
export function fotoParaEnviar(arquivo: File): (aoAndar?: (fracao: number) => void) => Promise<FotoEnviada> {
  const envio = crypto.randomUUID();
  let preparada: ReturnType<typeof prepararFotoComCopias> | null = null;
  return async (aoAndar) => {
    preparada ??= prepararFotoComCopias(arquivo);
    const { foto, copias } = await preparada;
    const corpo = new FormData();
    corpo.set('foto', foto, 'foto');
    if (copias) {
      corpo.set('pequena', copias.pequena, `pequena.${copias.formato}`);
      corpo.set('media', copias.media, `media.${copias.formato}`);
    }
    corpo.set('envio', envio);
    const dados = await enviarArquivo<{ id: number; src: string }>('/api/fotos', corpo, aoAndar);
    return { id: dados.id, src: dados.src, pronta: foto };
  };
}

/**
 * Reduz a foto, faz as cópias e manda tudo para /api/fotos, uma vez. Para quem envia fora da fila ("Editar
 * memória"); a nova memória, "Acrescentar fotos" e a foto do relato usam a fila (porNaFila).
 */
export function enviarFoto(arquivo: File, aoAndar?: (fracao: number) => void): Promise<FotoEnviada> {
  return fotoParaEnviar(arquivo)(aoAndar);
}

export const FOTO: NomeDoEnvio = { um: 'foto', artigo: 'a', plural: 'fotos' };

/** A fila das fotos de uma tela: uma por vez, com o resumo na linha dada ("Enviando a foto 3 de 10"). */
export function filaDeFotos(resumo: HTMLElement | null, aoMudar: () => void = () => {}): Fila {
  return criarFila(resumo ? linhaDe(resumo) : null, FOTO, aoMudar);
}

/**
 * Põe a foto escolhida na fila, com a linha dela no alto dos campos do item (.foto-em-fila__campos). O item
 * guarda em data-estado o que a tela confere antes de salvar: "enviando" enquanto vai ou espera (a rede, a vez),
 * "erro" quando falhou e espera a pessoa, "pronta" quando subiu.
 */
export function porNaFila(fila: Fila, item: HTMLElement, arquivo: File, aoFicarPronta: (foto: FotoEnviada) => void): void {
  const subir = fotoParaEnviar(arquivo);
  const lugar = item.querySelector<HTMLElement>('.foto-em-fila__campos') ?? item;
  const el = Object.assign(document.createElement('p'), { hidden: true });
  el.dataset.linhaDeEstado = 'foto';
  lugar.prepend(el);
  const base = linhaDe(el);
  item.dataset.estado = 'enviando';
  const linha: Linha = {
    el,
    get estado() {
      return base.estado;
    },
    mostrar(estado, texto, opcoes) {
      base.mostrar(estado, texto, opcoes);
      if (item.dataset.estado !== 'pronta') item.dataset.estado = estado === 'falhou' || estado === 'recusado' ? 'erro' : 'enviando';
    },
    limpar: () => base.limpar(),
  };
  fila.por({
    linha,
    async enviar(aoAndar) {
      // O item tirado da lista antes da vez dele não sobe
      if (!item.isConnected) return;
      const foto = await subir(aoAndar);
      item.dataset.estado = 'pronta';
      aoFicarPronta(foto);
    },
  });
}

/** Uma foto na lista do formulário: o id dela no banco, a legenda e o endereço para mostrar. */
export interface FotoNoFormulario {
  id: number;
  src: string;
  legenda: string | null;
}

/**
 * O passo "Fotos" de um formulário que não é o da memória (hoje, o do relato: "Fotos pelo relato", em
 * docs/regras/relatos.md). Escolher, ver cada foto, escrever a legenda e remover antes de salvar. Cada foto é
 * reduzida no aparelho, com as cópias, e sobe na hora por /api/fotos, solta; quem prende à memória é quem salva.
 */
export function ligarFotos(caixa: HTMLElement, aoMudar: () => void = () => {}) {
  const lista = caixa.querySelector<HTMLUListElement>('[data-fotos]')!;
  const entrada = caixa.querySelector<HTMLInputElement>('[data-escolher-fotos]')!;
  const situacao = caixa.querySelector<HTMLElement>('[data-situacao-fotos]');
  const fila = filaDeFotos(situacao, aoMudar);

  const item = (legenda: string | null) => {
    const li = document.createElement('li');
    // A mesma peça das fotos de "Editar memória" (MEM-50, parte 2), com o mesmo verbo: "Tirar foto"
    li.className = 'foto-enviada foto-em-fila';
    li.innerHTML = `
      <div class="foto-em-fila__foto"><div class="foto__papel"><div class="foto__reserva"></div></div></div>
      <div class="foto-em-fila__campos">
        <label class="campo"><span>Legenda</span><input type="text" data-legenda maxlength="200" /></label>
      </div>
      <div class="foto-em-fila__acoes"><button type="button" class="acao acao--quieta" data-remover>Tirar foto</button></div>`;
    li.querySelector<HTMLInputElement>('[data-legenda]')!.value = legenda ?? '';
    return li;
  };
  const mostrar = (li: HTMLElement, src: string) => {
    const imagem = new Image();
    imagem.alt = '';
    imagem.src = src;
    li.querySelector('.foto__reserva')?.replaceWith(imagem);
  };

  lista.addEventListener('click', (evento) => {
    const alvo = (evento.target as HTMLElement).closest('[data-remover]');
    if (!alvo) return;
    alvo.closest('.foto-enviada')?.remove();
    if (situacao) linhaDe(situacao).mostrar('feito', 'Foto tirada. Ela sai da memória quando você salvar.');
    aoMudar();
  });

  entrada.addEventListener('change', () => {
    const arquivos = [...(entrada.files ?? [])];
    entrada.value = '';
    for (const arquivo of arquivos) {
      const li = item(null);
      lista.append(li);
      porNaFila(fila, li, arquivo, ({ id, pronta }) => {
        li.dataset.fotoId = String(id);
        mostrar(li, URL.createObjectURL(pronta));
      });
    }
    aoMudar();
  });

  return {
    /** Põe na lista as fotos que já vieram com o relato. */
    carregar(fotos: FotoNoFormulario[]) {
      lista.replaceChildren(
        ...fotos.map((f) => {
          const li = item(f.legenda);
          li.dataset.fotoId = String(f.id);
          li.dataset.estado = 'pronta';
          mostrar(li, f.src);
          return li;
        }),
      );
      if (situacao) linhaDe(situacao).limpar();
    },
    /** As fotos prontas, na ordem, com a legenda: o que vai para /api/relatos. */
    lista() {
      return [...lista.querySelectorAll<HTMLElement>('.foto-enviada[data-estado="pronta"]')].map((li) => ({
        id: Number(li.dataset.fotoId),
        legenda: li.querySelector<HTMLInputElement>('[data-legenda]')!.value.trim() || undefined,
      }));
    },
    /** Alguma foto ainda subindo ou esperando a vez (ou a rede). */
    ocupado() {
      return Boolean(lista.querySelector('.foto-enviada[data-estado="enviando"]'));
    },
    /** "Enviando a foto 3 de 10.", para o recado de quem quer salvar antes de terminar */
    resumo: () => fila.resumo(),
    /** Para guardar no rascunho: as fotos com o endereço que a tela já mostra. */
    atuais(): FotoNoFormulario[] {
      return [...lista.querySelectorAll<HTMLElement>('.foto-enviada[data-estado="pronta"]')].map((li) => ({
        id: Number(li.dataset.fotoId),
        src: li.querySelector('img')?.getAttribute('src') ?? '',
        legenda: li.querySelector<HTMLInputElement>('[data-legenda]')!.value.trim() || null,
      }));
    },
  };
}
