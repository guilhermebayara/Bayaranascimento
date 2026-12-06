// O módulo único dos recados de estado (src/lib/cliente/estado.ts; MEM-62, a aplicação da E4, Gui 24/11):
// a frase de cada falha, a ação com o relógio simulado (nada antes de 400 ms, o sinal depois), a marca que volta
// na recusa, a fila dos envios e o que vai sozinho quando a rede volta. Sem navegador: o document e o navigator
// são simulados, como em explorar-troca.test.ts, e as linhas são falsas (gravam o que mostraram).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ESPERA_CURTA_MS, FRASES, Falha, _recomecarRede, agir, estaSemRede, falhaDaResposta, paraFalha, pedir, redeVoltou, type Linha } from '../src/lib/cliente/estado';
import { criarFila, type Envio } from '../src/lib/cliente/estado-envios';

type Mostrado = { estado: string; texto: string; tentar?: () => void };

/** Uma linha falsa: guarda cada estado mostrado, e o "Tentar de novo" de cada um */
function linhaFalsa(): Linha & { vistos: Mostrado[]; ultimo(): Mostrado | undefined } {
  const vistos: Mostrado[] = [];
  let estado: string | null = null;
  return {
    el: {} as HTMLElement,
    get estado() {
      return estado as Linha['estado'];
    },
    mostrar(e, texto = '', opcoes = {}) {
      estado = e;
      vistos.push({ estado: e, texto, tentar: opcoes.tentar });
    },
    limpar() {
      estado = null;
      vistos.push({ estado: 'limpa', texto: '' });
    },
    vistos,
    ultimo: () => vistos.at(-1),
  };
}

let voz: { textContent: string };
let rede: { onLine: boolean };

function controleFalso() {
  const atributos = new Set<string>();
  return {
    setAttribute: (nome: string) => atributos.add(nome),
    removeAttribute: (nome: string) => atributos.delete(nome),
    tem: (nome: string) => atributos.has(nome),
  };
}

beforeEach(() => {
  voz = { textContent: '' };
  rede = { onLine: true };
  vi.stubGlobal('document', {
    querySelector: (seletor: string) => (seletor.includes('data-voz') && !seletor.startsWith('dialog') ? voz : null),
    documentElement: { dataset: {} as Record<string, string> },
  });
  vi.stubGlobal('navigator', rede);
  _recomecarRede();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const umInstante = () => new Promise((r) => setTimeout(r, 0));

describe('a frase de cada falha', () => {
  it('sem rede: o fetch que rejeita vira "Sem conexão."', () => {
    const f = paraFalha(new TypeError('Failed to fetch'));
    expect([f.tipo, f.frase]).toEqual(['sem-rede', FRASES.semRede]);
  });

  it('o aparelho fora do ar é sem rede, seja qual for o erro', () => {
    rede.onLine = false;
    expect(paraFalha(new Error('qualquer')).tipo).toBe('sem-rede');
  });

  it('outro erro é do servidor, com a frase geral e nada técnico', () => {
    const f = paraFalha(new Error('SyntaxError: Unexpected token < in JSON'));
    expect([f.tipo, f.frase]).toEqual(['servidor', FRASES.servidor]);
  });

  it('502 é do servidor', async () => {
    const f = await falhaDaResposta(new Response('<html>Bad gateway</html>', { status: 502 }));
    expect([f.tipo, f.frase]).toEqual(['servidor', FRASES.servidor]);
  });

  it('a recusa traz a frase da rota', async () => {
    const f = await falhaDaResposta(new Response(JSON.stringify({ erro: 'Esta memória já saiu da lixeira.' }), { status: 400 }));
    expect([f.tipo, f.frase]).toEqual(['recusa', 'Esta memória já saiu da lixeira.']);
  });

  it('a recusa sem frase da rota fica com a geral', async () => {
    const f = await falhaDaResposta(new Response(JSON.stringify({}), { status: 403 }));
    expect([f.tipo, f.frase]).toEqual(['recusa', FRASES.recusa]);
  });

  it('a página de erro em HTML com 4xx é do servidor (não é uma recusa que a pessoa entenda)', async () => {
    const f = await falhaDaResposta(new Response('<html></html>', { status: 404 }));
    expect(f.tipo).toBe('servidor');
  });

  it('pedir devolve a resposta boa e transforma o resto em Falha', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('ok', { status: 200 })));
    expect((await pedir('/x')).status).toBe(200);
    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new TypeError('Load failed'))));
    await expect(pedir('/x')).rejects.toMatchObject({ tipo: 'sem-rede' });
    vi.stubGlobal('fetch', vi.fn(async () => new Response('', { status: 503 })));
    await expect(pedir('/x')).rejects.toBeInstanceOf(Falha);
  });
});

