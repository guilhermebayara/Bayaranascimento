// A memória como conversa de WhatsApp (MEM-36; brief em docs/historico/briefs/memoria-whatsapp.md; regras em
// docs/regras/relatos.md, "A conversa"). Cada ponto da lista fechada de permissão do brief tem aqui a sua prova,
// com "ponto N" no título, para a revisão de outra família conferir contra a mesma lista. A página roda de verdade
// (testes/apoio/pagina-astro.ts), com todos os componentes e consultas, sobre o banco SQLite com o acervo de
// exemplo; as rotas também são as de verdade. Os quatro perfis do "Ver como" (Gui, Giovanna, Elizete e Lucas
// Magno) e um caso escondido (testes/apoio/casos-escondidos.ts: o relato de quem só existe num laço privado do Gui)
// passam por cada leitura. Também ficam aqui as revisões MEM-31 e MEM-32 da marca da conversa, que vieram do teste
// da MEM-30, agora com a caixa da conversa.
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { abrirBancoDeExemplo } from './apoio/banco-de-exemplo';
import { relatoDaEscondida } from './apoio/casos-escondidos';
import { ComandoDeTeste, temSqlite } from './apoio/d1';
import { foraDoIndiceDaBusca } from './apoio/indice-da-busca';
import { paginaAstro } from './apoio/pagina-astro';

const env = vi.hoisted(() => ({ AMBIENTE: 'previa', DB: undefined as unknown, FOTOS: undefined as unknown }));
vi.mock('cloudflare:workers', () => ({ env }));
vi.mock('astro:middleware', () => ({ defineMiddleware: <T>(f: T) => f }));

