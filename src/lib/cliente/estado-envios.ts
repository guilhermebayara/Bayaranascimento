// Os recados de estado dos envios e das telas de formulário (MEM-62; regra em docs/regras/site.md, "Os recados
// de estado"). Mora à parte do módulo dos recados (estado.ts), que vai no script de toda página: só as telas que
// enviam arquivo ou têm a linha fixa baixam isto.
// - o envio de um arquivo que conta quanto subiu (enviarArquivo);
// - a linha parada num lugar da tela (linhaFixa, MEM-22 e MEM-24) e a dela na barra de ações (linhaDaBarra);
// - a fila dos envios de fotos e áudios (criarFila): um por vez, "Enviando a foto 3 de 10".
import { ESPERA_CURTA_MS, FEITO_MS, FRASES, Falha, aparelhoSemRede, dizer, falaPorPadrao, estaSemRede, paraFalha, quandoVoltar, redeVoltou, semRede, type Estado, type Linha, type OpcoesDaLinha, type Repouso } from './estado';

/**
 * Envia um arquivo e conta quanto já subiu (o fetch não conta: por isso o XMLHttpRequest). aoAndar recebe de 0
 * a 1. Devolve o JSON da rota; a falha sai como Falha. A conexão que cai no meio é "caiu no meio do envio".
 */
export function enviarArquivo<T>(endereco: string, corpo: FormData, aoAndar: (fracao: number) => void = () => {}): Promise<T> {
  return new Promise((resolver, rejeitar) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', endereco);
    xhr.setRequestHeader('Accept', 'application/json');
    xhr.upload.addEventListener('progress', (e) => {
      if (e.lengthComputable && e.total) aoAndar(Math.min(1, e.loaded / e.total));
    });
    xhr.addEventListener('error', () => rejeitar(new Falha('sem-rede', aparelhoSemRede() ? FRASES.semRede : FRASES.caiuNoMeio)));
    xhr.addEventListener('timeout', () => rejeitar(new Falha('sem-rede', FRASES.caiuNoMeio)));
    xhr.addEventListener('load', () => {
      let dados: { erro?: unknown } | null = null;
      try {
        dados = JSON.parse(xhr.responseText);
      } catch {
        dados = null;
      }
      if (xhr.status >= 200 && xhr.status < 300 && dados) return resolver(dados as T);
      if (xhr.status >= 500 || !dados) return rejeitar(new Falha('servidor', FRASES.servidor));
      rejeitar(new Falha('recusa', typeof dados.erro === 'string' && dados.erro ? dados.erro : FRASES.recusa));
    });
    xhr.send(corpo);
  });
}

// --- A linha parada num lugar da tela (a linha de estado dos formulários, MEM-22 e MEM-24) -------------

/**
 * A linha de estado parada num lugar da tela. Ela tem um repouso, que é o que vale quando nada está
 * acontecendo ("Rascunho · só você vê · guardado agora"), e mostra por cima dele o que está andando ou o
 * que deu errado. "Deu certo" fica uns segundos e volta ao repouso; a falha fica até a pessoa tentar de
 * novo ou a gravação seguinte dar certo.
 */
export interface LinhaFixa {
  readonly el: HTMLElement;
  readonly estado: Estado;
  /** O estado de repouso: o que a linha diz quando nada está acontecendo. Também o mostra. */
  repouso(estado: Repouso, texto: string, opcoes?: { dizer?: boolean }): void;
  /** O que está acontecendo agora, por cima do repouso. */
  mostrar(estado: Estado, texto: string, opcoes?: OpcoesDaLinha): void;
  /** Volta ao repouso. */
  voltar(): void;
  /** Começa uma gravação: nada muda antes de 400 ms; depois, "Guardando…". Devolve como desistir. */
  guardando(texto?: string): () => void;
  /** A ação de decisão que mora na linha ("Publicar relato", "Ver na memória"); null tira. */
  acao(el: HTMLElement | null): void;
}

