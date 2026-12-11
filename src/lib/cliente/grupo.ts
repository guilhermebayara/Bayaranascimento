// A memória como conversa de WhatsApp, no navegador (MEM-36; src/components/memoria/ConversaEmGrupo.astro; regras em
// docs/regras/relatos.md, "A conversa"). Cada envio entra na memória na hora: o texto da caixa, as fotos com a
// legenda (pela prévia), o áudio gravado ali ou um áudio do celular. Não há rascunho nem "Publicar relato".
//
// Os áudios e as fotos sobem na hora (/api/audios, /api/fotos), soltos, e entram quando a lista de quem conta é
// gravada em /api/relatos, uma gravação por vez, com o código da intenção (envio), a marca da conversa (marca) e o
// público que a página mostrava (publico). A lista de quem conta são os balões dela que quem olha registrou, na
// ordem da tela, sem os apagados: a mensagem que sai da lista fica no lugar dela, marcada como apagada, e a que
// muda de texto ganha "Editada". A reação em cada mensagem vai para /api/reacoes, com o alvo "mensagem".
import { BITS_POR_SEGUNDO, LIMITE_POR_ARQUIVO, MINUTOS_POR_GRAVACAO } from '../audios';
import { diaDe, resumoDaMensagem, type TipoDeMensagem } from '../conversa';
import { horaDe } from '../conversa-em-grupo';
import type { ResumoDasReacoes } from '../reacoes';
import { AUDIO, audioParaEnviar } from './audios';
import { FRASES, Falha, dizer, linhaDe, paraFalha, pedirJson, quandoVoltar, semRede, type Linha } from './estado';
import { apagarDaAba, chaveDaAba, descartarAlheias, gravarNaAba, lerDaAba } from './aba';
import { criarFila, type Envio, type Fila } from './estado-envios';
import { FOTO, fotoParaEnviar } from './fotos';
import { scriptCarregou } from './sem-script';

interface MensagemParaEnviar {
  id?: number;
  tipo: TipoDeMensagem;
  texto?: string;
  audioId?: number;
  fotoId?: number;
  citaId?: number | null;
  transcricao?: string;
  legenda?: string;
}
interface MensagemGravada {
  id?: number;
  tipo: TipoDeMensagem;
  enviadaEm?: string;
  apagadaEm?: string;
}

const FORMATOS = ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/mp4', 'audio/webm'];
const SEGURAR_MS = 450;
/** Soltar antes disso é um toque: a gravação fica travada, sem precisar segurar */
const TOQUE_MS = 400;
const relogio = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const RITMOS = [1, 1.5, 2];