describe.skipIf(!(await temSqlite()))('MEM-36: a memória como conversa de WhatsApp', async () => {
  const { banco, sql, linha, usuarioDe } = await abrirBancoDeExemplo(env);
  const repo = await import('../src/lib/servidor/repositorio');
  const relatos = await import('../src/pages/api/relatos');
  const reacoes = await import('../src/pages/api/reacoes');
  const lixeira = await import('../src/pages/api/lixeira');
  const { noPedido } = await import('../src/lib/servidor/ambiente');
  const { RECADO_MEMORIA_MUDOU } = repo;
  const { readFileSync, readdirSync } = (await import(/* @vite-ignore */ 'node:fs' as string)) as {
    readFileSync: (caminho: string, codificacao: 'utf8') => string;
    readdirSync: (caminho: string, opcoes: { recursive: true }) => string[];
  };
  const ler = (c: string) => readFileSync(c, 'utf8');
  type Usuario = import('../src/lib/servidor/permissoes').Usuario;
  const tipos = await repo.listarTipos();
  let memoria: Awaited<ReturnType<typeof paginaAstro>>;
  let relato: Awaited<ReturnType<typeof paginaAstro>>;
  let recado: Awaited<ReturnType<typeof paginaAstro>>;
  beforeAll(async () => {
    memoria = await paginaAstro('src/pages/memorias/[id].astro', env);
    relato = await paginaAstro('src/pages/memorias/[id]/relato.astro', env);
    recado = await paginaAstro('src/pages/memorias/[id]/recado.astro', env);
  }, 120_000);

  const [gui, giovanna, elizete, lucas] = ['gui', 'giovanna', 'elizete', 'lucas-magno'].map(usuarioDe);
  const PERFIS = [gui, giovanna, elizete, lucas];
  const id = (r: { lastInsertRowid: number | bigint }) => Number(r.lastInsertRowid);

  // --- A memória de teste: o Gui criou, aberta a todos, com duas fotos da memória --------------------------
  const M = 'mem36-conversa';
  sql(`INSERT INTO memorias (id, titulo, ano, tipo, criada_por, situacao) VALUES (?, 'A conversa da MEM-36', 2003, 'outro', 'gui', 'publicada')`, M);
  for (const quem of ['gui', 'giovanna', 'elizete', 'lucas-magno']) sql('INSERT INTO memoria_integrantes (memoria_id, integrante_id) VALUES (?, ?)', M, quem);
  const fotoDaMemoria = id(sql(`INSERT INTO fotos (memoria_id, chave, principal, ordem, enviada_por) VALUES (?, 'teste/mem36-principal.jpg', 1, 0, 'gui')`, M));
  sql(`INSERT INTO fotos (memoria_id, chave, principal, ordem, enviada_por) VALUES (?, 'teste/mem36-segunda.jpg', 0, 1, 'gui')`, M);

  const relatoCom = (memoriaId: string, por: string, registradoPor: string, situacao: 'rascunho' | 'publicada', texto: string, quando = '-2 days', soParaNucleos: string[] | null = null) => {
    const nucleos = soParaNucleos ? JSON.stringify(soParaNucleos) : null;
    const r = id(sql(`INSERT INTO relatos (memoria_id, por, registrado_por, texto, situacao, criado_em, publicado_em, so_para_nucleos, publico_conhecido) VALUES (?, ?, ?, ?, ?, datetime('now', ?), datetime('now', ?), ?, ?)`, memoriaId, por, registradoPor, texto, situacao, quando, quando, nucleos, nucleos));
    const m = id(sql(`INSERT INTO relato_mensagens (relato_id, ordem, tipo, texto, enviada_em) VALUES (?, 0, 'texto', ?, datetime('now', ?))`, r, texto, quando));
    return { relato: r, mensagem: m };
  };
  // A Giovanna e o Aguilar contaram; o Aguilar responde à Giovanna
  const daGiovanna = relatoCom(M, 'giovanna', 'giovanna', 'publicada', 'A mensagem da Giovanna, que todos leem.', '-3 days');
  const doAguilar = relatoCom(M, 'aguilar', 'aguilar', 'publicada', 'O Aguilar também contou.', '-2 days');
  // O rascunho de antes do envio direto da Elizete: um texto, um áudio e uma foto presa a ele
  const daElizete = relatoCom(M, 'elizete', 'elizete', 'rascunho', 'SEGREDO-DO-RASCUNHO-DA-ELIZETE');
  const audioDoRascunho = id(sql(`INSERT INTO audios (relato_id, memoria_id, chave, tipo, tamanho, ordem, enviado_por) VALUES (?, ?, 'audios/mem36-segredo.m4a', 'audio/mp4', 10, 0, 'elizete')`, daElizete.relato, M));
  const fotoDoRascunho = id(sql(`INSERT INTO fotos (memoria_id, chave, ordem, enviada_por, relato_id) VALUES (NULL, 'teste/mem36-foto-do-rascunho.jpg', 9, 'elizete', ?)`, daElizete.relato));
  sql(`INSERT INTO relato_mensagens (relato_id, ordem, tipo, audio_id) VALUES (?, 1, 'audio', ?)`, daElizete.relato, audioDoRascunho);
  sql(`INSERT INTO relato_mensagens (relato_id, ordem, tipo, foto_id) VALUES (?, 2, 'foto', ?)`, daElizete.relato, fotoDoRascunho);
  // Os rascunhos de antes do relato da Vó Bela, que não acessa o site: um da Elizete e um do Gui
  relatoCom(M, 'vo-bela', 'elizete', 'rascunho', 'SEGREDO-DA-VO-BELA-PELA-ELIZETE');
  relatoCom(M, 'vo-bela', 'gui', 'rascunho', 'SEGREDO-DA-VO-BELA-PELO-GUI');
  const SEGREDOS_DA_ELIZETE = ['SEGREDO-DO-RASCUNHO-DA-ELIZETE', 'mem36-segredo.m4a', 'mem36-foto-do-rascunho', 'SEGREDO-DA-VO-BELA-PELA-ELIZETE'];

  // --- O caso escondido: o relato de quem só existe num laço privado do Gui, numa memória aberta -----------
  sql(`INSERT INTO integrantes (id, nome, tipo, tratamento) VALUES ('zz-pessoa', 'Pessoa Escondida', 'pessoa', 'ela')`);
  sql(`INSERT INTO lacos_coracao (dono_id, pessoa_id, nome, papel, proximidade, privado) VALUES ('gui', 'zz-pessoa', 'Laço escondido', 'irmao', 1, 1)`);
  const escondida = relatoDaEscondida(banco.sqlite, 'gui');
  const mensagemEscondida = id(sql(`INSERT INTO relato_mensagens (relato_id, ordem, tipo, texto) VALUES (?, 0, 'texto', 'Relato escondido')`, escondida.relato));
  const NAO_VEEM_A_ESCONDIDA = [giovanna, elizete, lucas];

  // --- O relato que espera: o da Giovanna só para a família dela, numa memória aberta a todos -----------
  const E = 'mem36-espera';
  sql(`INSERT INTO memorias (id, titulo, ano, tipo, criada_por, situacao) VALUES (?, 'O relato que espera, na conversa', 2005, 'outro', 'gui', 'publicada')`, E);
  const familia = giovanna.nucleos[0];
  const espera = relatoCom(E, 'giovanna', 'giovanna', 'publicada', 'O-RELATO-QUE-ESPERA', '-5 days', [familia]);
  // A mensagem que espera é a única daquele dia: a linha do dia dela não pode nascer para quem não a vê
  sql(`UPDATE relato_mensagens SET enviada_em = '2020-01-05 15:00:00' WHERE id = ?`, espera.mensagem);
  const doGuiNaEspera = relatoCom(E, 'gui', 'gui', 'publicada', 'O Gui respondeu à Giovanna.', '-1 days');
  sql('UPDATE relato_mensagens SET cita_id = ? WHERE id = ?', espera.mensagem, doGuiNaEspera.mensagem);
  // Quem passou a ver: alguém de fora da família do relato
  const passouAVer = [gui, elizete, lucas].find((u) => !u.nucleos.includes(familia))!;

  /** A página como a pessoa a recebe: o HTML, o que cada consulta devolveu e de onde */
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
      const html = await noPedido(request, () => memoria.render({ params: { id: url.pathname.split('/')[2] }, locals: { usuario: quem, tipos }, request }));
      return { html, devolvido, deOnde };
    } finally {
      for (const e of espioes) e.mockRestore();
    }
  }
  /** O quadro da conversa, sem os moldes e as folhas (que não têm dados de ninguém) */
  const fioDe = (html: string) => html.slice(html.indexOf('<ol class="papo__fio"'), html.indexOf('</ol>', html.indexOf('<ol class="papo__fio"')));
  const altoDe = (html: string) => /data-na-conversa[^>]*>([^<]*)</.exec(html)?.[1] ?? '';
  const marcasDe = (html: string) => JSON.parse((/data-marcas="([^"]*)"/.exec(html)?.[1] ?? '{}').replaceAll('&quot;', '"')) as Record<string, string>;
  const impressao = () => {
    const tabelas = (banco.sqlite.prepare(`SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name <> 'marca_da_copia' ORDER BY name`).all() as { name: string }[]).map((t) => t.name).filter(foraDoIndiceDaBusca);
    return JSON.stringify(tabelas.map((t) => [t, banco.sqlite.prepare(`SELECT * FROM "${t}" ORDER BY rowid`).all()]));
  };
  const postar = async (rota: { POST: (c: never) => Promise<Response> | Response }, caminho: string, quem: Usuario, corpo: Record<string, unknown> | FormData) => {
    const form = corpo instanceof FormData;
    const request = new Request('http://localhost' + caminho, { method: 'POST', headers: { Origin: 'http://localhost', ...(form ? {} : { 'Content-Type': 'application/json' }) }, body: form ? corpo : JSON.stringify(corpo) });
    return noPedido(request, () => rota.POST({ request, locals: { usuario: quem, tipos } } as never));
  };
  const formulario = (campos: Record<string, string>) => {
    const dados = new FormData();
    for (const [k, v] of Object.entries(campos)) dados.set(k, v);
    return dados;
  };
  const erroDe = (r: Response) => new URL(r.headers.get('Location') ?? '/', 'http://localhost').searchParams.get('erro');
  const texto = (t: string) => ({ tipo: 'texto', texto: t });
  const enviar = (quem: Usuario, corpo: Record<string, unknown>) => postar(relatos, '/api/relatos', quem, { memoria: M, por: quem.pessoa, publico: 'todos', ...corpo });

  describe('ponto 1: ler a fila', () => {
    it('cada balão vem de um relato que listarRelatos devolveu para quem olha: o rascunho de antes só chega a quem o registrou', async () => {
      const { html } = await abrir(elizete);
      const fio = fioDe(html);
      // O dela, no fim da fila, tracejado, com "Só você vê"
      expect(fio).toContain('SEGREDO-DO-RASCUNHO-DA-ELIZETE');
      expect(fio).toContain(`data-audio-id="${audioDoRascunho}"`);
      expect(fio).toContain(`data-foto-id="${fotoDoRascunho}"`);
      expect(fio).toContain('Só você vê');
      expect(html).toContain('As 3 últimas mensagens estavam guardadas como rascunho, e só você vê.');
      // O que ela registra pela Vó Bela não entra na fila: fica a linha que leva à página do relato
      expect(html).not.toContain('SEGREDO-DA-VO-BELA-PELA-ELIZETE');
      expect(html).toContain('O relato de Vó Bela que você está registrando está em rascunho.');
      expect(html).not.toContain('SEGREDO-DA-VO-BELA-PELO-GUI');
    });
    for (const quem of [gui, giovanna, lucas]) {
      it(`${quem.nome} nunca recebe o rascunho de outra pessoa, consulta por consulta`, async () => {
        const { html, devolvido } = await abrir(quem);
        for (const segredo of SEGREDOS_DA_ELIZETE) {
          expect(html, segredo).not.toContain(segredo);
          expect(devolvido.filter((d) => d.includes(segredo)), segredo).toEqual([]);
        }
        expect(html).not.toContain('estavam guardadas como rascunho');
        expect(html).not.toContain('data-enviar-guardadas');
      });
    }
    it('o relato que espera não chega a quem passou a ver; só a leitura dos relatos o encontra, e o tira', async () => {
      const { html, devolvido, deOnde } = await abrir(passouAVer, `/memorias/${E}`);
      expect(html).not.toContain('O-RELATO-QUE-ESPERA');
      expect(html).not.toContain(`mensagem-${espera.mensagem}`);
      const onde = devolvido.flatMap((d, i) => (d.includes('O-RELATO-QUE-ESPERA') ? [deOnde[i]] : []));
      expect(onde.every((q) => q.includes('SELECT r.* FROM relatos r JOIN memorias m'))).toBe(true);
      // Quem ainda via recebe
      expect(fioDe((await abrir(giovanna, `/memorias/${E}`)).html)).toContain('O-RELATO-QUE-ESPERA');
    });
    for (const quem of NAO_VEEM_A_ESCONDIDA) {
      it(`o relato de quem ${quem.nome} não vê (o caso escondido) não chega a ela, nem o áudio nem a foto`, async () => {
        const { html, devolvido, deOnde } = await abrir(quem, `/memorias/${escondida.memoria}`);
        for (const segredo of ['Relato escondido', 'zz-voz.webm', 'zz-foto-do-relato', 'Pessoa Escondida', `mensagem-${mensagemEscondida}`]) expect(html, segredo).not.toContain(segredo);
        // As mensagens e o áudio dele não são lidos para ela: só a leitura dos relatos o encontra e o tira
        const onde = devolvido.flatMap((d, i) => (d.includes('Relato escondido') ? [deOnde[i]] : []));
        expect(onde.every((q) => q.includes('FROM relatos r JOIN memorias m') || q.includes('busca_')), JSON.stringify(onde)).toBe(true);
      });
    }
    it('quem tem o laço vê o relato escondido na conversa', async () => {
      expect(fioDe((await abrir(gui, `/memorias/${escondida.memoria}`)).html)).toContain('Relato escondido');
    });
  });

  describe('ponto 2: o alto do quadro', () => {
    it('os nomes de quem está na conversa saem só dos balões que quem olha recebeu', async () => {
      expect(altoDe((await abrir(passouAVer, `/memorias/${E}`)).html)).not.toMatch(/Giovanna/);
      expect(altoDe((await abrir(giovanna, `/memorias/${E}`)).html)).toMatch(/Você/);
      for (const quem of NAO_VEEM_A_ESCONDIDA) expect(altoDe((await abrir(quem, `/memorias/${escondida.memoria}`)).html), quem.pessoa).not.toContain('Pessoa Escondida');
      // O rascunho de antes não põe ninguém no alto
      expect(altoDe((await abrir(gui)).html)).not.toContain('Elizete');
    });
  });

  describe('ponto 3: a linha do dia e a hora', () => {
    it('nenhuma linha do dia nasce de uma mensagem que quem olha não vê', async () => {
      expect((await abrir(giovanna, `/memorias/${E}`)).html).toContain('5 de janeiro de 2020');
      expect((await abrir(passouAVer, `/memorias/${E}`)).html).not.toContain('5 de janeiro de 2020');
    });
  });

  describe('ponto 4: a citação', () => {
    it('para quem não vê a mensagem citada, o balão chega sem o bloco da citação, sem nome, trecho nem número', async () => {
      const visto = fioDe((await abrir(giovanna, `/memorias/${E}`)).html);
      expect(visto).toContain(`data-ir-para="${espera.mensagem}"`);
      const { html } = await abrir(passouAVer, `/memorias/${E}`);
      expect(fioDe(html)).toContain('O Gui respondeu à Giovanna.');
      expect(html).not.toContain('balao__cita"');
      expect(html).not.toContain(String(`data-cita-id="${espera.mensagem}"`));
      expect(html).not.toContain(`#mensagem-${espera.mensagem}`);
      expect(html).not.toContain(`data-ir-para="${espera.mensagem}"`);
    });
    it('a rota só guarda a citação de uma mensagem publicada desta memória que quem escreve vê', async () => {
      const r = await postar(relatos, '/api/relatos', passouAVer, { memoria: E, por: passouAVer.pessoa, publico: 'todos', mensagens: [{ ...texto('Cito o que não vejo.'), citaId: espera.mensagem }] });
      expect([200, 201]).toContain(r.status);
      const gravada = linha<{ cita_id: number | null }>(`SELECT m.cita_id FROM relato_mensagens m JOIN relatos r ON r.id = m.relato_id WHERE r.memoria_id = ? AND r.por = ? ORDER BY m.id DESC LIMIT 1`, E, passouAVer.pessoa);
      expect(gravada.cita_id).toBeNull();
    });
  });

  describe('ponto 5: a mensagem apagada', () => {
    it('o lugar dela chega sem texto, sem o endereço do áudio e sem a foto; quem não via o relato não recebe nem o lugar', async () => {
      const A = 'mem36-apagada';
      sql(`INSERT INTO memorias (id, titulo, ano, tipo, criada_por, situacao) VALUES (?, 'Apagar no lugar', 2009, 'outro', 'gui', 'publicada')`, A);
      // O Lucas manda um texto, um áudio e uma foto, e apaga os três: cada um fica como o lugar dele
      const audio = id(sql(`INSERT INTO audios (memoria_id, chave, tipo, tamanho, enviado_por) VALUES (?, 'audios/mem36-apagado.m4a', 'audio/mp4', 10, 'lucas-magno')`, A));
      const foto = id(sql(`INSERT INTO fotos (chave, enviada_por) VALUES ('teste/mem36-foto-apagada.jpg', 'lucas-magno')`));
      const primeira = await postar(relatos, '/api/relatos', lucas, { memoria: A, por: lucas.pessoa, publico: 'todos', mensagens: [texto('TEXTO-QUE-FOI-APAGADO'), { tipo: 'audio', audioId: audio }, { tipo: 'foto', fotoId: foto }, texto('A que fica.')] });
      expect(primeira.status).toBe(201);
      const corpo = (await primeira.json()) as { marca: string; mensagens: { id: number; tipo: string }[] };
      const fica = corpo.mensagens.at(-1)!;
      const apagou = await postar(relatos, '/api/relatos', lucas, { memoria: A, por: lucas.pessoa, publico: 'todos', marca: corpo.marca, mensagens: [{ id: fica.id, ...texto('A que fica.') }] });
      expect(apagou.status).toBe(200);
      // A foto foi para a lixeira da memória e o áudio saiu do relato; nada foi apagado de vez
      expect(linha<{ r: number }>('SELECT removida_em IS NOT NULL AS r FROM fotos WHERE id = ?', foto).r).toBe(1);
      expect(linha<{ r: number }>('SELECT removido_em IS NOT NULL AS r FROM audios WHERE id = ?', audio).r).toBe(1);
      for (const quem of PERFIS) {
        const { html } = await abrir(quem, `/memorias/${A}`);
        const fio = fioDe(html);
        expect(fio, quem.pessoa).not.toContain('TEXTO-QUE-FOI-APAGADO');
        expect(fio, quem.pessoa).not.toContain('mem36-apagado.m4a');
        expect(fio, quem.pessoa).not.toContain('mem36-foto-apagada');
        expect((fio.match(/balao--apagada/g) ?? []).length, quem.pessoa).toBe(3);
        expect(fio, quem.pessoa).toContain(quem.pessoa === 'lucas-magno' ? 'Você apagou esta mensagem' : 'Esta mensagem foi apagada');
      }
      // O texto ficou na versão do histórico de quem mandou
      expect(linha<{ dados: string }>(`SELECT dados FROM versoes WHERE tipo = 'relato' ORDER BY id DESC LIMIT 1`).dados).toContain('TEXTO-QUE-FOI-APAGADO');
      // O áudio da mensagem apagada não toca para os outros (ponto 12)
      for (const quem of [gui, giovanna, elizete]) expect(await repo.podeOuvirAudio(quem, 'audios/mem36-apagado.m4a'), quem.pessoa).toBe(false);
      // Quem não vê o relato não recebe nem o lugar: o caso escondido, apagado
      sql(`UPDATE relato_mensagens SET texto = NULL, apagada_em = datetime('now'), apagada_por = 'gui' WHERE id = ?`, mensagemEscondida);
      sql(`INSERT INTO relato_mensagens (relato_id, ordem, tipo, texto) VALUES (?, 1, 'texto', 'Relato escondido')`, escondida.relato);
      for (const quem of NAO_VEEM_A_ESCONDIDA) expect((await abrir(quem, `/memorias/${escondida.memoria}`)).html, quem.pessoa).not.toContain(`mensagem-${mensagemEscondida}`);
      expect((await abrir(gui, `/memorias/${escondida.memoria}`)).html).toContain(`mensagem-${mensagemEscondida}`);
    });
  });

  describe('ponto 6: as reações', () => {
    const reagir = (quem: Usuario, memoriaId: string, alvoId: number, simbolo = 'coracao') =>
      postar(reacoes, '/api/reacoes', quem, formulario({ memoria: memoriaId, acao: 'reagir', alvo: 'mensagem', alvoId: String(alvoId), simbolo }));
    it('a rota responde igual para a mensagem que não existe e para a que quem reage não vê, e não grava nada', async () => {
      const antes = impressao();
      const naoExiste = erroDe(await reagir(passouAVer, E, 999_999));
      expect(naoExiste).toBe('Mensagem não encontrada.');
      expect(erroDe(await reagir(passouAVer, E, espera.mensagem))).toBe(naoExiste);
      for (const quem of NAO_VEEM_A_ESCONDIDA) expect(erroDe(await reagir(quem, escondida.memoria, mensagemEscondida + 1)), quem.pessoa).toBe(naoExiste);
      // O rascunho de outra pessoa também
      expect(erroDe(await reagir(gui, M, daElizete.mensagem))).toBe(naoExiste);
      expect(impressao()).toBe(antes);
    });
    it('uma por pessoa em cada mensagem, e os nomes de quem marcou só contam quem quem olha vê', async () => {
      expect(erroDe(await reagir(lucas, M, daGiovanna.mensagem, 'riso'))).toBeNull();
      expect(erroDe(await reagir(lucas, M, daGiovanna.mensagem, 'saudade'))).toBeNull();
      expect(banco.sqlite.prepare(`SELECT simbolo FROM reacoes WHERE alvo = 'mensagem' AND alvo_id = ? AND pessoa = 'lucas-magno'`).all(daGiovanna.mensagem)).toEqual([{ simbolo: 'saudade' }]);
      // A reação de quem só existe no laço privado do Gui não entra na conta dos outros
      sql(`INSERT INTO reacoes (memoria_id, alvo, alvo_id, pessoa, simbolo) VALUES (?, 'mensagem', ?, 'zz-pessoa', 'coracao')`, M, daGiovanna.mensagem);
      const alvo = new Set([`mensagem:${daGiovanna.mensagem}`]);
      for (const quem of NAO_VEEM_A_ESCONDIDA) {
        const marcas = (await repo.listarReacoes(M, quem, alvo)).get(`mensagem:${daGiovanna.mensagem}`);
        expect(marcas?.get('coracao'), quem.pessoa).toBeUndefined();
        expect(fioDe((await abrir(quem)).html), quem.pessoa).not.toContain('Pessoa Escondida');
      }
      expect((await repo.listarReacoes(M, gui, alvo)).get(`mensagem:${daGiovanna.mensagem}`)?.get('coracao')).toEqual(['zz-pessoa']);
      sql(`DELETE FROM reacoes WHERE pessoa = 'zz-pessoa'`);
    });
  });

  describe('ponto 7: enviar', () => {
    it('só quem vê a memória; por a própria pessoa ou alguém que não acessa o site e ela vê; nunca por quem já foi registrado por outra pessoa', async () => {
      const antes = impressao();
      // A memória que não se vê: o mesmo que uma que não existe
      const R = 'mem36-restrita';
      const deFora = (banco.sqlite.prepare('SELECT id FROM nucleos').all() as { id: string }[]).map((n) => n.id).find((f) => !lucas.nucleos.includes(f))!;
      sql(`INSERT INTO memorias (id, titulo, ano, tipo, criada_por, situacao, visibilidade) VALUES (?, 'Restrita', 2006, 'outro', 'gui', 'publicada', 'nucleos')`, R);
      sql('INSERT INTO memoria_nucleos (memoria_id, nucleo_id) VALUES (?, ?)', R, deFora);
      const comR = impressao();
      const naoVe = await postar(relatos, '/api/relatos', lucas, { memoria: R, por: lucas.pessoa, mensagens: [texto('Não vejo.')] });
      const naoExiste = await postar(relatos, '/api/relatos', lucas, { memoria: 'mem36-nao-existe', por: lucas.pessoa, mensagens: [texto('Não existe.')] });
      expect([naoVe.status, await naoVe.json()]).toEqual([naoExiste.status, await naoExiste.json()]);
      // Por quem acessa o site, não; por quem ela não vê, não
      expect((await enviar(lucas, { por: 'giovanna', mensagens: [texto('Pela Giovanna.')] })).status).toBe(403);
      for (const quem of NAO_VEEM_A_ESCONDIDA) expect((await enviar(quem, { por: 'zz-pessoa', mensagens: [texto('Por quem não vejo.')] })).status, quem.pessoa).toBe(400);
      expect(impressao()).toBe(comR);
      sql('DELETE FROM memoria_nucleos WHERE memoria_id = ?', R);
      sql('DELETE FROM memorias WHERE id = ?', R);
      expect(impressao()).toBe(antes);
    });
    it('uma pessoa registra por cada pessoa em cada memória: o segundo envio pela mesma Vó Bela é recusado, e ela some de "Por outra pessoa" para os outros', async () => {
      const V = 'mem36-vo-bela';
      sql(`INSERT INTO memorias (id, titulo, ano, tipo, criada_por, situacao) VALUES (?, 'Pela Vó Bela', 2010, 'outro', 'gui', 'publicada')`, V);
      const primeiro = await postar(relatos, '/api/relatos', elizete, { memoria: V, por: 'vo-bela', publico: 'todos', mensagens: [texto('A Vó Bela, pela Elizete.')] });
      expect(primeiro.status).toBe(201);
      const antes = impressao();
      const segundo = await postar(relatos, '/api/relatos', gui, { memoria: V, por: 'vo-bela', publico: 'todos', mensagens: [texto('A Vó Bela, pelo Gui.')] });
      expect(segundo.status).toBe(403);
      expect(((await segundo.json()) as { erro: string }).erro).toBe('Esse relato já foi registrado por Elizete, e só quem registrou pode alterar.');
      expect(impressao()).toBe(antes);
      const doGui = (await abrir(gui, `/memorias/${V}`)).html;
      expect(doGui).not.toContain('data-retrato-de="vo-bela"');
      expect(doGui).toContain('registrado por Elizete');
      expect((await abrir(elizete, `/memorias/${V}`)).html).toContain('data-retrato-de="vo-bela"');
    });
  });

  describe('ponto 8: o público de quem envia', () => {
    it('o relato que nasce depois de a memória abrir nasce só para o público que a página mostrava, e o que a tela não oferece é recusado', async () => {
      const P = 'mem36-publico';
      const daFamilia = lucas.nucleos[0];
      sql(`INSERT INTO memorias (id, titulo, ano, tipo, criada_por, situacao, visibilidade) VALUES (?, 'O público da página', 2004, 'outro', 'gui', 'publicada', 'nucleos')`, P);
      sql('INSERT INTO memoria_nucleos (memoria_id, nucleo_id) VALUES (?, ?)', P, daFamilia);
      sql(`INSERT INTO versoes (tipo, item_id, dados, autor) VALUES ('memoria', ?, ?, 'gui')`, P, JSON.stringify({ visibilidade: 'nucleos', nucleos: [daFamilia] }));
      const { html } = await abrir(lucas, `/memorias/${P}`);
      const publico = /data-publico="([^"]*)"/.exec(html)![1];
      sql(`UPDATE memorias SET visibilidade = 'todos', versao = versao + 1 WHERE id = ?`, P);
      sql('DELETE FROM memoria_nucleos WHERE memoria_id = ?', P);
      // Um público que a tela nunca ofereceu: recusado, sem gravar
      const antes = impressao();
      const forjado = await postar(relatos, '/api/relatos', lucas, { memoria: P, por: lucas.pessoa, publico: 'nucleos:zz-nenhuma', mensagens: [texto('Forjado.')] });
      expect(forjado.status).toBe(400);
      expect(impressao()).toBe(antes);
      const r = await postar(relatos, '/api/relatos', lucas, { memoria: P, por: lucas.pessoa, publico, marca: marcasDe(html)[lucas.pessoa] ?? '', mensagens: [texto('Escrevi com a página aberta.')] });
      expect(r.status).toBe(201);
      expect(JSON.parse(linha<{ s: string }>('SELECT so_para_nucleos AS s FROM relatos WHERE memoria_id = ? AND por = ?', P, lucas.pessoa).s)).toEqual([daFamilia]);
    });
  });

  describe('ponto 9: a mensagem nova num relato em espera', () => {
    it('continua em espera, e o aviso em cima da caixa diz isso a quem escreve', async () => {
      const { html } = await abrir(giovanna, `/memorias/${E}`);
      expect(html).toContain('As suas mensagens aqui aparecem só para quem via antes.');
      expect(html).toContain('Liberar não tem volta.');
      for (const quem of [gui, elizete, lucas]) expect((await abrir(quem, `/memorias/${E}`)).html, quem.pessoa).not.toContain('As suas mensagens aqui aparecem só para quem via antes.');
      const r = await postar(relatos, '/api/relatos', giovanna, { memoria: E, por: 'giovanna', publico: 'todos', marca: marcasDe(html).giovanna, mensagens: [{ id: espera.mensagem, ...texto('O-RELATO-QUE-ESPERA') }, texto('MAIS-UMA-QUE-ESPERA')] });
      expect(r.status).toBe(200);
      expect(JSON.parse(linha<{ s: string }>('SELECT so_para_nucleos AS s FROM relatos WHERE id = ?', espera.relato).s)).toEqual([familia]);
      expect((await abrir(passouAVer, `/memorias/${E}`)).html).not.toContain('MAIS-UMA-QUE-ESPERA');
    });
  });

  describe('ponto 10: editar e apagar', () => {
    it('só quem registrou; o administrador não edita nem apaga a mensagem de outra pessoa', async () => {
      const antes = impressao();
      // O Gui (administrador) manda a lista da Giovanna sem a mensagem dela: recusado
      const r = await postar(relatos, '/api/relatos', gui, { memoria: M, por: 'giovanna', publico: 'todos', mensagens: [] });
      expect(r.status).toBe(403);
      const r2 = await postar(relatos, '/api/relatos', gui, { memoria: M, por: 'giovanna', publico: 'todos', mensagens: [{ id: daGiovanna.mensagem, ...texto('Editada pelo Gui.') }] });
      expect(r2.status).toBe(403);
      // A lista do próprio Gui com o id da mensagem da Giovanna não a muda: o id de outro relato vira mensagem nova dele
      expect(impressao()).toBe(antes);
      // Na página, editar e apagar só aparecem para quem registrou (data-posso)
      const deGui = fioDe((await abrir(gui)).html);
      const balao = deGui.slice(deGui.indexOf(`id="mensagem-${daGiovanna.mensagem}"`) - 400, deGui.indexOf(`id="mensagem-${daGiovanna.mensagem}"`) + 400);
      expect(balao).not.toContain('data-posso');
      const daPropria = fioDe((await abrir(giovanna)).html);
      expect(daPropria.slice(daPropria.indexOf(`id="mensagem-${daGiovanna.mensagem}"`))).toMatch(/^[^>]*data-posso/);
    });
  });

  describe('ponto 11: a foto pela conversa', () => {
    it('só prende foto solta que a própria pessoa enviou; entra na memória no envio; apagada, vai para a lixeira da memória', async () => {
      const F = 'mem36-fotos';
      sql(`INSERT INTO memorias (id, titulo, ano, tipo, criada_por, situacao) VALUES (?, 'Fotos pela conversa', 2011, 'outro', 'gui', 'publicada')`, F);
      const minha = id(sql(`INSERT INTO fotos (chave, enviada_por) VALUES ('teste/mem36-minha.jpg', 'giovanna')`));
      const deOutra = id(sql(`INSERT INTO fotos (chave, enviada_por) VALUES ('teste/mem36-de-outra.jpg', 'elizete')`));
      const r = await postar(relatos, '/api/relatos', giovanna, { memoria: F, por: 'giovanna', publico: 'todos', mensagens: [{ tipo: 'foto', fotoId: minha, legenda: 'A minha.' }, { tipo: 'foto', fotoId: deOutra }] });
      expect(r.status).toBe(201);
      expect(linha('SELECT memoria_id, legenda FROM fotos WHERE id = ?', minha)).toEqual({ memoria_id: F, legenda: 'A minha.' });
      expect(linha('SELECT memoria_id, relato_id FROM fotos WHERE id = ?', deOutra)).toEqual({ memoria_id: null, relato_id: null });
      // Entrou na parede e na galeria na hora, para todos que veem a memória
      for (const quem of PERFIS) expect((await abrir(quem, `/memorias/${F}`)).html, quem.pessoa).toContain('mem36-minha');
      expect(await repo.podeVerFoto(lucas, 'teste/mem36-minha.jpg')).toBe(true);
      expect(await repo.podeVerFoto(lucas, 'teste/mem36-de-outra.jpg')).toBe(false);
      // Apagada pela conversa: vai para a lixeira, com o nome de quem tirou, e o arquivo só para quem enviou
      const corpo = (await r.json()) as { marca: string; mensagens: { id: number }[] };
      expect((await postar(relatos, '/api/relatos', giovanna, { memoria: F, por: 'giovanna', publico: 'todos', marca: corpo.marca, mensagens: [] })).status).toBe(200);
      expect(linha('SELECT removida_por FROM fotos WHERE id = ?', minha)).toEqual({ removida_por: 'giovanna' });
      expect(await repo.podeVerFoto(lucas, 'teste/mem36-minha.jpg')).toBe(false);
      expect(await repo.podeVerFoto(giovanna, 'teste/mem36-minha.jpg')).toBe(true);
    });
  });

  describe('ponto 12: o áudio', () => {
    it('o áudio do relato que espera não toca para quem passou a ver', async () => {
      sql(`INSERT INTO audios (relato_id, memoria_id, chave, tipo, tamanho, ordem, enviado_por) VALUES (?, ?, 'audios/mem36-espera.m4a', 'audio/mp4', 10, 0, 'giovanna')`, espera.relato, E);
      expect(await repo.podeOuvirAudio(giovanna, 'audios/mem36-espera.m4a')).toBe(true);
      expect(await repo.podeOuvirAudio(passouAVer, 'audios/mem36-espera.m4a')).toBe(false);
      for (const quem of NAO_VEEM_A_ESCONDIDA) expect(await repo.podeOuvirAudio(quem, 'zz-voz.webm'), quem.pessoa).toBe(false);
    });
  });

  describe('ponto 13: os moldes e as listas da página', () => {
    it('"Por outra pessoa" só traz quem quem olha vê e não acessa o site', async () => {
      const comAcesso = ['gui', 'giovanna', 'elizete', 'lucas-magno'];
      for (const quem of PERFIS) {
        const { html } = await abrir(quem);
        const porQuem = [...html.matchAll(/data-retrato-de="([^"]+)"/g)].map((m) => m[1]);
        for (const c of comAcesso) expect(porQuem, quem.pessoa).not.toContain(c);
        // A pessoa do laço privado do Gui só aparece para ele
        if (quem.pessoa !== 'gui') {
          expect(porQuem, quem.pessoa).not.toContain('zz-pessoa');
          expect(html, quem.pessoa).not.toContain('Pessoa Escondida');
        }
      }
    });
  });

  describe('ponto 14: ?por=', () => {
    const resposta = async (quem: Usuario, caminho: string) => {
      const url = new URL(caminho, 'http://localhost');
      return relato.response({ params: { id: url.pathname.split('/')[2] }, locals: { usuario: quem, tipos }, request: new Request(url) });
    };
    it('a página do relato leva à conversa, com a faixa já posta para quem pode', async () => {
      const sem = await resposta(lucas, `/memorias/${M}/relato`);
      expect([sem.status, sem.headers.get('Location')]).toEqual([302, `/memorias/${M}#contar`]);
      const com = await resposta(lucas, `/memorias/${M}/relato?por=vo-vivica`);
      expect(com.headers.get('Location')).toBe(`/memorias/${M}?por=vo-vivica#contar`);
      expect((await abrir(lucas, `/memorias/${M}?por=vo-vivica`)).html).toContain('data-por-de-saida="vo-vivica"');
    });
    it('o por que não pode abre a conversa sem faixa e sem recado, igual a um por que não existe', async () => {
      const semFaixa = (html: string) => !/data-por-de-saida="[^"]/.test(html) && !html.includes('Esse relato já foi registrado');
      // A Vó Bela registrada por outra pessoa (o Gui tem o rascunho de antes dela, na memória da Vó Bela pela Elizete)
      const casos = [
        [gui, '/memorias/mem36-vo-bela?por=vo-bela'],
        [lucas, `/memorias/${escondida.memoria}?por=zz-pessoa`],
        [lucas, `/memorias/${M}?por=giovanna`],
        [lucas, `/memorias/${M}?por=ninguem-com-este-codigo`],
      ] as const;
      for (const [quem, caminho] of casos) expect(semFaixa((await abrir(quem, caminho)).html), caminho).toBe(true);
      // E a página do relato manda os dois para a conversa do mesmo jeito
      const registrado = await resposta(gui, '/memorias/mem36-vo-bela/relato?por=vo-bela');
      const inexistente = await resposta(gui, '/memorias/mem36-vo-bela/relato?por=ninguem-com-este-codigo');
      expect(registrado.status).toBe(inexistente.status);
      expect(registrado.headers.get('Location')).toBe('/memorias/mem36-vo-bela?por=vo-bela#contar');
      expect(inexistente.headers.get('Location')).toBe('/memorias/mem36-vo-bela?por=ninguem-com-este-codigo#contar');
    });
    it('o rascunho de antes que quem olha registrava por outra pessoa continua na página do relato, só para ela', async () => {
      const r = await resposta(elizete, `/memorias/${M}/relato?por=vo-bela`);
      expect(r.status).toBe(200);
      expect(await r.text()).toContain('SEGREDO-DA-VO-BELA-PELA-ELIZETE');
      const doGui = await resposta(gui, `/memorias/${M}/relato?por=vo-bela`);
      expect(await doGui.text()).not.toContain('SEGREDO-DA-VO-BELA-PELA-ELIZETE');
    });
    it('quem não vê a memória recebe o mesmo que para uma memória que não existe', async () => {
      const R = 'mem36-restrita-2';
      const deFora = (banco.sqlite.prepare('SELECT id FROM nucleos').all() as { id: string }[]).map((n) => n.id).find((f) => !lucas.nucleos.includes(f))!;
      sql(`INSERT INTO memorias (id, titulo, ano, tipo, criada_por, situacao, visibilidade) VALUES (?, 'Restrita', 2006, 'outro', 'gui', 'publicada', 'nucleos')`, R);
      sql('INSERT INTO memoria_nucleos (memoria_id, nucleo_id) VALUES (?, ?)', R, deFora);
      const naoVe = await resposta(lucas, `/memorias/${R}/relato?por=vo-bela`);
      const naoExiste = await resposta(lucas, '/memorias/mem36-nao-existe/relato?por=vo-bela');
      expect([naoVe.status, naoVe.headers.get('Location'), await naoVe.text()]).toEqual([naoExiste.status, naoExiste.headers.get('Location'), await naoExiste.text()]);
    });
  });

  describe('ponto 15: o aviso de relato novo', () => {
    it('sai uma vez, na primeira mensagem, só para quem vê o relato naquele instante', async () => {
      const N = 'mem36-aviso';
      sql(`INSERT INTO memorias (id, titulo, ano, tipo, criada_por, situacao) VALUES (?, 'O aviso uma vez só', 2012, 'outro', 'giovanna', 'publicada')`, N);
      for (const quem of ['gui', 'giovanna', 'elizete', 'lucas-magno']) sql('INSERT INTO memoria_integrantes (memoria_id, integrante_id) VALUES (?, ?)', N, quem);
      sql(`INSERT OR IGNORE INTO acessos (pessoa) VALUES ('gui'), ('giovanna'), ('elizete'), ('lucas-magno')`);
      const avisos = () => linha<{ n: number }>(`SELECT COUNT(*) AS n FROM avisos WHERE tipo = 'relato-novo' AND memoria_id = ?`, N).n;
      const primeira = await postar(relatos, '/api/relatos', elizete, { memoria: N, por: 'elizete', publico: 'todos', mensagens: [texto('A primeira.')] });
      expect(primeira.status).toBe(201);
      const depoisDaPrimeira = avisos();
      expect(depoisDaPrimeira).toBeGreaterThan(0);
      const corpo = (await primeira.json()) as { marca: string; mensagens: { id: number }[] };
      await postar(relatos, '/api/relatos', elizete, { memoria: N, por: 'elizete', publico: 'todos', marca: corpo.marca, mensagens: [{ id: corpo.mensagens[0].id, ...texto('A primeira.') }, texto('A segunda.')] });
      expect(avisos()).toBe(depoisDaPrimeira);
      // O relato que nasce esperando só avisa quem via
      const P = 'mem36-aviso-espera';
      const daFamilia = lucas.nucleos[0];
      sql(`INSERT INTO memorias (id, titulo, ano, tipo, criada_por, situacao, visibilidade) VALUES (?, 'O aviso de quem via', 2012, 'outro', 'gui', 'publicada', 'nucleos')`, P);
      sql('INSERT INTO memoria_nucleos (memoria_id, nucleo_id) VALUES (?, ?)', P, daFamilia);
      for (const quem of ['gui', 'giovanna', 'elizete', 'lucas-magno']) sql('INSERT INTO memoria_integrantes (memoria_id, integrante_id) VALUES (?, ?)', P, quem);
      sql(`INSERT INTO versoes (tipo, item_id, dados, autor) VALUES ('memoria', ?, ?, 'gui')`, P, JSON.stringify({ visibilidade: 'nucleos', nucleos: [daFamilia] }));
      const publico = /data-publico="([^"]*)"/.exec((await abrir(lucas, `/memorias/${P}`)).html)![1];
      sql(`UPDATE memorias SET visibilidade = 'todos', versao = versao + 1 WHERE id = ?`, P);
      sql('DELETE FROM memoria_nucleos WHERE memoria_id = ?', P);
      await postar(relatos, '/api/relatos', lucas, { memoria: P, por: lucas.pessoa, publico, mensagens: [texto('Nasci esperando.')] });
      const para = (banco.sqlite.prepare(`SELECT para FROM avisos WHERE tipo = 'relato-novo' AND memoria_id = ?`).all(P) as { para: string }[]).map((a) => a.para);
      for (const p of para) expect(usuarioDe(p).nucleos, p).toContain(daFamilia);
    });
  });

  describe('ponto 16: "Responder em particular"', () => {
    it('o recado responde como inexistente para um relato que quem olha não vê', async () => {
      const abrirRecado = async (quem: Usuario, relatoId: number, memoriaId: string) => {
        const url = new URL(`/memorias/${memoriaId}/recado?relato=${relatoId}`, 'http://localhost');
        const r = await noPedido(new Request(url), () => recado.response({ params: { id: memoriaId }, locals: { usuario: quem, tipos }, request: new Request(url) }));
        return { status: r.status, texto: await r.text() };
      };
      const naoVe = await abrirRecado(passouAVer, espera.relato, E);
      const naoExiste = await abrirRecado(passouAVer, 999_999, E);
      expect(naoVe).toEqual(naoExiste);
      expect(naoVe.texto).not.toContain('O-RELATO-QUE-ESPERA');
      // Quem vê o relato chega ao recado
      expect((await abrirRecado(gui, doAguilar.relato, M)).texto).toContain('O Aguilar também contou.');
    });
  });

  describe('ponto 17: os rascunhos de antes', () => {
    it('"Enviar agora" e "Descartar" só para quem registrou; para os outros, o rascunho não existe', async () => {
      const antes = impressao();
      // "Enviar agora" é a gravação do relato da Elizete: o Gui não grava por ela
      expect((await postar(relatos, '/api/relatos', gui, { memoria: M, por: 'elizete', publico: 'todos', mensagens: [texto('Pela Elizete.')] })).status).toBe(403);
      // "Descartar": para o Gui, o rascunho da Elizete não existe
      expect(erroDe(await postar(lixeira, '/api/lixeira', gui, formulario({ acao: 'descartar-relato', memoria: M, por: 'elizete', volta: `/memorias/${M}#conversa` })))).toBe('Rascunho não encontrado.');
      expect(impressao()).toBe(antes);
      // A Elizete manda as guardadas junto com uma nova: o rascunho vira publicado, com as mensagens na ordem
      const { html } = await abrir(elizete);
      const marca = marcasDe(html).elizete;
      const ids = (banco.sqlite.prepare('SELECT id, tipo, texto, audio_id, foto_id FROM relato_mensagens WHERE relato_id = ? ORDER BY ordem').all(daElizete.relato) as { id: number; tipo: string; texto: string | null; audio_id: number | null; foto_id: number | null }[]);
      const lista = ids.map((m) => ({ id: m.id, tipo: m.tipo, ...(m.texto ? { texto: m.texto } : {}), ...(m.audio_id ? { audioId: m.audio_id } : {}), ...(m.foto_id ? { fotoId: m.foto_id } : {}) }));
      const r = await postar(relatos, '/api/relatos', elizete, { memoria: M, por: 'elizete', publico: 'todos', marca, mensagens: [...lista, texto('E uma nova.')] });
      expect(r.status).toBe(200);
      expect(linha('SELECT situacao FROM relatos WHERE id = ?', daElizete.relato)).toEqual({ situacao: 'publicada' });
      expect(linha('SELECT memoria_id FROM fotos WHERE id = ?', fotoDoRascunho)).toEqual({ memoria_id: M });
    });
    it('"Descartar" manda o rascunho de antes para a lixeira de quem escreveu, de onde volta', async () => {
      const D = 'mem36-descartar';
      sql(`INSERT INTO memorias (id, titulo, ano, tipo, criada_por, situacao) VALUES (?, 'Descartar o de antes', 2013, 'outro', 'gui', 'publicada')`, D);
      const rasc = relatoCom(D, 'lucas-magno', 'lucas-magno', 'rascunho', 'O-RASCUNHO-DESCARTADO');
      expect((await abrir(lucas, `/memorias/${D}`)).html).toContain('Descartar');
      expect(erroDe(await postar(lixeira, '/api/lixeira', lucas, formulario({ acao: 'descartar-relato', memoria: D, por: 'lucas-magno', volta: `/memorias/${D}#conversa` })))).toBeNull();
      expect((await repo.listarRascunhosDeRelatoDescartados(lucas)).some((r) => r.id === rasc.relato)).toBe(true);
      expect((await abrir(lucas, `/memorias/${D}`)).html).not.toContain('O-RASCUNHO-DESCARTADO');
    });
  });

  describe('ponto 18: o que lê relatos.texto', () => {
    it('o texto não leva a mensagem apagada, e a busca também não a encontra', async () => {
      const T = 'mem36-texto';
      sql(`INSERT INTO memorias (id, titulo, ano, tipo, criada_por, situacao) VALUES (?, 'O texto do relato', 2014, 'outro', 'gui', 'publicada')`, T);
      const r = await postar(relatos, '/api/relatos', giovanna, { memoria: T, por: 'giovanna', publico: 'todos', mensagens: [texto('PALAVRAAPAGADA na primeira.'), texto('A segunda fica.')] });
      const corpo = (await r.json()) as { marca: string; mensagens: { id: number }[] };
      await postar(relatos, '/api/relatos', giovanna, { memoria: T, por: 'giovanna', publico: 'todos', marca: corpo.marca, mensagens: [{ id: corpo.mensagens[1].id, ...texto('A segunda fica.') }] });
      expect(linha('SELECT texto FROM relatos WHERE memoria_id = ?', T)).toEqual({ texto: 'A segunda fica.' });
      expect(linha<{ n: number }>(`SELECT COUNT(*) AS n FROM busca_textos WHERE texto LIKE '%PALAVRAAPAGADA%'`).n).toBe(0);
      // E o relato sem mensagem nenhuma some das contas: quem contou e "Nas palavras de"
      await postar(relatos, '/api/relatos', giovanna, { memoria: T, por: 'giovanna', publico: 'todos', marca: ((await abrir(giovanna, `/memorias/${T}`)) && marcasDe((await abrir(giovanna, `/memorias/${T}`)).html).giovanna), mensagens: [] });
      expect((await repo.listarRelatosDe(gui, 'giovanna')).some((x) => x.memoriaId === T)).toBe(false);
      expect((await repo.quemContouEmCadaMemoria(gui)).get?.(T)).toBeUndefined();
      expect(fioDe((await abrir(gui, `/memorias/${T}`)).html)).not.toContain('balao');
    });
  });

  describe('ponto 19: a cópia e o espelho', () => {
    it('as colunas novas entram na cópia do acervo e ficam fora da cópia para o espelho', async () => {
      const { montarCopia } = await import('../src/lib/servidor/copia');
      const copia = (await montarCopia()) as unknown as { tabelas: Record<string, Record<string, unknown>[]> };
      const mensagem = copia.tabelas.relato_mensagens[0];
      for (const coluna of ['editada_em', 'apagada_em', 'apagada_por']) expect(Object.keys(mensagem)).toContain(coluna);
      expect(copia.tabelas.reacoes.some((r) => r.alvo === 'mensagem')).toBe(true);
      const { COLUNAS_PARA_O_ESPELHO } = await import('../src/lib/copia-para-o-espelho');
      expect(Object.keys(COLUNAS_PARA_O_ESPELHO)).not.toContain('relato_mensagens');
      expect(Object.keys(COLUNAS_PARA_O_ESPELHO)).not.toContain('reacoes');
      const { TABELAS_APAGADAS } = await import('../src/lib/espelho');
      expect(TABELAS_APAGADAS).toContain('relato_mensagens');
      expect(TABELAS_APAGADAS).toContain('reacoes');
    });
  });

  describe('ponto 20: a prévia não vaza para a construção', () => {
    it('saem ?conversa=antes, o desvio pelo VITEST na página e a reação guardada como relato negativo', () => {
      const pagina = ler('src/pages/memorias/[id].astro');
      expect(pagina).not.toContain('conversa=antes');
      expect(pagina).not.toContain("searchParams.get('conversa')");
      expect(pagina).not.toContain('import.meta.env.VITEST');
      expect(pagina).not.toContain("searchParams.get('cita')");
      expect(pagina).not.toContain("searchParams.get('voz')");
      const fontes = readdirSync('src', { recursive: true }).filter((c) => /\.(ts|astro)$/.test(c));
      for (const c of fontes) expect(ler(`src/${c}`), c).not.toContain('CHAVE_DA_REACAO_NA_MENSAGEM');
      expect(ler('src/pages/api/reacoes.ts')).not.toContain('temAcervoDeExemplo');
      expect(ler('src/pages/api/reacoes.ts')).not.toMatch(/-mensagemId|alvo === 'relato'/);
      for (const saiu of ['src/components/memoria/Vozes.astro', 'src/components/memoria/LugarDeContar.astro', 'src/components/conversa/Voz.astro', 'src/lib/cliente/contar-na-memoria.ts', 'src/visual/telas/vozes.css', 'src/lib/vozes.ts']) {
        expect(() => ler(saiu), saiu).toThrow();
      }
    });
  });

  // --- A revisão MEM-37: os achados de uso que a construção corrigiu ----------------------------------------
  describe('revisão MEM-37', () => {
    it('achado A (rota): o rascunho de antes, editado ou com uma das guardadas apagada, continua rascunho e só quem registrou o vê', async () => {
      const A = 'mem37-rascunho';
      sql(`INSERT INTO memorias (id, titulo, ano, tipo, criada_por, situacao) VALUES (?, 'O rascunho que continua rascunho', 2015, 'outro', 'gui', 'publicada')`, A);
      const rasc = relatoCom(A, 'elizete', 'elizete', 'rascunho', 'PRIMEIRA-GUARDADA');
      const segunda = id(sql(`INSERT INTO relato_mensagens (relato_id, ordem, tipo, texto) VALUES (?, 1, 'texto', 'SEGUNDA-GUARDADA')`, rasc.relato));
      const marca = marcasDe((await abrir(elizete, `/memorias/${A}`)).html).elizete;
      // Editar uma guardada (a tela manda "rascunho" enquanto há guardadas e a pessoa não tocou em "Enviar agora")
      const editada = await postar(relatos, '/api/relatos', elizete, { memoria: A, por: 'elizete', publico: 'todos', situacao: 'rascunho', marca, mensagens: [{ id: rasc.mensagem, ...texto('PRIMEIRA-EDITADA') }, { id: segunda, ...texto('SEGUNDA-GUARDADA') }] });
      expect(editada.status).toBe(200);
      const corpo = (await editada.json()) as { situacao: string; marca: string };
      expect(corpo.situacao).toBe('rascunho');
      // Apagar uma entre as guardadas
      const apagou = await postar(relatos, '/api/relatos', elizete, { memoria: A, por: 'elizete', publico: 'todos', situacao: 'rascunho', marca: corpo.marca, mensagens: [{ id: segunda, ...texto('SEGUNDA-GUARDADA') }] });
      expect(apagou.status).toBe(200);
      expect(linha('SELECT situacao FROM relatos WHERE id = ?', rasc.relato)).toEqual({ situacao: 'rascunho' });
      for (const quem of [gui, giovanna, lucas]) {
        const { html } = await abrir(quem, `/memorias/${A}`);
        for (const segredo of ['PRIMEIRA-EDITADA', 'SEGUNDA-GUARDADA']) expect(html, `${quem.pessoa}: ${segredo}`).not.toContain(segredo);
      }
      expect(fioDe((await abrir(elizete, `/memorias/${A}`)).html)).toContain('SEGUNDA-GUARDADA');
      // E a tela manda "rascunho" nesses gestos, e "publicada" só em "Enviar agora" e na mensagem nova
      const cliente = ler('src/lib/cliente/grupo.ts');
      expect(cliente).toContain("const situacao = publicar || !temGuardadas(quem) ? 'publicada' : 'rascunho';");
    });

    it('achado E: restaurar uma versão deixa no lugar a mensagem que não está nela, a reação de outra pessoa continua com mensagem, e a apagada volta com o mesmo id', async () => {
      const R = 'mem37-restaurar';
      sql(`INSERT INTO memorias (id, titulo, ano, tipo, criada_por, situacao) VALUES (?, 'Restaurar no lugar', 2016, 'outro', 'gui', 'publicada')`, R);
      const primeira = await postar(relatos, '/api/relatos', giovanna, { memoria: R, por: 'giovanna', publico: 'todos', mensagens: [texto('A PRIMEIRA, QUE FICA.')] });
      const c1 = (await primeira.json()) as { marca: string; mensagens: { id: number }[] };
      const a = c1.mensagens[0].id;
      // Editar a primeira guarda a versão de antes, só com ela, no texto de antes
      const editou = await postar(relatos, '/api/relatos', giovanna, { memoria: R, por: 'giovanna', publico: 'todos', marca: c1.marca, mensagens: [{ id: a, ...texto('A PRIMEIRA, EDITADA.') }] });
      expect(editou.status).toBe(200);
      const c2 = (await editou.json()) as { marca: string };
      // Depois, a segunda mensagem (acrescentar no fim não guarda versão), e o Lucas reage a ela
      const segunda = await postar(relatos, '/api/relatos', giovanna, { memoria: R, por: 'giovanna', publico: 'todos', marca: c2.marca, mensagens: [{ id: a, ...texto('A PRIMEIRA, EDITADA.') }, texto('A SEGUNDA, COM REAÇÃO.')] });
      const c3 = (await segunda.json()) as { marca: string; mensagens: { id: number }[] };
      const b = c3.mensagens[1].id;
      expect(erroDe(await postar(reacoes, '/api/reacoes', lucas, formulario({ memoria: R, acao: 'reagir', alvo: 'mensagem', alvoId: String(b), simbolo: 'coracao' })))).toBeNull();
      // A Giovanna apaga a primeira, e depois restaura a versão que só tinha a primeira, no texto de antes
      expect((await postar(relatos, '/api/relatos', giovanna, { memoria: R, por: 'giovanna', publico: 'todos', marca: c3.marca, mensagens: [{ id: b, ...texto('A SEGUNDA, COM REAÇÃO.') }] })).status).toBe(200);
      const relatoId = linha<{ id: number }>('SELECT id FROM relatos WHERE memoria_id = ? AND por = ?', R, 'giovanna').id;
      const versoes = banco.sqlite.prepare(`SELECT id, dados FROM versoes WHERE tipo = 'relato' AND item_id = ? ORDER BY id`).all(String(relatoId)) as { id: number; dados: string }[];
      const soAPrimeira = versoes.find((v) => JSON.parse(v.dados).mensagens.length === 1 && JSON.parse(v.dados).mensagens[0].texto === 'A PRIMEIRA, QUE FICA.')!;
      expect(soAPrimeira, JSON.stringify(versoes.map((v) => JSON.parse(v.dados).mensagens))).toBeDefined();
      const r = await postar(lixeira, '/api/lixeira', giovanna, formulario({ acao: 'restaurar-relato', memoria: R, por: 'giovanna', versao: String(soAPrimeira.id) }));
      expect(erroDe(r)).toBeNull();
      const mensagens = banco.sqlite.prepare('SELECT id, texto, apagada_em IS NOT NULL AS apagada FROM relato_mensagens WHERE relato_id = ? ORDER BY ordem, id').all(relatoId);
      // A primeira volta com o mesmo id; a segunda fica no lugar, apagada
      expect(mensagens).toEqual([{ id: a, texto: 'A PRIMEIRA, QUE FICA.', apagada: 0 }, { id: b, texto: null, apagada: 1 }]);
      // Nenhuma reação sem mensagem
      expect(linha<{ n: number }>(`SELECT COUNT(*) AS n FROM reacoes x WHERE x.alvo = 'mensagem' AND NOT EXISTS (SELECT 1 FROM relato_mensagens m WHERE m.id = x.alvo_id)`).n).toBe(0);
      expect(linha<{ n: number }>(`SELECT COUNT(*) AS n FROM reacoes WHERE alvo = 'mensagem' AND alvo_id = ?`, b).n).toBe(1);
      // Na página, a segunda fica como o lugar dela
      const fio = fioDe((await abrir(lucas, `/memorias/${R}`)).html);
      expect(fio).toContain(`mensagem-${b}`);
      expect(fio).toContain('Esta mensagem foi apagada');
      expect(fio).toContain('A PRIMEIRA, QUE FICA.');
    });
  });

  // --- A marca da conversa (revisões MEM-31 e MEM-32 da MEM-30), agora com a caixa da conversa -------------
  describe('revisão MEM-31: a segunda aba com a conversa de antes', () => {
    const gravar = (quem: Usuario, marca: string | undefined, envio: string, mensagens: Record<string, unknown>[], memoriaId = M) =>
      postar(relatos, '/api/relatos', quem, { memoria: memoriaId, por: quem.pessoa, publico: 'todos', envio, mensagens, ...(marca !== undefined ? { marca } : {}) });
    const limpar = (memoriaId: string, por: string) => {
      const r = linha<{ id: number } | undefined>('SELECT id FROM relatos WHERE memoria_id = ? AND por = ?', memoriaId, por);
      if (r) {
        sql('DELETE FROM relato_mensagens WHERE relato_id = ?', r.id);
        sql('DELETE FROM relatos WHERE id = ?', r.id);
      }
      sql('DELETE FROM envios');
    };

    it('a primeira aba grava, e a segunda, com a lista de antes, recebe 409 sem apagar nada; a primeira segue mandando em sequência', async () => {
      const meu = relatoCom(M, 'lucas-magno', 'lucas-magno', 'publicada', 'A primeira mensagem, das duas abas.');
      try {
        const [abaA, abaB] = [await abrir(lucas), await abrir(lucas)];
        const marcaLida = marcasDe(abaA.html)['lucas-magno'];
        expect(marcaLida).toMatch(/^[0-9a-f]{24}$/);
        expect(marcasDe(abaB.html)['lucas-magno']).toBe(marcaLida);
        const base = { id: meu.mensagem, ...texto('A primeira mensagem, das duas abas.') };
        const a1 = await gravar(lucas, marcaLida, 'mem31-aba-a-1', [base, texto('Da primeira aba.')]);
        expect(a1.status).toBe(200);
        const { marca: marcaNova, mensagens } = (await a1.json()) as { marca: string; mensagens: { id: number }[] };
        expect(marcaNova).not.toBe(marcaLida);
        // A segunda, com a lista de antes (sem a mensagem nova), perde: nada é apagado nem marcado
        const antes = impressao();
        const b1 = await gravar(lucas, marcaLida, 'mem31-aba-b-1', [base, texto('Da segunda aba, que ficou esquecida.')]);
        expect(b1.status).toBe(409);
        expect(await b1.json()).toEqual({ erro: RECADO_MEMORIA_MUDOU });
        expect(impressao()).toBe(antes);
        const a2 = await gravar(lucas, marcaNova, 'mem31-aba-a-2', [base, { id: mensagens[1].id, ...texto('Da primeira aba.') }, texto('E mais uma, em sequência.')]);
        expect(a2.status).toBe(200);
        expect(marcasDe((await abrir(lucas)).html)['lucas-magno']).toBe(((await a2.json()) as { marca: string }).marca);
      } finally {
        limpar(M, 'lucas-magno');
      }
    });

    it('sem relato, as duas abas partem da marca vazia: a primeira cria o relato já publicado, e a segunda recebe 409', async () => {
      try {
        const [abaA, abaB] = [await abrir(lucas), await abrir(lucas)];
        expect(marcasDe(abaA.html)['lucas-magno']).toBeUndefined();
        expect(marcasDe(abaB.html)['lucas-magno']).toBeUndefined();
        expect((await gravar(lucas, '', 'mem31-novo-a', [texto('Começou na primeira aba.')])).status).toBe(201);
        expect(linha('SELECT situacao FROM relatos WHERE memoria_id = ? AND por = ?', M, 'lucas-magno')).toEqual({ situacao: 'publicada' });
        const antes = impressao();
        const b = await gravar(lucas, '', 'mem31-novo-b', [texto('Começou na segunda aba.')]);
        expect(b.status).toBe(409);
        expect(impressao()).toBe(antes);
      } finally {
        limpar(M, 'lucas-magno');
      }
    });

    it('a resposta perdida mandada de novo, com a marca de antes, responde como a primeira e devolve a marca de agora', async () => {
      const meu = relatoCom(M, 'lucas-magno', 'lucas-magno', 'publicada', 'A mensagem antes da resposta perdida.');
      try {
        const marcaLida = marcasDe((await abrir(lucas)).html)['lucas-magno'];
        const lista = [{ id: meu.mensagem, ...texto('A mensagem antes da resposta perdida.') }, texto('A que perdeu a resposta.')];
        const primeira = await gravar(lucas, marcaLida, 'mem31-repetido', lista);
        expect(primeira.status).toBe(200);
        const marcaNova = ((await primeira.json()) as { marca: string }).marca;
        const repetida = await gravar(lucas, marcaLida, 'mem31-repetido', lista);
        expect(repetida.status).toBe(200);
        expect(await repetida.json()).toMatchObject({ repetido: true, marca: marcaNova });
      } finally {
        limpar(M, 'lucas-magno');
      }
    });

    it('apagar com a marca de antes também perde: a outra aba não apaga o que não viu', async () => {
      const meu = relatoCom(M, 'lucas-magno', 'lucas-magno', 'publicada', 'A que uma aba quer apagar.');
      try {
        const marcaLida = marcasDe((await abrir(lucas)).html)['lucas-magno'];
        expect((await gravar(lucas, marcaLida, 'mem36-aba-a', [{ id: meu.mensagem, ...texto('A que uma aba quer apagar.') }, texto('Mandada pela outra aba.')])).status).toBe(200);
        const antes = impressao();
        expect((await gravar(lucas, marcaLida, 'mem36-aba-b', [])).status).toBe(409);
        expect(impressao()).toBe(antes);
      } finally {
        limpar(M, 'lucas-magno');
      }
    });

    it('a página do relato com ?por= leva a mesma marca, e a aba de antes também recebe 409', async () => {
      const rel = await relato.render({ params: { id: M }, locals: { usuario: elizete, tipos }, request: new Request(`http://localhost/memorias/${M}/relato?por=vo-bela`) });
      const marcaLida = /data-marca="([^"]*)"/.exec(rel)![1];
      const daVo = linha<{ id: number }>(`SELECT id FROM relatos WHERE memoria_id = ? AND por = 'vo-bela' AND registrado_por = 'elizete'`, M).id;
      const mensagem = linha<{ id: number }>('SELECT id FROM relato_mensagens WHERE relato_id = ?', daVo).id;
      const lista = (extra: string) => [{ id: mensagem, ...texto('SEGREDO-DA-VO-BELA-PELA-ELIZETE') }, texto(extra)];
      // O rascunho de antes continua podendo ser gravado como rascunho pela página do relato
      const corpo = (envio: string, extra: string) => ({ memoria: M, por: 'vo-bela', publico: 'todos', situacao: 'rascunho', envio, marca: marcaLida, mensagens: lista(extra) });
      const primeira = await postar(relatos, '/api/relatos', elizete, corpo('mem31-por-a', 'Da primeira aba.'));
      expect(primeira.status).toBe(200);
      const antes = impressao();
      const segunda = await postar(relatos, '/api/relatos', elizete, corpo('mem31-por-b', 'Da segunda aba.'));
      expect(segunda.status).toBe(409);
      expect(impressao()).toBe(antes);
    });

    it('o script manda a marca de quem conta em cada gravação e guarda a que volta de cada gravação aceita', () => {
      const cliente = ler('src/lib/cliente/grupo.ts');
      expect(cliente).toContain("const marca = marcas[quem] ?? '';");
      expect(cliente).toContain('if (r.marca !== undefined) marcas[quem] = r.marca;');
    });
  });

  describe('revisão MEM-32: o reenvio da própria mensagem não vira conflito', () => {
    const preparar = async (codigo: string) => {
      const meu = relatoCom(M, 'lucas-magno', 'lucas-magno', 'publicada', 'Antes do reenvio.');
      const marca = marcasDe((await abrir(lucas)).html)['lucas-magno'];
      const corpo = { memoria: M, por: lucas.pessoa, publico: 'todos', envio: codigo, marca, mensagens: [{ id: meu.mensagem, tipo: 'texto', texto: 'Antes do reenvio.' }, { tipo: 'texto', texto: 'A mensagem que se repete.' }] };
      return { meu, corpo };
    };
    const limpar = (relatoId: number) => {
      sql('DELETE FROM relato_mensagens WHERE relato_id = ?', relatoId);
      sql('DELETE FROM envios');
      sql('DELETE FROM relatos WHERE id = ?', relatoId);
    };
    const textos = (relatoId: number) => (banco.sqlite.prepare('SELECT texto FROM relato_mensagens WHERE relato_id = ? ORDER BY ordem').all(relatoId) as { texto: string }[]).map((m) => m.texto);

    it('a primeira cópia grava na entrada do lote da segunda; a segunda perde a versão e responde como repetição', async () => {
      const { meu, corpo } = await preparar('mem32-ordem-do-lote');
      const lote = banco.batch.bind(banco);
      let vez = 0;
      let primeira: { status: number; marca: string } | undefined;
      let depoisDaPrimeira = '';
      banco.batch = async (comandos) => {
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
        expect(impressao()).toBe(depoisDaPrimeira);
        expect(textos(meu.relato)).toEqual(['Antes do reenvio.', 'A mensagem que se repete.']);
      } finally {
        banco.batch = lote;
        limpar(meu.relato);
      }
    });
  });
});
