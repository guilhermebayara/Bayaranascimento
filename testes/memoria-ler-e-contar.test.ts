// A memória como lugar de ler e contar (MEM-30, a aplicação da E3; escolha do Gui de 1º/12/2026). O rascunho
// passa a ser desenhado numa página que outras pessoas abrem, então cada ponto da lista da revisão de
// permissão tem aqui a sua prova, com "ponto N" no título do caso. A página roda de verdade (testes/apoio/
// pagina-astro.ts), com todos os componentes e consultas, sobre o banco SQLite com o acervo de exemplo; as
// rotas também são as de verdade.
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { abrirBancoDeExemplo } from './apoio/banco-de-exemplo';
import { ComandoDeTeste, temSqlite } from './apoio/d1';
import { foraDoIndiceDaBusca } from './apoio/indice-da-busca';
import { paginaAstro } from './apoio/pagina-astro';

const env = vi.hoisted(() => ({ AMBIENTE: 'previa', DB: undefined as unknown, FOTOS: undefined as unknown }));
vi.mock('cloudflare:workers', () => ({ env }));
vi.mock('astro:middleware', () => ({ defineMiddleware: <T>(f: T) => f }));

describe.skipIf(!(await temSqlite()))('MEM-30: a memória como lugar de ler e contar', async () => {
  const { banco, sql, linha, usuarioDe } = await abrirBancoDeExemplo(env);
  const repo = await import('../src/lib/servidor/repositorio');
  const { chaveDoPublico } = await import('../src/lib/servidor/permissoes');
  const relatos = await import('../src/pages/api/relatos');
  const reacoes = await import('../src/pages/api/reacoes');
  const { noPedido } = await import('../src/lib/servidor/ambiente');
  const { RECADO_MEMORIA_MUDOU } = await import('../src/lib/servidor/repositorio');
  const { readFileSync } = await import(/* @vite-ignore */ 'node:fs' as string) as { readFileSync: (caminho: string, codificacao: 'utf8') => string };
  const ler = (c: string) => readFileSync(c, 'utf8');
  type Usuario = import('../src/lib/servidor/permissoes').Usuario;
  const tipos = await repo.listarTipos();
  let memoria: Awaited<ReturnType<typeof paginaAstro>>;
  let relato: Awaited<ReturnType<typeof paginaAstro>>;
  beforeAll(async () => {
    memoria = await paginaAstro('src/pages/memorias/[id].astro', env);
    relato = await paginaAstro('src/pages/memorias/[id]/relato.astro', env);
  }, 120_000);

  const [gui, giovanna, elizete, lucas] = ['gui', 'giovanna', 'elizete', 'lucas-magno'].map(usuarioDe);
  const id = (r: { lastInsertRowid: number | bigint }) => Number(r.lastInsertRowid);

  // --- A memória de teste: o Gui criou, aberta a todos, com duas fotos da memória -------------------------
  const M = 'mem30-vozes';
  sql(`INSERT INTO memorias (id, titulo, ano, tipo, criada_por, situacao) VALUES (?, 'As vozes da MEM-30', 2003, 'outro', 'gui', 'publicada')`, M);
  for (const quem of ['gui', 'giovanna', 'elizete', 'lucas-magno']) sql('INSERT INTO memoria_integrantes (memoria_id, integrante_id) VALUES (?, ?)', M, quem);
  const fotoDaMemoria = id(sql(`INSERT INTO fotos (memoria_id, chave, principal, ordem, enviada_por) VALUES (?, 'teste/mem30-principal.jpg', 1, 0, 'gui')`, M));
  sql(`INSERT INTO fotos (memoria_id, chave, principal, ordem, enviada_por) VALUES (?, 'teste/mem30-segunda.jpg', 0, 1, 'gui')`, M);

  const relatoCom = (por: string, registradoPor: string, situacao: 'rascunho' | 'publicada', texto: string, quando = '-2 days') => {
    const r = id(sql(`INSERT INTO relatos (memoria_id, por, registrado_por, texto, situacao, criado_em) VALUES (?, ?, ?, ?, ?, datetime('now', ?))`, M, por, registradoPor, texto, situacao, quando));
    const m = id(sql(`INSERT INTO relato_mensagens (relato_id, ordem, tipo, texto) VALUES (?, 0, 'texto', ?)`, r, texto));
    return { relato: r, mensagem: m };
  };
  // A voz publicada da Giovanna
  const daGiovanna = relatoCom('giovanna', 'giovanna', 'publicada', 'A voz publicada da Giovanna, que todos leem.', '-3 days');
  // Uma segunda voz, para a conversa não caber inteira na abertura
  relatoCom('aguilar', 'aguilar', 'publicada', 'O Aguilar também contou.', '-3 days');
  // O rascunho da Elizete: um texto, um áudio e uma foto presa a ele (a foto fica sem memória até publicar)
  const daElizete = relatoCom('elizete', 'elizete', 'rascunho', 'SEGREDO-DO-RASCUNHO-DA-ELIZETE');
  const audioDoRascunho = id(sql(`INSERT INTO audios (relato_id, memoria_id, chave, tipo, tamanho, ordem, enviado_por) VALUES (?, ?, 'audios/mem30-segredo.m4a', 'audio/mp4', 10, 0, 'elizete')`, daElizete.relato, M));
  const fotoDoRascunho = id(sql(`INSERT INTO fotos (memoria_id, chave, ordem, enviada_por, relato_id) VALUES (NULL, 'teste/mem30-foto-do-rascunho.jpg', 9, 'elizete', ?)`, daElizete.relato));
  sql(`INSERT INTO relato_mensagens (relato_id, ordem, tipo, audio_id) VALUES (?, 1, 'audio', ?)`, daElizete.relato, audioDoRascunho);
  sql(`INSERT INTO relato_mensagens (relato_id, ordem, tipo, foto_id) VALUES (?, 2, 'foto', ?)`, daElizete.relato, fotoDoRascunho);
  // Os rascunhos paralelos do relato da Vó Bela, que não acessa o site: um da Elizete e um do Gui
  relatoCom('vo-bela', 'elizete', 'rascunho', 'SEGREDO-DA-VO-BELA-PELA-ELIZETE');
  const voBelaPeloGui = relatoCom('vo-bela', 'gui', 'rascunho', 'SEGREDO-DA-VO-BELA-PELO-GUI');
  const SEGREDOS_DA_ELIZETE = ['SEGREDO-DO-RASCUNHO-DA-ELIZETE', 'mem30-segredo.m4a', 'mem30-foto-do-rascunho', 'SEGREDO-DA-VO-BELA-PELA-ELIZETE'];

  /** A página como a pessoa a recebe: o HTML, o que cada consulta devolveu e quantas consultas foram */
  async function abrir(quem: Usuario, caminho = `/memorias/${M}`) {
    const devolvido: string[] = [];
    const deOnde: string[] = [];
    const espioes = (['executar', 'first', 'raw'] as const).map((metodo) => {
      const original = ComandoDeTeste.prototype[metodo] as (...a: unknown[]) => unknown;
      return vi.spyOn(ComandoDeTeste.prototype, metodo).mockImplementation(function (this: ComandoDeTeste, ...a: unknown[]) {
        const r = original.apply(this, a);
        if (r instanceof Promise) return r.then((v) => (devolvido.push(JSON.stringify(v)), deOnde.push(this.sql), v));
        devolvido.push(JSON.stringify(r));
        deOnde.push(this.sql);
        return r;
      } as never);
    });
    try {
      const url = new URL(caminho, 'http://localhost');
      const request = new Request(url);
      // Como no site: as pessoas, as famílias e os laços ficam guardados do começo ao fim do pedido
      const html = await noPedido(request, () => memoria.render({ params: { id: url.pathname.split('/')[2] }, locals: { usuario: quem, tipos }, request }));
      return { html, devolvido, deOnde, consultas: devolvido.length };
    } finally {
      for (const e of espioes) e.mockRestore();
    }
  }
  /** O trecho do HTML do lugar de contar (a janela de quem olha) */
  const lugarDe = (html: string) => (html.includes('data-contar') ? html.slice(html.indexOf('<article class="lugar"'), html.indexOf('</article>', html.indexOf('<article class="lugar"'))) : '');
  const impressao = () => {
    const tabelas = (banco.sqlite.prepare(`SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name <> 'marca_da_copia' ORDER BY name`).all() as { name: string }[]).map((t) => t.name).filter(foraDoIndiceDaBusca);
    return JSON.stringify(tabelas.map((t) => [t, banco.sqlite.prepare(`SELECT * FROM "${t}" ORDER BY rowid`).all()]));
  };
  const postar = async (rota: { POST: (c: never) => Promise<Response> | Response }, caminho: string, quem: Usuario, corpo: Record<string, unknown> | FormData) => {
    const form = corpo instanceof FormData;
    const request = new Request('http://localhost' + caminho, { method: 'POST', headers: { Origin: 'http://localhost', ...(form ? {} : { 'Content-Type': 'application/json' }) }, body: form ? corpo : JSON.stringify(corpo) });
    return noPedido(request, () => rota.POST({ request, locals: { usuario: quem, tipos } } as never));
  };

  describe('ponto 1: o rascunho desenhado na página só chega ao HTML de quem o registrou', () => {
    it('quem registrou recebe o próprio rascunho dentro da janela, acima da caixa, com o áudio e a foto; o que ela registra pela Vó Bela vira só uma linha', async () => {
      const { html } = await abrir(elizete);
      const lugar = lugarDe(html);
      expect(lugar).toContain('data-estado="rascunho"');
      expect(lugar).toContain('SEGREDO-DO-RASCUNHO-DA-ELIZETE');
      expect(lugar).toContain(`data-audio-id="${audioDoRascunho}"`);
      expect(lugar).toContain(`data-foto-id="${fotoDoRascunho}"`);
      // Sem script, a página é este mesmo HTML: o rascunho fica na lista da janela, que se lê sem script
      expect(lugar).toMatch(/<ol class="janela__mensagens" data-mensagens[\s\S]*SEGREDO-DO-RASCUNHO-DA-ELIZETE/);
      // Fora da janela, o rascunho não aparece como voz
      expect(html.replace(lugar, '')).not.toContain('SEGREDO-DO-RASCUNHO-DA-ELIZETE');
      // O rascunho que ela registra pela Vó Bela não é desenhado: fica a linha que leva à página do relato
      expect(html).not.toContain('SEGREDO-DA-VO-BELA-PELA-ELIZETE');
      expect(html).toContain('O relato de Vó Bela que você está registrando está em rascunho.');
      expect(html).toContain(`href="/memorias/${M}/relato?por=vo-bela"`);
      // E o rascunho paralelo do Gui pela Vó Bela nunca chega a ela
      expect(html).not.toContain('SEGREDO-DA-VO-BELA-PELO-GUI');
    });

    for (const quem of [gui, giovanna, lucas]) {
      it(`${quem.nome} nunca recebe o rascunho de outra pessoa nem a janela com as mensagens dela, consulta por consulta`, async () => {
        const { html, devolvido } = await abrir(quem);
        for (const segredo of SEGREDOS_DA_ELIZETE) {
          expect(html, segredo).not.toContain(segredo);
          // Nem uma consulta da página devolve o rascunho dela: nada dele chega ao servidor da página
          expect(devolvido.filter((d) => d.includes(segredo)), segredo).toEqual([]);
        }
        expect(html).not.toContain(`data-audio-id="${audioDoRascunho}"`);
        expect(html).not.toContain(`data-foto-id="${fotoDoRascunho}"`);
        // A janela que chega a quem olha é a dela mesma, com o "por" dela
        const lugar = lugarDe(html);
        expect(lugar).toContain(`data-por="${quem.pessoa}"`);
        expect(lugar).not.toContain('data-por="elizete"');
      });
    }

    it('o rascunho paralelo do Gui pela Vó Bela chega só a ele, como linha, e nunca à Elizete, que tem o dela', async () => {
      const doGui = await abrir(gui);
      expect(doGui.html).not.toContain('SEGREDO-DA-VO-BELA-PELO-GUI');
      expect(doGui.html).toContain('O relato de Vó Bela que você está registrando está em rascunho.');
      const daElizete = await abrir(elizete);
      expect(daElizete.devolvido.filter((d) => d.includes('SEGREDO-DA-VO-BELA-PELO-GUI'))).toEqual([]);
      expect(voBelaPeloGui.relato).toBeGreaterThan(0);
    });
  });

  describe('ponto 2: as fotos presas a um relato em rascunho ficam fora da parede, da galeria e do arquivo para os outros', () => {
    it('nem a parede nem a galeria trazem a foto do rascunho, também para quem o registrou', async () => {
      for (const quem of [gui, giovanna, elizete, lucas]) {
        const { html } = await abrir(quem);
        const parede = html.slice(html.indexOf('<section class="parte parede-calma"'), html.indexOf('</section>', html.indexOf('<section class="parte parede-calma"')));
        const galeria = html.slice(html.indexOf('<dialog class="galeria"'), html.indexOf('</dialog>'));
        expect(parede).toContain('mem30-segunda');
        expect(parede, quem.pessoa).not.toContain('mem30-foto-do-rascunho');
        expect(galeria, quem.pessoa).not.toContain('mem30-foto-do-rascunho');
      }
    });
    it('o endereço do arquivo só é entregue a quem enviou a foto', async () => {
      expect(await repo.podeVerFoto(elizete, 'teste/mem30-foto-do-rascunho.jpg')).toBe(true);
      for (const quem of [gui, giovanna, lucas]) expect(await repo.podeVerFoto(quem, 'teste/mem30-foto-do-rascunho.jpg'), quem.pessoa).toBe(false);
    });
  });

  describe('ponto 3: o público mandado pela janela é o que a página da memória mostrava', () => {
    it('a janela leva o público da página; o relato que nasce depois de a memória abrir espera o sim de quem escreve', async () => {
      const R = 'mem30-publico';
      sql(`INSERT INTO memorias (id, titulo, ano, tipo, criada_por, situacao, visibilidade) VALUES (?, 'O público da página', 2004, 'outro', 'gui', 'publicada', 'nucleos')`, R);
      const familia = lucas.nucleos[0];
      sql('INSERT INTO memoria_nucleos (memoria_id, nucleo_id) VALUES (?, ?)', R, familia);
      sql(`INSERT INTO versoes (tipo, item_id, dados, autor) VALUES ('memoria', ?, ?, 'gui')`, R, JSON.stringify({ visibilidade: 'nucleos', nucleos: [familia] }));
      const { html } = await abrir(lucas, `/memorias/${R}`);
      const publico = /data-publico="([^"]*)"/.exec(lugarDe(html))?.[1];
      expect(publico).toBe(chaveDoPublico({ visibilidade: 'nucleos', nucleos: [familia] }));
      // A página ficou aberta; enquanto isso, o Gui abriu a memória para toda a família
      sql(`UPDATE memorias SET visibilidade = 'todos', versao = versao + 1 WHERE id = ?`, R);
      sql('DELETE FROM memoria_nucleos WHERE memoria_id = ?', R);
      const r = await postar(relatos, '/api/relatos', lucas, { memoria: R, por: lucas.pessoa, publico, situacao: 'rascunho', envio: 'mem30-publico', mensagens: [{ tipo: 'texto', texto: 'Escrevi com a página aberta.' }] });
      expect(r.ok).toBe(true);
      const novo = linha<{ so_para_nucleos: string | null }>('SELECT so_para_nucleos FROM relatos WHERE memoria_id = ? AND por = ?', R, lucas.pessoa);
      // O relato nasce só para o público que a página mostrava, e espera
      expect(JSON.parse(novo.so_para_nucleos ?? 'null')).toEqual([familia]);
    });

    it('a memória que mudou enquanto a página estava aberta responde 409 com o recado de hoje', async () => {
      const { RECADO_MEMORIA_MUDOU } = await import('../src/lib/servidor/repositorio');
      const meu = relatoCom('lucas-magno', 'lucas-magno', 'publicada', 'A primeira mensagem do Lucas.');
      const { html } = await abrir(lucas);
      const lugar = lugarDe(html);
      const publico = /data-publico="([^"]*)"/.exec(lugar)![1];
      // A janela lê a lista da página: a mensagem que já estava, com o id
      expect(lugar).toContain(`data-id="${meu.mensagem}"`);
      const lote = banco.batch.bind(banco);
      let outra = 0;
      banco.batch = async (comandos) => {
        // A outra aba grava primeiro, no meio desta gravação
        if (comandos.some((c) => /^INSERT INTO envios\b/.test(c.sql)) && ++outra === 1) {
          const r = await postar(relatos, '/api/relatos', lucas, { memoria: M, por: lucas.pessoa, publico, situacao: 'publicada', envio: 'mem30-outra-aba', mensagens: [{ id: meu.mensagem, tipo: 'texto', texto: 'A primeira mensagem do Lucas.' }, { tipo: 'texto', texto: 'Da outra aba.' }] });
          expect(r.status).toBe(200);
        }
        return lote(comandos);
      };
      try {
        const r = await postar(relatos, '/api/relatos', lucas, { memoria: M, por: lucas.pessoa, publico, situacao: 'publicada', envio: 'mem30-esta-aba', mensagens: [{ id: meu.mensagem, tipo: 'texto', texto: 'A primeira mensagem do Lucas.' }, { tipo: 'texto', texto: 'Desta página.' }] });
        expect(r.status).toBe(409);
        expect(await r.json()).toEqual({ erro: RECADO_MEMORIA_MUDOU });
      } finally {
        banco.batch = lote;
        sql('DELETE FROM relato_mensagens WHERE relato_id = ?', meu.relato);
        sql('DELETE FROM envios');
        sql('DELETE FROM relatos WHERE id = ?', meu.relato);
      }
    });
  });

  describe('revisão MEM-31: a segunda aba com a conversa de antes', () => {
    // O Astro escreve o atributo vazio sem o valor (data-marca): a marca vazia, de quem ainda não tem relato
    const marcaDe = (html: string) => { const m = /data-marca(?:="([^"]*)")?[\s>]/.exec(lugarDe(html)); return m ? (m[1] ?? '') : undefined; };
    const texto = (t: string) => ({ tipo: 'texto', texto: t });
    const gravar = (quem: Usuario, marca: string | undefined, envio: string, mensagens: Record<string, unknown>[], situacao: 'rascunho' | 'publicada' = 'publicada', memoriaId = M) =>
      postar(relatos, '/api/relatos', quem, { memoria: memoriaId, por: quem.pessoa, publico: 'todos', situacao, envio, mensagens, ...(marca !== undefined ? { marca } : {}) });

    it('a primeira aba grava, e a segunda, com a lista de antes, recebe 409 sem apagar nada; a primeira segue mandando em sequência', async () => {
      const meu = relatoCom('lucas-magno', 'lucas-magno', 'publicada', 'A primeira mensagem, das duas abas.');
      try {
        // As duas abas abrem a mesma conversa
        const [abaA, abaB] = [await abrir(lucas), await abrir(lucas)];
        const marcaLida = marcaDe(abaA.html)!;
        expect(marcaLida).toMatch(/^[0-9a-f]{24}$/);
        expect(marcaDe(abaB.html)).toBe(marcaLida);
        const base = { id: meu.mensagem, ...texto('A primeira mensagem, das duas abas.') };
        // A primeira aba manda uma mensagem e termina antes de a segunda mandar
        const a1 = await gravar(lucas, marcaLida, 'mem31-aba-a-1', [base, texto('Da primeira aba.')]);
        expect(a1.status).toBe(200);
        const { marca: marcaNova, mensagens } = (await a1.json()) as { marca: string; mensagens: { id: number }[] };
        expect(marcaNova).not.toBe(marcaLida);
        // A segunda, com a lista de antes, perde: o recado de hoje, e nada muda no banco
        const antes = impressao();
        const b1 = await gravar(lucas, marcaLida, 'mem31-aba-b-1', [base, texto('Da segunda aba, que ficou esquecida.')]);
        expect(b1.status).toBe(409);
        expect(await b1.json()).toEqual({ erro: RECADO_MEMORIA_MUDOU });
        expect(impressao()).toBe(antes);
        expect((banco.sqlite.prepare('SELECT texto FROM relato_mensagens WHERE relato_id = ? ORDER BY ordem').all(meu.relato) as { texto: string }[]).map((m) => m.texto)).toEqual(['A primeira mensagem, das duas abas.', 'Da primeira aba.']);
        // A primeira segue, com a marca que recebeu, mandando em sequência
        const a2 = await gravar(lucas, marcaNova, 'mem31-aba-a-2', [base, { id: mensagens[1].id, ...texto('Da primeira aba.') }, texto('E mais uma, em sequência.')]);
        expect(a2.status).toBe(200);
        // Depois de recarregar, a segunda aba recebe a marca de agora e grava
        const recarregada = marcaDe((await abrir(lucas)).html);
        expect(recarregada).toBe(((await a2.json()) as { marca: string }).marca);
      } finally {
        sql('DELETE FROM relato_mensagens WHERE relato_id = ?', meu.relato);
        sql('DELETE FROM envios');
        sql('DELETE FROM relatos WHERE id = ?', meu.relato);
      }
    });

    it('sem relato, as duas abas partem da marca vazia: a primeira cria o rascunho, e a segunda recebe 409', async () => {
      try {
        const [abaA, abaB] = [await abrir(lucas), await abrir(lucas)];
        expect(marcaDe(abaA.html)).toBe('');
        expect(marcaDe(abaB.html)).toBe('');
        expect((await gravar(lucas, '', 'mem31-novo-a', [texto('Começou na primeira aba.')], 'rascunho')).status).toBe(201);
        const antes = impressao();
        const b = await gravar(lucas, '', 'mem31-novo-b', [texto('Começou na segunda aba.')], 'rascunho');
        expect(b.status).toBe(409);
        expect(impressao()).toBe(antes);
      } finally {
        const r = linha<{ id: number } | undefined>('SELECT id FROM relatos WHERE memoria_id = ? AND por = ?', M, lucas.pessoa);
        if (r) {
          sql('DELETE FROM relato_mensagens WHERE relato_id = ?', r.id);
          sql('DELETE FROM relatos WHERE id = ?', r.id);
        }
        sql('DELETE FROM envios');
      }
    });

    it('a resposta perdida mandada de novo, com a marca de antes, responde como a primeira e devolve a marca de agora', async () => {
      const meu = relatoCom('lucas-magno', 'lucas-magno', 'publicada', 'A mensagem antes da resposta perdida.');
      try {
        const marcaLida = marcaDe((await abrir(lucas)).html)!;
        const lista = [{ id: meu.mensagem, ...texto('A mensagem antes da resposta perdida.') }, texto('A que perdeu a resposta.')];
        const primeira = await gravar(lucas, marcaLida, 'mem31-repetido', lista);
        expect(primeira.status).toBe(200);
        const marcaNova = ((await primeira.json()) as { marca: string }).marca;
        const repetida = await gravar(lucas, marcaLida, 'mem31-repetido', lista);
        expect(repetida.status).toBe(200);
        expect(await repetida.json()).toMatchObject({ repetido: true, marca: marcaNova });
      } finally {
        sql('DELETE FROM relato_mensagens WHERE relato_id = ?', meu.relato);
        sql('DELETE FROM envios');
        sql('DELETE FROM relatos WHERE id = ?', meu.relato);
      }
    });

    it('quando só o público mudou, a marca continua valendo, e a espera do relato que nasce segue a conta de sempre', async () => {
      const R = 'mem31-publico';
      const familia = lucas.nucleos[0];
      sql(`INSERT INTO memorias (id, titulo, ano, tipo, criada_por, situacao, visibilidade) VALUES (?, 'Só o público mudou', 2004, 'outro', 'gui', 'publicada', 'nucleos')`, R);
      sql('INSERT INTO memoria_nucleos (memoria_id, nucleo_id) VALUES (?, ?)', R, familia);
      sql(`INSERT INTO versoes (tipo, item_id, dados, autor) VALUES ('memoria', ?, ?, 'gui')`, R, JSON.stringify({ visibilidade: 'nucleos', nucleos: [familia] }));
      const { html } = await abrir(lucas, `/memorias/${R}`);
      const publico = /data-publico="([^"]*)"/.exec(lugarDe(html))![1];
      sql(`UPDATE memorias SET visibilidade = 'todos', versao = versao + 1 WHERE id = ?`, R);
      sql('DELETE FROM memoria_nucleos WHERE memoria_id = ?', R);
      const r = await postar(relatos, '/api/relatos', lucas, { memoria: R, por: lucas.pessoa, publico, situacao: 'rascunho', envio: 'mem31-publico', marca: marcaDe(html), mensagens: [texto('Escrevi com a página aberta.')] });
      expect(r.ok).toBe(true);
      expect(JSON.parse(linha<{ s: string }>('SELECT so_para_nucleos AS s FROM relatos WHERE memoria_id = ? AND por = ?', R, lucas.pessoa).s)).toEqual([familia]);
    });

    it('a página do relato com ?por= leva a mesma marca, e a aba de antes também recebe 409', async () => {
      const rel = await relato.render({ params: { id: M }, locals: { usuario: elizete, tipos }, request: new Request(`http://localhost/memorias/${M}/relato?por=vo-bela`) });
      const marcaLida = /data-marca="([^"]*)"/.exec(rel)![1];
      const daVo = linha<{ id: number }>(`SELECT id FROM relatos WHERE memoria_id = ? AND por = 'vo-bela' AND registrado_por = 'elizete'`, M).id;
      const mensagem = linha<{ id: number }>('SELECT id FROM relato_mensagens WHERE relato_id = ?', daVo).id;
      const lista = (extra: string) => [{ id: mensagem, ...texto('SEGREDO-DA-VO-BELA-PELA-ELIZETE') }, texto(extra)];
      const corpo = (envio: string, extra: string) => ({ memoria: M, por: 'vo-bela', publico: 'todos', situacao: 'rascunho', envio, marca: marcaLida, mensagens: lista(extra) });
      const primeira = await postar(relatos, '/api/relatos', elizete, corpo('mem31-por-a', 'Da primeira aba.'));
      expect(primeira.status).toBe(200);
      const antes = impressao();
      const segunda = await postar(relatos, '/api/relatos', elizete, corpo('mem31-por-b', 'Da segunda aba.'));
      expect(segunda.status).toBe(409);
      expect(impressao()).toBe(antes);
    });

    it('o script manda a marca em cada gravação e guarda a que volta de cada gravação aceita', () => {
      const cliente = ler('src/lib/cliente/conversa.ts');
      expect(cliente).toContain('let marca = raiz.dataset.marca;');
      expect(cliente).toContain('...(marca !== undefined ? { marca } : {})');
      expect(cliente).toContain('if (marca !== undefined && resultado.marca !== undefined) marca = resultado.marca;');
    });
  });

  describe('revisão MEM-32: o reenvio da própria mensagem não vira conflito', () => {
    // A rede ruim: a resposta se perde, e a janela manda de novo a mesma intenção, com a mesma marca e o mesmo
    // código. As duas cópias chegam juntas, em duas ordens; nas duas, a segunda responde como repetição, com a
    // marca de agora, e o banco mostra uma gravação só
    const marcaDe = (html: string) => { const m = /data-marca(?:="([^"]*)")?[\s>]/.exec(lugarDe(html)); return m ? (m[1] ?? '') : undefined; };
    const preparar = async (codigo: string) => {
      const meu = relatoCom('lucas-magno', 'lucas-magno', 'publicada', 'Antes do reenvio.');
      const marca = marcaDe((await abrir(lucas)).html)!;
      const corpo = { memoria: M, por: lucas.pessoa, publico: 'todos', situacao: 'publicada', envio: codigo, marca, mensagens: [{ id: meu.mensagem, tipo: 'texto', texto: 'Antes do reenvio.' }, { tipo: 'texto', texto: 'A mensagem que se repete.' }] };
      return { meu, corpo };
    };
    const limpar = (relatoId: number) => {
      sql('DELETE FROM relato_mensagens WHERE relato_id = ?', relatoId);
      sql('DELETE FROM envios');
      sql('DELETE FROM relatos WHERE id = ?', relatoId);
    };
    const textos = (relatoId: number) => (banco.sqlite.prepare('SELECT texto FROM relato_mensagens WHERE relato_id = ? ORDER BY ordem').all(relatoId) as { texto: string }[]).map((m) => m.texto);

    it('primeira ordem: a primeira cópia grava na entrada do lote da segunda; a segunda perde a versão e responde como repetição', async () => {
      const { meu, corpo } = await preparar('mem32-ordem-do-lote');
      const lote = banco.batch.bind(banco);
      let vez = 0;
      let primeira: { status: number; marca: string } | undefined;
      let depoisDaPrimeira = '';
      banco.batch = async (comandos) => {
        // As duas cópias já leram a marca; a primeira grava inteira na entrada do lote da segunda
        if (comandos.some((c) => /^INSERT INTO envios\b/.test(c.sql)) && ++vez === 1) {
          const r = await postar(relatos, '/api/relatos', lucas, corpo);
          primeira = { status: r.status, marca: ((await r.json()) as { marca: string }).marca };
          depoisDaPrimeira = impressao();
        }
        return lote(comandos);
      };
      try {
        const segunda = await postar(relatos, '/api/relatos', lucas, corpo);
        expect(primeira?.status).toBe(200);
        expect(segunda.status).toBe(200);
        expect(await segunda.json()).toMatchObject({ repetido: true, marca: primeira!.marca });
        // Uma gravação só: o banco é o que a primeira cópia deixou
        expect(impressao()).toBe(depoisDaPrimeira);
        expect(textos(meu.relato)).toEqual(['Antes do reenvio.', 'A mensagem que se repete.']);
      } finally {
        banco.batch = lote;
        limpar(meu.relato);
      }
    });

    it('segunda ordem: a primeira cópia termina entre a leitura da conversa da segunda e a consulta dos envios; a resposta repetida traz a marca de agora', async () => {
      const { meu, corpo } = await preparar('mem32-ordem-dos-envios');
      // A consulta dos envios passa pela guarda de leituras do pedido, que a faz com all() ou first()
      const originais = { all: ComandoDeTeste.prototype.all, first: ComandoDeTeste.prototype.first };
      let rodou = false;
      let primeira: { status: number; marca: string } | undefined;
      let depoisDaPrimeira = '';
      const antesDoEnvio = (metodo: 'all' | 'first') =>
        vi.spyOn(ComandoDeTeste.prototype, metodo).mockImplementation(async function (this: ComandoDeTeste, ...a: [string?]) {
          // A segunda cópia já leu a conversa (de antes); a primeira grava inteira antes de ela perguntar pelo envio
          if (!rodou && this.sql.includes('FROM envios WHERE codigo')) {
            rodou = true;
            const r = await postar(relatos, '/api/relatos', lucas, corpo);
            primeira = { status: r.status, marca: ((await r.json()) as { marca: string }).marca };
            depoisDaPrimeira = impressao();
          }
          return (originais[metodo] as (...x: unknown[]) => unknown).apply(this, a);
        } as never);
      const espioes = [antesDoEnvio('all'), antesDoEnvio('first')];
      try {
        const segunda = await postar(relatos, '/api/relatos', lucas, corpo);
        expect(rodou).toBe(true);
        expect(primeira?.status).toBe(200);
        expect(segunda.status).toBe(200);
        const resposta = (await segunda.json()) as { repetido: boolean; marca: string; mensagens: { texto?: string }[] };
        expect(resposta.repetido).toBe(true);
        // A marca e as mensagens são do estado de agora, e não das leituras guardadas no começo do pedido
        expect(resposta.marca).toBe(primeira!.marca);
        expect(resposta.mensagens.map((m) => m.texto)).toEqual(['Antes do reenvio.', 'A mensagem que se repete.']);
        expect(impressao()).toBe(depoisDaPrimeira);
        // E a mesma aba segue: a próxima mensagem, com a marca da resposta repetida, grava sem 409
        const ids = (banco.sqlite.prepare('SELECT id FROM relato_mensagens WHERE relato_id = ? ORDER BY ordem').all(meu.relato) as { id: number }[]).map((m) => m.id);
        const seguinte = await postar(relatos, '/api/relatos', lucas, { ...corpo, envio: 'mem32-seguinte', marca: resposta.marca, mensagens: [{ id: ids[0], tipo: 'texto', texto: 'Antes do reenvio.' }, { id: ids[1], tipo: 'texto', texto: 'A mensagem que se repete.' }, { tipo: 'texto', texto: 'A próxima, da mesma aba.' }] });
        expect(seguinte.status).toBe(200);
      } finally {
        for (const e of espioes) e.mockRestore();
        limpar(meu.relato);
      }
    });
  });

  describe('ponto 4: "Citar" no menu da voz, só mensagem publicada de outra pessoa que quem escreve vê', () => {
    it('o menu da voz traz "Citar um trecho no meu relato" só nas vozes dos outros, e nenhum rascunho vira voz para citar', async () => {
      const { html } = await abrir(lucas);
      const vozDaGiovanna = html.slice(html.indexOf(`id="relato-${daGiovanna.relato}"`), html.indexOf('</article>', html.indexOf(`id="relato-${daGiovanna.relato}"`)));
      expect(vozDaGiovanna).toContain('data-escolher-trecho');
      expect(vozDaGiovanna).toContain(`href="/memorias/${M}?cita=${daGiovanna.mensagem}"`);
      // Os "Citar" de cada mensagem nascem escondidos pelo CSS até a voz ser escolhida no menu
      expect(html).not.toContain(`cita=${daElizete.mensagem}`);
      // Na própria voz, nada de citar
      const doGiovanna = await abrir(giovanna);
      const propria = doGiovanna.html.slice(doGiovanna.html.indexOf(`id="relato-${daGiovanna.relato}"`), doGiovanna.html.indexOf('</article>', doGiovanna.html.indexOf(`id="relato-${daGiovanna.relato}"`)));
      expect(propria).not.toContain('data-escolher-trecho');
      expect(propria).not.toContain('msg__citar');
    });

    it('?cita= chega pronto à caixa só quando a mensagem pode ser citada; o rascunho de outra pessoa nunca', async () => {
      const valida = await abrir(lucas, `/memorias/${M}?cita=${daGiovanna.mensagem}`);
      expect(lugarDe(valida.html)).toContain('data-citando-de-saida');
      expect(lugarDe(valida.html)).toContain('A voz publicada da Giovanna');
      const doRascunho = await abrir(lucas, `/memorias/${M}?cita=${daElizete.mensagem}`);
      expect(lugarDe(doRascunho.html)).not.toContain('data-citando-de-saida');
      expect(doRascunho.html).not.toContain('SEGREDO-DO-RASCUNHO-DA-ELIZETE');
      // A própria mensagem também não
      const propria = await abrir(giovanna, `/memorias/${M}?cita=${daGiovanna.mensagem}`);
      expect(lugarDe(propria.html)).not.toContain('data-citando-de-saida');
    });

    it('a rota continua conferindo: a citação de um rascunho de outra pessoa não fica no relato', async () => {
      const r = await postar(relatos, '/api/relatos', giovanna, { memoria: M, por: giovanna.pessoa, publico: 'todos', situacao: 'publicada', envio: 'mem30-cita', mensagens: [{ id: daGiovanna.mensagem, tipo: 'texto', texto: 'A voz publicada da Giovanna, que todos leem.' }, { tipo: 'texto', texto: 'Citando um rascunho.', citaId: daElizete.mensagem }] });
      expect(r.status).toBe(200);
      const citou = linha<{ cita_id: number | null }>(`SELECT cita_id FROM relato_mensagens WHERE relato_id = ? AND texto = 'Citando um rascunho.'`, daGiovanna.relato);
      expect(citou.cita_id).toBeNull();
    });
  });

  describe('ponto 5: o relato que espera', () => {
    const E = 'mem30-espera';
    sql(`INSERT INTO memorias (id, titulo, ano, tipo, criada_por, situacao) VALUES (?, 'O relato que espera', 2005, 'outro', 'gui', 'publicada')`, E);
    // O relato da Giovanna só para a família dela, e a memória aberta a todos
    const familia = giovanna.nucleos[0];
    const espera = id(sql(`INSERT INTO relatos (memoria_id, por, registrado_por, texto, situacao, so_para_nucleos, publico_conhecido) VALUES (?, 'giovanna', 'giovanna', 'O-RELATO-QUE-ESPERA', 'publicada', ?, ?)`, E, JSON.stringify([familia]), JSON.stringify([familia])));
    sql(`INSERT INTO relato_mensagens (relato_id, ordem, tipo, texto) VALUES (?, 0, 'texto', 'O-RELATO-QUE-ESPERA')`, espera);
    const outro = id(sql(`INSERT INTO relatos (memoria_id, por, registrado_por, texto, situacao) VALUES (?, 'gui', 'gui', 'Uma voz aberta a todos, do Gui.\n\nEm dois parágrafos, para não caber inteira na abertura.', 'publicada')`, E));
    sql(`INSERT INTO relato_mensagens (relato_id, ordem, tipo, texto) VALUES (?, 0, 'texto', 'Uma voz aberta a todos, do Gui.\n\nEm dois parágrafos, para não caber inteira na abertura.')`, outro);
    // Quem passou a ver: alguém de fora da família do relato
    const passouAVer = () => [gui, elizete, lucas].find((u) => !u.nucleos.includes(familia))!;

    it('a linha de liberar aparece só para quem registrou', async () => {
      const { html } = await abrir(giovanna, `/memorias/${E}`);
      expect(html).toContain('Visível só para quem via antes.');
      expect(html).toContain('O-RELATO-QUE-ESPERA');
      for (const quem of [gui, elizete, lucas]) expect((await abrir(quem, `/memorias/${E}`)).html, quem.pessoa).not.toContain('Visível só para quem via antes.');
    });
    it('quem passou a ver não recebe nada dele, nem na conta de quem contou', async () => {
      const quem = passouAVer();
      expect(quem).toBeDefined();
      const { html, devolvido, deOnde } = await abrir(quem, `/memorias/${E}`);
      expect(html).not.toContain('O-RELATO-QUE-ESPERA');
      // Só a leitura dos relatos da memória o encontra, e ela o tira antes de chegar à página (listarRelatos, com
      // veORelato, como antes da MEM-30); nenhuma outra consulta, nem as mensagens, os áudios ou as fotos dele
      const onde = devolvido.flatMap((d, i) => (d.includes('O-RELATO-QUE-ESPERA') ? [deOnde[i]] : []));
      expect(onde.every((sql) => sql.includes('SELECT r.* FROM relatos r JOIN memorias m'))).toBe(true);
      expect((await repo.listarRelatos(quem, E)).some((r) => r.id === espera)).toBe(false);
      // Uma voz só, a do Gui: o relato que espera não entra na conta
      expect(html).not.toContain('2 pessoas contaram.');
      if (quem.pessoa !== 'gui') expect(html).toContain('1 pessoa contou.');
      // E quem ainda via conta as duas
      expect((await abrir(giovanna, `/memorias/${E}`)).html).toContain('2 pessoas contaram.');
    });
  });

  describe('ponto 6: o redirecionamento de /memorias/<id>/relato', () => {
    const resposta = async (quem: Usuario, caminho: string) => {
      const url = new URL(caminho, 'http://localhost');
      return relato.response({ params: { id: url.pathname.split('/')[2] }, locals: { usuario: quem, tipos }, request: new Request(url) });
    };
    const R = 'mem30-restrita';
    sql(`INSERT INTO memorias (id, titulo, ano, tipo, criada_por, situacao, visibilidade) VALUES (?, 'Restrita', 2006, 'outro', 'gui', 'publicada', 'nucleos')`, R);

    it('sem ?por=, leva ao lugar de contar da própria memória, com a citação junto', async () => {
      const r = await resposta(lucas, `/memorias/${M}/relato`);
      expect(r.status).toBe(302);
      expect(r.headers.get('Location')).toBe(`/memorias/${M}#contar`);
      const comCita = await resposta(lucas, `/memorias/${M}/relato?cita=${daGiovanna.mensagem}`);
      expect(comCita.headers.get('Location')).toBe(`/memorias/${M}?cita=${daGiovanna.mensagem}#contar`);
    });
    it('com ?por=, continua como era: o relato de quem não acessa o site e o próprio, registrado por outra pessoa', async () => {
      const r = await resposta(elizete, `/memorias/${M}/relato?por=vo-bela`);
      expect(r.status).toBe(200);
      expect(await r.text()).toContain('SEGREDO-DA-VO-BELA-PELA-ELIZETE');
      expect((await resposta(lucas, `/memorias/${M}/relato?por=lucas-magno`)).status).toBe(200);
    });
    it('quem não vê a memória recebe o mesmo que para uma memória que não existe', async () => {
      const familias = (banco.sqlite.prepare('SELECT id FROM nucleos').all() as { id: string }[]).map((n) => n.id);
      const deFora = familias.find((f) => !lucas.nucleos.includes(f))!;
      sql('INSERT INTO memoria_nucleos (memoria_id, nucleo_id) VALUES (?, ?)', R, deFora);
      const naoVe = await resposta(lucas, `/memorias/${R}/relato`);
      const naoExiste = await resposta(lucas, '/memorias/mem30-nao-existe/relato');
      expect(naoVe.status).toBe(404);
      expect(naoVe.headers.get('Location')).toBeNull();
      expect(naoVe.status).toBe(naoExiste.status);
      expect(await naoVe.text()).toBe(await naoExiste.text());
    });
  });

  describe('ponto 7: reagir a uma foto, na galeria', () => {
    const reagir = async (quem: Usuario, memoriaId: string, fotoId: number) => {
      const dados = new FormData();
      for (const [k, v] of Object.entries({ memoria: memoriaId, acao: 'reagir', alvo: 'foto', alvoId: String(fotoId), simbolo: 'coracao', volta: `/memorias/${memoriaId}#foto-${fotoId}` })) dados.set(k, v);
      const r = await postar(reacoes, '/api/reacoes', quem, dados);
      return new URL(r.headers.get('Location') ?? '/', 'http://localhost').searchParams.get('erro');
    };

    it('a galeria traz reagir só nas fotos que quem olha vê, e a parede, nenhum símbolo', async () => {
      const { html } = await abrir(lucas);
      const galeria = html.slice(html.indexOf('<dialog class="galeria"'), html.indexOf('</dialog>'));
      expect(galeria).toContain(`name="alvoId" value="${fotoDaMemoria}"`);
      expect(galeria).not.toContain(`name="alvoId" value="${fotoDoRascunho}"`);
      expect(galeria).toContain('Baixar a foto');
      const parede = html.slice(html.indexOf('<section class="parte parede-calma"'), html.indexOf('</section>', html.indexOf('<section class="parte parede-calma"')));
      expect(parede).not.toContain('class="reacoes');
      expect(parede).not.toContain('menu-acoes');
    });

    it('a foto do rascunho de outra pessoa e a de uma memória que não se vê são recusadas, e o banco fica igual', async () => {
      const antes = impressao();
      expect(await reagir(lucas, M, fotoDoRascunho)).toBe('Foto não encontrada.');
      const restrita = id(sql(`INSERT INTO fotos (memoria_id, chave, principal, ordem, enviada_por) VALUES ('mem30-restrita', 'teste/mem30-restrita.jpg', 1, 0, 'gui')`));
      const comFoto = impressao();
      expect(await reagir(lucas, 'mem30-restrita', restrita)).toBe('Memória não encontrada.');
      expect(impressao()).toBe(comFoto);
      sql('DELETE FROM fotos WHERE id = ?', restrita);
      expect(impressao()).toBe(antes);
      // E quem vê a foto reage
      expect(await reagir(lucas, M, fotoDaMemoria)).toBeNull();
      expect(linha<{ n: number }>(`SELECT COUNT(*) AS n FROM reacoes WHERE alvo = 'foto' AND alvo_id = ? AND pessoa = 'lucas-magno'`, fotoDaMemoria).n).toBe(1);
    });
  });

  describe('MEM-33 (Gui, 1º/12): a parede sem a conta de reações, e a voz de quem olha sempre à vista', () => {
    const parede = (html: string) => html.slice(html.indexOf('<section class="parte parede-calma"'), html.indexOf('</section>', html.indexOf('<section class="parte parede-calma"')));

    it('a foto que já recebeu reações não mostra "N pessoas reagiram" na parede, e a reação continua na foto aberta', async () => {
      // O Lucas e a Elizete reagem à foto da memória (no ponto 7, o Lucas já reagiu; aqui, garantimos as duas marcas)
      for (const quem of [lucas, elizete]) {
        const dados = new FormData();
        for (const [k, v] of Object.entries({ memoria: M, acao: 'reagir', alvo: 'foto', alvoId: String(fotoDaMemoria), simbolo: 'riso', volta: `/memorias/${M}` })) dados.set(k, v);
        await postar(reacoes, '/api/reacoes', quem, dados);
      }
      expect(linha<{ n: number }>(`SELECT COUNT(DISTINCT pessoa) AS n FROM reacoes WHERE alvo = 'foto' AND alvo_id = ?`, fotoDaMemoria).n).toBeGreaterThanOrEqual(2);
      for (const quem of [gui, giovanna, lucas, elizete]) {
        const { html } = await abrir(quem);
        const p = parede(html);
        expect(p, quem.pessoa).toContain('mem30-principal');
        expect(p, quem.pessoa).not.toMatch(/reagiu|reagiram/);
        expect(p, quem.pessoa).not.toContain('parede-calma__conta');
        expect(html, quem.pessoa).not.toMatch(/\d+ pessoas? reagi/);
        // Na foto aberta, a galeria segue com reagir e as reações recebidas
        const galeria = html.slice(html.indexOf('<dialog class="galeria"'), html.indexOf('</dialog>'));
        expect(galeria, quem.pessoa).toContain(`name="alvoId" value="${fotoDaMemoria}"`);
        expect(galeria, quem.pessoa).toContain('class="reacoes');
      }
      // O código também não guarda mais a conta
      expect(ler('src/lib/reacoes.ts')).not.toContain('quantasPessoasReagiram');
      expect(ler('src/components/memoria/Parede.astro')).not.toContain('quantasPessoasReagiram');
      expect(ler('src/visual/telas/vozes.css')).not.toContain('parede-calma__conta');
    });

    describe('o relato que coube inteiro na abertura', () => {
      const U = 'mem33-voz-na-abertura';
      const texto = 'Um relato curto, que cabe inteiro na abertura da memória.';
      sql(`INSERT INTO memorias (id, titulo, ano, tipo, criada_por, situacao) VALUES (?, 'A voz na abertura', 2007, 'outro', 'gui', 'publicada')`, U);
      const meu = { relato: id(sql(`INSERT INTO relatos (memoria_id, por, registrado_por, texto, situacao) VALUES (?, 'giovanna', 'giovanna', ?, 'publicada')`, U, texto)) };
      sql(`INSERT INTO relato_mensagens (relato_id, ordem, tipo, texto) VALUES (?, 0, 'texto', ?)`, meu.relato, texto);
      const vozDe = (html: string, relatoId: number) => html.slice(html.indexOf(`<article class="voz`), html.indexOf('</article>', html.indexOf(`id="relato-${relatoId}"`)));

      it('quem contou recebe a própria voz à vista, sem hidden, e a linha da caixa já aponta para ela', async () => {
        const { html } = await abrir(giovanna, `/memorias/${U}`);
        const tag = new RegExp(`<article class="voz[^"]*"[^>]*id="relato-${meu.relato}"[^>]*>`).exec(html)?.[0] ?? html.match(new RegExp(`<article[^>]*id="relato-${meu.relato}"[^>]*>`))?.[0];
        expect(tag, 'a voz de quem olha está na página').toBeTruthy();
        expect(tag).not.toMatch(/\bhidden\b/);
        expect(vozDe(html, meu.relato)).toContain(texto);
        const lugar = lugarDe(html);
        expect(lugar).toContain(`<a href="#relato-${meu.relato}">na sua voz</a>, acima.`);
        expect(lugar).not.toContain('no alto da página');
        // O sinal no alto dos relatos conta a voz que agora aparece
        expect(html).toContain('1 pessoa contou.');
      });

      it('quem só lê não recebe voz nenhuma: o relato dos outros continua só na abertura', async () => {
        for (const quem of [gui, lucas, elizete]) {
          const { html } = await abrir(quem, `/memorias/${U}`);
          expect(html, quem.pessoa).not.toContain(`id="relato-${meu.relato}"`);
          expect(html, quem.pessoa).not.toContain('1 pessoa contou.');
        }
      });

      it('o relato que espera o sim e o rascunho nunca viram a voz de quem não os vê', async () => {
        const E2 = 'mem33-espera';
        sql(`INSERT INTO memorias (id, titulo, ano, tipo, criada_por, situacao) VALUES (?, 'O relato que espera, só um', 2008, 'outro', 'gui', 'publicada')`, E2);
        const familia = giovanna.nucleos[0];
        const espera = id(sql(`INSERT INTO relatos (memoria_id, por, registrado_por, texto, situacao, so_para_nucleos, publico_conhecido) VALUES (?, 'giovanna', 'giovanna', 'MEM33-QUE-ESPERA', 'publicada', ?, ?)`, E2, JSON.stringify([familia]), JSON.stringify([familia])));
        sql(`INSERT INTO relato_mensagens (relato_id, ordem, tipo, texto) VALUES (?, 0, 'texto', 'MEM33-QUE-ESPERA')`, espera);
        const quem = [gui, elizete, lucas].find((u) => !u.nucleos.includes(familia))!;
        const { html, devolvido, deOnde } = await abrir(quem, `/memorias/${E2}`);
        expect(html).not.toContain('MEM33-QUE-ESPERA');
        expect(html).not.toContain(`id="relato-${espera}"`);
        expect(devolvido.flatMap((d, i) => (d.includes('MEM33-QUE-ESPERA') ? [deOnde[i]] : [])).every((q) => q.includes('SELECT r.* FROM relatos r JOIN memorias m'))).toBe(true);
        // O rascunho de quem olha fica na janela, e nunca como voz
        const rasc = await abrir(elizete);
        expect(rasc.html).not.toContain(`id="relato-${daElizete.relato}"`);
      });
    });
  });
});