export function ligarConversaEmGrupo(): void {
  const raiz = document.querySelector<HTMLElement>('[data-papo]');
  if (!raiz) return;
  const fio = raiz.querySelector<HTMLOListElement>('[data-fio]')!;
  const pe = raiz.querySelector<HTMLElement>('[data-pe]')!;
  const memoria = raiz.dataset.memoria ?? '';
  const publico = raiz.dataset.publico || undefined;
  const eu = raiz.dataset.eu ?? '';
  const marcas: Record<string, string> = JSON.parse(raiz.dataset.marcas || '{}');
  const toque = matchMedia('(hover: none) and (pointer: coarse)');
  const calmo = matchMedia('(prefers-reduced-motion: reduce)');
  const comMouse = matchMedia('(hover: hover) and (pointer: fine)');
  const q = <T extends HTMLElement>(seletor: string, onde: ParentNode = raiz) => onde.querySelector<T>(seletor);
  const baloes = () => [...fio.querySelectorAll<HTMLElement>('[data-msg]')];

  // --- Os áudios da conversa: tocar, a onda que anda, a velocidade; um toca por vez ---
  const ligarAudio = (caixa: HTMLElement) => {
    if (caixa.dataset.ligado) return;
    caixa.dataset.ligado = '1';
    const audio = caixa.querySelector('audio') ?? caixa.appendChild(document.createElement('audio'));
    audio.removeAttribute('controls');
    audio.preload = 'none';
    if (!audio.getAttribute('src') && caixa.dataset.src) audio.src = caixa.dataset.src;
    caixa.classList.add('balao__audio--com-script');
    const tocar = q<HTMLButtonElement>('[data-tocar]', caixa)!;
    const tempo = q('[data-tempo]', caixa)!;
    const ritmo = q<HTMLButtonElement>('[data-ritmo]', caixa)!;
    const barras = [...caixa.querySelectorAll<HTMLElement>('[data-onda] i')];
    const duracao = Number(caixa.dataset.duracao) || 0;
    const repouso = () => (tempo.textContent = duracao ? relogio(duracao) : '');
    const pintar = (parte: number) => barras.forEach((b, i) => b.toggleAttribute('data-tocada', i < Math.round(parte * barras.length)));
    repouso();
    tocar.addEventListener('click', () => {
      for (const outro of document.querySelectorAll('audio')) if (outro !== audio && !outro.paused) outro.pause();
      if (audio.paused) void audio.play();
      else audio.pause();
    });
    ritmo.addEventListener('click', () => {
      const n = RITMOS[(RITMOS.indexOf(audio.playbackRate) + 1) % RITMOS.length]!;
      audio.playbackRate = n;
      ritmo.textContent = `${String(n).replace('.', ',')}×`;
      ritmo.setAttribute('aria-label', `Velocidade do áudio: ${n === 1 ? 'normal' : `${String(n).replace('.', ',')} vezes`}`);
    });
    audio.addEventListener('play', () => {
      caixa.classList.add('balao__audio--tocando');
      ritmo.hidden = false;
      // A onda de verdade (MEM-36): na primeira vez que toca, o navegador já baixa o áudio, e a onda desenhada a
      // partir do número dá lugar à do som
      if (!caixa.dataset.ondaDeVerdade) redesenharOnda(caixa, audio.currentSrc || audio.src);
    });
    audio.addEventListener('pause', () => caixa.classList.remove('balao__audio--tocando'));
    audio.addEventListener('ended', () => {
      pintar(0);
      repouso();
      ritmo.hidden = true;
    });
    audio.addEventListener('timeupdate', () => {
      const total = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : duracao;
      if (total) pintar(audio.currentTime / total);
      if (!audio.paused) tempo.textContent = relogio(audio.currentTime);
    });
  };
  for (const a of fio.querySelectorAll<HTMLElement>('[data-audio]')) ligarAudio(a);
  function redesenharOnda(caixa: HTMLElement, fonte: string | Blob): void {
    caixa.dataset.ondaDeVerdade = '1';
    const barras = [...caixa.querySelectorAll<HTMLElement>('[data-onda] i')];
    void ondaDoSom(fonte, barras.length).then((alturas) => {
      if (alturas) barras.forEach((b, i) => b.style.setProperty('--alt', String(alturas[i] ?? 25)));
    });
  }

  // A citação leva à mensagem citada, que acende um instante
  fio.addEventListener('click', (e) => {
    const cita = e.target instanceof Element ? e.target.closest<HTMLElement>('[data-ir-para]') : null;
    const alvo = cita && document.getElementById(`mensagem-${cita.dataset.irPara}`);
    if (!cita || !alvo) return;
    e.preventDefault();
    alvo.scrollIntoView({ block: 'center', behavior: calmo.matches ? 'instant' : 'smooth' });
    alvo.dataset.acesa = '';
    window.setTimeout(() => delete alvo.dataset.acesa, 1600);
  });

  // --- Quem olha não escreve aqui (o relato dela foi registrado por outra pessoa): só leitura, ações e reações ---
  const caixa = q('[data-caixa]', pe);
  const campo = caixa ? q<HTMLTextAreaElement>('[data-campo]', caixa)! : null;
  const estado = q('[data-estado-da-conversa]', pe);
  if (caixa) scriptCarregou(pe);

  const avisar = (texto: string, tipo: 'normal' | 'erro' = 'normal', tentar?: () => void) => {
    if (!estado) return;
    estado.textContent = texto;
    estado.dataset.tipo = tipo;
    // O recado fica embaixo da caixa, e o leitor de tela ouve pela voz da página (uma região viva só, MEM-62)
    if (texto) dizer(texto);
    if (tentar && texto) {
      const b = Object.assign(document.createElement('button'), { type: 'button', className: 'acao', textContent: 'Tentar de novo' });
      b.addEventListener('click', tentar);
      estado.append(b);
    }
  };

  // --- A sequência: o primeiro balão de cada pessoa leva o nome e o retrato, e a linha do dia quando muda ---
  const arrumar = () => {
    const todos = [...fio.children].filter((li): li is HTMLElement => li instanceof HTMLElement && !li.matches('[data-vazio]'));
    todos.forEach((li, i) => {
      if (!li.matches('[data-msg]')) return;
      const mesma = (outro?: HTMLElement) => Boolean(outro?.matches('[data-msg]') && outro.dataset.por === li.dataset.por && outro.hasAttribute('data-guardada') === li.hasAttribute('data-guardada'));
      li.classList.toggle('balao--abre', !mesma(todos[i - 1]));
      li.classList.toggle('balao--fecha', !mesma(todos[i + 1]));
    });
    const vazio = q('[data-vazio]', fio);
    if (vazio) vazio.hidden = baloes().length > 0;
  };
  const hoje = () => diaDe(new Date().toISOString());
  const linhaDeHoje = () => {
    const ultimo = baloes().findLast((li) => li.dataset.dia);
    if (ultimo?.dataset.dia === hoje()) return;
    const li = document.createElement('li');
    li.className = 'papo__dia';
    li.dataset.linhaDoDia = '';
    li.innerHTML = '<span class="ficha">Hoje</span>';
    fio.append(li);
  };
  const trazerACaixa = () => {
    if (comMouse.matches) return;
    pe.scrollIntoView({ block: 'end', behavior: calmo.matches ? 'instant' : 'smooth' });
  };

  // --- Por quem quem olha escreve: ela mesma, ou alguém que não acessa o site ---
  let por = eu;
  const escrevendoPor = () => por;
  const porFaixa = q('[data-por-faixa]', pe);
  const escreverPor = (id: string) => {
    const dele = id !== eu ? q<HTMLTemplateElement>(`template[data-retrato-de="${CSS.escape(id)}"]`) : null;
    por = dele ? id : eu;
    if (!porFaixa) return;
    porFaixa.hidden = !dele;
    if (dele) for (const n of porFaixa.querySelectorAll('[data-por-nome]')) n.textContent = dele.dataset.nome ?? '';
    campo?.focus();
  };
  porFaixa?.querySelector('[data-por-fechar]')?.addEventListener('click', () => escreverPor(eu));

  // --- A lista de quem conta, como vai para a rota: os balões dela que quem olha registrou, na ordem da tela ---
  const lerBalao = (li: HTMLElement): MensagemParaEnviar => {
    const tipo = li.dataset.tipo as TipoDeMensagem;
    const id = Number(li.dataset.id) || undefined;
    if (tipo === 'audio') {
      const audio = q('[data-audio]', li)!;
      const transcricao = audio.dataset.transcricao ?? '';
      return { ...(id ? { id } : {}), tipo, audioId: Number(audio.dataset.audioId), ...(transcricao.trim() ? { transcricao } : {}), citaId: Number(li.dataset.citaId) || null };
    }
    if (tipo === 'foto') {
      const foto = q('[data-foto]', li)!;
      return { ...(id ? { id } : {}), tipo, fotoId: Number(foto.dataset.fotoId), ...(foto.dataset.legenda ? { legenda: foto.dataset.legenda } : {}), citaId: Number(li.dataset.citaId) || null };
    }
    return { ...(id ? { id } : {}), tipo: 'texto', texto: q('[data-texto]', li)?.textContent ?? '', citaId: Number(li.dataset.citaId) || null };
  };
  const daPessoa = (quem: string) => baloes().filter((li) => li.dataset.por === quem && li.hasAttribute('data-posso') && !li.hasAttribute('data-apagada') && !li.hasAttribute('data-subindo'));

  const sinal = (li: HTMLElement, como: 'indo' | 'enviada' | 'guardada' | 'falhou') => {
    li.toggleAttribute('data-indo', como === 'indo' || como === 'falhou');
    const s = q('[data-sinal]', li);
    if (!s) return;
    s.dataset.sinal = como;
    q('[data-sinal-texto]', s)!.textContent = como === 'enviada' ? 'Enviada' : como === 'guardada' ? 'Guardada, só você vê' : como === 'indo' ? 'Enviando' : 'Não foi enviada';
  };

  // --- Gravar a lista de uma pessoa, uma gravação por vez ---
  // A fila guarda cada intenção inteira (revisão MEM-37, achado B): quem conta, se a lista pode ir vazia (apagar a
  // última) e se a gravação publica. A lista é lida na hora de mandar, e cada intenção só responde quando foi gravada:
  // a tela só mostra o que já está no banco. Duas intenções da mesma pessoa que esperam juntas viram uma, com as duas
  // vontades somadas (a lista lida depois já traz as duas mudanças).
  // `publicar`: a mensagem nova e "Enviar agora" publicam o rascunho de antes; editar, apagar uma entre as guardadas, a
  // legenda e a transcrição, não (achado A): o rascunho continua rascunho, e só quem registrou o vê
  interface Intencao { quem: string; vazia: boolean; publicar: boolean; avisados: ((ok: boolean) => void)[] }
  const filaDeEnvios: Intencao[] = [];
  let gravando = false;
  // O código do envio de cada pessoa em cujo nome se escreve, para a repetição da mesma intenção não gravar em dobro
  const pendentes = new Map<string, { corpo: string; envio: string }>();
  // A intenção que ficou sem rede vai sozinha quando a internet voltar, uma vez, pelo aviso de rede da página
  // (estado.ts, MEM-62). Uma espera por pessoa (revisão MEM-63): a gravação que sai antes pela mesma pessoa, porque
  // ela mandou outra mensagem ou tocou em "Tentar de novo", desiste da espera; a de outra pessoa não mexe nela
  const desistirDaRede = new Map<string, () => void>();
  const pararDeEsperar = (quem: string) => {
    desistirDaRede.get(quem)?.();
    desistirDaRede.delete(quem);
  };

  // --- O texto que ainda não foi gravado, guardado na aba (revisão MEM-63, achados 5 e 8) ---
  // Por quem registra (a chave leva quem está logado), memória e pessoa em cujo nome se escreve, com o código do envio.
  // Entra na aba quando a mensagem sai da caixa e só sai quando a gravação confirma ou a pessoa apaga o balão
  const chaveDoPendente = (quem: string) => chaveDaAba('conversa-pendente', `${memoria}:${quem}:${location.pathname}`);
  type Pendente = { textos: { texto: string; citaId: number | null }[]; envio?: string };
  const regravarAba = (quem: string) => {
    const textos = daPessoa(quem)
      .filter((li) => !li.dataset.id && li.dataset.tipo === 'texto')
      .map((li) => ({ texto: q('[data-texto]', li)?.textContent?.trim() ?? '', citaId: Number(li.dataset.citaId) || null }))
      .filter((t) => t.texto);
    if (!textos.length) return apagarDaAba(chaveDoPendente(quem));
    const envio = pendentes.get(quem)?.envio;
    gravarNaAba(chaveDoPendente(quem), JSON.stringify({ textos, ...(envio ? { envio } : {}) } satisfies Pendente));
  };
  /** O código guardado na aba volta ao primeiro envio depois de recarregar: a repetição não grava em dobro. */
  const envioDaAba = new Map<string, string>();
  const temGuardadas = (quem: string) => daPessoa(quem).some((li) => li.hasAttribute('data-guardada'));
  const gravar = (quem: string, { vazia = false, publicar = true }: { vazia?: boolean; publicar?: boolean } = {}): Promise<boolean> =>
    new Promise((avisar) => {
      const junto = filaDeEnvios.find((i) => i.quem === quem);
      if (junto) {
        junto.vazia ||= vazia;
        junto.publicar ||= publicar;
        junto.avisados.push(avisar);
      } else filaDeEnvios.push({ quem, vazia, publicar, avisados: [avisar] });
      void andar();
    });
  const andar = async () => {
    if (gravando) return;
    const intencao = filaDeEnvios.shift();
    if (!intencao) return;
    gravando = true;
    pararDeEsperar(intencao.quem);
    let ok = false;
    try {
      ok = await mandar(intencao);
    } finally {
      gravando = false;
      for (const avisar of intencao.avisados) avisar(ok);
      void andar();
    }
  };
  const mandar = async (intencao: Intencao): Promise<boolean> => {
    const { quem, vazia, publicar } = intencao;
    const lis = daPessoa(quem);
    const lidas = lis.map(lerBalao);
    if (!lidas.length && !vazia) return false;
    const marca = marcas[quem] ?? '';
    const situacao = publicar || !temGuardadas(quem) ? 'publicada' : 'rascunho';
    const corpo = JSON.stringify({ memoria, por: quem, publico, situacao, mensagens: lidas, marca });
    if (pendentes.get(quem)?.corpo !== corpo) pendentes.set(quem, { corpo, envio: envioDaAba.get(quem) ?? crypto.randomUUID() });
    envioDaAba.delete(quem);
    const envio = pendentes.get(quem)!;
    regravarAba(quem);
    try {
      const resposta = await fetch('/api/relatos', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...JSON.parse(corpo), envio: envio.envio }) });
      const r = (await resposta.json()) as { erro?: string; mensagens?: MensagemGravada[]; marca?: string };
      if (resposta.status >= 500) throw new Falha('servidor', r.erro ?? '');
      if (resposta.status === 409) throw new Conflito(r.erro ?? 'Esta memória mudou enquanto você editava.');
      if (!resposta.ok) throw new Falha('recusa', r.erro ?? 'Não consegui enviar.');
      if (pendentes.get(quem) === envio) pendentes.delete(quem);
      if (r.marca !== undefined) marcas[quem] = r.marca;
      // Os ids e a hora que a gravação devolveu, na ordem: cada balão fica com os da mensagem gravada do mesmo tipo.
      // As apagadas, que a resposta também traz, ficam de fora
      const gravadas = (r.mensagens ?? []).filter((g) => g.id && !g.apagadaEm);
      for (const li of lis) {
        const i = gravadas.findIndex((g) => g.tipo === li.dataset.tipo);
        if (i < 0) continue;
        const g = gravadas[i]!;
        li.dataset.id = String(g.id);
        li.id = `mensagem-${g.id}`;
        if (g.enviadaEm) {
          li.dataset.dia ||= diaDe(g.enviadaEm);
          const hora = q('[data-hora]', li) ?? q('.balao__pe', li)!.insertBefore(Object.assign(document.createElement('time'), { textContent: '' }), q('[data-sinal]', li));
          hora.dataset.hora = '';
          if (!hora.textContent) hora.textContent = horaDe(g.enviadaEm);
        }
        if (situacao === 'publicada') {
          // O rascunho de antes foi junto: deixou de ser só de quem olha
          li.removeAttribute('data-guardada');
          li.classList.remove('balao--guardado');
          q('[data-so-voce]', li)?.remove();
        }
        sinal(li, situacao === 'publicada' ? 'enviada' : 'guardada');
        tentarAqui(li, false);
        gravadas.splice(0, i + 1);
      }
      if (situacao === 'publicada') q('[data-aviso-guardadas]', pe)?.remove();
      regravarAba(quem);
      arrumar();
      atualizarAlto();
      avisar('');
      return true;
    } catch (e) {
      const conflito = e instanceof Conflito;
      const falha = conflito ? new Falha('recusa', e.frase) : e instanceof Falha ? e : e instanceof SyntaxError ? new Falha('servidor', '') : paraFalha(e);
      if (falha.tipo === 'recusa' && pendentes.get(quem) === envio) pendentes.delete(quem);
      regravarAba(quem);
      // A conversa que outra aba mudou (409, achado O): "Tentar de novo" relê a conversa e manda de novo, sem perder o
      // que a pessoa escreveu. Sem rede ou com o servidor fora, manda a mesma intenção de novo
      const tentar = () => {
        for (const li of lis) if (li.hasAttribute('data-indo')) sinal(li, 'indo');
        for (const li of lis) tentarAqui(li, false);
        avisar('');
        if (conflito) void relerEMandar(intencao);
        else void gravar(quem, intencao);
      };
      // A mensagem que não foi enviada fica com "Tentar de novo" junto dela, além do recado embaixo da caixa
      for (const li of lis) if (li.hasAttribute('data-indo')) {
        sinal(li, 'falhou');
        if (falha.tipo !== 'recusa' || conflito) tentarAqui(li, true, tentar);
      }
      if (conflito) avisar(falha.frase, 'erro', tentar);
      else if (falha.tipo === 'recusa') avisar(falha.frase, 'erro');
      else if (falha.tipo === 'sem-rede') {
        semRede();
        pararDeEsperar(quem);
        desistirDaRede.set(
          quem,
          quandoVoltar(() => {
            desistirDaRede.delete(quem);
            void gravar(quem, intencao);
          }),
        );
        avisar('A mensagem não foi enviada. Sem conexão. Vai sozinha quando a internet voltar.', 'erro', tentar);
      } else avisar('A mensagem não foi enviada. O site não respondeu agora.', 'erro', tentar);
      return false;
    }
  };
  const tentarAqui = (li: HTMLElement, mostrar: boolean, tentar?: () => void) => {
    const b = q<HTMLButtonElement>('[data-tentar]', li);
    if (!b) return;
    b.hidden = !mostrar;
    b.onclick = tentar ? () => tentar() : null;
  };

  // Reler a conversa depois de um 409 (achado O): a página é pedida de novo, a fila do banco entra no lugar da que a aba
  // tinha, e o que a pessoa escreveu e não foi gravado volta por cima dela: as mensagens novas no fim, a edição na
  // mensagem que ainda existe e o apagar na que ainda existe. Depois, a mesma intenção vai de novo, com a marca de agora
  const relerEMandar = async (intencao: Intencao) => {
    try {
      const html = await (await fetch(location.pathname + location.search, { headers: { Accept: 'text/html' } })).text();
      const nova = new DOMParser().parseFromString(html, 'text/html');
      const novoFio = nova.querySelector('[data-fio]');
      const novaRaiz = nova.querySelector<HTMLElement>('[data-papo]');
      if (!novoFio || !novaRaiz) throw new Error();
      const minhas = baloes().filter((li) => li.dataset.por === intencao.quem && li.hasAttribute('data-indo'));
      const novas = minhas.filter((li) => !li.dataset.id);
      const editadas = new Map(minhas.filter((li) => li.dataset.id && !li.hasAttribute('data-apagada')).map((li) => [li.dataset.id!, li]));
      const apagadas = new Set(minhas.filter((li) => li.dataset.id && li.hasAttribute('data-apagada')).map((li) => li.dataset.id!));
      fio.replaceChildren(...[...novoFio.children].map((filho) => document.importNode(filho, true)));
      Object.assign(marcas, JSON.parse(novaRaiz.dataset.marcas || '{}'));
      for (const [id, antiga] of editadas) {
        const li = q(`#mensagem-${CSS.escape(id)}`, fio);
        if (!li || !li.hasAttribute('data-posso')) continue;
        const texto = q('[data-texto]', antiga)?.textContent;
        if (texto !== undefined && q('[data-texto]', li)) q('[data-texto]', li)!.textContent = texto;
        const foto = q('[data-foto]', antiga);
        if (foto && q('[data-foto]', li)) q('[data-foto]', li)!.dataset.legenda = foto.dataset.legenda ?? '';
        const audio = q('[data-audio]', antiga);
        if (audio && q('[data-audio]', li)) q('[data-audio]', li)!.dataset.transcricao = audio.dataset.transcricao ?? '';
        sinal(li, 'indo');
      }
      for (const id of apagadas) {
        const li = q(`#mensagem-${CSS.escape(id)}`, fio);
        if (li?.hasAttribute('data-posso')) li.dataset.apagada = '';
      }
      for (const li of novas) {
        delete li.dataset.id;
        fio.append(li);
      }
      for (const a of fio.querySelectorAll<HTMLElement>('[data-audio]')) ligarAudio(a);
      arrumar();
      atualizarAlto();
      await gravar(intencao.quem, intencao);
    } catch {
      avisar('A mensagem não foi enviada. O site não respondeu agora.', 'erro', () => void relerEMandar(intencao));
    }
  };

  // O alto do quadro acompanha quem entra (a primeira mensagem) e quem sai (apagar a última), como o servidor monta
  // (quemEstaNaConversa): quem olha primeiro, como "Você" (achado C)
  const atualizarAlto = () => {
    const alto = q('[data-na-conversa]');
    if (!alto) return;
    const pessoas = new Map<string, string>();
    for (const li of baloes()) {
      if (li.hasAttribute('data-guardada') || li.hasAttribute('data-apagada') || !li.dataset.id) continue;
      if (!pessoas.has(li.dataset.por!)) pessoas.set(li.dataset.por!, li.dataset.por === eu ? 'Você' : (li.dataset.nome ?? ''));
    }
    const nomes = [...[...pessoas].filter(([id]) => id === eu), ...[...pessoas].filter(([id]) => id !== eu)].map(([, nome]) => nome);
    alto.textContent = nomes.length === 0 ? 'Ninguém contou ainda' : nomes.length === 1 ? nomes[0]! : `${nomes.slice(0, -1).join(', ')} e ${nomes.at(-1)}`;
  };

  // --- O balão novo, clonado do molde ---
  const novoBalao = (tipo: TipoDeMensagem, por = escrevendoPor()): HTMLElement => {
    const deOutro = por !== eu;
    const molde = q<HTMLTemplateElement>(`template[data-molde="${deOutro ? 'deles' : 'meu'}-${tipo}"]`)!;
    const li = (molde.content.cloneNode(true) as DocumentFragment).querySelector<HTMLElement>('[data-msg]')!;
    li.dataset.por = por;
    if (deOutro) {
      const dele = q<HTMLTemplateElement>(`template[data-retrato-de="${CSS.escape(por)}"]`)!;
      li.dataset.nome = dele.dataset.nome ?? '';
      if (dele.dataset.familia) li.dataset.familia = dele.dataset.familia;
      q('.balao__retrato', li)!.replaceChildren(dele.content.cloneNode(true));
      q('.balao__nome .mao', li)!.textContent = dele.dataset.nome ?? '';
      const registro = Object.assign(document.createElement('span'), { className: 'balao__registro ficha', textContent: 'registrado por você' });
      q('.balao__nome', li)!.append(registro);
      for (const b of li.querySelectorAll('[aria-label]')) b.setAttribute('aria-label', (b.getAttribute('aria-label') ?? '').replace(/de $/, `de ${li.dataset.nome}`));
    }
    linhaDeHoje();
    li.dataset.dia = hoje();
    sinal(li, 'indo');
    fio.append(li);
    arrumar();
    return li;
  };
  const mostrar = (li: HTMLElement) => {
    if (comMouse.matches) li.scrollIntoView({ block: 'nearest', behavior: calmo.matches ? 'instant' : 'smooth' });
    else trazerACaixa();
  };

  // --- A faixa colada na caixa: a resposta, a edição, a legenda ou a transcrição ---
  type Faixa = { modo: 'resposta'; citaId: number; quem: string; resumo: string } | { modo: 'edicao' | 'legenda' | 'transcricao'; li: HTMLElement };
  let faixa: Faixa | undefined;
  const faixaEl = q('[data-faixa]', pe);
  const fecharFaixa = (limpar = true) => {
    if (faixa && faixa.modo !== 'resposta' && limpar && campo) campo.value = '';
    faixa = undefined;
    if (faixaEl) faixaEl.hidden = true;
    atualizarBotao();
  };
  const abrirFaixa = (nova: Faixa, titulo: string, resumo: string) => {
    if (!faixaEl || !campo) return;
    faixa = nova;
    q('[data-faixa-titulo]', faixaEl)!.textContent = titulo;
    q('[data-faixa-resumo]', faixaEl)!.textContent = resumo;
    faixaEl.hidden = false;
    atualizarBotao();
    campo.focus();
    trazerACaixa();
  };
  faixaEl?.querySelector('[data-faixa-fechar]')?.addEventListener('click', () => {
    fecharFaixa();
    campo?.focus();
  });

  // --- O botão da ponta: com texto, envia; sem texto, grava; editando, confirma ---
  let gravador: MediaRecorder | undefined;
  const podeGravar = 'MediaRecorder' in window && Boolean(navigator.mediaDevices?.getUserMedia);
  const botao = caixa ? q<HTMLButtonElement>('[data-botao]', caixa)! : null;
  let modoDaGravacao: 'segurando' | 'travado' | undefined;
  function atualizarBotao(): void {
    if (!caixa || !campo || !botao) return;
    const editando = faixa && faixa.modo !== 'resposta';
    const modo = modoDaGravacao ?? (editando ? 'confirma' : campo.value.trim() || !podeGravar ? 'texto' : 'voz');
    caixa.dataset.modo = modo;
    botao.setAttribute('aria-label', modo === 'texto' ? 'Enviar' : modo === 'confirma' ? 'Guardar a mudança' : modo === 'travado' ? 'Enviar o áudio' : modo === 'segurando' ? 'Solte para enviar o áudio' : 'Gravar áudio');
    if (!CSS.supports('field-sizing', 'content')) {
      campo.style.height = 'auto';
      campo.style.height = `${campo.scrollHeight}px`;
    }
  }

  const enviarTexto = () => {
    if (!campo) return;
    const texto = campo.value.trim();
    if (!texto) return;
    const li = novoBalao('texto');
    q('[data-texto]', li)!.textContent = texto;
    citarEm(li);
    regravarAba(li.dataset.por!);
    campo.value = '';
    atualizarBotao();
    mostrar(li);
    void gravar(li.dataset.por!);
  };

  // A resposta: a mensagem nova, de qualquer tipo, leva a citação em cima, dentro do balão (MEM-36). A faixa fecha
  function citarEm(li: HTMLElement): void {
    if (faixa?.modo !== 'resposta') return;
    const cita = document.createElement('a');
    cita.className = 'balao__cita';
    cita.href = `#mensagem-${faixa.citaId}`;
    cita.dataset.irPara = String(faixa.citaId);
    cita.innerHTML = '<span class="balao__cita-quem"></span><span class="balao__cita-texto"></span>';
    cita.children[0]!.textContent = faixa.quem;
    cita.children[1]!.textContent = faixa.resumo;
    const corpo = q('[data-corpo]', li)!;
    const nome = q('.balao__nome', corpo);
    if (nome) nome.after(cita);
    else corpo.prepend(cita);
    li.dataset.citaId = String(faixa.citaId);
    fecharFaixa();
  }

  // Guardar a edição de um texto, a legenda de uma foto ou a transcrição de um áudio
  const confirmar = () => {
    if (!campo || !faixa || faixa.modo === 'resposta') return;
    const { li, modo } = faixa;
    const novo = campo.value.trim();
    if (modo === 'edicao') {
      if (!novo) return avisar('A mensagem ficou vazia. Para tirar, use “Apagar”.', 'erro');
      q('[data-texto]', li)!.textContent = novo;
      // "Editada" só na mensagem que os outros já leram: no rascunho de antes, não
      if (!li.hasAttribute('data-guardada')) q<HTMLElement>('[data-editada]', li)!.hidden = false;
    } else if (modo === 'legenda') {
      const foto = q('[data-foto]', li)!;
      if (novo) foto.dataset.legenda = novo;
      else delete foto.dataset.legenda;
      const legenda = q('figcaption', foto) ?? foto.appendChild(document.createElement('figcaption'));
      legenda.textContent = novo;
      legenda.hidden = !novo;
    } else {
      const audio = q('[data-audio]', li)!;
      if (novo) audio.dataset.transcricao = novo;
      else delete audio.dataset.transcricao;
      const lida = q('[data-transcricao-lida]', li) ?? Object.assign(document.createElement('div'), { className: 'balao__transcricao' });
      lida.dataset.transcricaoLida = '';
      lida.replaceChildren(...novo.split(/\n{2,}/).map((t) => Object.assign(document.createElement('p'), { textContent: t })));
      lida.hidden = !novo;
      audio.after(lida);
    }
    campo.value = '';
    fecharFaixa();
    sinal(li, 'indo');
    // Mexer numa mensagem não publica o rascunho de antes (achado A)
    void gravar(li.dataset.por!, { publicar: false });
  };

  if (campo) {
    campo.addEventListener('input', atualizarBotao);
    campo.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && faixa) {
        fecharFaixa();
        return;
      }
      // No computador, Enter envia e Shift com Enter muda de linha, como no WhatsApp Web; no celular, o Enter
      // do teclado muda de linha, e quem envia é a seta
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && !toque.matches) {
        e.preventDefault();
        if (faixa && faixa.modo !== 'resposta') confirmar();
        else enviarTexto();
      }
    });
    campo.addEventListener('focus', () => window.setTimeout(() => document.activeElement === campo && trazerACaixa(), 300));
    window.visualViewport?.addEventListener('resize', () => document.activeElement === campo && trazerACaixa());
  }

  // --- Os arquivos: o áudio do celular e as fotos ---
  // Sobem pela fila do módulo de estado (MEM-62), um por vez, cada um no balão dele, com a linha de estado embaixo
  // enquanto sobe. O que cai no meio volta sozinho para o fim da fila, uma vez; se cair de novo, o balão fica com
  // "Tentar de novo". Sem rede, a fila espera inteira e vai quando a rede volta. A recusa da rota tira o balão e
  // diz a frase dela embaixo da caixa, como antes
  const filaDosAudios = criarFila(null, AUDIO);
  const filaDasFotos = criarFila(null, FOTO);
  const enviando = () => filaDosAudios.ocupada() || filaDasFotos.ocupada();
  /** A linha de estado do envio, no fim do balão; sai quando o arquivo subiu */
  const linhaDoBalao = (li: HTMLElement): Linha => {
    const el = Object.assign(document.createElement('p'), { hidden: true });
    el.dataset.linhaDeEstado = 'envio';
    li.append(el);
    const base = linhaDe(el);
    return {
      el,
      get estado() {
        return base.estado;
      },
      mostrar(estado, texto, opcoes) {
        if (estado === 'recusado') {
          li.remove();
          arrumar();
          return avisar(texto ?? 'Não consegui enviar.', 'erro');
        }
        base.mostrar(estado, texto, opcoes);
      },
      limpar() {
        base.limpar();
        el.remove();
      },
    };
  };
  const porNaFila = (fila: Fila, li: HTMLElement, subir: Envio['enviar']) => fila.por({ linha: linhaDoBalao(li), enviar: subir });

  const subirAudio = (arquivo: Blob, duracao: number | null, nome = 'gravacao') => {
    if (arquivo.size > LIMITE_POR_ARQUIVO) return avisar('Esse áudio passa de 25 MB. Envie um trecho menor.', 'erro');
    const li = novoBalao('audio');
    li.dataset.subindo = '';
    citarEm(li);
    const caixaDoAudio = q('[data-audio]', li)!;
    if (duracao) caixaDoAudio.dataset.duracao = String(Math.round(duracao));
    caixaDoAudio.dataset.src = URL.createObjectURL(arquivo);
    ligarAudio(caixaDoAudio);
    mostrar(li);
    const subir = audioParaEnviar(arquivo, nome, memoria, duracao);
    porNaFila(filaDosAudios, li, async (aoAndar) => {
      const r = await subir(aoAndar);
      caixaDoAudio.dataset.audioId = String(r.id);
      // A onda do próprio som, que já está no aparelho
      redesenharOnda(caixaDoAudio, arquivo);
      delete li.dataset.subindo;
      void gravar(li.dataset.por!);
    });
  };

  // --- Gravar: segurar o microfone (soltar envia, deslizar para o lado cancela, para cima trava) ou tocar (trava) ---
  let cancelada = false;
  let inicio = 0;
  let cronometro: number | undefined;
  let limite: number | undefined;
  let medidor: number | undefined;
  let segurando = false;
  let pulaOClique = false;
  let apertouEm = 0;
  let partida = { x: 0, y: 0 };
  const gravandoEl = caixa ? q('[data-gravando]', caixa)! : null;
  const trava = caixa ? q('[data-trava]', caixa)! : null;
  const ondaViva = caixa ? q('[data-onda-viva]', caixa)! : null;
  const mostrarGravacao = () => {
    if (!caixa || !gravandoEl || !trava) return;
    const sim = Boolean(modoDaGravacao);
    gravandoEl.hidden = !sim;
    q<HTMLElement>('[data-cancelar-gravacao]', gravandoEl)!.hidden = modoDaGravacao !== 'travado';
    trava.hidden = modoDaGravacao !== 'segurando';
    atualizarBotao();
  };
  const parar = (cancelar: boolean) => {
    cancelada = cancelar;
    segurando = false;
    if (gravador?.state === 'recording') gravador.stop();
    else {
      modoDaGravacao = undefined;
      mostrarGravacao();
    }
  };
  const travar = () => {
    if (!modoDaGravacao) return;
    modoDaGravacao = 'travado';
    segurando = false;
    mostrarGravacao();
    avisar('Gravando. Toque na seta para enviar, ou na lixeira para apagar.');
  };
  const comecar = async (como: 'segurando' | 'travado') => {
    if (!caixa || !campo || gravador?.state === 'recording' || modoDaGravacao) return;
    modoDaGravacao = como;
    mostrarGravacao();
    q('[data-relogio]', caixa)!.textContent = '0:00';
    let microfone: MediaStream;
    try {
      microfone = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      modoDaGravacao = undefined;
      mostrarGravacao();
      return avisar('O navegador não deixou usar o microfone. Confira a permissão nas configurações do navegador.', 'erro');
    }
    // O dedo já saiu enquanto o navegador perguntava do microfone: a gravação fica travada, para nada se perder
    if (como === 'segurando' && !segurando && modoDaGravacao === 'segurando') modoDaGravacao = 'travado';
    if (!modoDaGravacao) {
      for (const t of microfone.getTracks()) t.stop();
      return;
    }
    const formato = FORMATOS.find((f) => MediaRecorder.isTypeSupported(f));
    gravador = new MediaRecorder(microfone, { ...(formato ? { mimeType: formato } : {}), audioBitsPerSecond: BITS_POR_SEGUNDO });
    const pedacos: Blob[] = [];
    const quem = gravador;
    cancelada = false;
    quem.addEventListener('dataavailable', (e) => e.data.size && pedacos.push(e.data));
    quem.addEventListener('stop', async () => {
      for (const t of microfone.getTracks()) t.stop();
      clearInterval(cronometro);
      clearInterval(medidor);
      clearTimeout(limite);
      modoDaGravacao = undefined;
      mostrarGravacao();
      ondaViva?.replaceChildren();
      const duracao = (Date.now() - inicio) / 1000;
      if (cancelada) return avisar('Gravação apagada. Nada foi enviado.');
      const blob = new Blob(pedacos, { type: quem.mimeType || 'audio/webm' });
      if (duracao < 1 || !blob.size) return avisar('Segure o microfone para gravar e solte para enviar. Ou toque uma vez e grave sem segurar.');
      avisar('');
      await subirAudio(blob, duracao);
    });
    quem.start(1000);
    inicio = Date.now();
    cronometro = window.setInterval(() => (q('[data-relogio]', caixa)!.textContent = relogio((Date.now() - inicio) / 1000)), 500);
    limite = window.setTimeout(() => quem.state === 'recording' && quem.stop(), MINUTOS_POR_GRAVACAO * 60 * 1000);
    // A onda da voz ao vivo, quando o navegador deixa medir o som
    try {
      const som = new AudioContext();
      const analisador = som.createAnalyser();
      analisador.fftSize = 256;
      som.createMediaStreamSource(microfone).connect(analisador);
      const amostra = new Uint8Array(analisador.fftSize);
      medidor = window.setInterval(() => {
        analisador.getByteTimeDomainData(amostra);
        const pico = amostra.reduce((m, v) => Math.max(m, Math.abs(v - 128)), 0) / 128;
        const barra = document.createElement('i');
        barra.style.setProperty('--alt', String(Math.round(12 + Math.min(1, pico * 2.2) * 88)));
        ondaViva?.append(barra);
        while ((ondaViva?.children.length ?? 0) > 60) ondaViva?.firstElementChild?.remove();
      }, 120);
      quem.addEventListener('stop', () => void som.close());
    } catch {
      // Sem medidor, a gravação segue: só não tem a onda
    }
    mostrarGravacao();
    if (modoDaGravacao === 'travado') avisar('Gravando. Toque na seta para enviar, ou na lixeira para apagar.');
    else avisar('');
  };

  if (caixa && botao && campo) {
    botao.addEventListener('contextmenu', (e) => e.preventDefault());
    botao.addEventListener('pointerdown', (e) => {
      if (caixa.dataset.modo !== 'voz' || e.button !== 0) return;
      e.preventDefault();
      botao.setPointerCapture(e.pointerId);
      segurando = true;
      pulaOClique = true;
      apertouEm = Date.now();
      partida = { x: e.clientX, y: e.clientY };
      void comecar('segurando');
    });
    botao.addEventListener('pointermove', (e) => {
      if (!segurando || modoDaGravacao !== 'segurando') return;
      // Para o lado, cancela; para cima, trava
      if (e.clientX - partida.x < -90) parar(true);
      else if (e.clientY - partida.y < -70) travar();
    });
    const soltar = () => {
      if (!segurando) return;
      segurando = false;
      if (modoDaGravacao !== 'segurando') return;
      // Um toque curto trava a gravação; segurar e soltar envia
      if (Date.now() - apertouEm < TOQUE_MS) travar();
      else if (gravador?.state === 'recording') parar(false);
    };
    botao.addEventListener('pointerup', soltar);
    botao.addEventListener('pointercancel', soltar);
    botao.addEventListener('click', () => {
      if (pulaOClique) {
        pulaOClique = false;
        return;
      }
      const modo = caixa.dataset.modo;
      if (modo === 'texto') enviarTexto();
      else if (modo === 'confirma') confirmar();
      else if (modo === 'travado') parar(false);
      // Pelo teclado, o botão grava travado, sem segurar
      else if (modo === 'voz') void comecar('travado');
    });
    q('[data-cancelar-gravacao]', caixa)!.addEventListener('click', () => parar(true));
    atualizarBotao();
  }

  // --- As folhas (dialog): fecham pelo Esc, pelo "Fechar" e pelo toque fora ---
  const folhas = [...raiz.querySelectorAll<HTMLDialogElement>('dialog')];
  for (const folha of folhas) {
    for (const sair of folha.querySelectorAll('[data-folha-sair]')) sair.addEventListener('click', () => folha.close());
    folha.addEventListener('click', (e) => {
      if (e.target === folha && !folha.matches('[data-previa]')) folha.close();
    });
  }
  const abrir = (folha: HTMLDialogElement) => {
    if (typeof folha.showModal !== 'function' || folha.open) return;
    folha.showModal();
  };

  // --- O "+": fotos, câmera, áudio do celular, por outra pessoa ---
  const anexos = q<HTMLDialogElement>('[data-folha-anexos]')!;
  const porQuem = q<HTMLDialogElement>('[data-folha-por]')!;
  caixa?.querySelector('[data-anexar]')?.addEventListener('click', () => abrir(anexos));
  for (const opcao of anexos.querySelectorAll<HTMLButtonElement>('[data-anexo]')) {
    opcao.addEventListener('click', () => {
      anexos.close();
      if (opcao.dataset.anexo === 'por') return abrir(porQuem);
      q<HTMLInputElement>(`[data-arquivo="${opcao.dataset.anexo}"]`, pe)?.click();
    });
  }
  for (const b of porQuem.querySelectorAll<HTMLButtonElement>('[data-por]')) {
    b.addEventListener('click', () => {
      porQuem.close();
      escreverPor(b.dataset.por!);
    });
  }
  q<HTMLInputElement>('[data-arquivo="audio"]', pe)?.addEventListener('change', async (e) => {
    const entrada = e.currentTarget as HTMLInputElement;
    for (const arquivo of [...(entrada.files ?? [])]) await subirAudio(arquivo, await duracaoDoArquivo(arquivo), arquivo.name);
    entrada.value = '';
  });

  // --- A prévia das fotos: ver cada uma, escrever a legenda, passar, tirar e enviar ---
  const previa = q<HTMLDialogElement>('[data-previa]')!;
  const previaFoto = q<HTMLImageElement>('[data-previa-foto]', previa)!;
  const previaFila = q('[data-previa-fila]', previa)!;
  const previaLegenda = q<HTMLInputElement>('[data-previa-legenda]', previa)!;
  const previaConta = q('[data-previa-conta]', previa)!;
  const passos = [...previa.querySelectorAll<HTMLButtonElement>('[data-previa-passo]')];
  let escolhidas: { arquivo: File; url: string; legenda: string }[] = [];
  let atual = 0;
  const desenharPrevia = () => {
    const foto = escolhidas[atual];
    if (!foto) return previa.close();
    previaFoto.src = foto.url;
    previaLegenda.value = foto.legenda;
    previaConta.textContent = escolhidas.length > 1 ? `Foto ${atual + 1} de ${escolhidas.length}` : 'Foto';
    for (const b of passos) b.hidden = escolhidas.length < 2;
    passos[0]!.disabled = atual === 0;
    passos[1]!.disabled = atual === escolhidas.length - 1;
    const minis = escolhidas.map((f, i) => {
      const mini = Object.assign(document.createElement('button'), { type: 'button', className: 'papo-previa__mini' });
      mini.setAttribute('aria-label', `Foto ${i + 1}${f.legenda ? `: ${f.legenda}` : ''}`);
      if (i === atual) mini.setAttribute('aria-current', 'true');
      mini.append(Object.assign(document.createElement('img'), { src: f.url, alt: '' }));
      mini.addEventListener('click', () => irPara(i));
      return mini;
    });
    const mais = Object.assign(document.createElement('button'), { type: 'button', className: 'papo-previa__mini' });
    mais.setAttribute('aria-label', 'Escolher mais fotos');
    mais.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
    mais.addEventListener('click', () => q<HTMLInputElement>('[data-arquivo="foto"]', pe)?.click());
    previaFila.replaceChildren(...minis, mais);
  };
  const irPara = (n: number) => {
    if (escolhidas[atual]) escolhidas[atual]!.legenda = previaLegenda.value.trim();
    atual = Math.max(0, Math.min(escolhidas.length - 1, n));
    desenharPrevia();
  };
  const soltarPrevia = () => {
    for (const f of escolhidas) URL.revokeObjectURL(f.url);
    escolhidas = [];
  };
  const escolher = (e: Event) => {
    const entrada = e.currentTarget as HTMLInputElement;
    const novas = [...(entrada.files ?? [])].filter((f) => f.type.startsWith('image/') || !f.type);
    entrada.value = '';
    if (!novas.length) return;
    if (escolhidas[atual]) escolhidas[atual]!.legenda = previaLegenda.value.trim();
    const primeira = escolhidas.length;
    escolhidas.push(...novas.map((arquivo) => ({ arquivo, url: URL.createObjectURL(arquivo), legenda: '' })));
    atual = primeira;
    abrir(previa);
    desenharPrevia();
    previaLegenda.focus();
  };
  q<HTMLInputElement>('[data-arquivo="foto"]', pe)?.addEventListener('change', escolher);
  q<HTMLInputElement>('[data-arquivo="camera"]', pe)?.addEventListener('change', escolher);
  for (const b of passos) b.addEventListener('click', () => irPara(atual + Number(b.dataset.previaPasso)));
  previaLegenda.addEventListener('input', () => {
    if (escolhidas[atual]) escolhidas[atual]!.legenda = previaLegenda.value;
  });
  q('[data-previa-tirar]', previa)!.addEventListener('click', () => {
    const [fora] = escolhidas.splice(atual, 1);
    if (fora) URL.revokeObjectURL(fora.url);
    atual = Math.min(atual, escolhidas.length - 1);
    desenharPrevia();
  });
  q('[data-previa-fechar]', previa)!.addEventListener('click', () => previa.close());
  previa.addEventListener('close', () => {
    // Fechada sem enviar: as fotos escolhidas são soltas
    if (escolhidas.length) soltarPrevia();
  });
  previa.addEventListener('keydown', (e) => {
    if (e.target === previaLegenda && e.key === 'Enter') {
      e.preventDefault();
      void enviarFotos();
    } else if (e.target !== previaLegenda && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) irPara(atual + (e.key === 'ArrowRight' ? 1 : -1));
  });
  const enviarFotos = () => {
    if (escolhidas[atual]) escolhidas[atual]!.legenda = previaLegenda.value.trim();
    const fotos = escolhidas;
    escolhidas = [];
    previa.close();
    if (!fotos.length) return;
    // Cada foto entra na conversa na hora, com a legenda, e sobe uma por vez; a lista é gravada no fim
    const quem = por;
    const pares = fotos.map((f, i) => {
      const li = novoBalao('foto');
      // A resposta vai na primeira foto
      if (i === 0) citarEm(li);
      li.dataset.subindo = '';
      const figura = q('[data-foto]', li)!;
      q<HTMLImageElement>('img', figura)!.src = f.url;
      if (f.legenda) {
        figura.dataset.legenda = f.legenda;
        figura.append(Object.assign(document.createElement('figcaption'), { textContent: f.legenda }));
        q<HTMLImageElement>('img', figura)!.alt = f.legenda;
      }
      return { f, li, figura };
    });
    mostrar(pares.at(-1)!.li);
    // Uma por vez, pela fila; a lista é gravada quando a última que estava na fila sobe
    for (const { f, li, figura } of pares) {
      const subir = fotoParaEnviar(f.arquivo);
      porNaFila(filaDasFotos, li, async (aoAndar) => {
        const r = await subir(aoAndar);
        figura.dataset.fotoId = String(r.id);
        delete li.dataset.subindo;
        arrumar();
        void gravar(quem);
      });
    }
  };
  q('[data-previa-enviar]', previa)!.addEventListener('click', () => void enviarFotos());

  // --- As ações de uma mensagem: reagir, responder, copiar, editar, apagar ---
  const acoes = q<HTMLDialogElement>('[data-folha-acoes]')!;
  const apagar = q<HTMLDialogElement>('[data-folha-apagar]')!;
  let alvo: HTMLElement | undefined;
  const responderA = (li: HTMLElement) => abrirFaixa({ modo: 'resposta', citaId: Number(li.dataset.id), quem: li.dataset.nome ?? '', resumo: resumoDe(li) }, li.dataset.nome ?? '', resumoDe(li));
  const resumoDe = (li: HTMLElement) => resumoDaMensagem({ tipo: li.dataset.tipo as TipoDeMensagem, texto: q('[data-texto]', li)?.textContent ?? '' });
  const abrirAcoes = (li: HTMLElement) => {
    if (li.hasAttribute('data-apagada') || li.hasAttribute('data-indo') || !li.dataset.id) return;
    alvo = li;
    const tipo = li.dataset.tipo;
    const posso = li.hasAttribute('data-posso') && Boolean(caixa);
    const guardada = li.hasAttribute('data-guardada');
    q('[data-folha-trecho]', acoes)!.textContent = `${li.dataset.nome}: ${resumoDe(li)}`;
    const mostra: Record<string, boolean> = {
      // Qualquer mensagem responde a qualquer mensagem publicada (MEM-36): de outra pessoa ou de quem olha
      responder: Boolean(caixa) && !guardada,
      copiar: tipo === 'texto' && Boolean(navigator.clipboard),
      editar: posso && tipo === 'texto',
      legenda: posso && tipo === 'foto',
      transcricao: posso && tipo === 'audio',
      particular: !li.hasAttribute('data-posso'),
      compartilhar: !guardada,
      apagar: posso,
    };
    for (const item of acoes.querySelectorAll<HTMLElement>('[data-fazer]')) item.hidden = !mostra[item.dataset.fazer!];
    const particular = q<HTMLAnchorElement>('[data-fazer="particular"]', acoes)!;
    particular.href = `/memorias/${encodeURIComponent(memoria)}/recado?relato=${li.dataset.relato}`;
    const reagir = q('[data-folha-reagir]', acoes)!;
    reagir.hidden = guardada;
    const minhas = (li.dataset.minhasReacoes ?? '').split(' ');
    for (const b of reagir.querySelectorAll<HTMLButtonElement>('[data-reagir]')) b.setAttribute('aria-pressed', minhas.includes(b.dataset.reagir!) ? 'true' : 'false');
    const quem = q('[data-folha-quem]', acoes)!;
    quem.replaceChildren(...[...(q('[data-quem-marcou]', li)?.children ?? [])].map((x) => x.cloneNode(true)));
    quem.hidden = quem.children.length === 0;
    abrir(acoes);
  };
  // Com mouse ou teclado, a seta do balão; o número das reações também abre
  fio.addEventListener('click', (e) => {
    const b = e.target instanceof Element ? e.target.closest('[data-acoes], [data-reacoes-da-mensagem]') : null;
    const li = b?.closest<HTMLElement>('[data-msg]');
    if (li) abrirAcoes(li);
  });
  // No toque, segurar o balão; o botão direito do mouse faz o mesmo
  let segurar: number | undefined;
  let onde = { x: 0, y: 0 };
  let abriuSegurando = false;
  fio.addEventListener('pointerdown', (e) => {
    const corpo = e.target instanceof Element ? e.target.closest('[data-corpo]') : null;
    const li = corpo?.closest<HTMLElement>('[data-msg]');
    if (!li || e.pointerType === 'mouse') return;
    onde = { x: e.clientX, y: e.clientY };
    clearTimeout(segurar);
    segurar = window.setTimeout(() => {
      abriuSegurando = true;
      abrirAcoes(li);
    }, SEGURAR_MS);
  });
  const desistir = () => clearTimeout(segurar);
  fio.addEventListener('pointermove', (e) => {
    if (Math.hypot(e.clientX - onde.x, e.clientY - onde.y) > 10) desistir();
  });
  for (const fim of ['pointerup', 'pointercancel', 'pointerleave']) fio.addEventListener(fim, desistir);
  addEventListener('scroll', desistir, { passive: true });
  // O toque que abriu as ações não abre também a foto nem toca o áudio
  fio.addEventListener(
    'click',
    (e) => {
      if (!abriuSegurando) return;
      abriuSegurando = false;
      e.preventDefault();
      e.stopPropagation();
    },
    true,
  );
  fio.addEventListener('contextmenu', (e) => {
    const li = e.target instanceof Element ? e.target.closest('[data-corpo]')?.closest<HTMLElement>('[data-msg]') : null;
    if (!li) return;
    e.preventDefault();
    abrirAcoes(li);
  });

  // Deslizar o balão para a direita responde, como no WhatsApp (MEM-36). Só no toque e só de lado: a rolagem
  // continua sendo a do aparelho (o balão tem touch-action: pan-y). Com movimento reduzido, o balão não anda
  const LIMIAR_DO_GESTO = 64;
  let gesto: { li: HTMLElement; x: number; y: number; dx: number } | undefined;
  const soltarGesto = () => {
    if (!gesto) return;
    const { li, dx } = gesto;
    gesto = undefined;
    li.style.removeProperty('transform');
    li.removeAttribute('data-deslizando');
    if (dx >= LIMIAR_DO_GESTO && caixa && !li.hasAttribute('data-guardada')) responderA(li);
  };
  fio.addEventListener('pointerdown', (e) => {
    const li = e.target instanceof Element ? e.target.closest('[data-corpo]')?.closest<HTMLElement>('[data-msg]') : null;
    if (!li || e.pointerType !== 'touch' || !li.dataset.id || li.hasAttribute('data-apagada')) return;
    gesto = { li, x: e.clientX, y: e.clientY, dx: 0 };
  });
  fio.addEventListener('pointermove', (e) => {
    if (!gesto) return;
    const dx = e.clientX - gesto.x;
    const dy = Math.abs(e.clientY - gesto.y);
    if (dy > 24 && dy > dx) return void (gesto = undefined);
    gesto.dx = Math.max(0, dx);
    if (gesto.dx > 8) {
      gesto.li.dataset.deslizando = '';
      if (!calmo.matches) gesto.li.style.transform = `translateX(${Math.min(gesto.dx, LIMIAR_DO_GESTO + 16)}px)`;
    }
  });
  for (const fim of ['pointerup', 'pointercancel']) fio.addEventListener(fim, soltarGesto);

  // Reagir: uma reação por pessoa em cada mensagem, como no WhatsApp; tocar na mesma tira
  const desenharReacoes = (li: HTMLElement, r: ResumoDasReacoes) => {
    li.dataset.minhasReacoes = r.minhas.join(' ');
    const chip = q('[data-reacoes-da-mensagem]', li)!;
    chip.hidden = r.total === 0;
    chip.setAttribute('aria-label', `${r.total === 1 ? '1 reação' : `${r.total} reações`}. Ver quem marcou`);
    q('[data-conta]', chip)!.textContent = r.total > 1 ? String(r.total) : '';
    q('[data-icones]', chip)!.replaceChildren(
      ...r.recebidas.map((x) => {
        const origem = q(`[data-reagir="${x.simbolo}"] svg`, acoes)!;
        return origem.cloneNode(true);
      }),
    );
    q('[data-quem-marcou]', li)!.replaceChildren(
      ...r.recebidas.map((x) => {
        const item = Object.assign(document.createElement('li'), { textContent: `${x.nome}: ${x.quem}` });
        item.dataset.simbolo = x.simbolo;
        return item;
      }),
    );
  };
  // Diz o estado que quer (quero): a rota não desfaz o toque mandado duas vezes (MEM-62)
  const reagir = async (li: HTMLElement, simbolo: string, quero: 'marcar' | 'desmarcar'): Promise<ResumoDasReacoes | undefined> => {
    const dados = new FormData();
    dados.set('acao', 'reagir');
    dados.set('memoria', memoria);
    dados.set('alvo', 'mensagem');
    dados.set('alvoId', li.dataset.id ?? '');
    dados.set('simbolo', simbolo);
    dados.set('quero', quero);
    const r = await pedirJson<{ resumo?: ResumoDasReacoes }>('/api/reacoes', { method: 'POST', headers: { Accept: 'application/json' }, body: dados });
    if (!r.resumo) throw new Falha('servidor', FRASES.servidor);
    return r.resumo;
  };
  for (const b of acoes.querySelectorAll<HTMLButtonElement>('[data-reagir]')) {
    b.addEventListener('click', async () => {
      const li = alvo;
      acoes.close();
      if (!li) return;
      const simbolo = b.dataset.reagir!;
      const minhas = (li.dataset.minhasReacoes ?? '').split(' ').filter(Boolean);
      try {
        // A que a pessoa tinha sai, e a nova entra; a mesma, só sai
        let resumo: ResumoDasReacoes | undefined;
        for (const antiga of minhas) resumo = await reagir(li, antiga, 'desmarcar');
        if (!minhas.includes(simbolo)) resumo = await reagir(li, simbolo, 'marcar');
        if (resumo) desenharReacoes(li, resumo);
      } catch (e) {
        avisar(paraFalha(e).frase, 'erro');
      }
    });
  }
  for (const item of acoes.querySelectorAll<HTMLElement>('[data-fazer]')) {
    if (item instanceof HTMLAnchorElement) continue;
    item.addEventListener('click', () => {
      const li = alvo;
      acoes.close();
      if (!li) return;
      const fazer = item.dataset.fazer;
      if (fazer === 'copiar') {
        void navigator.clipboard.writeText(q('[data-texto]', li)?.textContent ?? '').then(
          () => avisar('Mensagem copiada.'),
          () => avisar('Não consegui copiar a mensagem.', 'erro'),
        );
        return;
      }
      if (!campo) return;
      if (fazer === 'responder') responderA(li);
      else if (fazer === 'editar') {
        campo.value = q('[data-texto]', li)?.textContent ?? '';
        abrirFaixa({ modo: 'edicao', li }, 'Editar mensagem', campo.value);
      } else if (fazer === 'legenda') {
        campo.value = q('[data-foto]', li)?.dataset.legenda ?? '';
        abrirFaixa({ modo: 'legenda', li }, 'Legenda da foto', campo.value || 'Escreva a legenda e toque no botão para guardar.');
      } else if (fazer === 'transcricao') {
        campo.value = q('[data-audio]', li)?.dataset.transcricao ?? '';
        abrirFaixa({ modo: 'transcricao', li }, 'Transcrição do áudio', 'O que é dito no áudio, para quem preferir ler.');
      } else if (fazer === 'apagar') abrir(apagar);
    });
  }
  // Apagar: a mensagem sai para todo mundo e o lugar dela fica, "Você apagou esta mensagem". Apagar a última pode: a
  // lista vai vazia (MEM-36). Enquanto vai, o relógio; o lugar só aparece depois de gravado (achado B). As citações
  // dela, nos balões já desenhados, somem na hora (achado C). Apagar uma entre as guardadas do rascunho de antes não
  // publica nada (achado A), e apagar a única guardada é descartar o rascunho, que vai para a lixeira
  const apagarMensagem = async (li: HTMLElement) => {
    const quem = li.dataset.por!;
    if (li.hasAttribute('data-guardada') && daPessoa(quem).length === 1) {
      q<HTMLFormElement>('form[data-aviso-guardadas]', pe)?.requestSubmit();
      return;
    }
    // A mensagem que não foi enviada (e não está indo agora) não chegou ao banco: apagar é descartar, aqui mesmo, sem
    // rede, e a cópia da aba sai junto (revisão MEM-63)
    if (!li.dataset.id && q('[data-sinal]', li)?.dataset.sinal === 'falhou') {
      li.remove();
      regravarAba(quem);
      arrumar();
      return;
    }
    li.querySelector('audio')?.pause();
    li.dataset.apagada = '';
    sinal(li, 'indo');
    const ok = await gravar(quem, { vazia: true, publicar: false });
    if (!ok) {
      delete li.dataset.apagada;
      sinal(li, li.hasAttribute('data-guardada') ? 'guardada' : 'enviada');
      tentarAqui(li, false);
      avisar('A mensagem não foi apagada.', 'erro', () => void apagarMensagem(li));
      return;
    }
    if (li.hasAttribute('data-guardada')) {
      // No rascunho, a guardada sai da tela: ninguém além de quem escreve chegou a vê-la
      li.remove();
    } else {
      li.classList.add('balao--apagada');
      const corpo = q('[data-corpo]', li)!;
      for (const filho of [...corpo.children]) if (!filho.matches('.balao__nome, .balao__pe')) filho.remove();
      const dito = Object.assign(document.createElement('p'), { className: 'balao__texto balao__texto--apagada', textContent: 'Você apagou esta mensagem' });
      q('.balao__pe', corpo)!.before(dito);
      q('[data-sinal]', li)?.remove();
      q<HTMLElement>('[data-editada]', li)?.setAttribute('hidden', '');
      q<HTMLElement>('[data-reacoes-da-mensagem]', li)!.hidden = true;
      li.removeAttribute('data-posso');
      li.removeAttribute('data-cita-id');
      li.removeAttribute('data-indo');
      const id = li.dataset.id;
      if (id) {
        for (const outro of fio.querySelectorAll<HTMLElement>(`[data-msg][data-cita-id="${CSS.escape(id)}"]`)) {
          q('.balao__cita', outro)?.remove();
          outro.removeAttribute('data-cita-id');
        }
      }
    }
    arrumar();
    atualizarAlto();
    campo?.focus();
  };
  q('[data-apagar-de-vez]', apagar)!.addEventListener('click', () => {
    const li = alvo;
    apagar.close();
    if (li) void apagarMensagem(li);
  });

  // O rascunho de antes do envio direto: "Enviar agora" manda as mensagens guardadas
  q('[data-enviar-guardadas]', pe)?.removeAttribute('hidden');
  q('[data-enviar-guardadas]', pe)?.addEventListener('click', () => {
    for (const li of daPessoa(eu)) if (li.hasAttribute('data-guardada')) sinal(li, 'indo');
    void gravar(eu);
  });

  // "Contar como foi", no alto da página: desce até a caixa e põe o foco nela
  for (const ir of document.querySelectorAll<HTMLAnchorElement>('[data-ir-contar]')) {
    ir.addEventListener('click', (e) => {
      if (!campo) return;
      e.preventDefault();
      pe.scrollIntoView({ block: 'end', behavior: calmo.matches ? 'instant' : 'smooth' });
      campo.focus({ preventScroll: true });
    });
  }
  // Quem chega com #contar, ou escrevendo por alguém (?por=), já chega na caixa
  if (raiz.dataset.porDeSaida) escreverPor(raiz.dataset.porDeSaida);
  if ((location.hash === '#contar' || raiz.dataset.porDeSaida) && campo) {
    pe.scrollIntoView({ block: 'end', behavior: 'instant' });
    campo.focus({ preventScroll: true });
  }
  // O que ficou guardado na aba volta para a conversa, nos balões de quem o escreveu, como "Não foi enviada", com
  // "Tentar de novo". O texto que a página já traz gravado (a resposta que se perdeu) não volta em dobro
  descartarAlheias();
  const quemTem = new Set<string>([eu, ...[...raiz.querySelectorAll<HTMLTemplateElement>('template[data-retrato-de]')].map((t) => t.dataset.retratoDe!)]);
  for (const quem of quemTem) {
    let guardado: Pendente | undefined;
    try {
      guardado = JSON.parse(lerDaAba(chaveDoPendente(quem)) ?? 'null') ?? undefined;
    } catch {
      guardado = undefined;
    }
    if (!guardado || !Array.isArray(guardado.textos)) continue;
    const jaGravados = new Set(daPessoa(quem).filter((li) => li.dataset.id).map((li) => q('[data-texto]', li)?.textContent?.trim()));
    const voltam = guardado.textos.filter((t) => typeof t?.texto === 'string' && t.texto.trim() && !jaGravados.has(t.texto.trim()));
    if (!voltam.length) {
      apagarDaAba(chaveDoPendente(quem));
      continue;
    }
    if (guardado.envio) envioDaAba.set(quem, guardado.envio);
    const lis = voltam.map((t) => {
      const li = novoBalao('texto', quem);
      q('[data-texto]', li)!.textContent = t.texto.trim();
      if (t.citaId) li.dataset.citaId = String(t.citaId);
      return li;
    });
    const tentar = () => {
      for (const li of lis) {
        if (li.hasAttribute('data-indo')) sinal(li, 'indo');
        tentarAqui(li, false);
      }
      avisar('');
      void gravar(quem);
    };
    for (const li of lis) {
      sinal(li, 'falhou');
      tentarAqui(li, true, tentar);
    }
    avisar(FRASES.naoEnviado, 'erro', tentar);
  }
  // Sair com um envio no meio: o navegador pergunta antes
  addEventListener('beforeunload', (e) => {
    if (enviando() || gravando || gravador?.state === 'recording') e.preventDefault();
  });
  arrumar();
}

