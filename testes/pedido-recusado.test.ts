// Um pedido recusado não deixa nada gravado pela metade (QA de 23/11/2026, sessão U, docs/historico/qa/2026-11-23-relatorio.md). Cada rota que grava
// confere tudo antes de escrever no banco: a pessoa nova de "Quem estava", o tema novo e a memória com um
// relato que não pode ser escrito só são gravados quando o pedido inteiro passa. Testado com as rotas de
// verdade sobre o banco SQLite em memória (testes/apoio/d1.ts).
//
// Regra do CLAUDE.md ("Conferências"): toda rota que grava ganha um caso aqui quando alguém mexer nela, com
// a impressão do banco inteiro (todas as tabelas) antes e depois do pedido recusado, que precisa sair igual.
import { describe, expect, it, vi } from 'vitest';
import { foraDoIndiceDaBusca } from './apoio/indice-da-busca';
import { temSqlite, type D1DeTeste } from './apoio/d1';

const comSqlite = await temSqlite();
// O nome do módulo fica numa variável porque o projeto não tem os tipos do Node
const fs = 'node:fs';
const { readFileSync } = (await import(/* @vite-ignore */ fs)) as { readFileSync: (caminho: URL) => Uint8Array };

const env = vi.hoisted(() => ({ AMBIENTE: 'previa' as string, DB: undefined as unknown, FOTOS: undefined as unknown }));
vi.mock('cloudflare:workers', () => ({ env }));
vi.mock('astro:middleware', () => ({ defineMiddleware: <T>(f: T) => f }));
const bucketFalso = { list: async () => ({ objects: [], truncated: false }), delete: async () => undefined, put: vi.fn(async () => undefined), get: async () => null, head: async () => null };
env.FOTOS = bucketFalso;

