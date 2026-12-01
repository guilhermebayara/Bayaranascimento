// A fila de gravação da nova memória (MEM-24; revisões MEM-25 e MEM-26, 1º/12/2026). Uma gravação por vez,
// em três vagas:
// - a incerta: a intenção que foi mandada e ficou sem resposta (sem rede). Ela vai de novo, igual (o mesmo
//   corpo, o mesmo código), antes de qualquer outra, e não sai da fila até ter resposta: se ela gravou, a rota
//   responde como da primeira vez; se não, grava agora;
// - a do público: a escolha de "Quem pode ver" e das famílias num rascunho, que grava num pedido próprio (Gui,
//   1º/12). Precisa da memória já criada;
// - a da etapa: a etapa nova, que toma o lugar da etapa que ainda não saiu.
// A intenção sai da vaga dela quando é mandada, para a etapa que chega nesse meio tempo não tomar o lugar da que
// está em trânsito (a falha da revisão MEM-26, item 2: a etapa B substituía A, e a falha de A a perdia).

export type Vaga = 'incerta' | 'publico' | 'etapa';
export type TipoDaFalha = 'recusa' | 'sem-rede' | 'servidor';

export interface Envio<R> {
  ok: boolean;
  resultado?: R;
  falha?: TipoDaFalha;
}

export interface OpcoesDaFila<I, R> {
  /** Antes de mandar pela primeira vez, a intenção ganha o que vale agora (o id da memória, a versão). A
   * incerta vai de novo como foi, sem passar por aqui. */
  preparar(intencao: I, vaga: Exclude<Vaga, 'incerta'>): void;
  /** O público só sai com a memória criada */
  podeMandarOPublico(): boolean;
  mandar(intencao: I): Promise<Envio<R>>;
  aoGravar(intencao: I, resultado: R): void;
  /** A falha, já com a vaga em que a intenção ficou (nenhuma, na recusa) */
  aoFalhar(intencao: I, falha: TipoDaFalha): void;
  /** A fila ficou vazia depois de gravar */
  aoEsvaziar(): void;
}

export class FilaDeGravacao<I, R> {
  incerta: I | undefined;
  publico: I | undefined;
  etapa: I | undefined;
  private rodando = false;

  constructor(private readonly opcoes: OpcoesDaFila<I, R>) {}

  get ocupada(): boolean {
    return this.rodando;
  }

  get vazia(): boolean {
    return !this.incerta && !this.publico && !this.etapa;
  }

  /** A etapa nova: toma o lugar da etapa que ainda não saiu (nunca da que está em trânsito nem da incerta). */
  pedirEtapa(intencao: I): Promise<void> {
    this.etapa = intencao;
    return this.rodar();
  }

  /** A escolha nova do público: toma o lugar da escolha que ainda não saiu. */
  pedirPublico(intencao: I): Promise<void> {
    this.publico = intencao;
    return this.rodar();
  }

  /** Publicar leva tudo o que está na tela: a etapa que não saiu não vai mais. A incerta e o público, sim. */
  esquecerEtapa(): void {
    this.etapa = undefined;
  }

  private proxima(): [I, Vaga] | undefined {
    if (this.incerta) return [this.incerta, 'incerta'];
    if (this.publico && this.opcoes.podeMandarOPublico()) return [this.publico, 'publico'];
    if (this.etapa) return [this.etapa, 'etapa'];
    return undefined;
  }

  async rodar(): Promise<void> {
    if (this.rodando) return;
    this.rodando = true;
    try {
      for (let vez = this.proxima(); vez; vez = this.proxima()) {
        const [intencao, vaga] = vez;
        // Sai da vaga ao ser mandada: a etapa que chegar agora não a substitui
        this[vaga] = undefined;
        if (vaga !== 'incerta') this.opcoes.preparar(intencao, vaga);
        const enviado = await this.opcoes.mandar(intencao);
        if (enviado.ok) {
          this.opcoes.aoGravar(intencao, enviado.resultado as R);
          if (this.vazia) this.opcoes.aoEsvaziar();
          continue;
        }
        const falha = enviado.falha ?? 'servidor';
        // Sem resposta, não se sabe se gravou: vai de novo, igual, antes de tudo. A falha do site volta para a
        // vaga dela, se nenhuma mais nova chegou. A recusa não se repete sozinha
        if (falha === 'sem-rede') this.incerta = intencao;
        else if (falha === 'servidor') {
          if (vaga === 'incerta') this.incerta = intencao;
          else this[vaga] ??= intencao;
        }
        this.opcoes.aoFalhar(intencao, falha);
        return;
      }
    } finally {
      this.rodando = false;
    }
  }
}