describe('agir, com o relógio simulado', () => {
  it('nada além do tocado antes de 400 ms; depois, o sinal ao lado do controle e a frase', async () => {
    vi.useFakeTimers();
    const linha = linhaFalsa();
    const controle = controleFalso();
    let soltar!: (v: string) => void;
    const indo = agir({ linha, controle: controle as unknown as HTMLElement, demorando: 'Buscando…', fazer: () => new Promise<string>((r) => (soltar = r)) });
    expect(linha.vistos.map((v) => v.estado)).toEqual(['esperando']);
    vi.advanceTimersByTime(ESPERA_CURTA_MS - 1);
    expect(controle.tem('data-demorando')).toBe(false);
    expect(linha.vistos.map((v) => v.estado)).toEqual(['esperando']);
    vi.advanceTimersByTime(1);
    expect(controle.tem('data-demorando')).toBe(true);
    expect(linha.ultimo()).toMatchObject({ estado: 'demorando', texto: 'Buscando…' });
    soltar('pronto');
    await indo;
    expect(controle.tem('data-demorando')).toBe(false);
    expect(linha.ultimo()?.estado).toBe('limpa');
  });

  it('a resposta que chega antes de 400 ms não mostra espera nenhuma', async () => {
    vi.useFakeTimers();
    const linha = linhaFalsa();
    await agir({ linha, demorando: 'Buscando…', fazer: async () => 1 });
    vi.advanceTimersByTime(5000);
    expect(linha.vistos.some((v) => v.estado === 'demorando')).toBe(false);
  });

  it('sem espera (a resposta é do próprio aparelho): nem o sinal', async () => {
    vi.useFakeTimers();
    const linha = linhaFalsa();
    const indo = agir({ linha, semEspera: true, demorando: 'Buscando…', fazer: () => new Promise<number>(() => {}) });
    vi.advanceTimersByTime(5000);
    expect(linha.vistos.some((v) => v.estado === 'demorando')).toBe(false);
    void indo;
  });

  it('a recusa desfaz a marca e fica com a frase da rota, sem "Tentar de novo"', async () => {
    const linha = linhaFalsa();
    const desfeita = vi.fn();
    await agir({ linha, marcar: () => desfeita, fazer: async () => Promise.reject(new Falha('recusa', 'Você já reagiu assim.')) });
    expect(desfeita).toHaveBeenCalledTimes(1);
    expect(linha.ultimo()).toMatchObject({ estado: 'recusado', texto: 'Você já reagiu assim.', tentar: undefined });
  });

  it('a falha do servidor deixa a escolha de pé, com "Tentar de novo", e tentar não marca de novo', async () => {
    const linha = linhaFalsa();
    const marcar = vi.fn(() => () => {});
    let vezes = 0;
    await agir({ linha, marcar, fazer: async () => (vezes++ ? 'ok' : Promise.reject(new Falha('servidor', FRASES.servidor))) });
    expect(linha.ultimo()).toMatchObject({ estado: 'falhou', texto: FRASES.servidor });
    linha.ultimo()!.tentar!();
    await umInstante();
    expect(vezes).toBe(2);
    expect(marcar).toHaveBeenCalledTimes(1);
    expect(linha.ultimo()?.estado).toBe('limpa');
  });

  it('o que precisa da pessoa, sem rede: "Tentar de novo", e nada vai sozinho', async () => {
    const linha = linhaFalsa();
    const fazer = vi.fn(async () => Promise.reject(new TypeError('Failed to fetch')));
    await agir({ linha, fazer });
    expect(linha.ultimo()).toMatchObject({ estado: 'falhou', texto: FRASES.semRedeTente });
    expect(linha.ultimo()?.tentar).toBeTypeOf('function');
    redeVoltou();
    await umInstante();
    expect(fazer).toHaveBeenCalledTimes(1);
  });

  it('a ação de uma escolha que já não vale não mostra nada', async () => {
    const linha = linhaFalsa();
    await agir({ linha, vale: () => false, fazer: async () => Promise.reject(new Falha('servidor', FRASES.servidor)) });
    expect(linha.vistos.some((v) => v.estado === 'falhou')).toBe(false);
  });
});