const LINHAS = new WeakMap<HTMLElement, LinhaFixa>();

/**
 * Escreve a frase na linha. O repouso é escrito como carimbo, em partes separadas pelo ponto do meio
 * ("Rascunho · só você vê · guardado agora"): cada parte não se quebra, e a linha só muda de linha num ponto.
 */
function escrever(el: HTMLElement, frase: string): void {
  const partes = frase.split(' · ');
  if (partes.length < 2) return void (el.textContent = frase);
  el.replaceChildren(
    ...partes.flatMap((parte, i) => {
      const trecho = Object.assign(document.createElement('span'), { className: 'estado__parte', textContent: i < partes.length - 1 ? `${parte} ·` : parte });
      return i < partes.length - 1 ? [trecho, ' '] : [trecho];
    }),
  );
}

/** Faz de um elemento com a marcação de LinhaDeEstado.astro a linha fixa de uma tela. Uma por elemento. */
export function linhaFixa(el: HTMLElement): LinhaFixa {
  const pronta = LINHAS.get(el);
  if (pronta) return pronta;
  const texto = el.querySelector<HTMLElement>('[data-estado-texto]')!;
  const tentar = el.querySelector<HTMLButtonElement>('[data-estado-tentar]')!;
  const lugarDaAcao = el.querySelector<HTMLElement>('[data-estado-acao]')!;
  let descanso: { estado: Repouso; texto: string } = { estado: (el.dataset.estado as Repouso) ?? 'pendente', texto: texto.textContent ?? '' };
  let aoTentar: (() => void) | undefined;
  let relogio = 0;
  tentar.addEventListener('click', () => aoTentar?.());

  const por = (estado: Estado, frase: string, opcoes: OpcoesDaLinha = {}) => {
    clearTimeout(relogio);
    el.hidden = false;
    el.dataset.estado = estado;
    el.style.setProperty('--andou', `${Math.round((opcoes.andou ?? 0) * 100)}%`);
    escrever(texto, frase);
    aoTentar = opcoes.tentar;
    // "Tentar de novo" some quando dá certo: o foco que estava nele fica na linha, e não se perde no corpo
    // da página (quem usa teclado ou leitor de tela ouve em que pé ficou)
    const focoNoTentar = document.activeElement === tentar;
    tentar.hidden = !opcoes.tentar;
    if (focoNoTentar && tentar.hidden) {
      el.tabIndex = -1;
      el.focus({ preventScroll: true });
    }
  };

  const linha: LinhaFixa = {
    el,
    get estado() {
      return (el.dataset.estado as Estado) ?? 'pendente';
    },
    repouso(estado, frase, opcoes = {}) {
      descanso = { estado, texto: frase };
      por(estado, frase);
      if (opcoes.dizer) dizer(frase);
    },
    mostrar(estado, frase, opcoes = {}) {
      por(estado, frase, opcoes);
      if ((opcoes.dizer ?? falaPorPadrao(estado)) && frase) dizer(frase);
      if (estado === 'feito') relogio = window.setTimeout(() => linha.voltar(), FEITO_MS);
    },
    voltar() {
      por(descanso.estado, descanso.texto);
    },
    guardando(frase = 'Guardando…') {
      const espera = window.setTimeout(() => linha.mostrar('demorando', frase), ESPERA_CURTA_MS);
      return () => clearTimeout(espera);
    },
    acao(novo) {
      if (novo) lugarDaAcao.replaceChildren(novo);
      else lugarDaAcao.replaceChildren();
    },
  };
  LINHAS.set(el, linha);
  return linha;
}

/**
 * A linha fixa da barra de ações usada por uma ação (agir): a falha de um envio de formulário aparece no mesmo
 * lugar em toda tela de formulário, colada nos botões ("Mesma coisa, mesmo lugar", Gui 4/12). A linha que nasce
 * escondida volta a se esconder quando não tem o que dizer.
 */