describe.skipIf(!comSqlite)('pedido recusado não grava pela metade', async () => {
  const { criarD1 } = await import('./apoio/d1');
  const banco: D1DeTeste = await criarD1();
  env.DB = banco;
  const { prepararBanco } = await import('../src/lib/servidor/banco');
  await prepararBanco();
  const memorias = await import('../src/pages/api/memorias');
  const avisos = await import('../src/pages/api/avisos');
  const lixeira = await import('../src/pages/api/lixeira');
  const reacoes = await import('../src/pages/api/reacoes');
  const sugestoes = await import('../src/pages/api/sugestoes');
  type Usuario = import('../src/lib/servidor/permissoes').Usuario;

  const linha = <T>(texto: string, ...valores: (string | number | null)[]) => banco.sqlite.prepare(texto).get(...valores) as T;
  const conta = (texto: string, ...valores: (string | number | null)[]) => linha<{ n: number }>(texto, ...valores).n;
  const usuarioDe = (pessoa: string): Usuario => {
    const i = linha<{ nome: string; admin: number }>('SELECT nome, admin FROM integrantes WHERE id = ?', pessoa);
    const nucleos = (banco.sqlite.prepare(`SELECT nucleo_id FROM nucleo_membros WHERE integrante_id = ? AND papel = 'membro'`).all(pessoa) as { nucleo_id: string }[]).map((n) => n.nucleo_id);
    return { pessoa, nome: i.nome, admin: Boolean(i.admin), nucleos };
  };
  const elizete = usuarioDe('elizete');
  const tipos = (banco.sqlite.prepare('SELECT id FROM tipos').all() as { id: string }[]).map((t) => ({ id: t.id }));
  const tipo = tipos[0].id;

  const salvar = async (quem: Usuario, corpo: Record<string, unknown>) => {
    const request = new Request('http://localhost/api/memorias', { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: 'http://localhost' }, body: JSON.stringify(corpo) });
    const resposta = await memorias.POST({ request, locals: { usuario: quem, tipos } } as unknown as Parameters<typeof memorias.POST>[0]);
    return { status: resposta.status, corpo: (await resposta.json()) as Record<string, unknown> };
  };
  /** O pedido em JSON da janela do relato (o caminho só de gravação, MEM-24) */
  const relatar = async (quem: Usuario, corpo: Record<string, unknown>) => {
    const rota = await import('../src/pages/api/relatos');
    const request = new Request('http://localhost/api/relatos', { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: 'http://localhost' }, body: JSON.stringify(corpo) });
    const resposta = await rota.POST({ request, locals: { usuario: quem, tipos } } as never);
    return { status: resposta.status, corpo: (await resposta.json()) as Record<string, unknown> };
  };
  const pessoasChamadas = (nome: string) => conta('SELECT COUNT(*) AS n FROM integrantes WHERE nome = ?', nome);
  const temasChamados = (nome: string) => conta('SELECT COUNT(*) AS n FROM temas WHERE nome = ?', nome);
  const memoriasChamadas = (titulo: string) => conta('SELECT COUNT(*) AS n FROM memorias WHERE titulo = ?', titulo);
  /** A versão que a página conhece: a etapa de um rascunho a leva (revisões MEM-25 e MEM-26) */
  const versaoDe = (id: string) => linha<{ v: number }>('SELECT versao AS v FROM memorias WHERE id = ?', id).v;

  /** A impressão do banco inteiro: todas as linhas de todas as tabelas, em ordem */
  const impressao = () => {
    const tabelas = (banco.sqlite.prepare(`SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name <> 'marca_da_copia' ORDER BY name`).all() as { name: string }[]).map((t) => t.name).filter(foraDoIndiceDaBusca);
    return JSON.stringify(tabelas.map((t) => [t, banco.sqlite.prepare(`SELECT * FROM "${t}" ORDER BY rowid`).all()]));
  };
  it('a impressão inclui uma tabela nova com todas as linhas, em ordem', () => {
    const antes = impressao();
    banco.sqlite.exec('CREATE TABLE prova_da_impressao (valor TEXT)');
    try {
      banco.sqlite.exec("INSERT INTO prova_da_impressao VALUES ('primeira'), ('segunda')");
      const tabelas = new Map<string, unknown>(JSON.parse(impressao()));
      expect(tabelas.get('prova_da_impressao')).toEqual([{ valor: 'primeira' }, { valor: 'segunda' }]);
      expect(tabelas.has('marca_da_copia')).toBe(false);
      expect(tabelas.has('sqlite_sequence')).toBe(false);
    } finally {
      banco.sqlite.exec('DROP TABLE prova_da_impressao');
    }
    expect(impressao()).toBe(antes);
  });

  /** Um formulário comum para uma rota, como o navegador manda */
  const formulario = async (rota: { POST: (contexto: never) => Promise<Response> | Response }, caminho: string, quem: Usuario, campos: Record<string, string | File>) => {
    const dados = new FormData();
    for (const [k, v] of Object.entries(campos)) dados.set(k, v);
    const request = new Request(`http://localhost${caminho}`, { method: 'POST', headers: { Origin: 'http://localhost' }, body: dados });
    const resposta = await rota.POST({ request, locals: { usuario: quem, tipos } } as never);
    return { status: resposta.status, erro: new URL(resposta.headers.get('Location') ?? '/', 'http://localhost').searchParams.get('erro') };
  };

  describe('limites em português', async () => {
    const longo = (limite: number) => 'x'.repeat(limite + 1);
    const mais = <T>(limite: number, valor: T) => Array.from({ length: limite + 1 }, () => valor);
    const texto = { tipo: 'texto', texto: 'Uma lembrança.' };
    const relato = { por: 'elizete', texto: texto.texto };
    const ficha = { titulo: 'Uma memória de teste', ano: 2020, tipo };
    const publicar = { ...relato, memoria: '2025-natal' };
    const fotos = { memoria: publicar.memoria, fotos: [{ id: 1 }] };
    const casos: Record<'memorias' | 'relatos' | 'acrescentar-fotos', [string, Record<string, unknown>, string][]> = {
      memorias: [
        ['id', { id: longo(120) }, 'O código da memória pode ter até 120 caracteres.'],
        ['titulo', { titulo: longo(120) }, 'O título pode ter até 120 caracteres.'],
        ['titulo vazio', { titulo: '' }, 'Dê um título para a memória.'],
        ['mes inicial', { mes: 0 }, 'O mês precisa ser pelo menos 1.'],
        ['mes final', { mes: 13 }, 'O mês vai até 12.'],
        ['dia inicial', { dia: 0 }, 'O dia precisa ser pelo menos 1.'],
        ['dia final', { dia: 32 }, 'O dia vai até 31.'],
        ['tipo', { tipo: longo(60) }, 'O código do tipo de momento pode ter até 60 caracteres.'],
        ['tipoOutro', { tipoOutro: longo(40) }, 'O nome do tipo de momento pode ter até 40 caracteres.'],
        ['pessoas', { pessoas: mais(60, 'elizete') }, 'Dá para marcar até 60 pessoas.'],
        ['pessoas.*', { pessoas: [longo(80)] }, 'O código da pessoa pode ter até 80 caracteres.'],
        ['novasPessoas', { novasPessoas: mais(20, { nome: 'Alguém' }) }, 'Dá para cadastrar até 20 pessoas novas de cada vez.'],
        ['novasPessoas.*.nome', { novasPessoas: [{ nome: longo(80) }] }, 'O nome da pessoa pode ter até 80 caracteres.'],
        ['novasPessoas.*.nome vazio', { novasPessoas: [{ nome: '' }] }, 'Escreva o nome da pessoa.'],
        ['lugar', { lugar: longo(120) }, 'O lugar pode ter até 120 caracteres.'],
        ['nucleos', { nucleos: mais(20, 'bayara-nascimento') }, 'Dá para marcar até 20 famílias.'],
        ['nucleos.*', { nucleos: [longo(80)] }, 'O código da família pode ter até 80 caracteres.'],
        ['fotos', { fotos: mais(30, { id: 1 }) }, 'Uma memória pode ter até 30 fotos.'],
        ['fotos.*.legenda', { fotos: [{ id: 1, legenda: longo(200) }] }, 'A legenda da foto pode ter até 200 caracteres.'],
        ['fotosMostradas', { fotosMostradas: mais(60, 1) }, 'A lista de fotos mostradas pode ter até 60 fotos.'],
        ['capitulos', { capitulos: mais(20, 'natais') }, 'Dá para marcar até 20 capítulos.'],
        ['capitulos.*', { capitulos: [longo(120)] }, 'O código do capítulo pode ter até 120 caracteres.'],
        ['temas', { temas: longo(500) }, 'O campo de temas pode ter até 500 caracteres.'],
        ['relato.por', { relato: { ...relato, por: longo(80) } }, 'O código de quem contou pode ter até 80 caracteres.'],
        ['relato.texto', { relato: { ...relato, texto: longo(20000) } }, 'O texto do relato pode ter até 20.000 caracteres.'],
        ['relato.audios', { relato: { ...relato, audios: mais(20, { id: 1 }) } }, 'Um relato pode ter até 20 áudios.'],
        ['relato.audios.*.id', { relato: { ...relato, audios: [{ id: 0 }] } }, 'O código do áudio precisa ser maior que 0.'],
        ['relato.audios.*.transcricao', { relato: { ...relato, audios: [{ id: 1, transcricao: longo(20000) }] } }, 'A transcrição do áudio pode ter até 20.000 caracteres.'],
        ['relato.mensagens', { relato: { ...relato, mensagens: mais(200, texto) } }, 'Um relato pode ter até 200 mensagens.'],
        ['relato.mensagens.*.id', { relato: { ...relato, mensagens: [{ ...texto, id: 0 }] } }, 'O código da mensagem precisa ser maior que 0.'],
        ['relato.mensagens.*.texto', { relato: { ...relato, mensagens: [{ ...texto, texto: longo(20000) }] } }, 'O texto da mensagem pode ter até 20.000 caracteres.'],
        ['relato.mensagens.*.audioId', { relato: { ...relato, mensagens: [{ tipo: 'audio', audioId: 0 }] } }, 'O código do áudio precisa ser maior que 0.'],
      ],
      relatos: [
        ['memoria', { memoria: longo(120) }, 'O código da memória pode ter até 120 caracteres.'],
        ['por', { por: longo(80) }, 'O código de quem contou pode ter até 80 caracteres.'],
        ['texto', { texto: longo(20000) }, 'O texto do relato pode ter até 20.000 caracteres.'],
        ['audios', { audios: mais(20, { id: 1 }) }, 'Um relato pode ter até 20 áudios.'],
        ['audios.*.id', { audios: [{ id: 0 }] }, 'O código do áudio precisa ser maior que 0.'],
        ['audios.*.transcricao', { audios: [{ id: 1, transcricao: longo(20000) }] }, 'A transcrição do áudio pode ter até 20.000 caracteres.'],
        ['fotos', { fotos: mais(30, { id: 1 }) }, 'Um relato pode trazer até 30 fotos.'],
        ['fotos.*.id', { fotos: [{ id: 0 }] }, 'O código da foto precisa ser maior que 0.'],
        ['fotos.*.legenda', { fotos: [{ id: 1, legenda: longo(200) }] }, 'A legenda da foto pode ter até 200 caracteres.'],
        ['mensagens', { mensagens: mais(200, texto) }, 'Um relato pode ter até 200 mensagens.'],
        ['mensagens.*.id', { mensagens: [{ ...texto, id: 0 }] }, 'O código da mensagem precisa ser maior que 0.'],
        ['mensagens.*.audioId', { mensagens: [{ tipo: 'audio', audioId: 0 }] }, 'O código do áudio precisa ser maior que 0.'],
        ['mensagens.*.fotoId', { mensagens: [{ tipo: 'foto', fotoId: 0 }] }, 'O código da foto precisa ser maior que 0.'],
        ['mensagens.*.citaId', { mensagens: [{ ...texto, citaId: 0 }] }, 'O código da mensagem citada precisa ser maior que 0.'],
        ['mensagens.*.texto', { mensagens: [{ ...texto, texto: longo(20000) }] }, 'O texto da mensagem pode ter até 20.000 caracteres.'],
        ['mensagens.*.transcricao', { mensagens: [{ tipo: 'audio', audioId: 1, transcricao: longo(20000) }] }, 'A transcrição do áudio pode ter até 20.000 caracteres.'],
        ['mensagens.*.legenda', { mensagens: [{ tipo: 'foto', fotoId: 1, legenda: longo(200) }] }, 'A legenda da foto pode ter até 200 caracteres.'],
        ['publico', { publico: longo(2000) }, 'O campo de quem vê o relato pode ter até 2.000 caracteres.'],
        ['envio', { envio: longo(80) }, 'O código do envio pode ter até 80 caracteres.'],
      ],
      'acrescentar-fotos': [
        ['memoria', { memoria: longo(120) }, 'O código da memória pode ter até 120 caracteres.'],
        ['fotos vazias', { fotos: [] }, 'Escolha pelo menos uma foto.'],
        ['fotos', { fotos: mais(30, { id: 1 }) }, 'Dá para acrescentar até 30 fotos de cada vez.'],
        ['fotos.*.id', { fotos: [{ id: 0 }] }, 'O código da foto precisa ser maior que 0.'],
        ['fotos.*.legenda', { fotos: [{ id: 1, legenda: longo(200) }] }, 'A legenda da foto pode ter até 200 caracteres.'],
      ],
    };
    const rotas = {
      memorias: { rota: memorias, base: ficha },
      relatos: { rota: await import('../src/pages/api/relatos'), base: publicar },
      'acrescentar-fotos': { rota: await import('../src/pages/api/acrescentar-fotos'), base: fotos },
    };
    for (const nome of ['memorias', 'relatos', 'acrescentar-fotos'] as const) {
      it.each(casos[nome])(`/api/${nome}: %s dá 400 com o recado do campo`, async (_campo, alteracao, recado) => {
        const { rota, base } = rotas[nome];
        const antes = impressao();
        const resposta = await rota.POST({
          request: new Request(`http://localhost/api/${nome}`, {
            method: 'POST', headers: { Origin: 'http://localhost', 'Content-Type': 'application/json' },
            body: JSON.stringify({ ...base, ...alteracao }),
          }),
          locals: { usuario: elizete, tipos },
        } as never);
        expect(resposta.status).toBe(400);
        expect(await resposta.json()).toEqual({ erro: recado });
        expect(impressao()).toBe(antes);
      });
    }

    // Um caminho só de gravação (MEM-24, resposta 4A do Gui): a ficha e a janela gravam só pelo pedido em JSON.
    // O formulário comum, mesmo com um pedido que seria aceito, é recusado sem ler nada, com o banco igual
    it.each([
      ['memorias', { titulo: 'Pelo formulário comum', ano: '2020', tipo, situacao: 'rascunho', envio: 'formulario-comum' }],
      ['relatos', { memoria: publicar.memoria, por: relato.por, texto: 'Pelo formulário comum.', acrescentar: '1', situacao: 'rascunho', envio: 'formulario-comum' }],
    ] as const)('/api/%s: o formulário comum (sem JSON) é recusado com 400 "Envio inválido.", sem gravar nada', async (nome, campos) => {
      const antes = impressao();
      for (const corpo of [new URLSearchParams({ ...campos }), (() => { const f = new FormData(); for (const [k, v] of Object.entries(campos)) f.set(k, v); return f; })()]) {
        const resposta = await rotas[nome].rota.POST({
          request: new Request(`http://localhost/api/${nome}`, { method: 'POST', headers: { Origin: 'http://localhost' }, body: corpo }),
          locals: { usuario: elizete, tipos },
        } as never);
        expect(resposta.status).toBe(400);
        expect(await resposta.json()).toEqual({ erro: 'Envio inválido.' });
      }
      expect(impressao()).toBe(antes);
    });
  });

  it('marcar alguém que não existe recusa sem cadastrar a pessoa nova nem o tema', async () => {
    const r = await salvar(elizete, { titulo: 'Recusada 1', ano: 2020, tipo, pessoas: ['nova:0', 'ninguem-com-este-id'], novasPessoas: [{ nome: 'Pessoa Recusada Um' }], temas: 'Tema Recusado Um' });
    expect(r.status).toBe(400);
    expect(pessoasChamadas('Pessoa Recusada Um')).toBe(0);
    expect(temasChamados('Tema Recusado Um')).toBe(0);
    expect(memoriasChamadas('Recusada 1')).toBe(0);
  });

  it('uma foto que não existe recusa sem cadastrar a pessoa nova', async () => {
    const r = await salvar(elizete, { titulo: 'Recusada 2', ano: 2020, tipo, pessoas: ['nova:0'], novasPessoas: [{ nome: 'Pessoa Recusada Dois' }], fotos: [{ id: 987654 }] });
    expect(r.status).toBe(400);
    expect(pessoasChamadas('Pessoa Recusada Dois')).toBe(0);
  });

  it('o relato em nome de quem acessa o site é recusado antes de a memória ser salva', async () => {
    const r = await salvar(elizete, { titulo: 'Recusada 3', ano: 2020, tipo, pessoas: ['nova:0'], novasPessoas: [{ nome: 'Pessoa Recusada Três' }], temas: 'Tema Recusado Três', relato: { por: 'gui', texto: 'Escrito pela Elizete no lugar do Gui.' } });
    expect(r.status).toBe(403);
    expect(memoriasChamadas('Recusada 3')).toBe(0);
    expect(pessoasChamadas('Pessoa Recusada Três')).toBe(0);
    expect(temasChamados('Tema Recusado Três')).toBe(0);
  });

  it('/api/memorias: com áudio no relato, o pedido recusado não prende o áudio nem grava a memória (D1 da sessão Z)', async () => {
    const repo = await import('../src/lib/servidor/repositorio');
    const audio = await repo.registrarAudio({ chave: 'teste/recusado-com-audio.m4a', tipo: 'audio/mp4', tamanho: 10, duracao: 2, memoriaId: null }, elizete);
    const antes = impressao();
    const r = await salvar(elizete, { titulo: 'Recusada com áudio', ano: 2020, tipo, pessoas: ['elizete'], relato: { por: 'gui', texto: 'No lugar do Gui.', audios: [{ id: audio }] } });
    expect(r.status).toBe(403);
    expect(impressao()).toBe(antes);
  });

  it('/api/memorias: o código que repete nas três tentativas recusa sem gravar nada (D2 da sessão Z)', async () => {
    const lote = banco.batch.bind(banco);
    banco.batch = async (comandos) => {
      if (comandos.some((c) => /^\s*INSERT INTO memorias/.test(c.sql))) throw new Error('D1_ERROR: UNIQUE constraint failed: memorias.id: SQLITE_CONSTRAINT');
      return lote(comandos);
    };
    try {
      const antes = impressao();
      const r = await salvar(elizete, { titulo: 'Recusada pelo código', ano: 2020, tipo, pessoas: ['nova:0'], novasPessoas: [{ nome: 'Pessoa do Código' }], temas: 'Tema do Código' });
      expect(r.status).toBe(503);
      expect(impressao()).toBe(antes);
    } finally {
      banco.batch = lote;
    }
  });

  it('/api/memorias: o áudio que outro pedido levou recusa o lote inteiro, sem gravar nada; nas três tentativas, o recado (sessão AA)', async () => {
    const repo = await import('../src/lib/servidor/repositorio');
    const audio = await repo.registrarAudio({ chave: 'teste/levado-por-outro.m4a', tipo: 'audio/mp4', tamanho: 10, duracao: 2, memoriaId: null }, elizete);
    const lote = banco.batch.bind(banco);
    // A cada lote da memória, outro pedido leva o áudio para outra memória logo antes; depois do lote, ele
    // volta a ficar solto, para a tentativa seguinte ler e perder de novo
    let tentativas = 0;
    banco.batch = async (comandos) => {
      if (!comandos.some((c) => /^\s*INSERT INTO memorias/.test(c.sql))) return lote(comandos);
      tentativas++;
      banco.sqlite.prepare(`UPDATE audios SET memoria_id = '2025-natal' WHERE id = ?`).run(audio);
      try {
        return await lote(comandos);
      } finally {
        banco.sqlite.prepare('UPDATE audios SET memoria_id = NULL WHERE id = ?').run(audio);
      }
    };
    try {
      const antes = impressao();
      const r = await salvar(elizete, { titulo: 'Recusada pelo áudio levado', ano: 2020, tipo, pessoas: ['elizete'], relato: { por: 'elizete', texto: '', audios: [{ id: audio }], mensagens: [{ tipo: 'audio', audioId: audio }] } });
      expect(tentativas).toBe(3);
      expect(r.status).toBe(409);
      expect(impressao()).toBe(antes);
    } finally {
      banco.batch = lote;
    }
  });

  it('/api/memorias: a ficha aberta antes de excluir recusa a edição, também com o código da intenção', async () => {
    const gui = usuarioDe('gui');
    const ficha = { titulo: 'Ficha aberta antes de excluir', ano: 2020, tipo, situacao: 'publicada' };
    const criada = await salvar(gui, ficha);
    expect(criada.status).toBe(201);
    const id = criada.corpo.id as string;
    expect((await formulario(lixeira, '/api/lixeira', gui, { acao: 'excluir', memoria: id })).erro).toBeNull();
    expect(linha<{ excluida_em: string }>('SELECT excluida_em FROM memorias WHERE id = ?', id).excluida_em).toBeTruthy();
    const antes = impressao();

    expect(await salvar(gui, { ...ficha, id, titulo: 'Alteração atrasada' })).toEqual({ status: 404, corpo: { erro: 'Memória não encontrada.' } });
    // Antes, o formulário sem script com o código da página; agora, o mesmo pedido em JSON com o código da intenção
    expect(await salvar(gui, { ...ficha, id, titulo: 'Alteração atrasada', envio: 'ficha-atrasada' })).toEqual({ status: 404, corpo: { erro: 'Memória não encontrada.' } });
    expect(impressao()).toBe(antes);
  });

  it('/api/memorias: o pedido recusado não guarda o código da intenção nem nada mais, e o mesmo código grava depois (sessão AA; MEM-24)', async () => {
    const giovanna = usuarioDe('giovanna');
    const r0 = await salvar(giovanna, { titulo: 'Rascunho para recusar', ano: 2020, tipo, pessoas: ['giovanna'], situacao: 'rascunho' });
    const id = r0.corpo.id as string;
    const antes = impressao();
    // O relato em nome de quem acessa o site é recusado: nem a memória muda, nem o código fica
    const pedido = { id, titulo: 'Rascunho para recusar', ano: 2020, tipo, pessoas: ['giovanna'], situacao: 'publicada', envio: 'codigo-recusado-da-memoria' };
    const r = await salvar(giovanna, { ...pedido, relato: { por: 'gui', texto: 'No lugar do Gui.' } });
    expect(r.status).toBe(403);
    expect(impressao()).toBe(antes);
    // A criação recusada também não guarda o código nem cria a memória
    const nova = await salvar(giovanna, { titulo: 'Criação recusada', ano: 2020, tipo, situacao: 'rascunho', envio: 'criacao-recusada', relato: { por: 'gui', texto: 'No lugar do Gui.' } });
    expect(nova.status).toBe(403);
    expect(impressao()).toBe(antes);
    // O código recusado não foi gasto: o pedido corrigido, com o mesmo código, grava
    expect((await salvar(giovanna, { ...pedido, situacao: 'rascunho', versao: versaoDe(id) })).status).toBe(200);
    expect(linha<{ n: number }>('SELECT COUNT(*) AS n FROM memorias WHERE titulo = ?', 'Criação recusada').n).toBe(0);
  });

  it('/api/duplicados: juntar duas fichas com relato na mesma memória é recusado sem mudar nada, com o recado só do que o administrador vê (sessão AA)', async () => {
    const duplicados = await import('../src/pages/api/duplicados');
    const magno = usuarioDe('lucas-magno');
    banco.sqlite.prepare(`INSERT INTO integrantes (id, nome, criado_por) VALUES ('recusa-um', 'Recusa Dupla', 'gui'), ('recusa-dois', 'Recusa Dupla', 'gui')`).run();
    const id = (await salvar(elizete, { titulo: 'Recusa que o Magno não vê', ano: 2009, tipo, pessoas: ['elizete'], visibilidade: 'nucleos', nucleos: ['bayara-nascimento'] })).corpo.id as string;
    banco.sqlite.prepare(`INSERT INTO relatos (memoria_id, por, registrado_por, texto, situacao) VALUES (?, 'recusa-um', 'elizete', 'Um.', 'publicada'), (?, 'recusa-dois', 'gui', 'Dois.', 'publicada')`).run(id, id);
    const antes = impressao();
    const r = await formulario(duplicados, '/api/duplicados', magno, { acao: 'juntar', fica: 'recusa-um', sai: 'recusa-dois' });
    expect(r.erro).toContain('memórias que você não vê');
    expect(r.erro).not.toContain('Recusa que o Magno não vê');
    expect(impressao()).toBe(antes);
  });

  it('/api/integrantes, /api/lacos, /api/capitulos e /api/tipos: o pedido recusado não grava nada, nem a pessoa nova, nem o tema novo (sessão AA, código novo)', async () => {
    const gui = usuarioDe('gui');
    const rota = async (nome: string) => (await import(`../src/pages/api/${nome}.ts`)) as { POST: (contexto: never) => Promise<Response> };
    const antes = impressao();
    // O cadastro sem nome
    expect((await formulario(await rota('integrantes'), '/api/integrantes', gui, { nome: '', tipo: 'pessoa' })).erro).toBe('Escreva o nome.');
    // A pessoa nova pelo laço, com o tipo de filiação que não existe: a pessoa não é cadastrada
    expect((await formulario(await rota('lacos'), '/api/lacos', gui, { acao: 'adicionar', laco: 'pai-de', sujeito: 'gui', nomeNovo: 'Filho Recusado', qualidade: 'nenhuma', volta: '/pessoas/gui/editar' })).erro).toBe('Escolha o tipo de filiação.');
    // O capítulo sem título, com tema novo: o tema não é cadastrado
    expect((await formulario(await rota('capitulos'), '/api/capitulos', gui, { titulo: '', modo: 'reunido', temas: 'Tema Recusado' })).erro).toBe('Dê um título ao capítulo.');
    // O tipo de quem não administra
    expect((await formulario(await rota('tipos'), '/api/tipos', elizete, { acao: 'criar', rotulo: 'Tipo Recusado', cor: 'verde', icone: 'viagem' })).erro).toBe('Só os administradores cuidam da lista de tipos.');
    expect(impressao()).toBe(antes);
  });

  it('/api/capitulos, o pedido único da edição (MEM-23, ponto 6): as memórias e "Sobre o capítulo" recusados deixam o banco igual', async () => {
    const gui = usuarioDe('gui');
    const capitulos = (await import('../src/pages/api/capitulos')) as { POST: (contexto: never) => Promise<Response> };
    // O formulário da edição: as caixas de mesmo nome vão todas, por isso os pares
    const editar = async (quem: Usuario, campos: [string, string][]) => {
      const dados = new FormData();
      for (const [k, v] of campos) dados.append(k, v);
      const request = new Request('http://localhost/api/capitulos', { method: 'POST', headers: { Origin: 'http://localhost' }, body: dados });
      const resposta = await capitulos.POST({ request, locals: { usuario: quem, tipos } } as never);
      return new URL(resposta.headers.get('Location') ?? '/', 'http://localhost').searchParams.get('erro');
    };
    const dentro = (banco.sqlite.prepare(`SELECT memoria_id FROM capitulo_memorias WHERE capitulo_id = 'natais'`).all() as { memoria_id: string }[]).map((m) => m.memoria_id);
    const fora = linha<{ id: string }>(`SELECT id FROM memorias WHERE criada_por = 'gui' AND id NOT IN (SELECT memoria_id FROM capitulo_memorias WHERE capitulo_id = 'natais') LIMIT 1`).id;
    const memorias: [string, string][] = [['memoriasNoPedido', '1'], ...[...dentro.slice(1), fora].map((m) => ['memorias', m] as [string, string])];
    const antes = impressao();
    // Quem não pode editar o capítulo, com um campo da ficha
    expect(await editar(elizete, [['acao', 'salvar'], ['id', 'natais'], ...memorias, ['titulo', 'Natais forjados']])).toBe('Só quem criou o capítulo e os administradores podem alterá-lo.');
    // A ficha sem título, com tema novo e com as memórias mexidas: nem as memórias nem o tema gravam
    expect(await editar(gui, [['acao', 'salvar'], ['id', 'natais'], ...memorias, ['titulo', ''], ['modo', 'reunido'], ['temas', 'Tema Recusado da MEM-23'], ['visibilidade', 'todos']])).toBe('Dê um título ao capítulo.');
    // As memórias numa época
    expect(await editar(gui, [['acao', 'salvar'], ['id', 'os-anos-90'], ['memoriasNoPedido', '1'], ['memorias', fora]])).toBe('Só capítulos reunidos recebem memórias à mão.');
    expect(impressao()).toBe(antes);
  });

  it('/api/integrantes: o cadastro com retrato recusado não grava a pessoa nem a linha do retrato, nem na recusa comum nem quando o código novo não sai (revisão AA2)', async () => {
    const gui = usuarioDe('gui');
    const integrantes = (await import('../src/pages/api/integrantes')) as { POST: (contexto: never) => Promise<Response> };
    const png = () => new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0])], 'retrato.png', { type: 'image/png' });
    const antes = impressao();
    // A data que não existe
    expect((await formulario(integrantes, '/api/integrantes', gui, { nome: 'Retrato Recusado', tipo: 'pessoa', nascimentoAno: '2000', nascimentoMes: '13', retrato: png() })).erro).toBe('Confira o mês de nascimento.');
    expect(impressao()).toBe(antes);
    // As três tentativas de código novo esbarram em outro pedido: volta com o recado, sem a pessoa e sem retratos_enviados
    const { ComandoDeTeste } = await import('./apoio/d1');
    const runOriginal = ComandoDeTeste.prototype.run;
    ComandoDeTeste.prototype.run = async function (this: InstanceType<typeof ComandoDeTeste>) {
      if (/INSERT INTO integrantes/.test(this.sql)) throw new Error('UNIQUE constraint failed: integrantes.id');
      return runOriginal.call(this);
    };
    try {
      expect((await formulario(integrantes, '/api/integrantes', gui, { nome: 'Retrato Sem Código', tipo: 'pessoa', retrato: png() })).erro).toBe('Não consegui salvar.');
    } finally {
      ComandoDeTeste.prototype.run = runOriginal;
    }
    expect(impressao()).toBe(antes);
  });

  it('/api/integrantes, /api/lacos e /api/memorias: com alguém de mesmo nome na lixeira, o pedido recusado não cadastra a pessoa nova nem mexe na da lixeira (revisão AA2)', async () => {
    const gui = usuarioDe('gui');
    banco.sqlite.prepare(`INSERT INTO integrantes (id, nome, tipo, criado_por, excluida_em, excluida_por) VALUES ('na-lixeira-recusa', 'Na Lixeira Recusa', 'pessoa', 'gui', datetime('now'), 'gui')`).run();
    const integrantes = (await import('../src/pages/api/integrantes')) as { POST: (contexto: never) => Promise<Response> };
    const lacos = (await import('../src/pages/api/lacos')) as { POST: (contexto: never) => Promise<Response> };
    const antes = impressao();
    expect((await formulario(integrantes, '/api/integrantes', gui, { nome: 'Na Lixeira Recusa', tipo: 'pessoa', falecido: 'on', nascimentoAno: '2000', falecimentoAno: '1990' })).erro).toBe('O falecimento não pode ser antes do nascimento.');
    expect((await formulario(lacos, '/api/lacos', gui, { acao: 'adicionar', laco: 'pai-de', sujeito: 'gui', nomeNovo: 'Na Lixeira Recusa', qualidade: 'nenhuma', volta: '/pessoas/gui/editar' })).erro).toBe('Escolha o tipo de filiação.');
    const r = await salvar(gui, { titulo: 'Recusada lixeira', ano: 2020, tipo, pessoas: ['nova:0', 'ninguem-com-este-id'], novasPessoas: [{ nome: 'Na Lixeira Recusa' }] });
    expect(r.status).toBe(400);
    expect(impressao()).toBe(antes);
  });

  it('/api/relatos: repete o sucesso da 200ª mensagem e recusa uma mensagem nova com o mesmo código', async () => {
    const criada = await salvar(elizete, { titulo: 'Relato no limite', ano: 2020, tipo });
    expect(criada.status).toBe(201);
    const memoria = criada.corpo.id as string;
    const texto = (t: string) => ({ tipo: 'texto', texto: t });
    const primeiras = await relatar(elizete, { memoria, por: 'elizete', situacao: 'publicada', mensagens: Array.from({ length: 199 }, (_, i) => texto(`Parágrafo ${i + 1}.`)), envio: 'primeiras' });
    expect(primeiras.status).toBe(201);
    const lista = (primeiras.corpo.mensagens as { id: number }[]).map((m, i) => ({ id: m.id, ...texto(`Parágrafo ${i + 1}.`) }));
    expect(lista).toHaveLength(199);
    const ultima = 'A última mensagem.';
    const pedido = { memoria, por: 'elizete', situacao: 'publicada', mensagens: [...lista, texto(ultima)], envio: 'ultima' };
    const primeiro = await relatar(elizete, pedido);
    expect(primeiro.status).toBe(200);
    expect(primeiro.corpo.situacao).toBe('publicada');
    expect(primeiro.corpo.mensagens).toHaveLength(200);
    const antes = impressao();

    // A resposta perdida: o mesmo pedido, com o mesmo código, responde como o primeiro, com os ids, sem gravar
    const repetido = await relatar(elizete, pedido);
    expect(repetido.status).toBe(200);
    expect(repetido.corpo).toMatchObject({ url: primeiro.corpo.url, situacao: 'publicada', repetido: true });
    expect((repetido.corpo.mensagens as { id: number }[]).map((m) => m.id)).toEqual((primeiro.corpo.mensagens as { id: number }[]).map((m) => m.id));
    // Uma mensagem nova passaria do limite: recusada com o recado, sem gravar
    const novo = await relatar(elizete, { ...pedido, mensagens: [...pedido.mensagens, texto('Uma mensagem nova.')] });
    expect(novo).toEqual({ status: 400, corpo: { erro: 'Um relato pode ter até 200 mensagens.' } });
    const mensagem = 'SELECT COUNT(*) AS n FROM relato_mensagens m JOIN relatos r ON r.id = m.relato_id WHERE r.memoria_id = ?';
    expect(conta(mensagem, memoria)).toBe(200);
    expect(conta(`${mensagem} AND m.texto = ?`, memoria, ultima)).toBe(1);
    expect(impressao()).toBe(antes);
  });

  it('/api/relatos: o pedido recusado não guarda o código da intenção nem nada mais (D3 da sessão Z; MEM-24)', async () => {
    const antes = impressao();
    const r = await relatar(elizete, { memoria: 'ninguem-tem-esta', por: 'elizete', texto: 'Nada.', mensagens: [{ tipo: 'texto', texto: 'Nada.' }], situacao: 'publicada', envio: 'codigo-de-envio-recusado' });
    expect(r).toEqual({ status: 404, corpo: { erro: 'Memória não encontrada.' } });
    expect(impressao()).toBe(antes);
  });

  it('/api/relatos: o pedido que falha ao gravar as mensagens não deixa o relato nem o código pela metade, e o mesmo código grava depois (sessão AA)', async () => {
    const lote = banco.batch.bind(banco);
    banco.batch = async (comandos) => {
      if (comandos.some((c) => /INSERT INTO relato_mensagens/.test(c.sql))) throw new Error('D1_ERROR: falha de teste');
      return lote(comandos);
    };
    const pedido = { memoria: '2025-natal', por: 'elizete', texto: 'Não entra.', mensagens: [{ tipo: 'texto', texto: 'Não entra.' }], situacao: 'rascunho', envio: 'codigo-que-falha-no-meio' };
    const antes = impressao();
    try {
      const r = await relatar(elizete, pedido).catch((e: Error) => e);
      expect(r).toBeInstanceOf(Error);
      expect(impressao()).toBe(antes);
    } finally {
      banco.batch = lote;
    }
    // A nova tentativa com o mesmo código grava a mensagem, uma vez
    const deNovo = await relatar(elizete, pedido);
    expect([200, 201]).toContain(deNovo.status);
    expect(deNovo.corpo.repetido).toBeUndefined();
    expect(conta(`SELECT COUNT(*) AS n FROM relato_mensagens m JOIN relatos r ON r.id = m.relato_id WHERE r.memoria_id = '2025-natal' AND r.por = 'elizete' AND m.texto = 'Não entra.'`)).toBe(1);
  });

  it('/api/relatos: a falha no meio do lote volta até a versão da memória e a nova tentativa grava o relato com as mídias', async () => {
    const relatos = await import('../src/pages/api/relatos');
    const id = 'mem8-falha-atomica';
    banco.sqlite.prepare("INSERT INTO memorias (id, titulo, ano, tipo, criada_por) VALUES (?, 'Teste do lote', 2001, ?, 'gui')").run(id, tipo);
    const audioId = Number(banco.sqlite.prepare("INSERT INTO audios (chave, tipo, tamanho, enviado_por) VALUES ('teste/mem8.m4a', 'audio/mp4', 10, 'elizete')").run().lastInsertRowid);
    const fotoId = Number(banco.sqlite.prepare("INSERT INTO fotos (chave, enviada_por) VALUES ('teste/mem8.jpg', 'elizete')").run().lastInsertRowid);
    const pedido = { memoria: id, por: 'elizete', mensagens: [{ tipo: 'texto', texto: 'Tente de novo.' }, { tipo: 'audio', audioId }, { tipo: 'foto', fotoId }] };
    const enviar = () => relatos.POST({
      request: new Request('http://localhost/api/relatos', { method: 'POST', headers: { Origin: 'http://localhost', 'Content-Type': 'application/json' }, body: JSON.stringify(pedido) }),
      locals: { usuario: elizete, tipos },
    } as never);
    banco.sqlite.exec(`CREATE TRIGGER mem8_teste BEFORE INSERT ON relato_mensagens WHEN NEW.foto_id = ${fotoId}
      BEGIN SELECT RAISE(ABORT, 'memoria-mudou'); END`);
    const antes = impressao();
    const tabelas = () => JSON.stringify(banco.sqlite.prepare('SELECT * FROM marca_da_copia').all());
    const marca = tabelas();
    const lote = banco.batch.bind(banco);
    let perdas = 0;
    banco.batch = async (comandos) => {
      try {
        return await lote(comandos);
      } catch (erro) {
        expect(String(erro)).toContain('memoria-mudou');
        expect(impressao()).toBe(antes);
        expect(tabelas()).toBe(marca);
        perdas++;
        banco.sqlite.exec('DROP TRIGGER mem8_teste');
        throw erro;
      }
    };
    try {
      expect((await enviar()).status).toBe(201);
      expect(perdas).toBe(1);
      const relato = linha<{ id: number }>('SELECT id FROM relatos WHERE memoria_id = ?', id);
      expect(conta('SELECT COUNT(*) AS n FROM relato_mensagens WHERE relato_id = ?', relato.id)).toBe(3);
      expect(conta('SELECT COUNT(*) AS n FROM audios WHERE relato_id = ? AND id = ?', relato.id, audioId)).toBe(1);
      expect(conta('SELECT COUNT(*) AS n FROM fotos WHERE relato_id = ? AND id = ?', relato.id, fotoId)).toBe(1);
    } finally {
      banco.batch = lote;
      banco.sqlite.exec('DROP TRIGGER IF EXISTS mem8_teste');
    }
  });

  // Os dois formulários que passaram a gravar no lugar (docs/historico/briefs/recarregamentos.md, 7/12/2026): a rota é a
  // mesma, e o pedido recusado continua sem gravar nada
  it('/api/historico-pessoa e o descartar do rascunho que ficou, agora no lugar: o pedido recusado deixa o banco igual', async () => {
    const historico = await import('../src/pages/api/historico-pessoa');
    const gui = banco.sqlite.prepare("SELECT * FROM integrantes WHERE id = 'gui'").get() as Record<string, unknown>;
    const v = Number(banco.sqlite.prepare("INSERT INTO versoes (tipo, item_id, dados, autor) VALUES ('integrante', 'gui', ?, 'gui')").run(JSON.stringify({ ...gui, nome: 'Outro nome' })).lastInsertRowid);
    const antes = impressao();
    // A Elizete não edita a ficha de quem tem acesso ao site
    const restaurar = await formulario(historico, '/api/historico-pessoa', elizete, { pessoa: 'gui', versao: String(v) });
    expect(restaurar.erro).not.toBeNull();
    expect(impressao()).toBe(antes);
    // Quem não tem o rascunho não descarta nada
    const descartar = await formulario(lixeira, '/api/lixeira', elizete, { acao: 'descartar-relato', memoria: '2025-natal', por: 'gui' });
    expect(descartar.erro).toBe('Rascunho não encontrado.');
    expect(impressao()).toBe(antes);
    banco.sqlite.prepare('DELETE FROM versoes WHERE id = ?').run(v);
  });

  it('/api/lixeira: a mensagem recusada também devolve o texto e o histórico da restauração', async () => {
    const id = 'mem8-restauracao-recusada';
    banco.sqlite.prepare("INSERT INTO memorias (id, titulo, ano, tipo, criada_por) VALUES (?, 'Teste de restauração', 2001, ?, 'gui')").run(id, tipo);
    const r = Number(banco.sqlite.prepare("INSERT INTO relatos (memoria_id, por, registrado_por, texto) VALUES (?, 'elizete', 'elizete', 'Hoje.')").run(id).lastInsertRowid);
    banco.sqlite.prepare("INSERT INTO relato_mensagens (relato_id, ordem, tipo, texto) VALUES (?, 0, 'texto', 'Hoje.')").run(r);
    const v = Number(banco.sqlite.prepare("INSERT INTO versoes (tipo, item_id, dados, autor) VALUES ('relato', ?, ?, 'elizete')").run(String(r), JSON.stringify({ texto: 'Antes.' })).lastInsertRowid);
    const pedido = { acao: 'restaurar-relato', memoria: id, por: 'elizete', versao: String(v) };
    banco.sqlite.exec(`CREATE TRIGGER mem8_restaurar BEFORE INSERT ON relato_mensagens WHEN NEW.relato_id = ${r}
      BEGIN SELECT RAISE(ABORT, 'falha de teste'); END`);
    const antes = impressao();
    const marca = linha('SELECT * FROM marca_da_copia');
    try {
      await expect(formulario(lixeira, '/api/lixeira', elizete, pedido)).rejects.toThrow('falha de teste');
      expect(impressao()).toBe(antes);
      expect(linha('SELECT * FROM marca_da_copia')).toEqual(marca);
    } finally {
      banco.sqlite.exec('DROP TRIGGER mem8_restaurar');
    }
    expect((await formulario(lixeira, '/api/lixeira', elizete, pedido)).erro).toBeNull();
    expect(linha("SELECT r.texto, m.texto AS mensagem FROM relatos r JOIN relato_mensagens m ON m.relato_id = r.id WHERE r.id = ? AND m.apagada_em IS NULL", r)).toEqual({ texto: 'Antes.', mensagem: 'Antes.' });
    // Na conversa publicada, a mensagem que não está na versão fica no lugar dela, apagada (revisão MEM-37, achado E)
    expect(linha<{ n: number }>("SELECT COUNT(*) AS n FROM relato_mensagens WHERE relato_id = ? AND apagada_em IS NOT NULL AND texto IS NULL", r).n).toBe(1);
  });

  // MEM-24: a ficha e a janela gravam só pelo pedido em JSON, com o código da intenção (envio). O pedido
  // repetido com a mesma chave responde como o primeiro sem gravar nada, também na criação da memória; quem
  // não vê mais a memória recebe o mesmo que para uma que não existe; e o 409 deixa o banco igual
  describe('MEM-24: o envio repetido com a mesma chave e o 409', () => {
    const ficha = (titulo: string) => ({ titulo, ano: 2020, tipo, situacao: 'rascunho' });
    const semIds = (corpo: Record<string, unknown>) => ({ ...corpo, repetido: undefined });

    it('/api/memorias: a criação repetida acha a memória do primeiro pedido, com os mesmos ids, sem gravar nada', async () => {
      const pedido = { ...ficha('MEM-24 criação repetida'), pessoas: ['nova:0'], novasPessoas: [{ nome: 'Pessoa Da Criação Repetida' }], relato: { por: 'nova:0', texto: 'Pela pessoa nova.', mensagens: [{ tipo: 'texto', texto: 'Pela pessoa nova.' }] }, envio: 'mem24-criacao' };
      const primeiro = await salvar(elizete, pedido);
      expect(primeiro.status).toBe(201);
      const antes = impressao();
      const repetido = await salvar(elizete, pedido);
      expect(repetido.status).toBe(200);
      expect(repetido.corpo.repetido).toBe(true);
      expect(semIds(repetido.corpo)).toEqual(semIds(primeiro.corpo));
      expect(impressao()).toBe(antes);
      // Na criação, a chave não leva o pedido: a etapa que chega depois com mais coisa escrita acha a mesma
      // memória, e não cria outra
      const comMais = await salvar(elizete, { ...pedido, lugar: 'Escrito sem rede' });
      expect(comMais.status).toBe(200);
      expect(comMais.corpo).toMatchObject({ id: primeiro.corpo.id, repetido: true });
      expect(impressao()).toBe(antes);
      expect(memoriasChamadas('MEM-24 criação repetida')).toBe(1);
      expect(pessoasChamadas('Pessoa Da Criação Repetida')).toBe(1);
      // O mesmo código de outra pessoa não acha a memória da Elizete: é outra intenção, e cria a dela
      const giovanna = usuarioDe('giovanna');
      const outra = await salvar(giovanna, { ...ficha('MEM-24 criação repetida'), envio: 'mem24-criacao' });
      expect(outra.status).toBe(201);
      expect(outra.corpo.id).not.toBe(primeiro.corpo.id);
    });

    it('/api/memorias: a etapa repetida responde como a primeira, sem gravar nada', async () => {
      const criada = await salvar(elizete, { ...ficha('MEM-24 etapa repetida'), envio: 'mem24-etapa-criacao' });
      const pedido = { ...ficha('MEM-24 etapa repetida'), id: criada.corpo.id, versao: criada.corpo.versao, lugar: 'Sabará', relato: { por: 'elizete', texto: 'Um.', mensagens: [{ tipo: 'texto', texto: 'Um.' }] }, envio: 'mem24-etapa' };
      const primeiro = await salvar(elizete, pedido);
      expect(primeiro.status).toBe(200);
      expect(primeiro.corpo.mensagens).toHaveLength(1);
      const antes = impressao();
      const repetido = await salvar(elizete, pedido);
      expect(repetido.status).toBe(200);
      expect(repetido.corpo.repetido).toBe(true);
      expect(semIds(repetido.corpo)).toEqual(semIds(primeiro.corpo));
      expect(impressao()).toBe(antes);
    });

    it('/api/relatos: a mensagem repetida responde como a primeira, com os ids, sem gravar nada', async () => {
      const pedido = { memoria: '2025-natal', por: 'aguilar', situacao: 'publicada', mensagens: [{ tipo: 'texto', texto: 'Pelo Aguilar, uma vez.' }], envio: 'mem24-relato' };
      const primeiro = await relatar(elizete, pedido);
      expect(primeiro.status).toBe(201);
      const antes = impressao();
      const repetido = await relatar(elizete, pedido);
      expect(repetido.status).toBe(200);
      expect(repetido.corpo).toMatchObject({ url: primeiro.corpo.url, situacao: primeiro.corpo.situacao, repetido: true, mensagens: primeiro.corpo.mensagens });
      expect(impressao()).toBe(antes);
    });

    it('o repetido de quem não vê mais a memória recebe o mesmo que para uma memória que não existe, com o banco igual', async () => {
      const naoExiste = { status: 404, corpo: { erro: 'Memória não encontrada.' } };
      // A criação e a etapa, pela ficha
      const criacao = { ...ficha('MEM-24 some depois'), envio: 'mem24-some-criacao' };
      const criada = await salvar(elizete, criacao);
      expect(criada.status).toBe(201);
      const id = criada.corpo.id as string;
      const etapa = { ...ficha('MEM-24 some depois'), id, versao: criada.corpo.versao, lugar: 'Caeté', envio: 'mem24-some-etapa' };
      expect((await salvar(elizete, etapa)).status).toBe(200);
      // A janela, numa memória de outra pessoa
      banco.sqlite.prepare(`INSERT INTO memorias (id, titulo, ano, tipo, criada_por, situacao) VALUES ('mem24-some-relato', 'Some depois', 2001, ?, 'gui', 'publicada')`).run(tipo);
      const pedidoDoRelato = { memoria: 'mem24-some-relato', por: 'elizete', situacao: 'publicada', mensagens: [{ tipo: 'texto', texto: 'Antes de sumir.' }], envio: 'mem24-some-relato' };
      expect((await relatar(elizete, pedidoDoRelato)).status).toBe(201);
      // As duas memórias vão para a lixeira: a Elizete deixa de vê-las
      banco.sqlite.prepare(`UPDATE memorias SET excluida_em = datetime('now') WHERE id IN (?, 'mem24-some-relato')`).run(id);
      const antes = impressao();
      expect(await salvar(elizete, criacao)).toEqual(naoExiste);
      expect(await salvar(elizete, etapa)).toEqual(naoExiste);
      expect(await relatar(elizete, pedidoDoRelato)).toEqual(naoExiste);
      expect(await salvar(elizete, { ...etapa, id: 'nenhuma-memoria-tem-este-codigo' })).toEqual(naoExiste);
      expect(await relatar(elizete, { ...pedidoDoRelato, memoria: 'nenhuma-memoria-tem-este-codigo' })).toEqual(naoExiste);
      expect(impressao()).toBe(antes);
    });

    it.each(['memorias', 'relatos'] as const)('/api/%s: o 409 da memória que mudou deixa o banco igual e não gasta o código', async (rota) => {
      const { RECADO_MEMORIA_MUDOU } = await import('../src/lib/servidor/repositorio');
      const id = `mem24-409-${rota}`;
      banco.sqlite.prepare(`INSERT INTO memorias (id, titulo, ano, tipo, criada_por, situacao) VALUES (?, 'O 409', 2001, ?, 'elizete', 'rascunho')`).run(id, tipo);
      const pedido = rota === 'memorias'
        ? { ...ficha('O 409'), id, versao: 0, relato: { por: 'elizete', texto: 'Um.', mensagens: [{ tipo: 'texto', texto: 'Um.' }] }, envio: 'mem24-409' }
        : { memoria: id, por: 'elizete', situacao: 'rascunho', mensagens: [{ tipo: 'texto', texto: 'Um.' }], envio: 'mem24-409' };
      const enviar = () => (rota === 'memorias' ? salvar(elizete, pedido) : relatar(elizete, pedido));
      // Outro pedido sobe a versão da memória antes de cada lote: as três tentativas perdem
      const lote = banco.batch.bind(banco);
      let perdas = 0;
      banco.batch = async (comandos) => {
        if (comandos.some((c) => /INSERT INTO envios/.test(c.sql))) {
          perdas++;
          banco.sqlite.prepare('UPDATE memorias SET versao = versao + 1 WHERE id = ?').run(id);
        }
        return lote(comandos);
      };
      let antes = '';
      try {
        antes = impressao();
        const r = await enviar();
        expect(r).toEqual({ status: 409, corpo: { erro: RECADO_MEMORIA_MUDOU } });
        // A etapa da ficha leva a versão que a página conhecia: depois da primeira perda, a versão já não é a dela,
        // e ela recebe o 409 sem tentar de novo (revisão MEM-25). A janela relê e perde as três
        expect(perdas).toBe(rota === 'memorias' ? 1 : 3);
      } finally {
        banco.batch = lote;
      }
      // Só a versão que o outro pedido subiu mudou: nem o relato, nem as mensagens, nem o código ficaram
      expect(impressao()).toBe(antes.replace(new RegExp(`("id":"${id}"[^}]*"versao":)\\d+`), (_t, a: string) => `${a}${perdas}`));
      expect(conta('SELECT COUNT(*) AS n FROM relatos WHERE memoria_id = ?', id)).toBe(0);
      // O código não foi gasto: sem o outro pedido, o mesmo envio grava (a etapa, com a versão de agora)
      if (rota === 'memorias') (pedido as { versao?: number }).versao = versaoDe(id);
      const deNovo = await enviar();
      expect([200, 201]).toContain(deNovo.status);
      expect(deNovo.corpo.repetido).toBeUndefined();
      expect(conta('SELECT COUNT(*) AS n FROM relatos WHERE memoria_id = ?', id)).toBe(1);
    });
  });

  // Revisão MEM-25, ponto 2 (o mais grave): a etapa antiga que sai da fila depois de outra mais nova, ou depois de
  // publicar, gravava com 200 e voltava o público para "todos" e o lugar para o anterior. Agora a etapa leva a
  // versão que a página conhecia, o lote confere a versão e que a memória ainda é rascunho, e "Quem pode ver" e
  // as famílias só são gravados pela ação que os escolheu. A etapa velha recebe 409 e o banco fica igual
  describe('MEM-25: a etapa fora de ordem', () => {
    const RECADO_MEMORIA_MUDOU = 'Esta memória mudou enquanto você editava. Abra de novo para ver como ficou.';
    const familia = () => elizete.nucleos[0]!;
    const publico = (id: string) => [
      linha<{ v: string; l: string | null; s: string }>('SELECT visibilidade AS v, lugar AS l, situacao AS s FROM memorias WHERE id = ?', id),
      (banco.sqlite.prepare('SELECT nucleo_id AS n FROM memoria_nucleos WHERE memoria_id = ? ORDER BY n').all(id) as { n: string }[]).map((x) => x.n),
    ];
    /** O rascunho, a etapa velha montada na página antiga e as gravações mais novas, como no relatório */
    async function comAEtapaVelha(titulo: string) {
      const criada = await salvar(elizete, { titulo, ano: 2020, tipo, situacao: 'rascunho', envio: `${titulo} criação` });
      expect(criada.status).toBe(201);
      const id = criada.corpo.id as string;
      const versao = criada.corpo.versao as number;
      // A etapa velha: a página conhecia esta versão e o lugar de antes. Ela leva também o público de antes,
      // como a página de antes da correção mandava em toda etapa
      const velha = { id, titulo, ano: 2020, tipo, situacao: 'rascunho', lugar: 'Anterior', visibilidade: 'todos', nucleos: [], versao, envio: `${titulo} velha` };
      // A etapa mais nova grava o lugar de agora
      const nova = await salvar(elizete, { id, titulo, ano: 2020, tipo, situacao: 'rascunho', lugar: 'Atual', versao, envio: `${titulo} nova` });
      expect(nova.status).toBe(200);
      expect(nova.corpo.versao).toBe(versao + 1);
      return { id, velha };
    }

    it('no rascunho: a etapa velha que chega depois da mais nova recebe 409, e o lugar e as famílias ficam', async () => {
      const { id, velha } = await comAEtapaVelha('MEM-25 etapa velha no rascunho');
      // A família escolhida, pela ação que a escolheu: a escolha, num pedido próprio (Gui, 1º/12)
      const escolha = await salvar(elizete, { escolha: 'publico', id, versao: versaoDe(id), visibilidade: 'nucleos', nucleos: [familia()], envio: 'MEM-25 escolha no rascunho' });
      expect(escolha.status).toBe(200);
      expect(publico(id)).toEqual([{ v: 'nucleos', l: 'Atual', s: 'rascunho' }, [familia()]]);
      const antes = impressao();
      expect(await salvar(elizete, velha)).toEqual({ status: 409, corpo: { erro: RECADO_MEMORIA_MUDOU } });
      expect(impressao()).toBe(antes);
      expect(publico(id)).toEqual([{ v: 'nucleos', l: 'Atual', s: 'rascunho' }, [familia()]]);
    });

    it('na memória publicada: a etapa velha recebe 409, também com a versão de agora, e o público e o lugar ficam', async () => {
      const { id, velha } = await comAEtapaVelha('MEM-25 etapa velha depois de publicar');
      expect((await salvar(elizete, { escolha: 'publico', id, versao: versaoDe(id), visibilidade: 'nucleos', nucleos: [familia()], envio: 'MEM-25 escolha antes de publicar' })).status).toBe(200);
      const publicada = await salvar(elizete, { id, titulo: velha.titulo, ano: 2020, tipo, situacao: 'publicada', lugar: 'Atual', envio: 'MEM-25 publicar' });
      expect(publicada.status).toBe(200);
      expect(publico(id)).toEqual([{ v: 'nucleos', l: 'Atual', s: 'publicada' }, [familia()]]);
      const antes = impressao();
      expect(await salvar(elizete, velha)).toEqual({ status: 409, corpo: { erro: RECADO_MEMORIA_MUDOU } });
      // A versão de agora não basta: a etapa só vale enquanto a memória é rascunho
      const agora = linha<{ v: number }>('SELECT versao AS v FROM memorias WHERE id = ?', id).v;
      expect(await salvar(elizete, { ...velha, versao: agora, envio: 'MEM-25 velha com a versão de agora' })).toEqual({ status: 409, corpo: { erro: RECADO_MEMORIA_MUDOU } });
      expect(impressao()).toBe(antes);
      expect(publico(id)).toEqual([{ v: 'nucleos', l: 'Atual', s: 'publicada' }, [familia()]]);
    });

    it('a etapa não grava "Quem pode ver" nem as famílias, e o lote confere que a memória ainda é rascunho', async () => {
      const titulo = 'MEM-25 etapa sem público';
      const criada = await salvar(elizete, { titulo, ano: 2020, tipo, situacao: 'rascunho', visibilidade: 'nucleos', nucleos: [familia()], envio: `${titulo} criação` });
      const id = criada.corpo.id as string;
      let versao = criada.corpo.versao as number;
      // A etapa sem o público deixa o do banco
      const etapa = await salvar(elizete, { id, titulo, ano: 2020, tipo, situacao: 'rascunho', lugar: 'Sabará', versao, envio: `${titulo} etapa` });
      expect(etapa.status).toBe(200);
      versao = etapa.corpo.versao as number;
      expect(publico(id)).toEqual([{ v: 'nucleos', l: 'Sabará', s: 'rascunho' }, [familia()]]);
      // Entre a leitura e o lote, outra página publica a memória: o lote da etapa volta inteiro, e ela recebe 409
      const lote = banco.batch.bind(banco);
      let depoisDaOutra = '';
      banco.batch = async (comandos) => {
        if (!depoisDaOutra && comandos.some((c) => /INSERT INTO envios/.test(c.sql))) {
          banco.sqlite.prepare(`UPDATE memorias SET situacao = 'publicada', lugar = 'Publicada' WHERE id = ?`).run(id);
          depoisDaOutra = impressao();
        }
        return lote(comandos);
      };
      try {
        expect(await salvar(elizete, { id, titulo, ano: 2020, tipo, situacao: 'rascunho', lugar: 'Etapa velha', versao, envio: `${titulo} na corrida` })).toEqual({ status: 409, corpo: { erro: RECADO_MEMORIA_MUDOU } });
      } finally {
        banco.batch = lote;
      }
      // Só o que a outra página gravou mudou: da etapa, nem a ficha, nem a versão, nem o código
      expect(depoisDaOutra).not.toBe('');
      expect(impressao()).toBe(depoisDaOutra);
      expect(publico(id)).toEqual([{ v: 'nucleos', l: 'Publicada', s: 'publicada' }, [familia()]]);
    });
  });

  // Segunda revisão (MEM-26, 1º/12): os pedidos como a página de antes realmente mandava (a etapa sem versão,
  // com o público), a versão que a repetição devolve e o publicar de outra aba
  describe('MEM-26: a etapa sem versão, a versão da repetição e o publicar que não leva o público', () => {
    const RECADO_MEMORIA_MUDOU = 'Esta memória mudou enquanto você editava. Abra de novo para ver como ficou.';
    const RECADO_PAGINA_ANTIGA = 'Esta página foi aberta antes de uma mudança no site. Recarregue a página para continuar.';
    const familia = () => elizete.nucleos[0]!;
    const estado = (id: string) => [
      linha<{ v: string; l: string | null; s: string }>('SELECT visibilidade AS v, lugar AS l, situacao AS s FROM memorias WHERE id = ?', id),
      (banco.sqlite.prepare('SELECT nucleo_id AS n FROM memoria_nucleos WHERE memoria_id = ? ORDER BY n').all(id) as { n: string }[]).map((x) => x.n),
    ];
    /** O rascunho com o lugar de agora e a família escolhida, e o pedido da página de antes: sem versão, com o público */
    async function comOPedidoHistorico(titulo: string) {
      const criada = await salvar(elizete, { titulo, ano: 2020, tipo, situacao: 'rascunho', envio: `${titulo} criação` });
      const id = criada.corpo.id as string;
      const etapa = await salvar(elizete, { id, titulo, ano: 2020, tipo, situacao: 'rascunho', lugar: 'Atual', versao: criada.corpo.versao, envio: `${titulo} etapa` });
      expect(etapa.status).toBe(200);
      expect((await salvar(elizete, { escolha: 'publico', id, versao: etapa.corpo.versao, visibilidade: 'nucleos', nucleos: [familia()], envio: `${titulo} escolha` })).status).toBe(200);
      const historico = { id, titulo, ano: 2020, tipo, situacao: 'rascunho', lugar: 'Anterior', visibilidade: 'todos', nucleos: [], fotosMostradas: [], envio: `${titulo} histórico` };
      return { id, historico };
    }

    it('o pedido histórico no rascunho: a etapa sem versão é recusada, a linha pede para recarregar, e o banco fica igual', async () => {
      const { id, historico } = await comOPedidoHistorico('MEM-26 histórico no rascunho');
      expect(estado(id)).toEqual([{ v: 'nucleos', l: 'Atual', s: 'rascunho' }, [familia()]]);
      const antes = impressao();
      // Antes da correção: 200, lugar "Anterior", público "todos" e nenhuma família
      expect(await salvar(elizete, historico)).toEqual({ status: 409, corpo: { erro: RECADO_PAGINA_ANTIGA } });
      expect(impressao()).toBe(antes);
      expect(estado(id)).toEqual([{ v: 'nucleos', l: 'Atual', s: 'rascunho' }, [familia()]]);
    });

    it('o pedido histórico depois de publicar: recusado do mesmo jeito, com o banco igual', async () => {
      const { id, historico } = await comOPedidoHistorico('MEM-26 histórico depois de publicar');
      expect((await salvar(elizete, { id, titulo: historico.titulo, ano: 2020, tipo, situacao: 'publicada', lugar: 'Atual', envio: 'MEM-26 publicar' })).status).toBe(200);
      expect(estado(id)).toEqual([{ v: 'nucleos', l: 'Atual', s: 'publicada' }, [familia()]]);
      const antes = impressao();
      expect(await salvar(elizete, historico)).toEqual({ status: 409, corpo: { erro: RECADO_PAGINA_ANTIGA } });
      expect(impressao()).toBe(antes);
      expect(estado(id)).toEqual([{ v: 'nucleos', l: 'Atual', s: 'publicada' }, [familia()]]);
    });

    it('a repetição da etapa devolve a versão que ela gravou: a etapa seguinte, depois de outra aba gravar, recebe 409', async () => {
      const titulo = 'MEM-26 versão da repetição';
      const criada = await salvar(elizete, { titulo, ano: 2020, tipo, situacao: 'rascunho', envio: `${titulo} criação` });
      const id = criada.corpo.id as string;
      const v = criada.corpo.versao as number;
      // A etapa A grava, e a resposta se perde
      const a = { id, titulo, ano: 2020, tipo, situacao: 'rascunho', lugar: 'Da etapa A', versao: v, envio: `${titulo} A` };
      expect((await salvar(elizete, a)).status).toBe(200);
      // Outra aba grava depois
      expect((await salvar(elizete, { ...a, lugar: 'Da outra aba', versao: v + 1, envio: `${titulo} outra aba` })).status).toBe(200);
      // A repetição de A responde como a primeira, com a versão que A gravou, e não com a de agora
      const repetida = await salvar(elizete, a);
      expect(repetida.corpo).toMatchObject({ repetido: true, versao: v + 1 });
      // A etapa B, com essa versão e o lugar antigo nos campos, recebe 409, e o lugar da outra aba fica
      const antes = impressao();
      expect(await salvar(elizete, { ...a, lugar: 'Da etapa B', versao: repetida.corpo.versao, envio: `${titulo} B` })).toEqual({ status: 409, corpo: { erro: RECADO_MEMORIA_MUDOU } });
      expect(impressao()).toBe(antes);
      expect(estado(id)[0]).toMatchObject({ l: 'Da outra aba' });
    });

    it('publicar de outra aba não repõe o público antigo: "Publicar memória" usa o que está gravado', async () => {
      const titulo = 'MEM-26 publicar de outra aba';
      const criada = await salvar(elizete, { titulo, ano: 2020, tipo, situacao: 'rascunho', envio: `${titulo} criação` });
      const id = criada.corpo.id as string;
      // A primeira aba restringe à família; a segunda, aberta antes, publica com o público que mostrava
      expect((await salvar(elizete, { escolha: 'publico', id, versao: criada.corpo.versao, visibilidade: 'nucleos', nucleos: [familia()], envio: `${titulo} escolha` })).status).toBe(200);
      const publicada = await salvar(elizete, { id, titulo, ano: 2020, tipo, situacao: 'publicada', visibilidade: 'todos', nucleos: [], envio: `${titulo} publicar` });
      expect(publicada.status).toBe(200);
      // Antes da correção: público "todos" e nenhuma família
      expect(estado(id)).toEqual([{ v: 'nucleos', l: null, s: 'publicada' }, [familia()]]);
      // Na correção de uma memória publicada, "Salvar" sem o público deixa o gravado; com ele (quem criou mexeu), muda
      expect((await salvar(elizete, { id, titulo, ano: 2020, tipo, situacao: 'publicada', lugar: 'Corrigido', envio: `${titulo} corrigir` })).status).toBe(200);
      expect(estado(id)).toEqual([{ v: 'nucleos', l: 'Corrigido', s: 'publicada' }, [familia()]]);
      expect((await salvar(elizete, { id, titulo, ano: 2020, tipo, situacao: 'publicada', lugar: 'Corrigido', visibilidade: 'todos', nucleos: [], envio: `${titulo} abrir` })).status).toBe(200);
      expect(estado(id)).toEqual([{ v: 'todos', l: 'Corrigido', s: 'publicada' }, []]);
    });
  });

  // "Editar memória" numa tela só, com as fotos (MEM-43, Gui, 2/12): a ficha, a ordem das fotos, a foto da linha do
  // tempo, as legendas e as fotos tiradas vão num pedido só, com a versão que a página leu, e num lote só
  describe('MEM-43: editar a memória publicada numa tela só, com as fotos', () => {
    const RECADO_MEMORIA_MUDOU = 'Esta memória mudou enquanto você editava. Abra de novo para ver como ficou.';
    const gui = usuarioDe('gui');
    const magno = usuarioDe('lucas-magno');
    /** As fotos na ordem que a memória mostra: a da linha do tempo abre a página, e as outras vêm na ordem; as tiradas no fim */
    const fotosDe = (id: string) =>
      banco.sqlite.prepare('SELECT id, legenda, principal, removida_por AS r FROM fotos WHERE memoria_id = ? ORDER BY removida_em IS NOT NULL, principal DESC, ordem, id').all(id) as { id: number; legenda: string | null; principal: number; r: string | null }[];
    /** A memória publicada do Gui, com a Elizete nela e três fotos enviadas por ele */
    async function aMemoria(titulo: string) {
      const ids = [1, 2, 3].map((n) => Number(banco.sqlite.prepare(`INSERT INTO fotos (chave, enviada_por) VALUES (?, 'gui')`).run(`teste/mem43-${titulo}-${n}.jpg`).lastInsertRowid));
      const criada = await salvar(gui, {
        titulo, ano: 2013, tipo, situacao: 'publicada', pessoas: ['gui', 'elizete'],
        fotosMostradas: ids, fotos: ids.map((id, n) => ({ id, legenda: `Foto ${n + 1}`, principal: n === 0 })), envio: `${titulo} criação`,
      });
      expect(criada.status).toBe(201);
      const id = criada.corpo.id as string;
      /** O pedido da tela "Editar memória", como ela manda: a ficha inteira, as fotos na ordem e a versão lida */
      const pedido = (extra: Record<string, unknown> = {}) => ({
        id, titulo, ano: 2013, tipo, situacao: 'publicada', pessoas: ['gui', 'elizete'],
        fotosMostradas: ids, fotos: ids.map((f, n) => ({ id: f, legenda: `Foto ${n + 1}`, principal: n === 0 })), versao: versaoDe(id), ...extra,
      });
      return { id, ids, pedido };
    }

    it('quem criou muda a ordem, a foto da linha do tempo e a legenda e tira uma foto, num pedido e num lote só', async () => {
      const { id, ids, pedido } = await aMemoria('MEM-43 a ordem num lote');
      const [a, b, c] = ids;
      const versao = versaoDe(id);
      const versoes = conta(`SELECT COUNT(*) AS n FROM versoes WHERE tipo = 'memoria' AND item_id = ?`, id);
      // Conta os lotes que mexem na memória ou nas fotos dela
      const lote = banco.batch.bind(banco);
      const lotes: string[][] = [];
      banco.batch = async (comandos) => {
        if (comandos.some((x) => /UPDATE memorias|UPDATE fotos/.test(x.sql))) lotes.push(comandos.map((x) => x.sql));
        return lote(comandos);
      };
      let resposta;
      try {
        resposta = await salvar(gui, pedido({ lugar: 'Porto Seguro', fotos: [{ id: c, legenda: 'Estrada', principal: false }, { id: a, legenda: 'Foto 1', principal: false }, { id: b, legenda: 'Foto 2', principal: true }].filter((f) => f.id !== a), envio: 'MEM-43 salvar' }));
      } finally {
        banco.batch = lote;
      }
      expect(resposta.status).toBe(200);
      expect(resposta.corpo.versao).toBe(versao + 1);
      expect(versaoDe(id)).toBe(versao + 1);
      // A ordem nova, a principal e a legenda; a foto tirada vai para a lixeira com o nome de quem tirou
      expect(fotosDe(id).map(({ id: f, legenda, principal }) => ({ f, legenda, principal }))).toEqual([
        { f: b, legenda: 'Foto 2', principal: 1 },
        { f: c, legenda: 'Estrada', principal: 0 },
        { f: a, legenda: 'Foto 1', principal: 1 },
      ]);
      expect(linha<{ o: number }>('SELECT ordem AS o FROM fotos WHERE id = ?', c).o).toBeLessThan(linha<{ o: number }>('SELECT ordem AS o FROM fotos WHERE id = ?', b).o);
      expect(fotosDe(id).map((f) => f.r)).toEqual([null, null, 'gui']);
      expect(linha<{ l: string }>('SELECT lugar AS l FROM memorias WHERE id = ?', id).l).toBe('Porto Seguro');
      // A versão de antes fica no histórico
      expect(conta(`SELECT COUNT(*) AS n FROM versoes WHERE tipo = 'memoria' AND item_id = ?`, id)).toBe(versoes + 1);
      // Um lote só: a ficha, a versão, a ordem, a principal e a foto tirada
      expect(lotes).toHaveLength(1);
      const [sqls] = lotes;
      expect(sqls.some((s) => /UPDATE memorias SET versao = \?/.test(s))).toBe(true);
      expect(sqls.some((s) => /UPDATE memorias SET titulo = \?/.test(s))).toBe(true);
      expect(sqls.filter((s) => /UPDATE fotos SET memoria_id = \?, legenda = \?, principal = \?, ordem = \?/.test(s))).toHaveLength(2);
      expect(sqls.some((s) => /UPDATE fotos SET removida_em/.test(s))).toBe(true);
    });

    it('a versão velha recebe 409 e nada é gravado, nem a ordem das fotos', async () => {
      const { id, ids, pedido } = await aMemoria('MEM-43 versão velha');
      const velha = pedido({ envio: 'MEM-43 velha' });
      expect((await salvar(gui, pedido({ lugar: 'Outra aba', envio: 'MEM-43 outra aba' }))).status).toBe(200);
      const antes = impressao();
      expect(await salvar(gui, { ...velha, fotos: [...ids].reverse().map((f) => ({ id: f, principal: f === ids[2] })) })).toEqual({ status: 409, corpo: { erro: RECADO_MEMORIA_MUDOU } });
      expect(impressao()).toBe(antes);
      expect(fotosDe(id).map((f) => f.id)).toEqual(ids);
    });

    it('o administrador de fora não muda o título, as fotos nem quem vê, e o banco fica igual', async () => {
      const { pedido, ids } = await aMemoria('MEM-43 administrador');
      const recusas: Record<string, unknown>[] = [
        { titulo: 'Outro título' },
        { fotos: [...ids].reverse().map((f, n) => ({ id: f, legenda: `Foto ${3 - n}`, principal: n === 2 })) },
        { fotos: ids.map((f, n) => ({ id: f, legenda: `Foto ${n + 1}`, principal: n === 1 })) },
        { fotos: ids.map((f, n) => ({ id: f, legenda: n === 0 ? 'Outra legenda' : `Foto ${n + 1}`, principal: n === 0 })) },
        { visibilidade: 'nucleos', nucleos: [elizete.nucleos[0]] },
      ];
      for (const [n, extra] of recusas.entries()) {
        const antes = impressao();
        const r = await salvar(magno, pedido({ ...extra, envio: `MEM-43 administrador ${n}` }));
        expect(r.status, JSON.stringify(extra)).toBe(403);
        expect(impressao()).toBe(antes);
      }
      // A data, ela pode
      expect((await salvar(magno, pedido({ ano: 2014, envio: 'MEM-43 administrador data' }))).status).toBe(200);
    });

    it('quem estava na memória não tira a foto que outra pessoa enviou, e o banco fica igual', async () => {
      const { id, ids, pedido } = await aMemoria('MEM-43 foto de outra pessoa');
      const antes = impressao();
      const r = await salvar(elizete, pedido({ fotos: ids.slice(1).map((f, n) => ({ id: f, legenda: `Foto ${n + 2}`, principal: n === 0 })), envio: 'MEM-43 tirar a do Gui' }));
      expect(r.status).toBe(403);
      expect(impressao()).toBe(antes);
      expect(fotosDe(id).every((f) => f.r === null)).toBe(true);
    });

    it('restaurar uma versão guarda a ordem das fotos de hoje e sobe a versão: a página aberta antes recebe 409', async () => {
      const { id, ids, pedido } = await aMemoria('MEM-43 restaurar');
      const aberta = pedido({ envio: 'MEM-43 aberta antes' });
      const invertida = [...ids].reverse();
      expect((await salvar(gui, pedido({ lugar: 'Depois', fotos: invertida.map((f) => ({ id: f, principal: f === ids[1] })), envio: 'MEM-43 inverter' }))).status).toBe(200);
      const versao = linha<{ id: number }>(`SELECT id FROM versoes WHERE tipo = 'memoria' AND item_id = ? ORDER BY id LIMIT 1`, id).id;
      const depois = versaoDe(id);
      expect((await formulario(lixeira, '/api/lixeira', gui, { acao: 'restaurar-versao', memoria: id, versao: String(versao) })).erro).toBeNull();
      const vista = fotosDe(id).map((f) => [f.id, f.principal]);
      expect(vista).toEqual([[ids[1], 1], [ids[2], 0], [ids[0], 0]]);
      expect(versaoDe(id)).toBe(depois + 1);
      const antes = impressao();
      expect(await salvar(gui, { ...aberta, versao: depois })).toEqual({ status: 409, corpo: { erro: RECADO_MEMORIA_MUDOU } });
      expect(impressao()).toBe(antes);
    });

    // Revisão MEM-44, ponto 8: a versão de um rascunho que citava alguém de um laço "só eu vejo" não volta numa
    // memória publicada sem essa pessoa. A restauração passa pela mesma conferência da edição: nada é gravado, e o
    // recado é o de "Editar memória"
    it('restaurar a versão de rascunho que cita quem só você vê é recusado com o recado da edição, sem mudar nada', async () => {
      const { mensagemDaPessoaPrivada } = await import('../src/lib/memoria');
      banco.sqlite.prepare(`INSERT INTO integrantes (id, nome, tipo, criado_por) VALUES ('mem44-secreta', 'Zuleica Secreta', 'pessoa', 'gui')`).run();
      banco.sqlite.prepare(`INSERT INTO lacos_coracao (dono_id, pessoa_id, nome, privado) VALUES ('gui', 'mem44-secreta', 'amiga', 1)`).run();
      const rascunho = await salvar(gui, { titulo: 'Aniversário da Zuleica', ano: 2013, tipo, situacao: 'rascunho', pessoas: ['gui', 'mem44-secreta'], envio: 'MEM-44 rascunho com a secreta' });
      expect(rascunho.status).toBe(201);
      const id = rascunho.corpo.id as string;
      // Publicada sem ela e com outro título: a versão do rascunho fica no histórico
      const publicada = await salvar(gui, { id, titulo: 'Um aniversário', ano: 2013, tipo, situacao: 'publicada', pessoas: ['gui'], envio: 'MEM-44 publicar sem a secreta' });
      expect(publicada.status).toBe(200);
      const versao = linha<{ id: number }>(`SELECT id FROM versoes WHERE tipo = 'memoria' AND item_id = ? AND json_extract(dados, '$.situacao') = 'rascunho' ORDER BY id DESC`, id).id;
      const antes = impressao();
      expect(await formulario(lixeira, '/api/lixeira', gui, { acao: 'restaurar-versao', memoria: id, versao: String(versao) })).toEqual({ status: 303, erro: mensagemDaPessoaPrivada(['Zuleica Secreta'], true) });
      expect(impressao()).toBe(antes);
      expect(linha('SELECT titulo FROM memorias WHERE id = ?', id)).toEqual({ titulo: 'Um aniversário' });
      // Com o laço aberto, a mesma versão volta
      banco.sqlite.prepare(`UPDATE lacos_coracao SET privado = 0 WHERE dono_id = 'gui' AND pessoa_id = 'mem44-secreta'`).run();
      expect((await formulario(lixeira, '/api/lixeira', gui, { acao: 'restaurar-versao', memoria: id, versao: String(versao) })).erro).toBeNull();
      expect(linha('SELECT titulo FROM memorias WHERE id = ?', id)).toEqual({ titulo: 'Aniversário da Zuleica' });
    });

    // Revisão MEM-44, ponto 4: no dia 25, muita gente toca em "Eu estava" enquanto quem criou corrige a ficha. Cada
    // gravação que muda a ficha ou a galeria por fora da tela de editar sobe a versão no mesmo lote, e a aba de
    // "Editar memória" aberta antes recebe 409 em vez de apagar o que a outra pessoa fez
    it.each(['aceitar uma sugestão', 'entrar em Quem estava', 'acrescentar fotos', 'restaurar uma foto'] as const)(
      'depois de %s, a aba de "Editar memória" aberta antes recebe 409, e o banco fica igual',
      async (caso) => {
        const giovanna = usuarioDe('giovanna');
        const { id, pedido } = await aMemoria(`MEM-44 ${caso}`);
        // A foto que vai voltar já estava tirada quando a aba abriu
        const tirada = Number(banco.sqlite.prepare(`INSERT INTO fotos (memoria_id, chave, enviada_por, removida_em, removida_por, ordem) VALUES (?, ?, 'gui', datetime('now'), 'gui', 9)`).run(id, `teste/mem44-${id}.jpg`).lastInsertRowid);
        if (caso === 'aceitar uma sugestão') {
          expect((await formulario(sugestoes, '/api/sugestoes', giovanna, { memoria: id, acao: 'sugerir-dados', lugar: 'Caeté' })).erro).toBeNull();
        }
        if (caso === 'entrar em Quem estava') {
          expect((await formulario(reacoes, '/api/reacoes', giovanna, { memoria: id, acao: 'reagir', alvo: 'memoria', simbolo: 'estava' })).erro).toBeNull();
        }
        // A aba abre aqui: a ficha inteira, as fotos e a versão de agora
        const aberta = pedido({ lugar: 'Porto Seguro', envio: `MEM-44 ${caso} aba` });
        const versao = versaoDe(id);
        if (caso === 'aceitar uma sugestão') {
          const sugestao = linha<{ id: number }>('SELECT id FROM sugestoes WHERE memoria_id = ?', id).id;
          expect((await formulario(sugestoes, '/api/sugestoes', gui, { memoria: id, acao: 'aceitar', sugestao: String(sugestao) })).erro).toBeNull();
          expect(linha('SELECT lugar FROM memorias WHERE id = ?', id)).toEqual({ lugar: 'Caeté' });
        } else if (caso === 'entrar em Quem estava') {
          expect((await formulario(reacoes, '/api/reacoes', giovanna, { memoria: id, acao: 'entrar' })).erro).toBeNull();
          expect(conta(`SELECT COUNT(*) AS n FROM memoria_integrantes WHERE memoria_id = ? AND integrante_id = 'giovanna'`, id)).toBe(1);
        } else if (caso === 'acrescentar fotos') {
          const solta = Number(banco.sqlite.prepare(`INSERT INTO fotos (chave, enviada_por) VALUES (?, 'giovanna')`).run(`teste/mem44-solta-${id}.jpg`).lastInsertRowid);
          const rota = await import('../src/pages/api/acrescentar-fotos');
          const request = new Request('http://localhost/api/acrescentar-fotos', { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: 'http://localhost' }, body: JSON.stringify({ memoria: id, fotos: [{ id: solta }] }) });
          expect((await rota.POST({ request, locals: { usuario: giovanna, tipos } } as never)).status).toBe(200);
        } else {
          expect(await formulario(lixeira, '/api/lixeira', gui, { acao: 'restaurar-foto', memoria: id, foto: String(tirada) })).toEqual({ status: 303, erro: null });
          expect(linha('SELECT removida_em FROM fotos WHERE id = ?', tirada)).toEqual({ removida_em: null });
        }
        // A versão subiu uma vez, no mesmo lote da gravação
        expect(versaoDe(id)).toBe(versao + 1);
        const antes = impressao();
        expect(await salvar(gui, aberta)).toEqual({ status: 409, corpo: { erro: RECADO_MEMORIA_MUDOU } });
        expect(impressao()).toBe(antes);
      },
    );
  });

  // "Quem pode ver" e as famílias num rascunho gravam na hora da escolha, num pedido próprio, com a chave e a
  // versão, nunca junto de uma etapa, e só para quem criou (Gui, 1º/12)
  describe('MEM-25: a escolha de quem vê no rascunho, num pedido próprio', () => {
    const RECADO_MEMORIA_MUDOU = 'Esta memória mudou enquanto você editava. Abra de novo para ver como ficou.';
    const familia = () => elizete.nucleos[0]!;
    const publico = (id: string) => [
      linha<{ v: string }>('SELECT visibilidade AS v FROM memorias WHERE id = ?', id).v,
      (banco.sqlite.prepare('SELECT nucleo_id AS n FROM memoria_nucleos WHERE memoria_id = ? ORDER BY n').all(id) as { n: string }[]).map((x) => x.n),
    ];
    const rascunho = async (titulo: string) => {
      const r = await salvar(elizete, { titulo, ano: 2020, tipo, situacao: 'rascunho', envio: `${titulo} criação` });
      return { id: r.corpo.id as string, versao: r.corpo.versao as number };
    };

    it('a escolha feita e a página fechada fica, e a etapa velha que chega depois não a desfaz', async () => {
      const titulo = 'MEM-25 escolha e página fechada';
      const { id, versao } = await rascunho(titulo);
      // A etapa que a página montou antes da escolha (e que fica na fila sem rede)
      const etapaVelha = { id, titulo, ano: 2020, tipo, situacao: 'rascunho', lugar: 'Antes da escolha', versao, envio: `${titulo} etapa velha` };
      // A pessoa escolhe as famílias na última etapa e fecha a página, sem publicar
      const escolha = await salvar(elizete, { escolha: 'publico', id, versao, visibilidade: 'nucleos', nucleos: [familia()], envio: `${titulo} escolha` });
      expect(escolha.status).toBe(200);
      expect(escolha.corpo.versao).toBe(versao + 1);
      expect(publico(id)).toEqual(['nucleos', [familia()]]);
      // A etapa velha chega depois: 409, e a escolha fica
      const antes = impressao();
      expect(await salvar(elizete, etapaVelha)).toEqual({ status: 409, corpo: { erro: RECADO_MEMORIA_MUDOU } });
      expect(impressao()).toBe(antes);
      expect(publico(id)).toEqual(['nucleos', [familia()]]);
      // A etapa nova, com a versão de agora, grava a ficha e não toca na escolha
      const etapaNova = await salvar(elizete, { ...etapaVelha, lugar: 'Depois da escolha', versao: versao + 1, envio: `${titulo} etapa nova` });
      expect(etapaNova.status).toBe(200);
      expect(publico(id)).toEqual(['nucleos', [familia()]]);
      // A mesma escolha repetida responde como a primeira, sem gravar
      const repetida = impressao();
      expect((await salvar(elizete, { escolha: 'publico', id, versao, visibilidade: 'nucleos', nucleos: [familia()], envio: `${titulo} escolha` })).corpo.repetido).toBe(true);
      expect(impressao()).toBe(repetida);
    });

    it('a escolha recusada deixa o banco igual: de quem não criou, de quem não vê, velha, numa memória publicada e com família de fora', async () => {
      const titulo = 'MEM-25 escolha recusada';
      const { id, versao } = await rascunho(titulo);
      const giovanna = usuarioDe('giovanna');
      const escolha = (extra: Record<string, unknown>) => ({ escolha: 'publico', id, versao, visibilidade: 'nucleos', nucleos: [familia()], envio: `${titulo} ${JSON.stringify(extra)}`, ...extra });
      const antes = impressao();
      // Outra pessoa não vê o rascunho: o mesmo que para uma memória que não existe
      expect(await salvar(giovanna, escolha({}))).toEqual({ status: 404, corpo: { erro: 'Memória não encontrada.' } });
      // A versão velha
      expect(await salvar(elizete, escolha({ versao: versao + 5 }))).toEqual({ status: 409, corpo: { erro: RECADO_MEMORIA_MUDOU } });
      // Uma família de que ela não faz parte
      const deFora = (banco.sqlite.prepare('SELECT id FROM nucleos').all() as { id: string }[]).map((n) => n.id).find((n) => !elizete.nucleos.includes(n))!;
      expect((await salvar(elizete, escolha({ nucleos: [deFora] }))).status).toBe(400);
      // Sem o código da intenção
      expect((await salvar(elizete, { ...escolha({}), envio: undefined })).status).toBe(400);
      expect(impressao()).toBe(antes);
      // Na memória publicada, a escolha vai com "Salvar": o pedido próprio recebe 409
      const publicada = await salvar(elizete, { id, titulo, ano: 2020, tipo, situacao: 'publicada', visibilidade: 'todos', nucleos: [], envio: `${titulo} publicar` });
      expect(publicada.status).toBe(200);
      const agora = linha<{ v: number }>('SELECT versao AS v FROM memorias WHERE id = ?', id).v;
      const depois = impressao();
      expect(await salvar(elizete, escolha({ versao: agora, envio: `${titulo} na publicada` }))).toEqual({ status: 409, corpo: { erro: RECADO_MEMORIA_MUDOU } });
      expect(impressao()).toBe(depois);
      // Na memória de outra pessoa que ela vê e corrige, só quem criou escolhe
      const daGiovanna = await salvar(giovanna, { titulo: 'MEM-25 da Giovanna', ano: 2020, tipo, situacao: 'publicada', pessoas: ['elizete'], visibilidade: 'todos', nucleos: [], envio: 'MEM-25 da Giovanna' });
      const outra = impressao();
      expect((await salvar(elizete, { escolha: 'publico', id: daGiovanna.corpo.id, versao: 0, visibilidade: 'nucleos', nucleos: [familia()], envio: 'MEM-25 escolha na da Giovanna' })).status).toBe(403);
      expect(impressao()).toBe(outra);
    });
  });

  const todosOsDados = () => {
    const tabelas = banco.sqlite.prepare("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name").all() as { name: string }[];
    return JSON.stringify(tabelas.map(({ name }) => [
      name, banco.sqlite.prepare(`SELECT * FROM "${name}"`).all().map((r) => JSON.stringify(r)).sort(),
    ]));
  };

  describe('MEM-10: quem perde a corrida pelo mesmo relato conserva a primeira gravação', () => {
    it.each([
      ['relatos', 'memorias'],
      ['memorias', 'relatos'],
      ['lixeira', 'memorias'],
      ['memorias', 'lixeira'],
      ['relatos', 'relatos'],
      ['lixeira', 'memorias', 'formulário'],
    ] as const)('recusa %s depois de %s gravar', async (perde, ganha, modo?) => {
      const relatos = await import('../src/pages/api/relatos');
      const { noPedido } = await import('../src/lib/servidor/ambiente');
      const { RECADO_MEMORIA_MUDOU } = await import('../src/lib/servidor/repositorio');
      const id = `mem10-${perde}-${ganha}${modo ? '-formulario' : ''}`;
      const rewrite = vi.fn(async (_request: Request) => new Response('Página do formulário', { headers: { 'Content-Type': 'text/html' } }));
      banco.sqlite.prepare("INSERT INTO memorias (id, titulo, ano, tipo, criada_por, situacao) VALUES (?, 'Corrida pelo relato', 2001, ?, 'elizete', 'rascunho')").run(id, tipo);
      const r = Number(banco.sqlite.prepare("INSERT INTO relatos (memoria_id, por, registrado_por, texto, situacao) VALUES (?, 'elizete', 'elizete', 'Um.', 'rascunho')").run(id).lastInsertRowid);
      const base = Number(banco.sqlite.prepare("INSERT INTO relato_mensagens (relato_id, ordem, tipo, texto) VALUES (?, 0, 'texto', 'Um.')").run(r).lastInsertRowid);
      const v = Number(banco.sqlite.prepare("INSERT INTO versoes (tipo, item_id, dados, autor) VALUES ('relato', ?, ?, 'elizete')").run(String(r), JSON.stringify({ texto: 'Da restauração.' })).lastInsertRowid);
      const audioId = Number(banco.sqlite.prepare("INSERT INTO audios (chave, tipo, tamanho, enviado_por) VALUES ('teste/mem10.m4a', 'audio/mp4', 10, 'elizete')").run().lastInsertRowid);
      const fotoId = Number(banco.sqlite.prepare("INSERT INTO fotos (chave, enviada_por) VALUES ('teste/mem10.jpg', 'elizete')").run().lastInsertRowid);
      const rotas = { relatos, memorias, lixeira };
      const postar = (rota: keyof typeof rotas, primeira: boolean) => {
        const palavra = primeira ? 'Dois.' : 'Três.';
        const mensagens: { id?: number; tipo: string; texto?: string; audioId?: number; fotoId?: number }[] = [
          { id: base, tipo: 'texto', texto: 'Um.' }, { tipo: 'texto', texto: palavra },
        ];
        if (rota === 'relatos' && primeira && perde === 'relatos') mensagens.push({ tipo: 'audio', audioId }, { tipo: 'foto', fotoId });
        const parametros = { por: 'elizete', texto: `Um.\n\n${palavra}`, mensagens };
        const corpo = rota === 'lixeira' ? new URLSearchParams({ acao: 'restaurar-relato', memoria: id, por: 'elizete', versao: String(v) })
          : JSON.stringify(rota === 'memorias' ? { id, titulo: 'Corrida pelo relato', ano: 2001, tipo, situacao: 'rascunho', versao: 0, relato: parametros }
            : { memoria: id, situacao: 'rascunho', ...parametros });
        const request = new Request(`http://localhost/api/${rota}`, {
          method: 'POST', body: corpo, headers: {
            Origin: 'http://localhost', ...(typeof corpo === 'string' ? { 'Content-Type': 'application/json' } : { Accept: modo ? 'text/html' : 'application/json' }),
          },
        });
        return noPedido(request, () => rotas[rota].POST({ request, locals: { usuario: elizete, tipos }, ...(modo ? { rewrite } : {}) } as never));
      };
      const conferirTexto = (esperado: string) => {
        const textos = banco.sqlite.prepare("SELECT texto FROM relato_mensagens WHERE relato_id = ? AND tipo = 'texto' ORDER BY ordem, id").all(r) as { texto: string }[];
        expect(textos.map((m) => m.texto).join('\n\n')).toBe(esperado);
        expect(linha('SELECT texto FROM relatos WHERE id = ?', r)).toEqual({ texto: esperado });
      };
      const lote = banco.batch.bind(banco);
      let primeiraGravacao: string | undefined;
      let gravandoPrimeiro = false;
      let lotesDoPerdedor = 0;
      banco.batch = async (comandos) => {
        if (!gravandoPrimeiro && comandos.some((c) => /^UPDATE relatos SET texto\b/.test(c.sql))) {
          lotesDoPerdedor++;
          if (primeiraGravacao === undefined) {
            gravandoPrimeiro = true;
            try {
              expect((await postar(ganha, true)).status).toBe(ganha === 'lixeira' ? 303 : 200);
              conferirTexto(ganha === 'lixeira' ? 'Da restauração.' : 'Um.\n\nDois.');
              expect(linha('SELECT versao FROM memorias WHERE id = ?', id)).toEqual({ versao: 1 });
              primeiraGravacao = todosOsDados();
            } finally {
              gravandoPrimeiro = false;
            }
          }
        }
        return lote(comandos);
      };
      try {
        const resposta = await postar(perde, false);
        expect(resposta.status).toBe(409);
        if (modo) {
          expect(await resposta.text()).toBe('Página do formulário');
          expect(rewrite).toHaveBeenCalledTimes(1);
          const destino = new URL(rewrite.mock.calls[0]![0].url);
          expect(destino.pathname).toBe('/nova');
          expect(destino.searchParams.get('id')).toBe(id);
          expect(destino.searchParams.get('erro')).toBe(RECADO_MEMORIA_MUDOU);
        } else {
          expect(await resposta.json()).toEqual({ erro: RECADO_MEMORIA_MUDOU });
        }
        expect(lotesDoPerdedor).toBe(1);
        expect(todosOsDados()).toBe(primeiraGravacao);
        if (perde === 'relatos' && ganha === 'relatos') {
          expect(linha('SELECT relato_id, removido_em FROM audios WHERE id = ?', audioId)).toEqual({ relato_id: r, removido_em: null });
          expect(linha('SELECT relato_id, removida_em FROM fotos WHERE id = ?', fotoId)).toEqual({ relato_id: r, removida_em: null });
        }
      } finally {
        banco.batch = lote;
      }
    });
  });

  describe('MEM-11: a conversa muda fora da janela do relato', () => {
    it.each(['legenda pela ficha', 'restauração pela lixeira'] as const)('recusa a gravação do relato depois de %s', async (caso) => {
      const relatos = await import('../src/pages/api/relatos');
      const { noPedido } = await import('../src/lib/servidor/ambiente');
      const { RECADO_MEMORIA_MUDOU } = await import('../src/lib/servidor/repositorio');
      const legenda = caso === 'legenda pela ficha';
      const id = legenda ? 'mem11-legenda' : 'mem11-restaurar';
      banco.sqlite.prepare("INSERT INTO memorias (id, titulo, ano, tipo, criada_por, situacao) VALUES (?, 'Foto do relato', 2001, ?, 'gui', 'publicada')").run(id, tipo);
      const r = Number(banco.sqlite.prepare("INSERT INTO relatos (memoria_id, por, registrado_por, texto, situacao) VALUES (?, 'elizete', 'elizete', 'Base.', 'publicada')").run(id).lastInsertRowid);
      const m = Number(banco.sqlite.prepare("INSERT INTO relato_mensagens (relato_id, ordem, tipo, texto) VALUES (?, 0, 'texto', 'Base.')").run(r).lastInsertRowid);
      const f = Number(banco.sqlite.prepare("INSERT INTO fotos (memoria_id, relato_id, chave, legenda, enviada_por, removida_em) VALUES (?, ?, 'teste/mem11.jpg', 'A', 'elizete', ?)").run(id, r, legenda ? null : '2026-11-27 10:00:00').lastInsertRowid);
      const midias: Record<string, unknown>[] = [];
      if (legenda) {
        const foto = Number(banco.sqlite.prepare("INSERT INTO relato_mensagens (relato_id, ordem, tipo, foto_id) VALUES (?, 1, 'foto', ?)").run(r, f).lastInsertRowid);
        midias.push({ id: foto, tipo: 'foto', fotoId: f, legenda: 'A' });
      }
      const request = new Request('http://localhost/api/relatos', {
        method: 'POST', headers: { Origin: 'http://localhost', 'Content-Type': 'application/json' },
        body: JSON.stringify({ memoria: id, por: 'elizete', mensagens: [{ id: m, tipo: 'texto', texto: 'Base editada.' }, ...midias] }),
      });
      const lote = banco.batch.bind(banco);
      let depoisDaPrimeira: string | undefined;
      let tentativas = 0;
      banco.batch = async (comandos) => {
        if (comandos.some((c) => /^UPDATE relatos SET texto\b/.test(c.sql))) {
          tentativas++;
          if (tentativas === 1) {
            if (legenda) {
              const ficha = await salvar(usuarioDe('gui'), { id, titulo: 'Foto do relato', ano: 2001, tipo, fotosMostradas: [f], fotos: [{ id: f, legenda: 'B', principal: true }] });
              expect(ficha.status).toBe(200);
            } else {
              const restauracao = await formulario(lixeira, '/api/lixeira', elizete, { acao: 'restaurar-foto', memoria: id, foto: String(f) });
              expect(restauracao).toEqual({ status: 303, erro: null });
            }
            depoisDaPrimeira = todosOsDados();
          }
        }
        return lote(comandos);
      };
      try {
        const resposta = await noPedido(request, () => relatos.POST({ request, locals: { usuario: elizete, tipos } } as never));
        expect(resposta.status).toBe(409);
        expect(await resposta.json()).toEqual({ erro: RECADO_MEMORIA_MUDOU });
        expect(tentativas).toBe(1);
        expect(todosOsDados()).toBe(depoisDaPrimeira);
        // A foto do relato confere a versão (+1), e toda gravação da ficha ou de uma foto também a sobe (+1), para a
        // aba de "Editar memória" aberta antes (revisão MEM-44, ponto 4)
        expect(linha('SELECT versao FROM memorias WHERE id = ?', id)).toEqual({ versao: 2 });
        expect(linha('SELECT legenda, removida_em FROM fotos WHERE id = ?', f)).toEqual({ legenda: legenda ? 'B' : 'A', removida_em: null });
      } finally {
        banco.batch = lote;
      }
    });
  });

  it('/api/relatos: o público que a tela não oferece é recusado sem mudar nada (D5 da sessão Z)', async () => {
    const antes = impressao();
    const r = await relatar(elizete, { memoria: 'recusas', por: 'aguilar', mensagens: [{ tipo: 'texto', texto: 'Forjado.' }], situacao: 'publicada', publico: 'nucleos:bracarense', envio: 'publico-forjado' });
    expect(r).toEqual({ status: 400, corpo: { erro: 'Envio inválido.' } });
    expect(impressao()).toBe(antes);
  });

  it('/api/relatos: a família da etiqueta de uma memória aberta a todos é recusada sem mudar nada (Gui, 7/12)', async () => {
    // A etiqueta nunca faz papel de acesso: a Bracarense marcada numa memória aberta não restringe o relato
    banco.sqlite.prepare(`INSERT INTO memorias (id, titulo, ano, tipo, visibilidade, situacao, criada_por) VALUES ('recusas-etiqueta', 'Etiqueta recusada', 1992, ?, 'todos', 'publicada', 'gui')`).run(tipo);
    banco.sqlite.prepare(`INSERT INTO memoria_nucleos (memoria_id, nucleo_id) VALUES ('recusas-etiqueta', 'bracarense')`).run();
    expect(elizete.nucleos).not.toContain('bracarense');
    const antes = impressao();
    const r = await relatar(elizete, { memoria: 'recusas-etiqueta', por: 'elizete', mensagens: [{ tipo: 'texto', texto: 'Forjado.' }], situacao: 'publicada', publico: 'nucleos:bracarense', envio: 'etiqueta-forjada' });
    expect(r).toEqual({ status: 400, corpo: { erro: 'Envio inválido.' } });
    expect(impressao()).toBe(antes);
  });

  it('/api/memorias: o relato numa memória publicada, que a tela não oferece, é recusado sem mudar nada (D6 da sessão Z)', async () => {
    const antes = impressao();
    // O Gui criou a memória e pode corrigi-la: a recusa é pelo relato, que a tela não oferece na memória publicada
    const r = await salvar(gui, { id: 'recusas', titulo: 'Pedidos recusados', ano: 1991, tipo, pessoas: [], relato: { por: 'gui', texto: 'Pela ficha.' } });
    expect(r.status).toBe(400);
    expect(r.corpo.erro).toBe('Envio inválido.');
    expect(impressao()).toBe(antes);
  });

  it('o mesmo pedido, sem o que era recusado, grava tudo, e a mesma pessoa nova repetida vira uma só', async () => {
    const r = await salvar(elizete, { titulo: 'Aceita', ano: 2020, tipo, pessoas: ['nova:0', 'nova:1'], novasPessoas: [{ nome: 'Pessoa Aceita' }, { nome: 'Pessoa Aceita' }], temas: 'Tema Aceito', relato: { por: 'elizete', texto: 'O meu relato.' } });
    expect(r.status).toBe(201);
    expect(pessoasChamadas('Pessoa Aceita')).toBe(1);
    expect(temasChamados('Tema Aceito')).toBe(1);
    const id = r.corpo.id as string;
    expect(conta('SELECT COUNT(*) AS n FROM memoria_integrantes WHERE memoria_id = ?', id)).toBe(1);
    expect(conta('SELECT COUNT(*) AS n FROM relatos WHERE memoria_id = ? AND por = ?', id, 'elizete')).toBe(1);
  });

  // Uma memória do Gui com um relato da Elizete que espera o sim dela (ampliar quem vê), e o rascunho que o
  // Gui escreveu pelo Aguilar depois de a Elizete publicar o relato dele
  const gui = usuarioDe('gui');
  const giovanna = usuarioDe('giovanna');
  banco.sqlite.prepare(`INSERT INTO memorias (id, titulo, ano, tipo, visibilidade, situacao, criada_por) VALUES ('recusas', 'Pedidos recusados', 1991, ?, 'todos', 'publicada', 'gui')`).run(tipo);
  banco.sqlite.prepare(`INSERT INTO relatos (memoria_id, por, registrado_por, texto, situacao, so_para_nucleos) VALUES ('recusas', 'elizete', 'elizete', 'Da Elizete, esperando.', 'publicada', '["bayara-nascimento"]')`).run();
  const daElizete = linha<{ id: number }>(`SELECT id FROM relatos WHERE memoria_id = 'recusas' AND por = 'elizete'`).id;
  banco.sqlite.prepare(`INSERT INTO avisos (para, tipo, memoria_id, relato_id, de) VALUES ('elizete', 'liberar-relato', 'recusas', ?, 'gui')`).run(daElizete);
  const pedido = linha<{ id: number }>(`SELECT id FROM avisos WHERE relato_id = ? AND tipo = 'liberar-relato'`, daElizete).id;
  banco.sqlite.prepare(`INSERT INTO relatos (memoria_id, por, registrado_por, texto, situacao) VALUES ('recusas', 'aguilar', 'elizete', 'O Aguilar, pela Elizete.', 'publicada')`).run();
  banco.sqlite.prepare(`INSERT INTO relatos (memoria_id, por, registrado_por, texto, situacao) VALUES ('recusas', 'aguilar', 'gui', 'O Aguilar, pelo Gui.', 'rascunho')`).run();
  const doGui = linha<{ id: number }>(`SELECT id FROM relatos WHERE memoria_id = 'recusas' AND registrado_por = 'gui'`).id;

  it('/api/memorias: quem é citada e tenta mudar quem vê é recusada sem mudar nada, nem os relatos que esperam', async () => {
    banco.sqlite.prepare(`INSERT INTO memoria_integrantes (memoria_id, integrante_id) VALUES ('recusas', 'elizete')`).run();
    const antes = impressao();
    const ficha = { id: 'recusas', titulo: 'Pedidos recusados', ano: 1991, tipo, pessoas: ['elizete'] };
    expect((await salvar(elizete, { ...ficha, visibilidade: 'nucleos', nucleos: ['bayara-nascimento'] })).status).toBe(403);
    expect(impressao()).toBe(antes);
  });

  it('/api/memorias: com o ex discreto marcado, que o formulário não mostra, o pedido recusado não mexe em nada (QA do Codex, A2, 9/12)', async () => {
    const sql = (texto: string, ...v: (string | number)[]) => banco.sqlite.prepare(texto).run(...v);
    sql(`INSERT INTO integrantes (id, nome, criado_por) VALUES ('t-pr-ex', 'Ex Recusado', 'elizete')`);
    const casal = Number(sql(`INSERT INTO casais (a_id, b_id, visibilidade, criado_por) VALUES ('elizete', 't-pr-ex', 'todos', 'elizete')`).lastInsertRowid);
    sql(`INSERT INTO casal_fases (casal_id, tipo, ordem) VALUES (?, 'namoro', 0), (?, 'separacao', 1)`, casal, casal);
    sql(`INSERT INTO ex_para_mim (dono_id, pessoa_id, modo) VALUES ('elizete', 't-pr-ex', 'discreto')`);
    sql(`INSERT OR IGNORE INTO memoria_integrantes (memoria_id, integrante_id) VALUES ('recusas', 'elizete'), ('recusas', 't-pr-ex')`);
    const antes = impressao();
    const ficha = { id: 'recusas', titulo: 'Pedidos recusados', ano: 1991, tipo, pessoas: ['elizete'] };
    expect((await salvar(elizete, { ...ficha, visibilidade: 'nucleos', nucleos: ['bayara-nascimento'] })).status).toBe(403);
    expect((await salvar(elizete, { ...ficha, pessoas: ['elizete', 'nao-existe'] })).status).toBe(400);
    // A escolha do ex mudou com a ficha aberta (revisão do PR 292, ponto 3): o sinal de antes é recusado
    expect((await salvar(elizete, { ...ficha, exesNaAbertura: 'nenhum' })).status).toBe(409);
    expect(impressao()).toBe(antes);
  });

  it('/api/memorias (MEM-41): restringir a uma família de que quem criou não é membro é recusado sem mudar nada, também na escolha do rascunho e sem a lista', async () => {
    // Uma memória aberta a todos com a etiqueta das três famílias (a Elizete é só da Bayara Nascimento)
    const aberta = await salvar(elizete, { titulo: 'MEM-41 recusada', ano: 2020, tipo, situacao: 'publicada', pessoas: ['elizete', 'lucas-magno'], envio: 'MEM-41 recusada' });
    const id = aberta.corpo.id as string;
    const rascunho = await salvar(elizete, { titulo: 'MEM-41 recusada no rascunho', ano: 2020, tipo, situacao: 'rascunho', pessoas: ['lucas-magno'], envio: 'MEM-41 recusada no rascunho' });
    const idRascunho = rascunho.corpo.id as string;
    const antes = impressao();
    const ficha = { id, titulo: 'MEM-41 recusada', ano: 2020, tipo, situacao: 'publicada', pessoas: ['elizete', 'lucas-magno'] };
    expect((await salvar(elizete, { ...ficha, visibilidade: 'nucleos', nucleos: ['bayara-nascimento', 'bracarense'], envio: 'MEM-41 forjado' })).status).toBe(400);
    expect((await salvar(elizete, { ...ficha, visibilidade: 'nucleos', envio: 'MEM-41 sem a lista' })).status).toBe(400);
    expect((await salvar(elizete, { ...ficha, visibilidade: 'todos', nucleos: ['nao-existe'], envio: 'MEM-41 inexistente' })).status).toBe(400);
    expect((await salvar(elizete, { escolha: 'publico', id: idRascunho, versao: versaoDe(idRascunho), visibilidade: 'nucleos', nucleos: ['bayara-bracarense'], envio: 'MEM-41 escolha forjada' })).status).toBe(400);
    // Revisão MEM-42, ponto 8: a escolha do rascunho sem o campo da lista não usa a etiqueta como acesso
    expect((await salvar(elizete, { escolha: 'publico', id: idRascunho, versao: versaoDe(idRascunho), visibilidade: 'nucleos', envio: 'MEM-42 escolha sem a lista' })).status).toBe(400);
    expect((await salvar(elizete, { escolha: 'publico', id: idRascunho, versao: versaoDe(idRascunho), visibilidade: 'todos', envio: 'MEM-42 escolha aberta sem a lista' })).status).toBe(400);
    expect(impressao()).toBe(antes);
  });

  it('/api/avisos: liberar o relato de outra pessoa é recusado sem mudar nada', async () => {
    const antes = impressao();
    expect((await formulario(avisos, '/api/avisos', gui, { relato: String(daElizete), resposta: 'liberar' })).status).toBe(404);
    expect((await formulario(avisos, '/api/avisos', gui, { aviso: String(pedido), resposta: 'liberar' })).status).toBe(404);
    expect((await formulario(avisos, '/api/avisos', elizete, { relato: String(daElizete), resposta: 'talvez' })).status).toBe(400);
    expect(impressao()).toBe(antes);
  });

  it('/api/lixeira: descartar ou restaurar o rascunho de outra pessoa é recusado sem mudar nada', async () => {
    const antes = impressao();
    expect((await formulario(lixeira, '/api/lixeira', giovanna, { acao: 'descartar-relato', memoria: 'recusas', por: 'aguilar' })).erro).toBe('Rascunho não encontrado.');
    expect((await formulario(lixeira, '/api/lixeira', elizete, { acao: 'descartar-relato', memoria: 'recusas', por: 'aguilar' })).erro).toBe('Rascunho não encontrado.');
    expect((await formulario(lixeira, '/api/lixeira', gui, { acao: 'restaurar-rascunho-de-relato', memoria: 'recusas', relato: String(doGui) })).erro).toBe('Rascunho não encontrado na lixeira.');
    expect(impressao()).toBe(antes);
    // Descartado pelo Gui, só ele restaura
    await formulario(lixeira, '/api/lixeira', gui, { acao: 'descartar-relato', memoria: 'recusas', por: 'aguilar' });
    const descartado = impressao();
    expect(descartado).not.toBe(antes);
    expect((await formulario(lixeira, '/api/lixeira', elizete, { acao: 'restaurar-rascunho-de-relato', memoria: 'recusas', relato: String(doGui) })).erro).toBe('Rascunho não encontrado na lixeira.');
    expect(impressao()).toBe(descartado);
  });

  it('/api/reacoes e /api/sugestoes: entrar sem ter dito "eu estava lá" e aceitar a sugestão de outra pessoa são recusados sem mudar nada', async () => {
    const lucio = usuarioDe('lucio');
    await formulario(sugestoes, '/api/sugestoes', giovanna, { memoria: 'recusas', acao: 'sugerir-dados', lugar: 'Caeté' });
    const sugestao = linha<{ id: number }>(`SELECT id FROM sugestoes WHERE memoria_id = 'recusas'`).id;
    const antes = impressao();
    expect((await formulario(reacoes, '/api/reacoes', lucio, { memoria: 'recusas', acao: 'entrar' })).erro).toBe('Não foi possível entrar em Quem estava.');
    expect((await formulario(sugestoes, '/api/sugestoes', lucio, { memoria: 'recusas', acao: 'aceitar', sugestao: String(sugestao) })).erro).not.toBeNull();
    expect(impressao()).toBe(antes);
  });

  it('/api/reacoes (MEM-62): com o estado que o script quer, o toque repetido não desfaz o primeiro; a reação recusada não muda nada', async () => {
    const lucio = usuarioDe('lucio');
    const reacao = (quero: string, extra: Record<string, string> = {}) => formulario(reacoes, '/api/reacoes', lucio, { memoria: 'recusas', acao: 'reagir', alvo: 'memoria', simbolo: 'coracao', quero, ...extra });
    const marcadas = () => conta(`SELECT COUNT(*) AS n FROM reacoes WHERE memoria_id = 'recusas' AND pessoa = 'lucio' AND simbolo = 'coracao'`);
    // A recusa (o símbolo que não existe), com o estado querido, não muda nada
    const antesDaRecusa = impressao();
    expect((await reacao('marcar', { simbolo: 'nada' })).erro).toBe('Reação desconhecida.');
    expect(impressao()).toBe(antesDaRecusa);
    await reacao('marcar');
    expect(marcadas()).toBe(1);
    // O mesmo toque de novo (a resposta perdida, a volta da rede): nada muda
    const marcado = impressao();
    await reacao('marcar');
    expect(impressao()).toBe(marcado);
    await reacao('desmarcar');
    expect(marcadas()).toBe(0);
    const desmarcado = impressao();
    await reacao('desmarcar');
    expect(impressao()).toBe(desmarcado);
  });

  it('/api/relatos (MEM-36): o rascunho pedido numa memória publicada, a lista vazia de quem ainda não contou e o registro por quem já foi registrado por outra pessoa são recusados sem mudar nada', async () => {
    const antes = impressao();
    // Relato nenhum nasce rascunho numa memória publicada
    expect((await relatar(elizete, { memoria: 'recusas', por: 'elizete', situacao: 'rascunho', mensagens: [{ tipo: 'texto', texto: 'Rascunho novo.' }] })).status).toBe(400);
    // A lista vazia só vale para apagar a última mensagem de um relato publicado
    expect((await relatar(elizete, { memoria: 'recusas', por: 'vo-vivica', mensagens: [] })).status).toBe(400);
    // Uma pessoa registra por cada pessoa em cada memória: o Aguilar já foi registrado por outra pessoa em "recusas"
    const registradoPor = linha<{ registrado_por: string } | undefined>(`SELECT registrado_por FROM relatos WHERE memoria_id = 'recusas' AND por = 'aguilar' AND situacao = 'publicada'`);
    if (registradoPor && registradoPor.registrado_por !== 'elizete') {
      expect((await relatar(elizete, { memoria: 'recusas', por: 'aguilar', mensagens: [{ tipo: 'texto', texto: 'Por cima.' }] })).status).toBe(403);
    }
    expect(impressao()).toBe(antes);
  });

  it('/api/reacoes: a reação em mensagem (MEM-36) é recusada para quem não vê a mensagem, para a apagada e para a de outra memória, sem mudar nada', async () => {
    // Uma memória só da Bayara Nascimento, com uma mensagem da Elizete: o Lúcio (Bracarense) não vê
    const base = { titulo: 'Reação em mensagem', ano: 2015, tipo, pessoas: ['elizete'], visibilidade: 'nucleos', nucleos: ['bayara-nascimento'] };
    const criada = await salvar(elizete, base);
    const memoria = String(criada.corpo.id);
    const enviada = await relatar(elizete, { memoria, por: 'elizete', mensagens: [{ tipo: 'texto', texto: 'Só a família vê.' }, { tipo: 'texto', texto: 'Esta vai ser apagada.' }] });
    expect(enviada.status).toBe(201);
    const [mensagem, outra] = enviada.corpo.mensagens as { id: number }[];
    expect((await relatar(elizete, { memoria, por: 'elizete', mensagens: [{ id: mensagem.id, tipo: 'texto', texto: 'Só a família vê.' }], marca: enviada.corpo.marca })).status).toBe(200);
    const pedir = { memoria, acao: 'reagir', alvo: 'mensagem', alvoId: String(mensagem.id), simbolo: 'coracao' };
    const antes = impressao();
    // Quem não vê a memória recebe o mesmo que para uma memória que não existe
    expect((await formulario(reacoes, '/api/reacoes', usuarioDe('lucio'), pedir)).erro).toBe('Memória não encontrada.');
    // A mensagem de outra memória, a apagada, um número que não existe e um símbolo de fora
    expect((await formulario(reacoes, '/api/reacoes', elizete, { ...pedir, memoria: 'recusas' })).erro).toBe('Mensagem não encontrada.');
    expect((await formulario(reacoes, '/api/reacoes', elizete, { ...pedir, alvoId: String(outra.id) })).erro).toBe('Mensagem não encontrada.');
    expect((await formulario(reacoes, '/api/reacoes', elizete, { ...pedir, alvoId: '999999' })).erro).toBe('Mensagem não encontrada.');
    expect((await formulario(reacoes, '/api/reacoes', elizete, { ...pedir, alvoId: '-1' })).erro).toBe('Mensagem não encontrada.');
    expect((await formulario(reacoes, '/api/reacoes', elizete, { ...pedir, simbolo: 'palmas' })).erro).toBe('Reação desconhecida.');
    // A reação no relato inteiro deixou de existir (migração 119)
    expect((await formulario(reacoes, '/api/reacoes', elizete, { ...pedir, alvo: 'relato' })).erro).toBe('Reação desconhecida.');
    expect(impressao()).toBe(antes);
    // Quem vê reage; marcar outro símbolo troca, e a mesma tira: uma por pessoa em cada mensagem
    expect((await formulario(reacoes, '/api/reacoes', elizete, pedir)).erro).toBeNull();
    expect((await formulario(reacoes, '/api/reacoes', elizete, { ...pedir, simbolo: 'saudade' })).erro).toBeNull();
    expect(banco.sqlite.prepare(`SELECT simbolo FROM reacoes WHERE memoria_id = ? AND alvo = 'mensagem' AND alvo_id = ?`).all(memoria, mensagem.id)).toEqual([{ simbolo: 'saudade' }]);
    expect((await formulario(reacoes, '/api/reacoes', elizete, { ...pedir, simbolo: 'saudade' })).erro).toBeNull();
    expect(conta(`SELECT COUNT(*) AS n FROM reacoes WHERE memoria_id = ? AND alvo = 'mensagem'`, memoria)).toBe(0);
  });

  it('/api/lixeira: "Descartar" o rascunho de relato de antes é só de quem o registrou, sem mudar nada para os outros', async () => {
    const plantado = banco.sqlite.prepare(`INSERT INTO relatos (memoria_id, por, registrado_por, texto, situacao) VALUES ('recusas', 'vo-vivica', 'elizete', 'De antes.', 'rascunho')`).run() as { lastInsertRowid: number | bigint };
    const id = Number(plantado.lastInsertRowid);
    const antes = impressao();
    // O Gui (administrador) não descarta o rascunho da Elizete: para ele, o rascunho não existe
    expect((await formulario(lixeira, '/api/lixeira', usuarioDe('gui'), { acao: 'descartar-relato', memoria: 'recusas', por: 'vo-vivica', volta: '/memorias/recusas#conversa' })).erro).toBe('Rascunho não encontrado.');
    // Quem não vê a memória recebe o mesmo
    expect((await formulario(lixeira, '/api/lixeira', usuarioDe('lucio'), { acao: 'descartar-relato', memoria: 'recusas', por: 'vo-vivica' })).erro).toBeTruthy();
    expect(impressao()).toBe(antes);
    // A Elizete descarta: vai para a lixeira dela, e nada é apagado
    expect((await formulario(lixeira, '/api/lixeira', elizete, { acao: 'descartar-relato', memoria: 'recusas', por: 'vo-vivica', volta: '/memorias/recusas#conversa' })).erro).toBeNull();
    expect(linha<{ situacao: string; d: number }>('SELECT situacao, descartado_em IS NOT NULL AS d FROM relatos WHERE id = ?', id)).toEqual({ situacao: 'rascunho', d: 1 });
  });

  it('/api/avisos (revisão MEM-63, achado 5): o “Liberar” atrasado a um aviso já respondido com “Manter” não muda nada; a liberação pelo próprio relato continua valendo', async () => {
    banco.sqlite.prepare(`INSERT INTO memorias (id, titulo, ano, tipo, visibilidade, situacao, criada_por) VALUES ('mem63-aviso', 'Aviso atrasado', 1992, ?, 'todos', 'publicada', 'gui')`).run(tipo);
    banco.sqlite.prepare(`INSERT INTO relatos (memoria_id, por, registrado_por, texto, situacao, so_para_nucleos) VALUES ('mem63-aviso', 'elizete', 'elizete', 'Da Elizete, só para a família.', 'publicada', '["bayara-nascimento"]')`).run();
    const relato = linha<{ id: number }>(`SELECT id FROM relatos WHERE memoria_id = 'mem63-aviso'`).id;
    banco.sqlite.prepare(`INSERT INTO avisos (para, tipo, memoria_id, relato_id, de) VALUES ('elizete', 'liberar-relato', 'mem63-aviso', ?, 'gui')`).run(relato);
    const aviso = linha<{ id: number }>(`SELECT id FROM avisos WHERE relato_id = ?`, relato).id;
    // “Manter” vale
    expect((await formulario(avisos, '/api/avisos', elizete, { aviso: String(aviso), resposta: 'manter', publico: 'todos' })).erro).toBeNull();
    expect(linha<{ resposta: string }>('SELECT resposta FROM avisos WHERE id = ?', aviso).resposta).toBe('manter');
    // O “Liberar” atrasado, da página de antes, não libera o relato nem reescreve o histórico
    const antes = impressao();
    await formulario(avisos, '/api/avisos', elizete, { aviso: String(aviso), resposta: 'liberar', publico: 'todos' });
    expect(impressao()).toBe(antes);
    expect(linha<{ s: string | null }>('SELECT so_para_nucleos AS s FROM relatos WHERE id = ?', relato).s).toBe('["bayara-nascimento"]');
    // Duas respostas ao mesmo tempo: a que chega ao lote com o aviso já resolvido também não libera nem reescreve
    const repo = await import('../src/lib/servidor/repositorio');
    const lido = (await repo.obterRelatoPorId(relato))!;
    const memoria = (await repo.obterMemoria(elizete, 'mem63-aviso'))!;
    expect(await repo.responderPedidoDoRelato(lido, 'liberar', memoria, aviso)).toBe(false);
    expect(linha<{ s: string | null; r: string }>('SELECT so_para_nucleos AS s, (SELECT resposta FROM avisos WHERE id = ?) AS r FROM relatos WHERE id = ?', aviso, relato)).toEqual({ s: '["bayara-nascimento"]', r: 'manter' });
    // A liberação escolhida depois, no próprio relato, continua valendo
    expect((await formulario(avisos, '/api/avisos', elizete, { relato: String(relato), resposta: 'liberar', publico: 'todos' })).erro).toBeNull();
    expect(linha<{ s: string | null }>('SELECT so_para_nucleos AS s FROM relatos WHERE id = ?', relato).s).toBeNull();
  });

  it('/api/avisos: responder com o público de antes de a memória mudar é recusado sem mudar nada', async () => {
    // O pedido da Elizete na memória "recusas" foi lido com a memória só da Bayara Nascimento; hoje ela está aberta a todos
    const antes = impressao();
    const r = await formulario(avisos, '/api/avisos', elizete, { aviso: String(pedido), resposta: 'liberar', publico: 'nucleos:bayara-nascimento' });
    expect(r.erro).toBe('A memória mudou, e o pedido também. Confira e responda de novo.');
    expect(impressao()).toBe(antes);
  });

  it('/api/avisos: o pedido do rascunho de relato que está na lixeira não aceita resposta, nem pelo aviso nem pelo relato', async () => {
    // Memória da Giovanna, só da Bayara Nascimento: o Gui escreve o relato do Aguilar em rascunho, a Elizete
    // publica o dela, a Giovanna abre para todos (os dois esperam) e o Gui descarta o rascunho
    const base = { titulo: 'Pedido na lixeira', ano: 2016, tipo, pessoas: ['giovanna'], visibilidade: 'nucleos', nucleos: ['bayara-nascimento'] };
    const id = (await salvar(giovanna, base)).corpo.id as string;
    banco.sqlite.prepare(`INSERT INTO relatos (memoria_id, por, registrado_por, texto, situacao) VALUES (?, 'aguilar', 'gui', 'Rascunho do Gui.', 'rascunho')`).run(id);
    banco.sqlite.prepare(`INSERT INTO relatos (memoria_id, por, registrado_por, texto, situacao) VALUES (?, 'aguilar', 'elizete', 'Da Elizete.', 'publicada')`).run(id);
    await salvar(giovanna, { ...base, id, visibilidade: 'todos' });
    const rascunho = linha<{ id: number }>(`SELECT id FROM relatos WHERE memoria_id = ? AND registrado_por = 'gui'`, id).id;
    const doRascunho = linha<{ id: number }>(`SELECT id FROM avisos WHERE relato_id = ? AND tipo = 'liberar-relato'`, rascunho).id;
    await formulario(lixeira, '/api/lixeira', gui, { acao: 'descartar-relato', memoria: id, por: 'aguilar' });
    const antes = impressao();
    const pedidos: Record<string, string>[] = [{ aviso: String(doRascunho) }, { relato: String(rascunho) }];
    for (const campos of pedidos) {
      for (const resposta of ['liberar', 'manter']) {
        expect((await formulario(avisos, '/api/avisos', gui, { ...campos, resposta, publico: 'todos' })).status).toBe(404);
      }
    }
    expect(impressao()).toBe(antes);
  });

  // As cópias menores das fotos (sessão D1b): o envio da foto com as cópias e o ajuste da Administração
  it('/api/relatos: a outra aba, com a marca da conversa de antes, recebe 409 sem mudar nada (revisão MEM-31 da MEM-30)', async () => {
    const { RECADO_MEMORIA_MUDOU } = await import('../src/lib/servidor/repositorio');
    banco.sqlite.prepare(`INSERT INTO memorias (id, titulo, ano, tipo, criada_por, situacao) VALUES ('mem31-abas', 'As duas abas', 2010, ?, 'gui', 'publicada')`).run(tipo);
    const corpo = (envio: string, marca: string, mensagens: Record<string, unknown>[]) => ({ memoria: 'mem31-abas', por: 'elizete', publico: 'todos', situacao: 'publicada', envio, marca, mensagens });
    // As duas abas partem sem relato (a marca vazia); a primeira grava
    const primeira = await relatar(elizete, corpo('mem31-abas-a', '', [{ tipo: 'texto', texto: 'Da primeira aba.' }]));
    expect(primeira.status).toBe(201);
    const ids = (primeira.corpo.mensagens as { id: number }[]).map((m) => m.id);
    // A primeira segue com a marca que recebeu
    const segunda = await relatar(elizete, corpo('mem31-abas-a2', primeira.corpo.marca as string, [{ id: ids[0], tipo: 'texto', texto: 'Da primeira aba.' }, { tipo: 'texto', texto: 'Mais uma.' }]));
    expect(segunda.status).toBe(200);
    const antes = impressao();
    // A aba esquecida, com a marca de quando abriu, perde
    const velha = await relatar(elizete, corpo('mem31-abas-b', primeira.corpo.marca as string, [{ id: ids[0], tipo: 'texto', texto: 'Da primeira aba.' }, { tipo: 'texto', texto: 'Da aba esquecida.' }]));
    expect(velha.status).toBe(409);
    expect(velha.corpo).toEqual({ erro: RECADO_MEMORIA_MUDOU });
    expect(impressao()).toBe(antes);
  });

  it('/api/fotos: o envio recusado não grava a foto nem as cópias (sessão D1b)', async () => {
    const fotos = await import('../src/pages/api/fotos');
    const gravadas: string[] = [];
    const bucket = env.FOTOS as { put: (chave: string) => Promise<unknown> };
    const put = bucket.put;
    bucket.put = async (chave: string) => void gravadas.push(chave);
    try {
      const antes = impressao();
      const corpo = new FormData();
      corpo.set('foto', new Blob([new TextEncoder().encode('não é uma foto')]), 'foto');
      corpo.set('pequena', new Blob([new Uint8Array(40)]), 'pequena.webp');
      corpo.set('media', new Blob([new Uint8Array(40)]), 'media.webp');
      const request = new Request('http://localhost/api/fotos', { method: 'POST', headers: { Origin: 'http://localhost' }, body: corpo });
      const r = await fotos.POST({ request, locals: { usuario: elizete, tipos } } as never);
      expect(r.status).toBe(415);
      expect(impressao()).toBe(antes);
      expect(gravadas).toEqual([]);
    } finally {
      bucket.put = put;
    }
  });

  it('/api/fotos e /api/audios (MEM-62): o mesmo arquivo mandado de novo pela fila responde como o primeiro, sem gravar nada; o recusado com o código do envio não grava nada', async () => {
    const fotos = await import('../src/pages/api/fotos');
    const audios = await import('../src/pages/api/audios');
    const gravadas: string[] = [];
    const bucket = env.FOTOS as { put: (chave: string) => Promise<unknown> };
    const put = bucket.put;
    bucket.put = async (chave: string) => void gravadas.push(chave);
    const mandar = async (rota: typeof fotos | typeof audios, caminho: string, campo: string, bytes: Uint8Array, envio: string, quem = elizete) => {
      const corpo = new FormData();
      corpo.set(campo, new Blob([bytes]), campo);
      corpo.set('envio', envio);
      const request = new Request(`http://localhost${caminho}`, { method: 'POST', headers: { Origin: 'http://localhost' }, body: corpo });
      const r = await rota.POST({ request, locals: { usuario: quem, tipos } } as never);
      return { status: r.status, corpo: (await r.json()) as { id?: number; src?: string } };
    };
    const jpg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4]);
    const ogg = new TextEncoder().encode('OggS e um pouco de som');
    try {
      for (const [rota, caminho, campo, bytes] of [
        [fotos, '/api/fotos', 'foto', jpg],
        [audios, '/api/audios', 'audio', ogg],
      ] as const) {
        const envio = crypto.randomUUID();
        // O recusado (o arquivo que não é foto nem áudio), com o código do envio, não grava nada
        const antesDaRecusa = impressao();
        expect((await mandar(rota, caminho, campo, new TextEncoder().encode('texto'), envio)).status).toBe(415);
        expect(impressao()).toBe(antesDaRecusa);
        expect(gravadas).toEqual([]);
        // O primeiro grava, com a chave que nasce do código
        const primeiro = await mandar(rota, caminho, campo, bytes, envio);
        expect(primeiro.status).toBe(201);
        expect(primeiro.corpo.src).toContain(envio);
        expect(gravadas).toHaveLength(1);
        // A repetição responde como o primeiro, e o banco e o bucket ficam como estavam
        const antes = impressao();
        const repetido = await mandar(rota, caminho, campo, bytes, envio);
        expect(repetido.status).toBe(200);
        expect(repetido.corpo).toMatchObject({ id: primeiro.corpo.id, src: primeiro.corpo.src });
        expect(impressao()).toBe(antes);
        expect(gravadas).toHaveLength(1);
        // O mesmo código vindo de outra pessoa não acha o arquivo de ninguém: grava com uma chave nova
        const outro = await mandar(rota, caminho, campo, bytes, envio, usuarioDe('gui'));
        expect(outro.status).toBe(201);
        expect(outro.corpo.id).not.toBe(primeiro.corpo.id);
        expect(outro.corpo.src).not.toContain(envio);
        gravadas.length = 0;
      }
    } finally {
      bucket.put = put;
    }
  });

  it('/api/fotos e /api/audios (revisão MEM-63, achados 1 e 2): dois envios iguais disparados juntos deixam uma linha só, e o que perde devolve a que ganhou', async () => {
    const fotos = await import('../src/pages/api/fotos');
    const audios = await import('../src/pages/api/audios');
    const bucket = env.FOTOS as { put: (chave: string) => Promise<unknown> };
    const put = bucket.put;
    // O bucket demora um pouco: os dois pedidos leem o banco antes de qualquer um gravar a linha
    bucket.put = async () => new Promise((ok) => setTimeout(ok, 5));
    const mandar = async (rota: typeof fotos | typeof audios, caminho: string, campo: string, bytes: Uint8Array, envio: string) => {
      const corpo = new FormData();
      corpo.set(campo, new Blob([bytes]), campo);
      corpo.set('envio', envio);
      const request = new Request(`http://localhost${caminho}`, { method: 'POST', headers: { Origin: 'http://localhost' }, body: corpo });
      const r = await rota.POST({ request, locals: { usuario: elizete, tipos } } as never);
      return { status: r.status, corpo: (await r.json()) as { id?: number; src?: string } };
    };
    try {
      for (const [rota, caminho, campo, tabela, bytes] of [
        [fotos, '/api/fotos', 'foto', 'fotos', new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 9, 9, 9, 9])],
        [audios, '/api/audios', 'audio', 'audios', new TextEncoder().encode('OggS dois ao mesmo tempo')],
      ] as const) {
        const envio = crypto.randomUUID();
        const [a, b] = await Promise.all([mandar(rota, caminho, campo, bytes, envio), mandar(rota, caminho, campo, bytes, envio)]);
        expect([a.status, b.status].sort()).toEqual([200, 201]);
        expect(a.corpo.id).toBe(b.corpo.id);
        expect(a.corpo.src).toBe(b.corpo.src);
        const linhas = banco.sqlite.prepare(`SELECT COUNT(*) AS n FROM ${tabela} WHERE chave LIKE ?`).get(`%${envio}%`) as { n: number };
        expect(linhas.n).toBe(1);
      }
    } finally {
      bucket.put = put;
    }
  });

  it('/api/copias-das-fotos: quem não administra, a foto que não se vê, a que já tem cópia e a cópia errada são recusados sem mudar nada (sessão D1b)', async () => {
    const copias = await import('../src/pages/api/copias-das-fotos');
    const gui = usuarioDe('gui');
    const leitura = (nome: string) => new Uint8Array(readFileSync(new URL(`../exemplos/fotos/${nome}`, import.meta.url)));
    const gravadas: string[] = [];
    const bucket = env.FOTOS as { put: (chave: string) => Promise<unknown>; get: (chave: string) => Promise<unknown> };
    const [put, get] = [bucket.put, bucket.get];
    bucket.put = async (chave: string) => void gravadas.push(chave);
    // A original guardada é a chico-3 de exemplo, para a proporção conferir
    bucket.get = async () => ({ arrayBuffer: async () => leitura('chico-3.jpg').buffer });
    const chaveDe = (n: number) => `2026/d1b0aaaa-0000-4000-8000-${String(n).padStart(12, '0')}.jpg`;
    banco.sqlite.prepare(`INSERT INTO memorias (id, titulo, ano, tipo, situacao, criada_por) VALUES ('d1b-rascunho-da-elizete', 'Rascunho', 2001, ?, 'rascunho', 'elizete')`).run(tipo);
    banco.sqlite.prepare(`INSERT INTO memorias (id, titulo, ano, tipo, criada_por) VALUES ('d1b-de-todos', 'De todos', 2001, ?, 'gui')`).run(tipo);
    banco.sqlite.prepare(`INSERT INTO fotos (memoria_id, chave, enviada_por) VALUES ('d1b-rascunho-da-elizete', ?, 'elizete')`).run(chaveDe(1));
    banco.sqlite.prepare(`INSERT INTO fotos (memoria_id, chave, enviada_por, copias) VALUES ('d1b-de-todos', ?, 'gui', '{"formato":"webp","pequena":[853,480],"media":[1600,900],"bytes":1}')`).run(chaveDe(2));
    banco.sqlite.prepare(`INSERT INTO fotos (memoria_id, chave, enviada_por) VALUES ('d1b-de-todos', ?, 'gui')`).run(chaveDe(3));
    const enviar = async (quem: Usuario, chave: string, pequena = 'copias/chico-3.pequena.webp', media = 'copias/chico-3.media.webp') => {
      const corpo = new FormData();
      corpo.set('chave', chave);
      corpo.set('pequena', new Blob([leitura(pequena)]), 'pequena.webp');
      corpo.set('media', new Blob([leitura(media)]), 'media.webp');
      const request = new Request('http://localhost/api/copias-das-fotos', { method: 'POST', headers: { Origin: 'http://localhost' }, body: corpo });
      return (await copias.POST({ request, locals: { usuario: quem, tipos } } as never)).status;
    };
    try {
      const antes = impressao();
      expect(elizete.admin).toBe(false);
      expect(await enviar(elizete, chaveDe(3))).toBe(403);
      // O rascunho da Elizete: o Gui não vê, e recebe o mesmo que para uma foto que não existe
      expect(await enviar(gui, chaveDe(1))).toBe(404);
      expect(await enviar(gui, chaveDe(99))).toBe(404);
      expect(await enviar(gui, 'exemplos/chico-3.jpg')).toBe(404);
      // Já tem cópia: nada é trocado
      expect(await enviar(gui, chaveDe(2))).toBe(409);
      // A cópia de outra foto, ou os tamanhos trocados
      expect(await enviar(gui, chaveDe(3), 'copias/karol-2.pequena.webp')).toBe(400);
      expect(await enviar(gui, chaveDe(3), 'copias/chico-3.media.webp', 'copias/chico-3.pequena.webp')).toBe(400);
      expect(impressao()).toBe(antes);
      expect(gravadas).toEqual([]);
      // O pedido certo grava as duas cópias, com nome próprio, e anota no banco
      expect(await enviar(gui, chaveDe(3))).toBe(201);
      expect(gravadas).toEqual([chaveDe(3).replace('.jpg', '.pequena.webp'), chaveDe(3).replace('.jpg', '.media.webp')]);
      expect(banco.sqlite.prepare('SELECT copias FROM fotos WHERE chave = ?').get(chaveDe(3))).toMatchObject({ copias: expect.stringContaining('"formato":"webp"') });
      expect(await enviar(gui, chaveDe(3))).toBe(409);
    } finally {
      bucket.put = put;
      bucket.get = get;
    }
  });
  it('/api/copias-das-fotos e /api/copias-dos-retratos: o que o ajuste não lista e a reserva de outro pedido são recusados sem mudar nada (sessão D1d)', async () => {
    const copias = await import('../src/pages/api/copias-das-fotos');
    const ajuste = await import('../src/pages/api/copias-dos-retratos');
    const gui = usuarioDe('gui');
    const leitura = (nome: string) => new Uint8Array(readFileSync(new URL(`../exemplos/fotos/${nome}`, import.meta.url)));
    const gravadas: string[] = [];
    const bucket = env.FOTOS as { put: (chave: string) => Promise<unknown>; get: (chave: string) => Promise<unknown> };
    const [put, get] = [bucket.put, bucket.get];
    bucket.put = async (chave: string) => void gravadas.push(chave);
    const png = new Uint8Array(40);
    png.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52, 0, 0, 3, 0x20, 0, 0, 3, 0x20]);
    bucket.get = async (chave: string) => ({ arrayBuffer: async () => (chave.startsWith('retratos/') ? png.buffer : leitura('chico-3.jpg').buffer) });
    const chaveDe = (n: number) => `2026/d1d0dddd-0000-4000-8000-${String(n).padStart(12, '0')}.jpg`;
    const retrato = 'd1d0dddd-0000-4000-8000-000000000009.jpg';
    banco.sqlite.prepare(`INSERT INTO memorias (id, titulo, ano, tipo, criada_por) VALUES ('d1d-recusas', 'Recusas', 2001, ?, 'gui')`).run(tipo);
    banco.sqlite.prepare(`INSERT INTO fotos (memoria_id, chave, enviada_por, removida_em, removida_por) VALUES ('d1d-recusas', ?, 'gui', datetime('now'), 'gui')`).run(chaveDe(1));
    banco.sqlite.prepare(`INSERT INTO fotos (chave, enviada_por, enviada_em) VALUES (?, 'elizete', datetime('now', '-40 days'))`).run(chaveDe(2));
    banco.sqlite.prepare(`INSERT INTO fotos (memoria_id, chave, enviada_por) VALUES ('d1d-recusas', ?, 'gui')`).run(chaveDe(3));
    banco.sqlite.prepare(`INSERT INTO integrantes (id, nome, tipo, retrato) VALUES ('d1d-recusas', 'Recusas', 'pessoa', ?)`).run(retrato);
    // Outro pedido está gravando a foto 3 e o retrato agora
    banco.sqlite.prepare(`INSERT INTO reservas_das_copias (alvo, codigo) VALUES (?, 'outro'), (?, 'outro')`).run(`foto:${chaveDe(3)}`, `retrato:${retrato}`);
    const enviar = async (chave: string) => {
      const corpo = new FormData();
      corpo.set('chave', chave);
      corpo.set('pequena', new Blob([leitura('copias/chico-3.pequena.webp')]), 'pequena.webp');
      corpo.set('media', new Blob([leitura('copias/chico-3.media.webp')]), 'media.webp');
      const request = new Request('http://localhost/api/copias-das-fotos', { method: 'POST', headers: { Origin: 'http://localhost' }, body: corpo });
      return (await copias.POST({ request, locals: { usuario: gui, tipos } } as never)).status;
    };
    const enviarRetrato = async (chave: string) => {
      const corpo = new FormData();
      corpo.set('chave', chave);
      const webp = new Uint8Array(40);
      webp.set([...'RIFF'].map((c) => c.charCodeAt(0)), 0);
      webp.set([...'WEBPVP8X'].map((c) => c.charCodeAt(0)), 8);
      webp.set([0x8f, 0x01, 0, 0x8f, 0x01, 0], 24);
      corpo.set('pequeno', new Blob([webp]), 'pequeno.webp');
      const request = new Request('http://localhost/api/copias-dos-retratos', { method: 'POST', headers: { Origin: 'http://localhost' }, body: corpo });
      return (await ajuste.POST({ request, locals: { usuario: gui, tipos } } as never)).status;
    };
    try {
      const antes = impressao();
      // A foto removida e a solta antiga: o Gui as vê, mas o ajuste não as lista
      expect(await enviar(chaveDe(1))).toBe(404);
      expect(await enviar(chaveDe(2))).toBe(404);
      // A reserva de outro pedido: 409, sem gravar nada
      expect(await enviar(chaveDe(3))).toBe(409);
      expect(await enviarRetrato(retrato)).toBe(409);
      expect(impressao()).toBe(antes);
      expect(gravadas).toEqual([]);
    } finally {
      bucket.put = put;
      bucket.get = get;
    }
  });

  it('/api/copias-dos-retratos: quem não administra, o retrato que não existe, o de exemplo, o que já tem cópia e a cópia errada são recusados sem mudar nada (sessão D1c)', async () => {
    const ajuste = await import('../src/pages/api/copias-dos-retratos');
    const gui = usuarioDe('gui');
    const gravadas: string[] = [];
    const bucket = env.FOTOS as { put: (chave: string) => Promise<unknown>; get: (chave: string) => Promise<unknown> };
    const [put, get] = [bucket.put, bucket.get];
    bucket.put = async (chave: string) => void gravadas.push(chave);
    // A original guardada: um quadrado de 800 px (só o cabeçalho PNG, que é o que a conferência lê)
    const png = new Uint8Array(40);
    png.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52, 0, 0, 3, 0x20, 0, 0, 3, 0x20]);
    bucket.get = async () => ({ arrayBuffer: async () => png.buffer });
    const webp = (lado: number) => {
      const b = new Uint8Array(40);
      b.set([...'RIFF'].map((c) => c.charCodeAt(0)), 0);
      b.set([...'WEBPVP8X'].map((c) => c.charCodeAt(0)), 8);
      b.set([(lado - 1) & 0xff, (lado - 1) >> 8, 0, (lado - 1) & 0xff, (lado - 1) >> 8, 0], 24);
      return b;
    };
    const chaveDe = (n: number) => `d1c0aaaa-0000-4000-8000-${String(n).padStart(12, '0')}.jpg`;
    banco.sqlite.prepare(`UPDATE integrantes SET retrato = ? WHERE id = 'elizete'`).run(chaveDe(1));
    banco.sqlite.prepare(`INSERT INTO integrantes (id, nome, tipo, retrato) VALUES ('d1c-com-copia', 'Com Cópia', 'pessoa', ?)`).run(chaveDe(2));
    banco.sqlite.prepare(`INSERT INTO retratos_enviados (chave, tamanho, copia) VALUES (?, 1000, '{"formato":"webp","lado":400,"bytes":1}')`).run(chaveDe(2));
    const enviar = async (quem: Usuario, chave: string, copia = webp(400)) => {
      const corpo = new FormData();
      corpo.set('chave', chave);
      corpo.set('pequeno', new Blob([copia]), 'pequeno.webp');
      const request = new Request('http://localhost/api/copias-dos-retratos', { method: 'POST', headers: { Origin: 'http://localhost' }, body: corpo });
      return (await ajuste.POST({ request, locals: { usuario: quem, tipos } } as never)).status;
    };
    try {
      const antes = impressao();
      expect(elizete.admin).toBe(false);
      expect(await enviar(elizete, chaveDe(1))).toBe(403);
      // O retrato que não é de ninguém recebe o mesmo que um que não existe
      expect(await enviar(gui, chaveDe(99))).toBe(404);
      expect(await enviar(gui, 'exemplos/chico-3.jpg')).toBe(404);
      expect(await enviar(gui, chaveDe(2))).toBe(409);
      // Do tamanho da original, ou que não é imagem
      expect(await enviar(gui, chaveDe(1), webp(800))).toBe(400);
      expect(await enviar(gui, chaveDe(1), new TextEncoder().encode('não é uma imagem, só um texto comprido o bastante'))).toBe(400);
      expect(impressao()).toBe(antes);
      expect(gravadas).toEqual([]);
      expect(await enviar(gui, chaveDe(1))).toBe(201);
      expect(gravadas).toEqual([`retratos/${chaveDe(1).replace('.jpg', '.pequeno.webp')}`]);
    } finally {
      bucket.put = put;
      bucket.get = get;
    }
  });

  it('/api/integrantes com retrato e cópia: a ficha recusada não grava o retrato, a cópia nem nada no banco (sessão D1c)', async () => {
    const integrantes = await import('../src/pages/api/integrantes');
    const gravadas: string[] = [];
    const bucket = env.FOTOS as { put: (chave: string) => Promise<unknown> };
    const put = bucket.put;
    bucket.put = async (chave: string) => void gravadas.push(chave);
    const jpeg = new Uint8Array(40);
    jpeg.set([0xff, 0xd8, 0xff, 0xc0, 0x00, 0x11, 0x08, 0x03, 0x20, 0x03, 0x20]);
    const enviar = async (campos: Record<string, string>, retrato: Uint8Array = jpeg) => {
      const corpo = new FormData();
      for (const [k, v] of Object.entries(campos)) corpo.set(k, v);
      corpo.set('retrato', new File([retrato as BlobPart], 'retrato.jpg', { type: 'image/jpeg' }));
      corpo.set('retratoPequeno', new File([new Uint8Array(40)], 'pequeno.webp', { type: 'image/webp' }));
      const request = new Request('http://localhost/api/integrantes', { method: 'POST', headers: { Origin: 'http://localhost' }, body: corpo });
      const r = await integrantes.POST({ request, locals: { usuario: elizete, tipos } } as never);
      return new URL(r.headers.get('Location') ?? '/', 'http://localhost').searchParams.get('erro');
    };
    try {
      const antes = impressao();
      expect(await enviar({ nome: '' })).toBe('Escreva o nome.');
      expect(await enviar({ nome: 'Retrato Recusado' }, new TextEncoder().encode('não é uma foto, só um texto comprido o bastante'))).toContain('Formato de foto não aceito');
      expect(await enviar({ id: 'ninguem-com-este-id', nome: 'Retrato Recusado' })).toBe('Pessoa não encontrada.');
      expect(impressao()).toBe(antes);
      expect(gravadas).toEqual([]);
    } finally {
      bucket.put = put;
    }
  });

  it('/api/fotos-soltas: quem não administra e a foto que não é solta são recusados sem apagar nada (sessão D1c)', async () => {
    const soltas = await import('../src/pages/api/fotos-soltas');
    const apagadas: string[] = [];
    const bucket = env.FOTOS as { delete: (chave: string | string[]) => Promise<unknown> };
    const apagar = bucket.delete;
    bucket.delete = async (chave: string | string[]) => void apagadas.push(...[chave].flat());
    banco.sqlite.prepare(`INSERT INTO fotos (memoria_id, chave, enviada_por, enviada_em) VALUES (NULL, '2025/d1c0bbbb-0000-4000-8000-000000000001.jpg', 'elizete', datetime('now', '-40 days'))`).run();
    banco.sqlite.prepare(`INSERT INTO fotos (memoria_id, chave, enviada_por, enviada_em) VALUES (NULL, '2026/d1c0bbbb-0000-4000-8000-000000000002.jpg', 'elizete', datetime('now', '-2 days'))`).run();
    const id = (chave: string) => String(linha<{ id: number }>('SELECT id FROM fotos WHERE chave = ?', chave).id);
    try {
      const antes = impressao();
      expect((await formulario(soltas, '/api/fotos-soltas', elizete, { acao: 'apagar', foto: id('2025/d1c0bbbb-0000-4000-8000-000000000001.jpg') })).erro).toContain('Só os administradores');
      expect((await formulario(soltas, '/api/fotos-soltas', usuarioDe('gui'), { acao: 'apagar', foto: id('2026/d1c0bbbb-0000-4000-8000-000000000002.jpg') })).erro).toContain('Foto não encontrada');
      expect((await formulario(soltas, '/api/fotos-soltas', usuarioDe('gui'), { acao: 'outra', foto: id('2025/d1c0bbbb-0000-4000-8000-000000000001.jpg') })).erro).toBe('Ação desconhecida.');
      expect(impressao()).toBe(antes);
      expect(apagadas).toEqual([]);
    } finally {
      bucket.delete = apagar;
    }
  });

  it('/api/espelho: quem não administra, a cópia inteira do acervo, o arquivo grande demais e o que não é a cópia para o espelho são recusados sem mudar nada (sessão D1e)', async () => {
    const espelho = await import('../src/pages/api/espelho');
    const { montarCopia } = await import('../src/lib/servidor/copia');
    const { montarCopiaParaOEspelho } = await import('../src/lib/servidor/copia-para-o-espelho');
    const { RECADO_DA_COPIA_INTEIRA, LIMITE_DA_COPIA_PARA_O_ESPELHO } = await import('../src/lib/copia-para-o-espelho');
    const enviar = async (quem: Usuario, texto: string) => {
      const corpo = new FormData();
      corpo.set('copia', new File([texto], 'copia.json', { type: 'application/json' }));
      const request = new Request('http://localhost/api/espelho', { method: 'POST', headers: { Origin: 'http://localhost' }, body: corpo });
      const r = await espelho.POST({ request, locals: { usuario: quem, tipos } } as never);
      return new URL(r.headers.get('Location') ?? '/', 'http://localhost').searchParams.get('erro');
    };
    const inteira = JSON.stringify(await montarCopia());
    const familia = await montarCopiaParaOEspelho();
    const antes = impressao();
    expect(await enviar(elizete, JSON.stringify(familia))).toContain('Só os administradores');
    expect(await enviar(usuarioDe('gui'), inteira)).toBe(RECADO_DA_COPIA_INTEIRA);
    expect(await enviar(usuarioDe('gui'), ' '.repeat(LIMITE_DA_COPIA_PARA_O_ESPELHO + 1))).toBe(RECADO_DA_COPIA_INTEIRA);
    expect(await enviar(usuarioDe('gui'), '{ não é json')).toContain('Não consegui ler o arquivo');
    expect(await enviar(usuarioDe('gui'), JSON.stringify({ ...familia, tabelas: { ...familia.tabelas, relatos: [] } }))).toContain('não é a cópia para o espelho');
    const falha = vi.spyOn(banco, 'batch').mockRejectedValueOnce(new Error('Detalhe técnico do banco'));
    try {
      expect(await enviar(usuarioDe('gui'), JSON.stringify(familia))).toBe('Não consegui gravar o espelho.');
    } finally {
      falha.mockRestore();
    }
    expect(impressao()).toBe(antes);
  });

  // Item 6 da revisão D1f (decisão do chat, 24/11/2026): o pedido recusado atravessa o middleware de verdade,
  // como chega ao site. O middleware anota o primeiro acesso de quem entrou antes de a rota responder, e essa
  // linha fica mesmo quando a rota recusa: o registro é da pessoa que entrou (docs/regras/conta.md, "Avisos").
  // Fora ela, o banco inteiro sai igual, inclusive a marca da cópia (acessos é tabela de registro, D1f2).
  describe('pelo middleware: as rotas da cópia e do espelho, com o primeiro acesso de quem pede', async () => {
    const { onRequest } = await import('../src/middleware');
    const rotas: Record<string, Record<string, (contexto: never) => Promise<Response> | Response>> = {
      '/api/copia': (await import('../src/pages/api/copia')) as never,
      '/api/copia-para-o-espelho': (await import('../src/pages/api/copia-para-o-espelho')) as never,
      '/api/espelho': (await import('../src/pages/api/espelho')) as never,
    };
    /** Um pedido como o navegador manda, com "Ver como" pelo cookie, passando pelo middleware até a rota */
    const peloMiddleware = async (caminho: string, como: string, corpo?: FormData) => {
      const request = new Request(`http://localhost${caminho}`, { method: corpo ? 'POST' : 'GET', headers: { Origin: 'http://localhost', Cookie: `como=${como}` }, body: corpo });
      const url = new URL(request.url);
      const contexto = { request, url, isPrerendered: false, locals: {} as Record<string, unknown>, rewrite: () => new Response(''), params: {} };
      const rota = rotas[url.pathname]![request.method]!;
      const resposta = await (onRequest as unknown as (c: typeof contexto, p: () => Promise<Response>) => Promise<Response>)(contexto, async () => rota(contexto as never));
      return { status: resposta.status, local: new URL(resposta.headers.get('Location') ?? '/', 'http://localhost').searchParams.get('erro'), texto: await resposta.text() };
    };
    const marca = () => linha<{ valor: number }>('SELECT valor FROM marca_da_copia WHERE id = 1').valor;
    /** O banco inteiro, inclusive a marca, sem a linha de primeiro acesso de quem pede */
    const semOPrimeiroAcesso = (pessoa: string) => {
      const tabelas = (banco.sqlite.prepare(`SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name`).all() as { name: string }[]).map((t) => t.name).filter(foraDoIndiceDaBusca);
      return JSON.stringify(
        tabelas.map((t) => {
          let linhas = banco.sqlite.prepare(`SELECT * FROM "${t}" ORDER BY rowid`).all() as Record<string, unknown>[];
          if (t === 'acessos') linhas = linhas.filter((l) => l.pessoa !== pessoa);
          return [t, linhas];
        }),
      );
    };
    const arquivo = (texto: string) => {
      const corpo = new FormData();
      corpo.set('copia', new File([texto], 'copia.json', { type: 'application/json' }));
      return corpo;
    };
    /** Roda os pedidos de `pessoa` como o primeiro acesso dela, e confere a exceção e o resto do banco */
    const comoPrimeiroAcesso = async (pessoa: string, pedidos: () => Promise<void>) => {
      banco.sqlite.prepare('DELETE FROM acessos WHERE pessoa = ?').run(pessoa);
      const antes = semOPrimeiroAcesso(pessoa);
      const marcaAntes = marca();
      await pedidos();
      expect(linha<{ n: number }>('SELECT COUNT(*) AS n FROM acessos WHERE pessoa = ?', pessoa).n, `o primeiro acesso de ${pessoa}`).toBe(1);
      expect(marca()).toBe(marcaAntes);
      expect(semOPrimeiroAcesso(pessoa)).toBe(antes);
    };

    it('quem não administra: /api/copia no índice e em cada parte, /api/copia-para-o-espelho e /api/espelho são recusados; só fica o primeiro acesso', async () => {
      const { montarCopiaParaOEspelho } = await import('../src/lib/servidor/copia-para-o-espelho');
      const familia = await montarCopiaParaOEspelho();
      await comoPrimeiroAcesso('elizete', async () => {
        const indice = await peloMiddleware('/api/copia', 'elizete');
        expect(indice.status).toBe(403);
        expect(indice.texto).not.toContain('"indice"');
        for (const caminho of ['/api/copia?tabela=integrantes', '/api/copia?tabela=relatos&depois=0', '/api/copia?tabela=nao_existe']) {
          const parte = await peloMiddleware(caminho, 'elizete');
          expect(parte.status, caminho).toBe(403);
          expect(parte.texto).not.toContain('"colunas"');
        }
        const espelho = await peloMiddleware('/api/copia-para-o-espelho', 'elizete');
        expect(espelho.status).toBe(403);
        expect(espelho.texto).not.toContain('"tabelas"');
        expect((await peloMiddleware('/api/espelho', 'elizete', arquivo(JSON.stringify(familia)))).local).toContain('Só os administradores');
      });
    });

    it('o administrador, no espelho: a cópia inteira, o arquivo grande demais, o que não é JSON e o que não é a cópia para o espelho; só fica o primeiro acesso', async () => {
      const { montarCopia } = await import('../src/lib/servidor/copia');
      const { montarCopiaParaOEspelho } = await import('../src/lib/servidor/copia-para-o-espelho');
      const { RECADO_DA_COPIA_INTEIRA, LIMITE_DA_COPIA_PARA_O_ESPELHO } = await import('../src/lib/copia-para-o-espelho');
      const inteira = JSON.stringify(await montarCopia());
      const familia = await montarCopiaParaOEspelho();
      expect(usuarioDe('giovanna').admin).toBe(true);
      await comoPrimeiroAcesso('giovanna', async () => {
        expect((await peloMiddleware('/api/espelho', 'giovanna', arquivo(inteira))).local).toBe(RECADO_DA_COPIA_INTEIRA);
        expect((await peloMiddleware('/api/espelho', 'giovanna', arquivo(' '.repeat(LIMITE_DA_COPIA_PARA_O_ESPELHO + 1)))).local).toBe(RECADO_DA_COPIA_INTEIRA);
        expect((await peloMiddleware('/api/espelho', 'giovanna', arquivo('{ não é json'))).local).toContain('Não consegui ler o arquivo');
        expect((await peloMiddleware('/api/espelho', 'giovanna', arquivo(JSON.stringify({ ...familia, tabelas: { ...familia.tabelas, relatos: [] } })))).local).toContain('não é a cópia para o espelho');
      });
    });
  });
  describe('/api/mover-foto (E9 da QA de UX; Gui, 7/12)', async () => {
    const rota = await import('../src/pages/api/mover-foto');
    const gui = usuarioDe('gui');
    const mover = async (quem: Usuario, campos: Record<string, string>) => {
      const dados = new FormData();
      for (const [k, v] of Object.entries(campos)) dados.set(k, v);
      const resposta = await rota.POST({ request: new Request('http://localhost/api/mover-foto', { method: 'POST', headers: { Origin: 'http://localhost' }, body: dados }), locals: { usuario: quem, tipos } } as never);
      const local = new URL(resposta.headers.get('Location') ?? '/', 'http://localhost');
      return { status: resposta.status, caminho: local.pathname, erro: local.searchParams.get('erro'), ok: local.searchParams.get('ok') };
    };
    // Uma memória publicada que o Gui criou, com uma foto que não veio de relato, e outra memória dele para onde ela vai
    const deGui = (excluir: string[] = []) =>
      linha<{ id: string }>(
        `SELECT m.id FROM memorias m WHERE m.situacao = 'publicada' AND m.excluida_em IS NULL AND m.criada_por = 'gui'
           AND m.id NOT IN (SELECT value FROM json_each(?)) ORDER BY m.id LIMIT 1`,
        JSON.stringify(excluir),
      ).id;
    const fotoSolta = (memoria: string) => linha<{ id: number } | undefined>('SELECT id FROM fotos WHERE memoria_id = ? AND removida_em IS NULL AND relato_id IS NULL ORDER BY ordem, id LIMIT 1', memoria);

    it('recusa sem mudar nada: outra pessoa sem poder corrigir, a mesma memória, um destino que não existe e um destino que ela não corrige', async () => {
      const origem = linha<{ id: string }>(
        `SELECT m.id FROM memorias m JOIN fotos f ON f.memoria_id = m.id AND f.removida_em IS NULL AND f.relato_id IS NULL
         WHERE m.situacao = 'publicada' AND m.excluida_em IS NULL AND m.criada_por = 'gui' AND m.visibilidade = 'todos'
           AND NOT EXISTS (SELECT 1 FROM memoria_integrantes x WHERE x.memoria_id = m.id AND x.integrante_id = 'elizete')
         ORDER BY m.id LIMIT 1`,
      ).id;
      const foto = String(fotoSolta(origem)!.id);
      const antes = impressao();
      // Elizete vê, mas não criou nem estava: não mexe nas fotos
      expect((await mover(elizete, { memoria: origem, foto, destino: deGui([origem]) })).erro).toBe('Só quem criou a memória e as pessoas citadas nela mudam as fotos dela.');
      expect((await mover(gui, { memoria: origem, foto, destino: origem })).erro).toBe('Escolha outra memória.');
      expect((await mover(gui, { memoria: origem, foto, destino: 'nao-existe' })).erro).toBe('Escolha a memória para onde a foto vai.');
      expect((await mover(gui, { memoria: origem, foto, destino: '' })).erro).toBe('Escolha a memória para onde a foto vai.');
      expect((await mover(gui, { memoria: origem, foto: '999999', destino: deGui([origem]) })).erro).toBe('A foto não está mais nesta memória.');
      // Um destino que o Gui vê e não corrige: aberto a todos, de outra pessoa, sem ele
      const alheia = linha<{ id: string } | undefined>(
        `SELECT m.id FROM memorias m WHERE m.situacao = 'publicada' AND m.excluida_em IS NULL AND m.visibilidade = 'todos' AND m.criada_por <> 'gui'
           AND NOT EXISTS (SELECT 1 FROM memoria_integrantes x WHERE x.memoria_id = m.id AND x.integrante_id = 'gui') ORDER BY m.id LIMIT 1`,
      );
      expect(alheia).toBeDefined();
      if (alheia) expect((await mover(gui, { memoria: origem, foto, destino: alheia.id })).erro).toBe('Você só pode mover a foto para uma memória que você pode corrigir.');
      // Uma memória fora da lista de quem olha responde como a que não existe
      expect((await mover(elizete, { memoria: 'nao-existe', foto, destino: origem })).erro).toBe('Memória não encontrada.');
      expect(impressao()).toBe(antes);
    });

    it('a foto que veio com um relato fica com o relato, sem mudar nada', async () => {
      // O acervo de exemplo não tem foto de relato numa memória do Gui: uma foto dele passa a ser de um relato dela
      const comRelato = linha<{ memoria: string; relato: number }>(
        `SELECT m.id AS memoria, r.id AS relato FROM memorias m JOIN relatos r ON r.memoria_id = m.id
         WHERE m.situacao = 'publicada' AND m.excluida_em IS NULL AND m.criada_por = 'gui'
           AND EXISTS (SELECT 1 FROM fotos f WHERE f.memoria_id = m.id AND f.removida_em IS NULL AND f.relato_id IS NULL) ORDER BY m.id LIMIT 1`,
      );
      const foto = fotoSolta(comRelato.memoria)!.id;
      banco.sqlite.prepare('UPDATE fotos SET relato_id = ? WHERE id = ?').run(comRelato.relato, foto);
      try {
        const antes = impressao();
        expect((await mover(gui, { memoria: comRelato.memoria, foto: String(foto), destino: deGui([comRelato.memoria]) })).erro).toBe('A foto que veio com um relato fica com o relato.');
        expect(impressao()).toBe(antes);
      } finally {
        banco.sqlite.prepare('UPDATE fotos SET relato_id = NULL WHERE id = ?').run(foto);
      }
    });

    it('move com a legenda para o fim da outra memória, acerta a principal das duas e sobe a versão das duas', async () => {
      const origem = deGui();
      const foto = fotoSolta(origem)!.id;
      const destino = deGui([origem]);
      const legenda = linha<{ legenda: string | null }>('SELECT legenda FROM fotos WHERE id = ?', foto).legenda;
      const [vOrigem, vDestino] = [versaoDe(origem), versaoDe(destino)];
      const ultimaAntes = linha<{ o: number | null }>('SELECT MAX(ordem) AS o FROM fotos WHERE memoria_id = ? AND removida_em IS NULL', destino).o;
      const resposta = await mover(gui, { memoria: origem, foto: String(foto), destino });
      expect(resposta.erro).toBeNull();
      expect(resposta.caminho).toBe(`/memorias/${destino}`);
      expect(resposta.ok).toContain('Foto movida de “');
      const depois = linha<{ memoria_id: string; legenda: string | null; ordem: number; principal: number }>('SELECT memoria_id, legenda, ordem, principal FROM fotos WHERE id = ?', foto);
      expect(depois.memoria_id).toBe(destino);
      expect(depois.legenda).toBe(legenda);
      expect(depois.ordem).toBe((ultimaAntes ?? -1) + 1);
      for (const m of [origem, destino]) {
        const fotos = conta('SELECT COUNT(*) AS n FROM fotos WHERE memoria_id = ? AND removida_em IS NULL', m);
        expect(conta('SELECT COUNT(*) AS n FROM fotos WHERE memoria_id = ? AND removida_em IS NULL AND principal = 1', m)).toBe(fotos > 0 ? 1 : 0);
      }
      expect(versaoDe(origem)).toBe(vOrigem + 1);
      expect(versaoDe(destino)).toBe(vDestino + 1);
      // F3.1 do QA do Codex: o histórico das duas ganha a linha do movimento, com quem moveu
      const movidas = banco.sqlite.prepare(`SELECT item_id, dados, autor FROM versoes WHERE tipo = 'foto-movida' AND json_extract(dados, '$.foto') = ? ORDER BY id`).all(foto) as { item_id: string; dados: string; autor: string }[];
      expect(movidas.map((v) => v.item_id).sort()).toEqual([origem, destino].sort());
      for (const v of movidas) {
        expect(JSON.parse(v.dados)).toMatchObject({ foto, de: origem, para: destino });
        expect(v.autor).toBe('gui');
      }
      // A mesma foto de novo, pela página aberta antes: já saiu, e nada muda
      const antes = impressao();
      expect((await mover(gui, { memoria: origem, foto: String(foto), destino })).erro).toBe('A foto não está mais nesta memória.');
      expect(impressao()).toBe(antes);
    });

    it('revisão do Codex no PR 253: o lote recusa sem mudar nada se uma das memórias mudou, saiu ou foi para a lixeira desde a leitura, e o segundo pedido igual não sobe as versões', async () => {
      const { moverFoto } = await import('../src/lib/servidor/repositorio');
      const origem = linha<{ id: string }>(
        `SELECT m.id FROM memorias m JOIN fotos f ON f.memoria_id = m.id AND f.removida_em IS NULL AND f.relato_id IS NULL
           WHERE m.situacao = 'publicada' AND m.excluida_em IS NULL AND m.criada_por = 'gui' ORDER BY m.id LIMIT 1`,
      ).id;
      const foto = fotoSolta(origem)!.id;
      const destino = deGui([origem]);
      const lidas = () => [{ id: origem, versao: versaoDe(origem) }, { id: destino, versao: versaoDe(destino) }] as const;
      const [o, d] = lidas();
      // Outra edição subiu a versão da origem (a pessoa saiu de "Quem estava", por exemplo): nada muda
      banco.sqlite.prepare('UPDATE memorias SET versao = versao + 1 WHERE id = ?').run(origem);
      let antes = impressao();
      expect(await moverFoto(foto, o, d, 'gui')).toBe(false);
      expect(impressao()).toBe(antes);
      // O destino foi para a lixeira depois da leitura, sem mudar a versão: nada muda
      const [o2, d2] = lidas();
      banco.sqlite.prepare(`UPDATE memorias SET excluida_em = datetime('now') WHERE id = ?`).run(destino);
      try {
        antes = impressao();
        expect(await moverFoto(foto, o2, d2, 'gui')).toBe(false);
        expect(impressao()).toBe(antes);
      } finally {
        banco.sqlite.prepare('UPDATE memorias SET excluida_em = NULL WHERE id = ?').run(destino);
      }
      // O destino voltou a rascunho: nada muda
      banco.sqlite.prepare(`UPDATE memorias SET situacao = 'rascunho' WHERE id = ?`).run(destino);
      try {
        antes = impressao();
        expect(await moverFoto(foto, o2, d2, 'gui')).toBe(false);
        expect(impressao()).toBe(antes);
      } finally {
        banco.sqlite.prepare(`UPDATE memorias SET situacao = 'publicada' WHERE id = ?`).run(destino);
      }
      // Dois pedidos com a mesma leitura para o mesmo destino: o primeiro leva a foto e sobe as versões uma vez;
      // o segundo não muda nada
      const linhasDoHistorico = () => conta(`SELECT COUNT(*) AS n FROM versoes WHERE tipo = 'foto-movida' AND json_extract(dados, '$.foto') = ?`, foto);
      const linhasAntes = linhasDoHistorico();
      expect(await moverFoto(foto, o2, d2, 'gui')).toBe(true);
      expect([versaoDe(origem), versaoDe(destino)]).toEqual([o2.versao + 1, d2.versao + 1]);
      // Uma linha em cada memória, só do pedido que levou a foto (F3.1 do QA do Codex)
      expect(linhasDoHistorico()).toBe(linhasAntes + 2);
      antes = impressao();
      expect(await moverFoto(foto, o2, d2, 'gui')).toBe(false);
      expect(impressao()).toBe(antes);
    });

    it('revisão do Codex no PR 291: o pedido que perde a corrida não grava linha no histórico', async () => {
      const { moverFoto } = await import('../src/lib/servidor/repositorio');
      // Uma foto que não é a principal: o outro caminho, nas corridas, deixa as duas memórias com a principal certa
      const { origem, foto } = linha<{ origem: string; foto: number }>(
        `SELECT m.id AS origem, f.id AS foto FROM memorias m JOIN fotos f ON f.memoria_id = m.id AND f.removida_em IS NULL AND f.relato_id IS NULL AND f.principal = 0
           WHERE m.situacao = 'publicada' AND m.excluida_em IS NULL AND m.criada_por = 'gui' ORDER BY m.id, f.id LIMIT 1`,
      );
      const destino = deGui([origem]);
      const terceira = deGui([origem, destino]);
      const lidas = () => [{ id: origem, versao: versaoDe(origem) }, { id: destino, versao: versaoDe(destino) }] as const;
      const estado = () => banco.sqlite.prepare('SELECT memoria_id, removida_em, removida_por, ordem, principal FROM fotos WHERE id = ?').get(foto) as Record<string, unknown>;
      const original = estado();
      // Cada corrida muda a foto depois da leitura de "Mover", sem subir a versão das duas memórias lidas
      const corridas: [string, () => void][] = [
        // "Acrescentar fotos" pôs a foto no destino por outro caminho
        ['a foto chegou ao destino por outro caminho', () => banco.sqlite.prepare('UPDATE fotos SET memoria_id = ? WHERE id = ?').run(destino, foto)],
        // "Tirar foto" levou a foto para a lixeira
        ['“Tirar foto” chegou antes', () => banco.sqlite.prepare(`UPDATE fotos SET removida_em = datetime('now'), removida_por = 'gui' WHERE id = ?`).run(foto)],
        // Outro "Mover" levou a foto para uma terceira memória
        ['outro “Mover” chegou antes', () => banco.sqlite.prepare('UPDATE fotos SET memoria_id = ? WHERE id = ?').run(terceira, foto)],
      ];
      for (const [, correr] of corridas) {
        const [o, d] = lidas();
        correr();
        try {
          const antes = impressao();
          const linhasAntes = conta(`SELECT COUNT(*) AS n FROM versoes WHERE tipo = 'foto-movida'`);
          expect(await moverFoto(foto, o, d, 'gui')).toBe(false);
          // O lote que perdeu acrescenta zero linhas ao histórico, e nada mais muda
          expect(conta(`SELECT COUNT(*) AS n FROM versoes WHERE tipo = 'foto-movida'`)).toBe(linhasAntes);
          expect(impressao()).toBe(antes);
        } finally {
          banco.sqlite.prepare('UPDATE fotos SET memoria_id = ?, removida_em = ?, removida_por = ?, ordem = ?, principal = ? WHERE id = ?')
            .run(original.memoria_id as string, original.removida_em as string | null, original.removida_por as string | null, original.ordem as number, original.principal as number, foto);
        }
      }
    });

    it('revisão do Codex no PR 291: o histórico só dá o título da outra memória a quem a vê, fora da lixeira', async () => {
      const { titulosDasMemorias } = await import('../src/lib/servidor/repositorio');
      // Uma memória publicada só de uma família de que a Elizete não é membro, e outra aberta a todos
      const restrita = linha<{ id: string } | undefined>(
        `SELECT m.id FROM memorias m WHERE m.situacao = 'publicada' AND m.excluida_em IS NULL AND m.visibilidade = 'nucleos'
           AND NOT EXISTS (SELECT 1 FROM memoria_integrantes x WHERE x.memoria_id = m.id AND x.integrante_id = 'elizete') AND m.criada_por <> 'elizete' ORDER BY m.id LIMIT 1`,
      );
      const aberta = linha<{ id: string }>(`SELECT id FROM memorias WHERE situacao = 'publicada' AND excluida_em IS NULL AND visibilidade = 'todos' ORDER BY id LIMIT 1`).id;
      const ids = [aberta, ...(restrita ? [restrita.id] : [])];
      const daElizete = await titulosDasMemorias(elizete, ids);
      expect(daElizete.has(aberta)).toBe(true);
      if (restrita) {
        const { obterMemoria } = await import('../src/lib/servidor/repositorio');
        expect(daElizete.has(restrita.id)).toBe(Boolean(await obterMemoria(elizete, restrita.id)));
      }
      // Na lixeira, ninguém lê o título por aqui, nem o Gui
      banco.sqlite.prepare(`UPDATE memorias SET excluida_em = datetime('now') WHERE id = ?`).run(aberta);
      try {
        expect((await titulosDasMemorias(usuarioDe('gui'), [aberta])).has(aberta)).toBe(false);
      } finally {
        banco.sqlite.prepare('UPDATE memorias SET excluida_em = NULL WHERE id = ?').run(aberta);
      }
    });

    it('revisão do Codex no PR 253: a rota recusa a origem que a pessoa não vê, o destino na lixeira e a foto já tirada', async () => {
      const origem = linha<{ id: string }>(
        `SELECT m.id FROM memorias m JOIN fotos f ON f.memoria_id = m.id AND f.removida_em IS NULL AND f.relato_id IS NULL
           WHERE m.situacao = 'publicada' AND m.excluida_em IS NULL AND m.criada_por = 'gui' ORDER BY m.id LIMIT 1`,
      ).id;
      const foto = fotoSolta(origem)!.id;
      const destino = deGui([origem]);
      const escondida = linha<{ id: string }>(`SELECT id FROM memorias WHERE situacao = 'rascunho' AND criada_por <> 'gui' LIMIT 1`).id;
      let antes = impressao();
      expect((await mover(gui, { memoria: escondida, foto: String(foto), destino })).erro).toBe('Memória não encontrada.');
      expect(impressao()).toBe(antes);
      banco.sqlite.prepare(`UPDATE memorias SET excluida_em = datetime('now') WHERE id = ?`).run(destino);
      try {
        antes = impressao();
        expect((await mover(gui, { memoria: origem, foto: String(foto), destino })).erro).toBe('Escolha a memória para onde a foto vai.');
        expect(impressao()).toBe(antes);
      } finally {
        banco.sqlite.prepare('UPDATE memorias SET excluida_em = NULL WHERE id = ?').run(destino);
      }
      banco.sqlite.prepare(`UPDATE fotos SET removida_em = datetime('now') WHERE id = ?`).run(foto);
      try {
        antes = impressao();
        expect((await mover(gui, { memoria: origem, foto: String(foto), destino })).erro).toBe('A foto não está mais nesta memória.');
        expect(impressao()).toBe(antes);
      } finally {
        banco.sqlite.prepare('UPDATE fotos SET removida_em = NULL WHERE id = ?').run(foto);
      }
    });
  });

  it('/api/painel: a carta de quem não administra e a carta sem texto são recusadas sem mudar nada; a volta à primeira visita só aceita o Início com o dia simulado (E13)', async () => {
    const painel = await import('../src/pages/api/painel');
    const antes = impressao();
    expect((await formulario(painel, '/api/painel', elizete, { acao: 'carta', texto: 'Oi.', assinatura: 'Elizete' })).erro).toBe('Só os administradores escrevem a carta.');
    expect((await formulario(painel, '/api/painel', usuarioDe('gui'), { acao: 'carta', texto: ' ', assinatura: 'Gui' })).erro).toBe('Escreva o texto da carta.');
    expect(impressao()).toBe(antes);
    const destino = async (volta: string) => {
      const dados = new FormData();
      dados.set('acao', 'primeira-visita');
      dados.set('volta', volta);
      const resposta = await painel.POST({ request: new Request('http://localhost/api/painel', { method: 'POST', headers: { Origin: 'http://localhost' }, body: dados }), locals: { usuario: elizete, tipos } } as never);
      const local = new URL(resposta.headers.get('Location') ?? '', 'http://localhost');
      return local.pathname + local.search.replace(/[?&]ok=[^&]*/, '');
    };
    expect(await destino('/?hoje=2026-12-24')).toBe('/?hoje=2026-12-24');
    for (const fora of ['https://exemplo.com/?hoje=2026-12-24', '//exemplo.com', '/admin', '/?hoje=amanha']) expect(await destino(fora)).toBe('/');
  });

  describe('/api/ajustes', async () => {
    const rota = await import('../src/pages/api/ajustes');
    it('quem não administra não muda os centros nem a transcrição', async () => {
      const antes = impressao();
      for (const acao of ['centros-padrao', 'transcricao-desligar']) {
        expect((await formulario(rota, '/api/ajustes', elizete, { acao })).erro).not.toBeNull();
        expect(impressao()).toBe(antes);
      }
    });
    it('ação desconhecida e centro inexistente são recusados', async () => {
      const gui = usuarioDe('gui');
      const antes = impressao();
      expect((await formulario(rota, '/api/ajustes', gui, { acao: 'desconhecida' })).erro).toBe('Ação desconhecida.');
      expect(impressao()).toBe(antes);
      expect((await formulario(rota, '/api/ajustes', gui, { acao: 'centros', centro: 'pessoa-inexistente' })).erro).toBe('Escolha pelo menos uma pessoa com pais, filhos ou casal no acervo.');
      expect(impressao()).toBe(antes);
    });
  });

  describe('/api/apelidos', async () => {
    const rota = await import('../src/pages/api/apelidos');
    it('quem não vê recebe a mesma resposta de quem não existe', async () => {
      banco.sqlite.prepare("INSERT INTO integrantes (id, nome, tipo, tratamento) VALUES ('zz-apelido-privado', 'Pessoa privada', 'pessoa', 'ela')").run();
      banco.sqlite.prepare("INSERT INTO lacos_coracao (dono_id, pessoa_id, nome, papel, proximidade, privado) VALUES ('gui', 'zz-apelido-privado', 'Pessoa privada', 'primo', 1, 1)").run();
      const antes = impressao();
      const escondida = await formulario(rota, '/api/apelidos', elizete, { pessoa: 'zz-apelido-privado', apelido: 'Segredo' });
      const ausente = await formulario(rota, '/api/apelidos', elizete, { pessoa: 'pessoa-inexistente', apelido: 'Segredo' });
      expect(escondida).toEqual(ausente);
      expect(escondida.erro).toBe('Pessoa não encontrada.');
      expect(impressao()).toBe(antes);
    });
    it('apelido longo e apelido de si mesmo são recusados', async () => {
      const antes = impressao();
      expect((await formulario(rota, '/api/apelidos', elizete, { pessoa: 'gui', apelido: 'x'.repeat(41) })).erro).toBe('O apelido tem no máximo 40 letras.');
      expect(impressao()).toBe(antes);
      expect((await formulario(rota, '/api/apelidos', elizete, { pessoa: 'elizete', apelido: 'Outra' })).erro).toBe('Pessoa não encontrada.');
      expect(impressao()).toBe(antes);
    });
    it('o pedido não escolhe o dono do apelido', async () => {
      const antes = impressao();
      const r = await formulario(rota, '/api/apelidos', elizete, { pessoa: 'pessoa-inexistente', dono: 'gui', apelido: 'De outro dono' });
      expect(r.erro).toBe('Pessoa não encontrada.');
      expect(impressao()).toBe(antes);
    });
  });

  describe('/api/circulo', async () => {
    const rota = await import('../src/pages/api/circulo');
    const json = async (corpo: Record<string, unknown>) => {
      const request = new Request('http://localhost/api/circulo', { method: 'POST', headers: { Origin: 'http://localhost', 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) });
      const resposta = await rota.POST({ request, locals: { usuario: elizete } } as never);
      return { status: resposta.status, erro: (await resposta.json() as { erro?: string }).erro };
    };
    it('a pessoa fora do círculo é recusada por JSON e por formulário', async () => {
      const antes = impressao();
      expect(await json({ pessoa: 'pessoa-inexistente', valor: 50 })).toEqual({ status: 404, erro: 'Essa pessoa não está no seu círculo.' });
      expect(impressao()).toBe(antes);
      expect((await formulario(rota, '/api/circulo', elizete, { pessoa: 'pessoa-inexistente', posicao: '50', posicaoAntes: '51' })).erro).toBe('Essa pessoa não está no seu círculo.');
      expect(impressao()).toBe(antes);
    });
    it('valor e ângulo fora da faixa ou sem número são recusados', async () => {
      const { montarCirculo } = await import('../src/lib/servidor/circulo');
      const pessoa = (await montarCirculo(elizete))!.dentro[0]!.id;
      const antes = impressao();
      for (const valor of [-1, 101, 'sem número']) {
        expect(await json({ pessoa, valor })).toEqual({ status: 400, erro: 'A proximidade vai de 0 a 100.' });
        expect(impressao()).toBe(antes);
      }
      for (const angulo of [-181, 361, 'sem número']) {
        expect(await json({ pessoa, valor: 50, angulo })).toEqual({ status: 400, erro: 'Lugar desconhecido.' });
        expect(impressao()).toBe(antes);
      }
      expect((await formulario(rota, '/api/circulo', elizete, { pessoa, posicao: 'sem número', posicaoAntes: '50' })).erro).not.toBeNull();
      expect(impressao()).toBe(antes);
    });
  });

  describe('/api/fotos-de-exemplo', async () => {
    const rota = await import('../src/pages/api/fotos-de-exemplo');
    const enviar = async () => {
      const dados = new FormData();
      dados.set('foto', new File(['arquivo diferente'], 'chico-1.jpg', { type: 'image/jpeg' }));
      return rota.POST({ request: new Request('http://localhost/api/fotos-de-exemplo', { method: 'POST', body: dados }) } as never);
    };
    it.each(['producao', 'homologa'])('%s recusa sem escrever no bucket', async (ambiente) => {
      const anterior = env.AMBIENTE;
      env.AMBIENTE = ambiente;
      vi.stubEnv('DEV', false);
      const doAmbiente = env as typeof env & { DB_HOMOLOGA?: unknown; FOTOS_HOMOLOGA?: unknown };
      if (ambiente === 'homologa') { doAmbiente.DB_HOMOLOGA = banco; doAmbiente.FOTOS_HOMOLOGA = bucketFalso; }
      bucketFalso.put.mockClear();
      const antes = impressao();
      try {
        const { noPedido } = await import('../src/lib/servidor/ambiente');
        const resposta = await noPedido(new Request(ambiente === 'homologa' ? 'https://homologa.memorias.bayara.com.br/api/fotos-de-exemplo' : 'http://localhost/api/fotos-de-exemplo'), enviar);
        expect(resposta.status).toBe(404);
        expect(bucketFalso.put).not.toHaveBeenCalled();
        expect(impressao()).toBe(antes);
      } finally { env.AMBIENTE = anterior; doAmbiente.DB_HOMOLOGA = undefined; doAmbiente.FOTOS_HOMOLOGA = undefined; vi.unstubAllEnvs(); }
    });
    it('SHA-256 diferente do exemplo recusa sem escrever no bucket', async () => {
      bucketFalso.put.mockClear();
      const antes = impressao();
      const resposta = await enviar();
      expect(resposta.status).toBe(400);
      expect((await resposta.json() as { erro: string }).erro).toContain('não é o arquivo de exemplos/fotos/');
      expect(bucketFalso.put).not.toHaveBeenCalled();
      expect(impressao()).toBe(antes);
    });
  });

  describe('/api/nucleos', async () => {
    const rota = await import('../src/pages/api/nucleos');
    it('quem não administra é recusado', async () => {
      const antes = impressao();
      expect((await formulario(rota, '/api/nucleos', elizete, { 'sobrenomes-bayara-nascimento': 'Novo' })).erro).toBe('Só os administradores cuidam das famílias.');
      expect(impressao()).toBe(antes);
    });
    it('um sobrenome inválido no meio recusa o conjunto inteiro', async () => {
      const familias = banco.sqlite.prepare('SELECT id FROM nucleos ORDER BY id LIMIT 3').all() as { id: string }[];
      expect(familias.length).toBeGreaterThanOrEqual(2);
      const campos = Object.fromEntries(familias.map((f, i) => [`sobrenomes-${f.id}`, i === 1 ? '123' : 'Sobrenome Novo']));
      const antes = impressao();
      expect((await formulario(rota, '/api/nucleos', usuarioDe('gui'), campos)).erro).toContain('não parece um sobrenome');
      expect(impressao()).toBe(antes);
    });
  });

  it('a lixeira e a restauração respeitam o dono do laço privado', async () => {
    const dona = usuarioDe('gui'), outra = usuarioDe('giovanna');
    const repo = await import('../src/lib/servidor/repositorio');
    const { itensDaLixeira, montarConta } = await import('../src/lib/servidor/conta');
    const rota = await import('../src/pages/api/pessoas-excluidas');
    const antesDaConta = await montarConta(outra);
    banco.sqlite.exec("INSERT INTO integrantes (id,nome) VALUES ('qa-apenas-uma','Uma pessoa'); INSERT INTO lacos_coracao (dono_id,pessoa_id,nome,privado) VALUES ('gui','qa-apenas-uma','Amiga',1)");
    await repo.excluirPessoa('qa-apenas-uma', dona);
    expect((await itensDaLixeira(dona)).pessoas.some(p => p.id === 'qa-apenas-uma')).toBe(true);
    expect((await itensDaLixeira(outra)).pessoas.some(p => p.id === 'qa-apenas-uma')).toBe(false);
    expect((await montarConta(outra)).fraseDaLixeira).toEqual(antesDaConta.fraseDaLixeira);
    const antes = impressao();
    expect((await formulario(rota, '/api/pessoas-excluidas', outra, { acao: 'restaurar', pessoa: 'qa-apenas-uma' })).erro).toBe('Pessoa não encontrada na lixeira.');
    expect(impressao()).toBe(antes);
  });

  it('um laço resumido com ponta invisível fica no acervo', async () => {
    const rota = await import('../src/pages/api/lacos');
    banco.sqlite.exec("INSERT INTO integrantes (id,nome) VALUES ('qa-ponta','Pessoa'); INSERT INTO lacos_coracao (dono_id,pessoa_id,nome,privado) VALUES ('gui','qa-ponta','Amiga',1)");
    const id = banco.sqlite.prepare("INSERT INTO lacos_resumidos (a_id,b_id,papel,criado_por) VALUES ('qa-ponta','gui','primo','gui')").run().lastInsertRowid;
    const antes = impressao();
    expect((await formulario(rota, '/api/lacos', usuarioDe('giovanna'), { acao: 'resumido-remover', id: String(id) })).erro).toBe('Laço não encontrado.');
    expect(impressao()).toBe(antes);
  });

  it('a sugestão recusa mês inválido e não remove pessoa na lixeira', async () => {
    const id = 'qa-data-recusada';
    banco.sqlite.exec("INSERT INTO memorias (id,titulo,ano,tipo,situacao,criada_por) VALUES ('qa-data-recusada','Festa',1999,'causo','publicada','gui'); INSERT INTO integrantes (id,nome,excluida_em) VALUES ('qa-fora-da-lista','Pessoa',datetime('now')); INSERT INTO memoria_integrantes VALUES ('qa-data-recusada','qa-fora-da-lista')");
    const antes = impressao();
    const recusados: Record<string, string>[] = [{ saem: 'qa-fora-da-lista' }, { ano: '1999', mes: '13' }, { mes: '2', dia: '30' }, { dia: '0' }];
    for (const campos of recusados) {
      expect((await formulario(sugestoes, '/api/sugestoes', usuarioDe('giovanna'), { memoria: id, acao: 'sugerir-dados', ...campos })).erro).not.toBeNull();
      expect(impressao()).toBe(antes);
    }
  });

  describe('/api/pessoas-excluidas', async () => {
    const rota = await import('../src/pages/api/pessoas-excluidas');
    it('excluir, restaurar, pedir e recusar por quem não pode deixam o banco igual', async () => {
      const antes = impressao();
      for (const campos of [
        { acao: 'excluir', pessoa: 'vo-bela' },
        { acao: 'restaurar', pessoa: 'vo-bela' },
        { acao: 'pedir', pessoa: 'gui' },
        { acao: 'recusar', pedido: '999999' },
      ]) {
        expect((await formulario(rota, '/api/pessoas-excluidas', elizete, campos)).erro).not.toBeNull();
        expect(impressao()).toBe(antes);
      }
    });
    it('pessoa não vista e pessoa fora da lixeira recebem a recusa', async () => {
      const antes = impressao();
      const gui = usuarioDe('gui');
      expect((await formulario(rota, '/api/pessoas-excluidas', elizete, { acao: 'pedir', pessoa: 'zz-apelido-privado' })).erro).toBe('Pessoa não encontrada.');
      expect(impressao()).toBe(antes);
      expect((await formulario(rota, '/api/pessoas-excluidas', gui, { acao: 'restaurar', pessoa: 'vo-bela' })).erro).toBe('Pessoa não encontrada na lixeira.');
      expect(impressao()).toBe(antes);
    });
  });

  describe('/api/transcricao', async () => {
    const rota = await import('../src/pages/api/transcricao');
    const enviar = async (audio: number) => rota.POST({
      request: new Request('http://localhost/api/transcricao', { method: 'POST', headers: { Origin: 'http://localhost', 'Content-Type': 'application/json' }, body: JSON.stringify({ audio }) }),
      locals: { usuario: elizete },
    } as never);
    it('desligada responde 404 sem gravar', async () => {
      const antes = impressao();
      expect((await enviar(123456)).status).toBe(404);
      expect(impressao()).toBe(antes);
    });
    it('ligada no teste, recusa áudio que a pessoa não enviou nem registrou', async () => {
      const anterior = (env as typeof env & { AI?: unknown }).AI;
      (env as typeof env & { AI?: unknown }).AI = { run: vi.fn() };
      const { salvarAjuste, registrarAudio } = await import('../src/lib/servidor/repositorio');
      const { AJUSTE_DA_TRANSCRICAO } = await import('../src/lib/transcricao');
      const gui = usuarioDe('gui');
      const audio = await registrarAudio({ chave: 'teste/audio-alheio.m4a', tipo: 'audio/mp4', tamanho: 10, duracao: 2, memoriaId: null }, gui);
      await salvarAjuste(AJUSTE_DA_TRANSCRICAO, true, gui);
      const antes = impressao();
      try {
        const resposta = await enviar(audio);
        expect(resposta.status).toBe(404);
        expect(await resposta.json()).toEqual({ erro: 'Áudio não encontrado.' });
        expect(impressao()).toBe(antes);
      } finally {
        await salvarAjuste(AJUSTE_DA_TRANSCRICAO, false, gui);
        (env as typeof env & { AI?: unknown }).AI = anterior;
      }
    });
  });
});