describe('o que é leve vai sozinho quando a rede volta', () => {
  it('fica de pé com "Tentar de novo" à vista e vai uma vez quando a rede volta', async () => {
    const linha = linhaFalsa();
    let vezes = 0;
    const fazer = vi.fn(async () => (vezes++ ? 'ok' : Promise.reject(new TypeError('Failed to fetch'))));
    await agir({ linha, leve: true, chave: 'teste:a', fazer });
    expect(estaSemRede()).toBe(true);
    expect(linha.ultimo()).toMatchObject({ estado: 'sem-rede', texto: FRASES.semRedeEspera });
    expect(linha.ultimo()?.tentar).toBeTypeOf('function');
    redeVoltou();
    await umInstante();
    expect(fazer).toHaveBeenCalledTimes(2);
    // Uma vez só: a rede caindo e voltando de novo não repete
    redeVoltou();
    await umInstante();
    expect(fazer).toHaveBeenCalledTimes(2);
  });

  it('a pessoa tocou de novo no mesmo lugar: a antiga não vai mais quando a rede volta', async () => {
    const antiga = vi.fn(async () => Promise.reject(new TypeError('Failed to fetch')));
    await agir({ linha: linhaFalsa(), leve: true, chave: 'teste:b', fazer: antiga });
    const nova = vi.fn(async () => 'ok');
    await agir({ linha: linhaFalsa(), leve: true, chave: 'teste:b', fazer: nova });
    redeVoltou();
    await umInstante();
    expect(antiga).toHaveBeenCalledTimes(1);
    expect(nova).toHaveBeenCalledTimes(1);
  });

  it('a pessoa tocou em "Tentar de novo" antes da rede voltar: vai uma vez, e a volta da rede não repete', async () => {
    const linha = linhaFalsa();
    let vezes = 0;
    const fazer = vi.fn(async () => (vezes++ ? 'ok' : Promise.reject(new TypeError('Failed to fetch'))));
    await agir({ linha, leve: true, chave: 'teste:c', fazer });
    linha.ultimo()!.tentar!();
    await umInstante();
    redeVoltou();
    await umInstante();
    expect(fazer).toHaveBeenCalledTimes(2);
  });
});

describe('o que prova que a rede voltou', () => {
  it('a ação montada no aparelho, sem pedido (semEspera), não tira o aviso de rede', async () => {
    await agir({ linha: linhaFalsa(), fazer: async () => Promise.reject(new TypeError('Failed to fetch')) });
    expect(estaSemRede()).toBe(true);
    await agir({ linha: linhaFalsa(), semEspera: true, fazer: async () => 'montada' });
    expect(estaSemRede()).toBe(true);
  });

  it('nem um pedido que deu certo enquanto o aparelho ainda diz que está fora do ar', async () => {
    await agir({ linha: linhaFalsa(), fazer: async () => Promise.reject(new TypeError('Failed to fetch')) });
    rede.onLine = false;
    await agir({ linha: linhaFalsa(), fazer: async () => 'ok' });
    expect(estaSemRede()).toBe(true);
    rede.onLine = true;
    await agir({ linha: linhaFalsa(), fazer: async () => 'ok' });
    expect(estaSemRede()).toBe(false);
  });
});