describe('MEM-30: as contas dos relatos e as escolhas do Gui (sem banco)', async () => {
  const { estadoDoLugar, vozesDaConversa, contaDeQuemContou, textoDoSinal } = await import('../src/lib/vozes');
  // O nome do módulo fica numa variável porque o projeto não tem os tipos do Node (como em pedido-recusado.test.ts)
  const fs = 'node:fs';
  const { readFileSync } = (await import(/* @vite-ignore */ fs)) as { readFileSync: (caminho: string, codificacao: 'utf8') => string };
  const ler = (c: string) => readFileSync(c, 'utf8');
  const r = (id: number, por: string, registradoPor: string, situacao: 'rascunho' | 'publicada') => ({ id, por, registradoPor, situacao });

  it('o lugar de contar edita só o relato que quem olha registrou sobre ela mesma', () => {
    expect(estadoDoLugar([], 'lucas-magno')).toEqual({ meu: undefined, registraramPorMim: false, estado: 'branco' });
    expect(estadoDoLugar([r(1, 'elizete', 'elizete', 'rascunho')], 'elizete').estado).toBe('rascunho');
    expect(estadoDoLugar([r(1, 'gui', 'gui', 'publicada')], 'gui').estado).toBe('publicado');
    // O relato que outra pessoa registrou em nome de quem olha não é dela para editar aqui
    const porOutra = estadoDoLugar([r(1, 'aguilar', 'gui', 'publicada')], 'aguilar');
    expect(porOutra).toMatchObject({ meu: undefined, registraramPorMim: true });
  });
  it('nenhum rascunho vira voz: o de quem olha fica na janela, o que ela registra por outra pessoa vira uma linha', () => {
    const lista = [r(1, 'gui', 'gui', 'publicada'), r(2, 'elizete', 'elizete', 'rascunho'), r(3, 'vo-bela', 'elizete', 'rascunho')];
    const { vozes, rascunhosPorOutros } = vozesDaConversa(lista, lista[1], false);
    expect(vozes.map((v) => v.id)).toEqual([1]);
    expect(rascunhosPorOutros.map((v) => v.id)).toEqual([3]);
    // O relato que coube na abertura não repete a voz dos outros, nem o rascunho de quem olha
    expect(vozesDaConversa(lista, lista[1], true).vozes).toEqual([]);
  });
  it('MEM-33: o relato que coube na abertura não tira a voz de quem olha, só as dos outros', () => {
    const meu = r(1, 'gui', 'gui', 'publicada');
    expect(vozesDaConversa([meu], meu, true).vozes.map((v) => v.id)).toEqual([1]);
    expect(vozesDaConversa([meu], meu, false).vozes.map((v) => v.id)).toEqual([1]);
    // Quando o único relato é de outra pessoa, quem olha não tem voz para repetir
    const deOutra = r(2, 'giovanna', 'giovanna', 'publicada');
    expect(vozesDaConversa([deOutra], undefined, true).vozes).toEqual([]);
    // Nenhuma voz que quem olha não vê: só o próprio relato publicado, nunca o dos outros
    const lista = [r(2, 'giovanna', 'giovanna', 'publicada'), meu];
    expect(vozesDaConversa(lista, meu, true).vozes.map((v) => v.id)).toEqual([1]);
    // O script não guarda mais o caminho da voz escondida
    expect(ler('src/lib/cliente/contar-na-memoria.ts')).not.toContain('voz.hidden');
    expect(ler('src/components/memoria/Vozes.astro')).not.toContain('minhaEscondida');
    expect(ler('src/components/conversa/Voz.astro')).not.toContain('escondida');
  });
  it('"4 pessoas contaram" conta uma vez cada pessoa', () => {
    expect(contaDeQuemContou([{ por: 'gui' }, { por: 'giovanna' }, { por: 'gui' }])).toBe(2);
    expect(textoDoSinal(1)).toBe('1 pessoa contou.');
    expect(textoDoSinal(4)).toBe('4 pessoas contaram.');
  });
  it('escolhas 4 e 8: depois de publicado, a linha não tem ação; a dica do Enter some no toque', () => {
    const cliente = ler('src/lib/cliente/contar-na-memoria.ts');
    expect(cliente).not.toContain('Ver na memória');
    expect(cliente).toContain('linha.repouso(jaPublicado ? \'publicado\'');
    expect(ler('src/visual/telas/vozes.css')).toMatch(/@media \(hover: none\) and \(pointer: coarse\) \{\s*\.lugar \.janela__dica \{\s*display: none;/);
  });
  it('escolha 7: a etapa do relato da nova memória continua com a janela como era', () => {
    expect(ler('src/pages/nova.astro')).not.toContain('LugarDeContar');
  });
  it('nada novo fica preso na borda da tela (a regra das peças paradas no Safari, pino-novo)', () => {
    expect(ler('src/visual/telas/vozes.css')).not.toMatch(/position:\s*(sticky|fixed)/);
  });
});