export function linhaDaBarra(fixa: LinhaFixa): Linha {
  const escondidaNoRepouso = fixa.el.hidden;
  return {
    el: fixa.el,
    get estado() {
      return fixa.estado;
    },
    mostrar(estado, texto = '', opcoes) {
      if (estado === 'esperando' && !texto) return;
      fixa.el.hidden = false;
      fixa.mostrar(estado, texto, opcoes);
    },
    limpar() {
      if (escondidaNoRepouso) fixa.el.hidden = true;
      else fixa.voltar();
    },
  };
}

// --- A fila dos envios (fotos e áudios) ----------------------------------------------------------------

export interface Envio {
  /** a linha do item (a foto na lista) */
  linha: Linha;
  enviar(aoAndar: (fracao: number) => void): Promise<void>;
}

export interface Fila {
  por(envio: Envio): void;
  ocupada(): boolean;
  /** "Enviando a foto 3 de 10.", para quem saiu da etapa; vazio quando nada sobe */
  resumo(): string;
  /** quantas ainda não foram (falharam ou esperam a rede) */
  faltam(): number;
}

export interface NomeDoEnvio {
  /** "foto", "áudio" */
  um: string;
  /** "a", "o" */
  artigo: 'a' | 'o';
  /** "fotos", "áudios" */
  plural: string;
}

/**
 * Os envios sobem um por vez, e a linha do resumo conta quanto falta ("Enviando a foto 3 de 10"). Uma falha no
 * meio não segura as outras: o envio que caiu volta sozinho para o fim da fila, uma vez; se cair de novo, fica
 * com "Tentar de novo". Sem rede, a fila para inteira, sem cada envio falhar um por um, e volta sozinha quando a
 * rede volta. A recusa da rota fica com a frase dela.
 */