describe('a fila dos envios', () => {
  const FOTO = { um: 'foto', artigo: 'a', plural: 'fotos' } as const;

  /** Um envio que responde como a lista manda, na ordem das tentativas */
  function envio(respostas: ('ok' | Falha)[], registro: string[], nome: string): Envio & { linha: ReturnType<typeof linhaFalsa> } {
    const linha = linhaFalsa();
    return {
      linha,
      async enviar(aoAndar) {
        registro.push(nome);
        aoAndar(0.5);
        const r = respostas.shift() ?? 'ok';
        if (r !== 'ok') throw r;
      },
    };
  }
  const caiu = () => new Falha('sem-rede', FRASES.caiuNoMeio);

  it('conta quanto falta e sobe uma por vez', async () => {
    const resumo = linhaFalsa();
    const fila = criarFila(resumo, FOTO);
    const feitos: string[] = [];
    for (const n of ['1', '2', '3']) fila.por(envio([], feitos, n));
    expect(fila.resumo()).toMatch(/^Enviando a foto \d de 3\.$/);
    await vi.waitFor(() => expect(fila.ocupada()).toBe(false));
    expect(feitos).toEqual(['1', '2', '3']);
    expect(resumo.vistos.some((v) => v.texto === 'Enviando a foto 2 de 3')).toBe(true);
    expect(resumo.ultimo()).toMatchObject({ estado: 'feito', texto: '3 fotos enviadas.' });
  });

  it('a que cai no meio volta para o fim da fila uma vez, e as outras seguem', async () => {
    const resumo = linhaFalsa();
    const fila = criarFila(resumo, FOTO);
    const feitos: string[] = [];
    fila.por(envio(['ok'], feitos, '1'));
    fila.por(envio([caiu(), 'ok'], feitos, '2'));
    fila.por(envio(['ok'], feitos, '3'));
    await vi.waitFor(() => expect(fila.ocupada()).toBe(false));
    expect(feitos).toEqual(['1', '2', '3', '2']);
    expect(fila.faltam()).toBe(0);
    expect(resumo.ultimo()).toMatchObject({ estado: 'feito', texto: '3 fotos enviadas.' });
  });

  it('se cair de novo, fica com "Tentar de novo", e as outras terminam', async () => {
    const resumo = linhaFalsa();
    const fila = criarFila(resumo, FOTO);
    const feitos: string[] = [];
    const segunda = envio([caiu(), caiu(), 'ok'], feitos, '2');
    fila.por(envio([], feitos, '1'));
    fila.por(segunda);
    fila.por(envio([], feitos, '3'));
    await vi.waitFor(() => expect(fila.ocupada()).toBe(false));
    expect(feitos).toEqual(['1', '2', '3', '2']);
    expect(segunda.linha.ultimo()).toMatchObject({ estado: 'falhou', texto: FRASES.caiuNoMeio });
    expect(fila.faltam()).toBe(1);
    expect(resumo.ultimo()).toMatchObject({ estado: 'falhou', texto: '2 de 3 enviadas. Uma não foi.' });
    // "Tentar de novo" leva de volta à fila, e agora vai
    segunda.linha.ultimo()!.tentar!();
    await vi.waitFor(() => expect(fila.faltam()).toBe(0));
    expect(feitos).toEqual(['1', '2', '3', '2', '2']);
  });

  it('a recusa fica com a frase da rota e não volta sozinha', async () => {
    const fila = criarFila(linhaFalsa(), FOTO);
    const feitos: string[] = [];
    const recusada = envio([new Falha('recusa', 'Este arquivo não é uma foto.')], feitos, '1');
    fila.por(recusada);
    await vi.waitFor(() => expect(fila.ocupada()).toBe(false));
    expect(feitos).toEqual(['1']);
    expect(recusada.linha.ultimo()).toMatchObject({ estado: 'recusado', texto: 'Este arquivo não é uma foto.' });
  });

  it('sem rede no aparelho, a fila para inteira e volta sozinha quando a rede volta', async () => {
    const resumo = linhaFalsa();
    const fila = criarFila(resumo, FOTO);
    const feitos: string[] = [];
    fila.por(envio([], feitos, '1'));
    await vi.waitFor(() => expect(fila.ocupada()).toBe(false));
    rede.onLine = false;
    const segunda = envio([new Falha('sem-rede', FRASES.semRede), 'ok'], feitos, '2');
    const terceira = envio([], feitos, '3');
    fila.por(segunda);
    fila.por(terceira);
    await vi.waitFor(() => expect(resumo.ultimo()?.estado).toBe('sem-rede'));
    // A terceira nem tentou: esperou junto
    expect(feitos).toEqual(['1', '2']);
    expect(terceira.linha.ultimo()).toMatchObject({ estado: 'sem-rede', texto: 'Espera a internet' });
    // A primeira já tinha terminado: a leva nova conta do zero
    expect(resumo.ultimo()?.texto).toBe(`${FRASES.semRedeEspera} 0 de 2 enviadas.`);
    expect(fila.faltam()).toBe(2);
    rede.onLine = true;
    redeVoltou();
    await vi.waitFor(() => expect(fila.faltam()).toBe(0));
    expect(feitos).toEqual(['1', '2', '2', '3']);
    expect(resumo.ultimo()).toMatchObject({ estado: 'feito', texto: '2 fotos enviadas.' });
  });
});