/** A conversa que outra aba mudou: o 409 da gravação (revisão MEM-37, achado O) */
class Conflito extends Error {
  /** a frase da rota, que a pessoa lê */
  constructor(readonly frase: string) {
    super(frase);
  }
}

/**
 * A onda de um áudio, do som de verdade: os picos de cada pedaço, de 25 a 100, como as barras da onda desenhada.
 * Nada, se o navegador não souber abrir o formato (aí a onda desenhada fica).
 */
async function ondaDoSom(fonte: string | Blob, quantas: number): Promise<number[] | undefined> {
  try {
    const bytes = typeof fonte === 'string' ? await (await fetch(fonte)).arrayBuffer() : await fonte.arrayBuffer();
    const som = new AudioContext();
    const decodificado = await som.decodeAudioData(bytes);
    void som.close();
    const dados = decodificado.getChannelData(0);
    const pedaco = Math.max(1, Math.floor(dados.length / quantas));
    const picos = Array.from({ length: quantas }, (_, i) => {
      let pico = 0;
      for (let j = i * pedaco; j < Math.min(dados.length, (i + 1) * pedaco); j += 16) pico = Math.max(pico, Math.abs(dados[j]!));
      return pico;
    });
    const maior = Math.max(...picos) || 1;
    return picos.map((p) => Math.round(25 + (p / maior) * 75));
  } catch {
    return undefined;
  }
}

/** A duração de um arquivo de áudio, lida pelo próprio navegador (se ele souber abrir o formato) */
function duracaoDoArquivo(arquivo: File): Promise<number | null> {
  return new Promise((resolver) => {
    const tocador = document.createElement('audio');
    const endereco = URL.createObjectURL(arquivo);
    const fim = (valor: number | null) => {
      URL.revokeObjectURL(endereco);
      resolver(valor);
    };
    tocador.preload = 'metadata';
    tocador.onloadedmetadata = () => fim(Number.isFinite(tocador.duration) ? tocador.duration : null);
    tocador.onerror = () => fim(null);
    setTimeout(() => fim(null), 4000);
    tocador.src = endereco;
  });
}