export function criarFila(resumo: Linha | null, nome: NomeDoEnvio, aoMudar: () => void = () => {}): Fila {
  const fila: Envio[] = [];
  const falharam = new Set<Envio>();
  // as que pararam porque a rede caiu: só elas voltam sozinhas quando a rede volta (a que caiu duas vezes espera
  // a pessoa tocar em "Tentar de novo")
  const paradas = new Set<Envio>();
  const jaVoltou = new WeakSet<Envio>();
  let atual: Envio | null = null;
  let total = 0;
  let prontas = 0;
  let parada = false;
  let desistirDaRede: (() => void) | null = null;
  const enviadas = (n: number) => `${n} de ${total} enviad${nome.artigo}s.`;

  const contar = (fracao = 0) => {
    const n = Math.min(total, prontas + falharam.size + 1);
    resumo?.mostrar('enviando', `Enviando ${nome.artigo} ${nome.um} ${n} de ${total}`, { andou: total ? (prontas + falharam.size + fracao) / total : 0 });
  };

  const terminar = () => {
    if (falharam.size) {
      const quantas = falharam.size === 1 ? `Um${nome.artigo === 'a' ? 'a' : ''} não foi.` : `${falharam.size} não foram.`;
      resumo?.mostrar('falhou', `${enviadas(prontas)} ${quantas}`, { tentar: () => tentarTodas() });
    } else if (total) {
      resumo?.mostrar('feito', total === 1 ? `${nome.um.charAt(0).toUpperCase()}${nome.um.slice(1)} enviad${nome.artigo}.` : `${total} ${nome.plural} enviad${nome.artigo}s.`);
    }
    if (!falharam.size) {
      total = 0;
      prontas = 0;
    }
    aoMudar();
  };

  /** Volta para a fila as que pararam com a rede (sozinho, quando a rede volta) ou todas (o toque da pessoa) */
  const tentarTodas = (soAsParadas = false) => {
    desistirDaRede?.();
    desistirDaRede = null;
    parada = false;
    const todas = soAsParadas ? [...paradas] : [...falharam];
    for (const envio of todas) falharam.delete(envio);
    paradas.clear();
    for (const envio of todas) fila.push(envio);
    for (const envio of todas) envio.linha.mostrar('esperando', 'Na fila');
    if (!atual) void proximo();
    aoMudar();
  };

  const recolocar = (envio: Envio) => {
    falharam.delete(envio);
    paradas.delete(envio);
    fila.push(envio);
    envio.linha.mostrar('esperando', 'Na fila');
    if (!atual && !parada) void proximo();
    aoMudar();
  };

  const proximo = async (): Promise<void> => {
    if (parada) return;
    const envio = fila.shift();
    if (!envio) {
      atual = null;
      return terminar();
    }
    atual = envio;
    contar();
    envio.linha.mostrar('enviando', 'Enviando', { andou: 0 });
    try {
      await envio.enviar((fracao) => {
        envio.linha.mostrar('enviando', `Enviando · ${Math.round(fracao * 100)}%`, { andou: fracao });
        contar(fracao);
      });
      prontas++;
      envio.linha.limpar();
      redeVoltou();
    } catch (erro) {
      const falha = paraFalha(erro);
      if (falha.tipo === 'recusa') {
        falharam.add(envio);
        envio.linha.mostrar('recusado', falha.frase);
      } else if (falha.tipo === 'sem-rede' && aparelhoSemRede()) {
        // Sem rede no aparelho: a fila para inteira, e volta sozinha quando a rede volta
        semRede();
        parada = true;
        for (const parado of [envio, ...fila.splice(0)]) {
          falharam.add(parado);
          paradas.add(parado);
          parado.linha.mostrar('sem-rede', 'Espera a internet', { dizer: false });
        }
        resumo?.mostrar('sem-rede', `${FRASES.semRedeEspera} ${enviadas(prontas)}`, { tentar: () => tentarTodas() });
        desistirDaRede?.();
        desistirDaRede = quandoVoltar(() => tentarTodas(true));
        atual = null;
        aoMudar();
        return;
      } else if (falha.tipo === 'sem-rede' && !jaVoltou.has(envio)) {
        // A conexão caiu no meio, mas o aparelho segue com rede: volta sozinho para o fim da fila, uma vez. O site
        // fora (5xx) pede a pessoa, e não volta sozinho (Gui, 24/11; revisão MEM-63, achado 6)
        jaVoltou.add(envio);
        fila.push(envio);
        envio.linha.mostrar('esperando', 'A conexão caiu. Vai de novo no fim da fila.', { dizer: false });
      } else {
        // O site fora, ou a conexão caiu de novo: as outras seguem, e esta fica com "Tentar de novo"
        falharam.add(envio);
        envio.linha.mostrar('falhou', falha.tipo === 'servidor' ? FRASES.servidor : FRASES.caiuNoMeio, { tentar: () => recolocar(envio), dizer: false });
      }
    }
    aoMudar();
    return proximo();
  };

  return {
    por(envio) {
      // Envio novo com a fila parada e a rede de volta: os que esperavam vão junto
      if (parada && !estaSemRede()) tentarTodas(true);
      if (!atual && !fila.length && !falharam.size) {
        total = 0;
        prontas = 0;
      }
      total++;
      fila.push(envio);
      envio.linha.mostrar('esperando', 'Na fila');
      if (parada) {
        envio.linha.mostrar('sem-rede', 'Espera a internet', { dizer: false });
        fila.pop();
        falharam.add(envio);
        paradas.add(envio);
      } else if (!atual) void proximo();
      else contar();
      aoMudar();
    },
    ocupada: () => Boolean(atual || fila.length),
    resumo: () => (atual || fila.length ? `Enviando ${nome.artigo} ${nome.um} ${Math.min(total, prontas + falharam.size + 1)} de ${total}.` : ''),
    faltam: () => fila.length + falharam.size + (atual ? 1 : 0),
  };
}