describe('a fila, quando a rede volta', () => {
  const FOTO = { um: 'foto', artigo: 'a', plural: 'fotos' } as const;
  it('a que caiu duas vezes espera a pessoa; só as que pararam com a rede voltam sozinhas', async () => {
    const resumo = linhaFalsa();
    const fila = criarFila(resumo, FOTO);
    const feitos: string[] = [];
    const mandar = (respostas: ('ok' | Falha)[], nome: string) => {
      const linha = linhaFalsa();
      fila.por({
        linha,
        async enviar() {
          feitos.push(nome);
          const r = respostas.shift() ?? 'ok';
          if (r !== 'ok') throw r;
        },
      });
      return linha;
    };
    const teimosa = mandar([new Falha('sem-rede', FRASES.caiuNoMeio), new Falha('sem-rede', FRASES.caiuNoMeio)], 'teimosa');
    await vi.waitFor(() => expect(fila.ocupada()).toBe(false));
    expect(teimosa.ultimo()?.estado).toBe('falhou');
    rede.onLine = false;
    mandar([new Falha('sem-rede', FRASES.semRede)], 'parada');
    await vi.waitFor(() => expect(resumo.ultimo()?.estado).toBe('sem-rede'));
    rede.onLine = true;
    redeVoltou();
    await vi.waitFor(() => expect(fila.ocupada()).toBe(false));
    expect(feitos).toEqual(['teimosa', 'teimosa', 'parada', 'parada']);
    expect(teimosa.ultimo()?.estado).toBe('falhou');
    expect(fila.faltam()).toBe(1);
  });

  it('o site fora (502) pede a pessoa: um pedido só, também depois de a rede voltar (revisão MEM-63, achado 6)', async () => {
    const resumo = linhaFalsa();
    const fila = criarFila(resumo, FOTO);
    const feitos: string[] = [];
    const mandar = (respostas: ('ok' | Falha)[], nome: string) => {
      const linha = linhaFalsa();
      fila.por({
        linha,
        async enviar() {
          feitos.push(nome);
          const r = respostas.shift() ?? 'ok';
          if (r !== 'ok') throw r;
        },
      });
      return linha;
    };
    const fora = mandar([new Falha('servidor', FRASES.servidor)], 'fora');
    await vi.waitFor(() => expect(fila.ocupada()).toBe(false));
    expect(feitos).toEqual(['fora']);
    expect(fora.ultimo()).toMatchObject({ estado: 'falhou', texto: FRASES.servidor });
    expect(fora.ultimo()?.tentar).toBeTypeOf('function');
    // A rede cai e volta: o 502 continua esperando a pessoa
    rede.onLine = false;
    mandar([new Falha('sem-rede', FRASES.semRede)], 'parada');
    await vi.waitFor(() => expect(resumo.ultimo()?.estado).toBe('sem-rede'));
    rede.onLine = true;
    redeVoltou();
    await vi.waitFor(() => expect(fila.ocupada()).toBe(false));
    expect(feitos.filter((f) => f === 'fora')).toHaveLength(1);
    expect(fora.ultimo()?.estado).toBe('falhou');
    // Quando a pessoa toca em “Tentar de novo”, vai
    fora.ultimo()!.tentar!();
    await vi.waitFor(() => expect(fila.ocupada()).toBe(false));
    expect(feitos.filter((f) => f === 'fora')).toHaveLength(2);
  });
});

describe('a voz', () => {
  it('a falha sem linha é dita pela voz da página', async () => {
    vi.useFakeTimers();
    await agir({ fazer: async () => Promise.reject(new Falha('servidor', FRASES.servidor)) });
    vi.advanceTimersByTime(100);
    expect(voz.textContent).toBe(FRASES.servidor);
  });
});
