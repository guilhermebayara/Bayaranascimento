import { describe, expect, it, vi } from 'vitest';
import { textoDasMensagens, type Mensagem } from '../src/lib/conversa';
import { baixarCopiaEmPartes, type IndiceDaCopia } from '../src/lib/copia-em-partes';
import { arrumarTexto } from '../src/lib/servidor/conteudo';
import { abrirBancoDeExemplo } from './apoio/banco-de-exemplo';
import { ComandoDeTeste, temSqlite, type DatabaseSync } from './apoio/d1';
import { plantarRascunhoDeAntes } from './apoio/rascunho-de-antes';
import { restaurarCopia } from './apoio/restaurar';

const env = vi.hoisted(() => ({ AMBIENTE: 'previa', DB: undefined as unknown, FOTOS: undefined as unknown }));
vi.mock('cloudflare:workers', () => ({ env }));

describe.skipIf(!(await temSqlite()))('Relato como conversa em um lote', async () => {
  const { banco, sql, linha, usuarioDe } = await abrirBancoDeExemplo(env);
  const relatos = await import('../src/pages/api/relatos');
  const memorias = await import('../src/pages/api/memorias');
  const lixeira = await import('../src/pages/api/lixeira');
  const copia = await import('../src/pages/api/copia');
  const { noPedido } = await import('../src/lib/servidor/ambiente');
  const gui = usuarioDe('gui');
  const elizete = usuarioDe('elizete');
  const tipos = [{ id: 'cotidiano' }];
  const lote = banco.batch.bind(banco);
  const texto = (texto: string): Mensagem => ({ tipo: 'texto', texto });

  function memoria(id: string) {
    sql("INSERT INTO memorias (id, titulo, ano, tipo, criada_por) VALUES (?, 'Memória de teste', 2001, 'cotidiano', 'gui')", id);
    return id;
  }
  function midias() {
    const audioId = Number(sql("INSERT INTO audios (chave, tipo, tamanho, enviado_por) VALUES ('teste/voz.m4a', 'audio/mp4', 10, 'elizete')").lastInsertRowid);
    const fotoId = Number(sql("INSERT INTO fotos (chave, enviada_por) VALUES ('teste/foto.jpg', 'elizete')").lastInsertRowid);
    return { audio: { tipo: 'audio' as const, audioId }, foto: { tipo: 'foto' as const, fotoId } };
  }
  function relato(id: string, pessoa = 'elizete') {
    return linha<{ id: number; texto: string }>('SELECT id, texto FROM relatos WHERE memoria_id = ? AND por = ?', id, pessoa);
  }
  function mensagens(id: number) {
    return banco.sqlite.prepare('SELECT * FROM relato_mensagens WHERE relato_id = ? ORDER BY ordem').all(id) as {
      id: number; tipo: Mensagem['tipo']; texto: string | null; cita_id: number | null; enviada_em: string;
    }[];
  }
  async function postar(rota: typeof relatos, caminho: string, corpo: Record<string, unknown> | URLSearchParams, usuario = elizete) {
    const form = corpo instanceof URLSearchParams;
    const request = new Request('http://localhost' + caminho, {
      method: 'POST', headers: { Origin: 'http://localhost', ...(form ? {} : { 'Content-Type': 'application/json' }) },
      body: form ? corpo : JSON.stringify(corpo),
    });
    return noPedido(request, () => rota.POST({ request, locals: { usuario, tipos } } as never));
  }

  function conferirRelatos(db: DatabaseSync, id: string) {
    const linhas = db.prepare('SELECT id, texto FROM relatos WHERE memoria_id = ?').all(id) as { id: number; texto: string }[];
    for (const r of linhas) {
      const m = db.prepare(`SELECT m.tipo, m.texto,
        (SELECT 1 FROM audios a WHERE a.id = m.audio_id AND a.relato_id = m.relato_id AND a.removido_em IS NULL) AS audio,
        (SELECT 1 FROM fotos f WHERE f.id = m.foto_id AND f.relato_id = m.relato_id AND f.removida_em IS NULL) AS foto
        FROM relato_mensagens m WHERE relato_id = ? AND m.apagada_em IS NULL ORDER BY ordem, id`).all(r.id) as { tipo: Mensagem['tipo']; texto?: string; audio: number | null; foto: number | null }[];
      expect(arrumarTexto(textoDasMensagens(m)), `Relato ${r.id} depois da gravação`).toBe(arrumarTexto(r.texto));
      expect(m.filter((f) => f.tipo === 'audio').every((f) => f.audio === 1)).toBe(true);
      expect(m.filter((f) => f.tipo === 'foto').every((f) => f.foto === 1)).toBe(true);
    }
  }
  const grava = (sql: string) => /\b(INSERT INTO|UPDATE|DELETE FROM)\b/i.test(sql);
  async function conferirCadaLote(id: string | (() => string | undefined), fazer: () => Promise<Response>) {
    let escritas = 0;
    const avulsas = (['all', 'first', 'run', 'raw'] as const).map((metodo) => vi.spyOn(ComandoDeTeste.prototype, metodo));
    const exec = vi.spyOn(banco, 'exec');
    banco.batch = async (comandos) => {
      const resultado = await lote(comandos);
      if (comandos.some((c) => grava(c.sql))) escritas++;
      const atual = typeof id === 'function' ? id() : id;
      if (atual) conferirRelatos(banco.sqlite, atual);
      return resultado;
    };
    try {
      const resultado = await fazer();
      expect(escritas).toBe(1);
      for (const metodo of avulsas) expect(metodo.mock.contexts.some((c) => grava((c as ComandoDeTeste).sql))).toBe(false);
      expect(exec).not.toHaveBeenCalled();
      return resultado;
    } finally {
      banco.batch = lote;
      for (const metodo of avulsas) metodo.mockRestore();
      exec.mockRestore();
    }
  }
  // Numa memória publicada, relato nenhum nasce rascunho (MEM-36). O rascunho que estes testes gravam é o de antes
  // do envio direto, que continua podendo ser gravado como rascunho: ele é plantado vazio, e a rota o grava
  const salvar = (id: string, campos: Record<string, unknown>) => {
    const situacao = linha<{ situacao: string }>('SELECT situacao FROM memorias WHERE id = ?', id)?.situacao;
    if (campos.situacao === 'rascunho' && situacao === 'publicada' && !linha('SELECT 1 AS ok FROM relatos WHERE memoria_id = ? AND por = ?', id, 'elizete')) {
      plantarRascunhoDeAntes(banco.sqlite, { memoria: id, por: 'elizete', registradoPor: 'elizete', texto: '' });
    }
    return postar(relatos, '/api/relatos', { memoria: id, por: 'elizete', ...campos });
  };
  const versaoDaMemoria = (id: string) => linha<{ versao: number }>('SELECT versao FROM memorias WHERE id = ?', id).versao;
  async function gravar(id: string, mensagens: Mensagem[], situacao = 'publicada') {
    const resp = await conferirCadaLote(id, () => salvar(id, { mensagens, situacao }));
    expect([200, 201]).toContain(resp.status);
    return ((await resp.json()) as { mensagens: Mensagem[] }).mensagens;
  }

  it('uma pessoa salva a ficha com foto sem relato e depois grava seu relato', async () => {
    const id = memoria('mem11-ficha-e-relato');
    const foto = Number(sql("INSERT INTO fotos (memoria_id, chave, enviada_por) VALUES (?, 'teste/ficha.jpg', 'gui')", id).lastInsertRowid);
    const ficha = { id, titulo: 'Memória de teste', ano: 2001, tipo: 'cotidiano', fotosMostradas: [foto], fotos: [{ id: foto, legenda: 'Foto da ficha.' }] };
    expect((await postar(memorias, '/api/memorias', ficha, gui)).status).toBe(200);
    // Toda gravação da ficha sobe a versão, para a aba de "Editar memória" aberta antes (revisão MEM-44, ponto 4);
    // a conversa relê a versão no pedido e grava normalmente
    expect(versaoDaMemoria(id)).toBe(1);
    expect((await postar(relatos, '/api/relatos', { memoria: id, por: 'gui', mensagens: [texto('O relato da ficha.')] }, gui)).status).toBe(201);
    expect(versaoDaMemoria(id)).toBe(2);
    conferirRelatos(banco.sqlite, id);
  });

  it('uma pessoa envia o áudio solto e o liga ao salvar seu relato', async () => {
    const id = memoria('mem11-audio-e-relato');
    const audio = await import('../src/pages/api/audios');
    const dados = new FormData();
    dados.set('memoria', id);
    dados.set('audio', new File(['RIFF1234WAVE'], 'voz.wav', { type: 'audio/wav' }));
    const request = new Request('http://localhost/api/audios', { method: 'POST', headers: { Origin: 'http://localhost' }, body: dados });
    const upload = await noPedido(request, () => audio.POST({ request, locals: { usuario: elizete, tipos } } as never));
    expect(upload.status).toBe(201);
    expect(versaoDaMemoria(id)).toBe(0);
    const { id: audioId } = await upload.json() as { id: number };
    expect((await salvar(id, { mensagens: [texto('Com áudio.'), { tipo: 'audio', audioId }] })).status).toBe(201);
    expect(versaoDaMemoria(id)).toBe(1);
    conferirRelatos(banco.sqlite, id);
  });

  it('uma pessoa tira uma foto pela janela do relato e salva de novo', async () => {
    const id = memoria('mem11-tira-e-salva');
    const { foto } = midias();
    const [base] = await gravar(id, [texto('Com foto.'), foto]);
    for (const versao of [2, 3]) {
      expect((await salvar(id, { mensagens: [base] })).status).toBe(200);
      expect(versaoDaMemoria(id)).toBe(versao);
      conferirRelatos(banco.sqlite, id);
    }
    expect(linha<{ removida_em: string }>('SELECT removida_em FROM fotos WHERE id = ?', foto.fotoId).removida_em).toBeTruthy();
  });

  it('uma pessoa salva duas vezes o mesmo rascunho com relato pela ficha', async () => {
    const id = memoria('mem11-mesmo-rascunho');
    sql("UPDATE memorias SET situacao = 'rascunho' WHERE id = ?", id);
    const ficha = { id, versao: versaoDaMemoria(id), titulo: 'Memória de teste', ano: 2001, tipo: 'cotidiano', situacao: 'rascunho', relato: { por: 'gui', texto: 'Base.', mensagens: [texto('Base.')] } };
    expect((await postar(memorias, '/api/memorias', ficha, gui)).status).toBe(200);
    expect(versaoDaMemoria(id)).toBe(1);
    const [base] = mensagens(relato(id, 'gui').id);
    const segunda = { ...ficha, versao: versaoDaMemoria(id), relato: { ...ficha.relato, mensagens: [{ ...texto('Base.'), id: base.id }] } };
    expect((await postar(memorias, '/api/memorias', segunda, gui)).status).toBe(200);
    expect(versaoDaMemoria(id)).toBe(2);
    conferirRelatos(banco.sqlite, id);
  });

  it('uma pessoa troca a legenda pela ficha e salva o relato logo depois', async () => {
    const id = memoria('mem11-ficha-legenda');
    const fotoId = Number(sql("INSERT INTO fotos (chave, enviada_por) VALUES ('teste/legenda.jpg', 'gui')").lastInsertRowid);
    const salvarDoGui = (mensagens: unknown[]) => postar(relatos, '/api/relatos', { memoria: id, por: 'gui', mensagens }, gui);
    const primeiro = await salvarDoGui([texto('Base.'), { tipo: 'foto', fotoId, legenda: 'A' }]);
    expect(primeiro.status).toBe(201);
    const { mensagens: [base, foto] } = await primeiro.json() as { mensagens: Mensagem[] };
    const ficha = { id, titulo: 'Memória de teste', ano: 2001, tipo: 'cotidiano', fotosMostradas: [fotoId], fotos: [{ id: fotoId, legenda: 'B' }] };
    expect((await postar(memorias, '/api/memorias', ficha, gui)).status).toBe(200);
    // A legenda da foto do relato confere a versão (+1), e a gravação da ficha a sobe de novo (+1, revisão MEM-44)
    expect(versaoDaMemoria(id)).toBe(3);
    expect((await salvarDoGui([base, { ...foto, legenda: 'B' }])).status).toBe(200);
    expect(versaoDaMemoria(id)).toBe(4);
    expect(linha('SELECT legenda FROM fotos WHERE id = ?', fotoId)).toEqual({ legenda: 'B' });
    conferirRelatos(banco.sqlite, id);
    const novaLegenda = { ...ficha, visibilidade: 'nucleos', nucleos: ['bayara-nascimento'], fotos: [{ id: fotoId, legenda: 'C' }] };
    expect((await postar(memorias, '/api/memorias', novaLegenda, gui)).status).toBe(200);
    expect(versaoDaMemoria(id)).toBe(5);
  });

  // Antes da revisão MEM-44, a foto sem relato conservava a versão; agora ela sobe, para a aba de "Editar memória"
  // aberta antes receber 409 em vez de tirar a foto de novo sem saber (ponto 4)
  it('restaurar pela lixeira uma foto sem relato sobe a versão da memória uma vez', async () => {
    const id = memoria('mem11-restaurar-foto-solta-do-relato');
    const foto = Number(sql("INSERT INTO fotos (memoria_id, chave, enviada_por, removida_em) VALUES (?, 'teste/ficha.jpg', 'gui', datetime('now'))", id).lastInsertRowid);
    const campos = new URLSearchParams({ acao: 'restaurar-foto', memoria: id, foto: String(foto) });
    expect((await postar(lixeira, '/api/lixeira', campos, gui)).status).toBe(303);
    expect(linha('SELECT removida_em FROM fotos WHERE id = ?', foto)).toEqual({ removida_em: null });
    expect(versaoDaMemoria(id)).toBe(1);
  });

  it('confere cada lote ao criar, publicar, editar, mover, apagar e acrescentar', async () => {
    const id = memoria('mem8-passos');
    const { audio, foto } = midias();
    sql("INSERT INTO acessos (pessoa) VALUES ('gui') ON CONFLICT DO NOTHING");
    const [a, som, imagem, b] = await gravar(id, [texto('  Um\r\n\r\n\r\nparágrafo.  '), audio, foto, texto('Fim')], 'rascunho');
    expect(linha<{ memoria_id: string | null }>('SELECT memoria_id FROM fotos WHERE id = ?', foto.fotoId).memoria_id).toBeNull();
    await gravar(id, [a, som, imagem, b]);
    expect(linha('SELECT memoria_id, principal FROM fotos WHERE id = ?', foto.fotoId)).toEqual({ memoria_id: id, principal: 1 });
    expect(linha("SELECT para, relato_id FROM avisos WHERE tipo = 'relato-novo' AND memoria_id = ?", id)).toEqual({ para: 'gui', relato_id: relato(id).id });
    const [editada] = await gravar(id, [{ ...a, texto: 'Editada.' }, som, imagem, b]);
    expect(editada.id).toBe(a.id);
    await gravar(id, [b, som, imagem, editada]);
    await gravar(id, [b, imagem, editada]);
    const contar = () => linha<{ n: number }>("SELECT COUNT(*) AS n FROM versoes WHERE tipo = 'relato' AND item_id = ?", String(relato(id).id)).n;
    expect(contar()).toBe(3);
    await gravar(id, [b, imagem, editada, texto('Mais.')]);
    expect(contar()).toBe(3);
  });

  it('confere cada lote para o pedido com o código da intenção e o envio antigo sem lista', async () => {
    // O envio sem script saiu (MEM-24, resposta 4A do Gui): a janela grava só pelo pedido em JSON, com o código
    // da intenção. O lote continua um só, com a chave do envio dentro dele
    const id = memoria('mem8-formulario');
    const { audio, foto } = midias();
    const resp = await conferirCadaLote(id, () => salvar(id, { mensagens: [texto('Com o código.'), texto('Outro parágrafo.')], envio: 'mem8-formulario', situacao: 'rascunho' }));
    // O rascunho de antes já existia (plantado vazio): a rota o grava, com 200
    expect(resp.status).toBe(200);
    expect(linha<{ n: number }>('SELECT COUNT(*) AS n FROM envios').n).toBeGreaterThan(0);
    const antiga = await conferirCadaLote(id, () => salvar(id, { texto: 'Texto de formulário antigo.\n\nSegundo parágrafo.', audios: [{ id: audio.audioId }], fotos: [{ id: foto.fotoId }], situacao: 'rascunho' }));
    expect(antiga.status).toBe(200);
    expect(mensagens(relato(id).id).map((m) => m.tipo)).toEqual(['audio', 'texto', 'texto', 'foto']);
    expect(await antiga.json()).not.toHaveProperty('mensagens');
    const lista = mensagens(relato(id).id).map((m) => (m.tipo === 'audio' ? { id: m.id, ...audio } : m.tipo === 'foto' ? { id: m.id, ...foto } : { id: m.id, tipo: m.tipo, texto: m.texto ?? '' }));
    const publicada = await conferirCadaLote(id, () => salvar(id, { mensagens: lista, envio: 'mem8-publicar', situacao: 'publicada' }));
    expect(publicada.status).toBe(200);
    expect(linha('SELECT memoria_id, principal FROM fotos WHERE id = ?', foto.fotoId)).toEqual({ memoria_id: id, principal: 1 });
  });

  it('faz principal a foto que chega com o relato quando outro pedido tira a única foto no meio', async () => {
    const id = memoria('mem8-foto-principal');
    const original = Number(sql("INSERT INTO fotos (chave, enviada_por, memoria_id, principal) VALUES ('teste/principal.jpg', 'gui', ?, 1)", id).lastInsertRowid);
    const { foto } = midias();
    let retirou = false;
    banco.batch = async (comandos) => {
      if (!retirou && comandos.some((c) => /^INSERT INTO relatos\b/.test(c.sql))) {
        retirou = true;
        const mudanca = await postar(memorias, '/api/memorias', {
          id, titulo: 'Memória de teste', ano: 2001, tipo: 'cotidiano', fotosMostradas: [original], fotos: [],
        }, gui);
        expect(mudanca.status).toBe(200);
      }
      return lote(comandos);
    };
    try {
      expect((await salvar(id, { texto: 'Com foto.', fotos: [{ id: foto.fotoId }] })).status).toBe(201);
      expect(retirou).toBe(true);
      expect(banco.sqlite.prepare('SELECT id, principal FROM fotos WHERE memoria_id = ? AND removida_em IS NULL').all(id)).toEqual([{ id: foto.fotoId, principal: 1 }]);
      conferirRelatos(banco.sqlite, id);
    } finally {
      banco.batch = lote;
    }
  });

  it('refaz o relato se só a memória mudou e mantém a nova foto como principal', async () => {
    const id = memoria('mem10-so-memoria');
    const [base] = await gravar(id, [texto('Base.')]);
    const original = Number(sql("INSERT INTO fotos (chave, enviada_por, memoria_id, principal) VALUES ('teste/principal.jpg', 'gui', ?, 1)", id).lastInsertRowid);
    const { foto } = midias();
    let tentativas = 0;
    banco.batch = async (comandos) => {
      if (comandos.some((c) => /^UPDATE relatos SET texto\b/.test(c.sql)) && ++tentativas === 1) {
        const r = await postar(memorias, '/api/memorias', {
          id, titulo: 'Memória de teste', ano: 2001, tipo: 'cotidiano',
          fotosMostradas: [original], fotos: [], visibilidade: 'nucleos', nucleos: ['bayara-nascimento'],
        }, gui);
        expect(r.status).toBe(200);
        expect(relato(id).texto).toBe('Base.');
        conferirRelatos(banco.sqlite, id);
        expect(banco.sqlite.prepare('SELECT id FROM fotos WHERE memoria_id = ? AND removida_em IS NULL').all(id)).toEqual([]);
      }
      return lote(comandos);
    };
    try {
      expect((await salvar(id, { mensagens: [base, foto] })).status).toBe(200);
      expect(tentativas).toBe(2);
      expect(banco.sqlite.prepare('SELECT id, principal FROM fotos WHERE memoria_id = ? AND removida_em IS NULL').all(id)).toEqual([{ id: foto.fotoId, principal: 1 }]);
      conferirRelatos(banco.sqlite, id);
    } finally {
      banco.batch = lote;
    }
  });

  it('a gravação que encontra a conversa mudada por outra recebe 409, sem refazer nem fundir (MEM-24)', async () => {
    // Antes, o envio sem script só acrescentava no fim e refazia o acréscimo sobre a conversa nova. Sem ele, a
    // comparação da conversa vale sempre: quem perde a corrida recebe o recado de hoje, e nada do que mandou fica
    const { RECADO_MEMORIA_MUDOU } = await import('../src/lib/servidor/repositorio');
    const id = memoria('mem10-acrescentar');
    const [base] = await gravar(id, [texto('Base.')]);
    const { audio, foto } = midias();
    let tentativas = 0;
    let depoisDaOutra = '';
    const tudo = () => JSON.stringify(['relatos', 'relato_mensagens', 'audios', 'fotos', 'envios', 'memorias', 'versoes'].map((t) => banco.sqlite.prepare(`SELECT * FROM "${t}" ORDER BY rowid`).all()));
    banco.batch = async (comandos) => {
      if (comandos.some((c) => /^INSERT INTO envios\b/.test(c.sql)) && ++tentativas === 1) {
        const r = await salvar(id, { mensagens: [base, texto('A primeira gravação.'), { ...audio, transcricao: 'A fala.' }, { ...foto, legenda: 'A imagem.' }] });
        expect(r.status).toBe(200);
        conferirRelatos(banco.sqlite, id);
        depoisDaOutra = tudo();
      }
      return lote(comandos);
    };
    try {
      const r = await salvar(id, { mensagens: [base, texto('Depois, de outra aba.')], envio: 'mem10-acrescentar', situacao: 'publicada' });
      expect(r.status).toBe(409);
      expect(await r.json()).toEqual({ erro: RECADO_MEMORIA_MUDOU });
      expect(tentativas).toBe(1);
      expect(tudo()).toBe(depoisDaOutra);
      expect(mensagens(relato(id).id).map((m) => m.texto ?? m.tipo)).toEqual(['Base.', 'A primeira gravação.', 'audio', 'foto']);
      expect(linha('SELECT transcricao, removido_em FROM audios WHERE id = ?', audio.audioId)).toEqual({ transcricao: 'A fala.', removido_em: null });
      expect(linha('SELECT legenda, removida_em FROM fotos WHERE id = ?', foto.fotoId)).toEqual({ legenda: 'A imagem.', removida_em: null });
      conferirRelatos(banco.sqlite, id);
    } finally {
      banco.batch = lote;
    }
  });

  it('acrescentar uma mensagem e publicar pelo pedido em JSON preservam a transcrição e a legenda', async () => {
    // Antes, pelo envio sem script, que só acrescentava. Agora a janela manda a lista inteira, com os ids que a
    // gravação devolveu e a transcrição e a legenda que ela guarda na tela
    const id = memoria('mem10-legendas');
    const { audio, foto } = midias();
    const primeira = await salvar(id, { situacao: 'rascunho', mensagens: [texto('Base.'), { ...audio, transcricao: 'A voz anotada.' }, { ...foto, legenda: 'O retrato.' }] });
    expect(primeira.status).toBe(200);
    const [a, som, imagem] = ((await primeira.json()) as { mensagens: Mensagem[] }).mensagens;
    const lista = [{ ...a, texto: 'Base.' }, { ...som, transcricao: 'A voz anotada.' }, { ...imagem, legenda: 'O retrato.' }, texto('Mais um parágrafo.')];
    expect((await conferirCadaLote(id, () => salvar(id, { situacao: 'rascunho', mensagens: lista, envio: 'mem10-legendas-1' }))).status).toBe(200);
    expect((await conferirCadaLote(id, () => salvar(id, { situacao: 'publicada', mensagens: lista, envio: 'mem10-legendas-2' }))).status).toBe(200);
    expect(linha('SELECT transcricao FROM audios WHERE id = ?', audio.audioId)).toEqual({ transcricao: 'A voz anotada.' });
    expect(linha('SELECT memoria_id, legenda FROM fotos WHERE id = ?', foto.fotoId)).toEqual({ memoria_id: id, legenda: 'O retrato.' });
    expect(relato(id).texto).toBe('Base.\n\nMais um parágrafo.');
    expect(mensagens(relato(id).id).map((m) => m.id).slice(0, 3)).toEqual([a.id, som.id, imagem.id]);
  });

  it('o lote de 200 mensagens com as mídias e 61 avisos cabe nos limites do D1', async () => {
    const { PESSOAS_DE_TESTE } = await import('../src/lib/servidor/acesso');
    const acessos = PESSOAS_DE_TESTE.length;
    const destinatarios = Array.from({ length: 60 }, (_, i) => `mem10-pessoa-${i}`);
    const medidas: { comandos: number; parametros: number; bytes: number }[] = [];
    try {
      PESSOAS_DE_TESTE.push(...destinatarios);
      sql("INSERT INTO acessos (pessoa) VALUES ('gui') ON CONFLICT DO NOTHING");
      for (const pessoa of destinatarios) {
        sql("INSERT INTO integrantes (id, nome) VALUES (?, 'Pessoa de teste')", pessoa);
        sql('INSERT INTO acessos (pessoa) VALUES (?)', pessoa);
      }
      for (const caso of ['publicar', 'nascer']) {
        const id = memoria(`mem10-limites-${caso}`);
        for (const pessoa of destinatarios) sql('INSERT INTO memoria_integrantes (memoria_id, integrante_id) VALUES (?, ?)', id, pessoa);
        const anexos = Array.from({ length: 179 }, () => midias());
        const entrada = [texto('Base.'), ...anexos.slice(0, 20).map((a) => a.audio), ...anexos.map((a) => a.foto)];
        const lista = caso === 'publicar' ? await gravar(id, entrada, 'rascunho') : entrada;
        const antes = linha<{ versao: number }>('SELECT versao FROM memorias WHERE id = ?', id).versao;
        banco.batch = async (comandos) => {
          if (comandos.some((c) => /^INSERT INTO avisos\b/.test(c.sql))) {
            expect(comandos.filter((c) => /^INSERT INTO avisos\b/.test(c.sql))).toHaveLength(61);
            medidas.push({
              comandos: comandos.length,
              parametros: Math.max(...comandos.map((c) => (c as unknown as { valores: unknown[] }).valores.length)),
              bytes: Math.max(...comandos.map((c) => Buffer.byteLength(c.sql))),
            });
          }
          return lote(comandos);
        };
        expect((await salvar(id, { mensagens: [{ ...lista[0], texto: 'Versão publicada.' }, ...lista.slice(1)] })).status).toBe(caso === 'publicar' ? 200 : 201);
        expect(linha('SELECT versao FROM memorias WHERE id = ?', id)).toEqual({ versao: antes + 1 });
        expect(mensagens(relato(id).id)).toHaveLength(200);
        expect((await salvar(id, { mensagens: [...lista, texto('A 201ª.')] })).status).toBe(400);
        conferirRelatos(banco.sqlite, id);
      }
      expect(medidas).toHaveLength(2);
      for (const medida of medidas) {
        expect(medida.parametros).toBeLessThanOrEqual(100);
        expect(medida.bytes).toBeLessThanOrEqual(100_000);
      }
      console.log('D1 com 200 mensagens, 20 áudios, 179 fotos e 61 avisos', medidas);
    } finally {
      banco.batch = lote;
      PESSOAS_DE_TESTE.length = acessos;
    }
  });

  it('confere cada lote ao restaurar pela lixeira', async () => {
    const id = memoria('mem8-lixeira');
    const { audio, foto } = midias();
    const [a, som, imagem] = await gravar(id, [texto('Antes.'), audio, foto]);
    await gravar(id, [{ ...a, texto: 'Depois.' }, som, imagem]);
    const versao = linha<{ id: number }>("SELECT id FROM versoes WHERE tipo = 'relato' AND item_id = ?", String(relato(id).id));
    const form = new URLSearchParams({ acao: 'restaurar-relato', memoria: id, por: 'elizete', versao: String(versao.id) });
    const resp = await conferirCadaLote(id, () => postar(lixeira, '/api/lixeira', form));
    expect(resp.headers.get('location')).toContain('ok=');
    expect(relato(id).texto).toBe('Antes.');
  });

  it('confere cada lote da memória nova com relato', async () => {
    const { audio } = midias();
    const id = () => linha<{ id: string } | undefined>("SELECT id FROM memorias WHERE titulo = 'Com relato no lote'")?.id;
    const resp = await conferirCadaLote(id, () => postar(memorias, '/api/memorias', {
      titulo: 'Com relato no lote', ano: 2001, tipo: 'cotidiano', pessoas: ['elizete'],
      relato: { por: 'elizete', texto: 'Na memória nova.', audios: [{ id: audio.audioId }], mensagens: [texto('Na memória nova.'), audio] },
    }));
    expect(resp.status).toBe(201);
    expect(mensagens(relato(id()!).id).map((m) => m.tipo)).toEqual(['texto', 'audio']);
  });

  async function prepararRelatoParaCopia(id: string) {
    memoria(id);
    sql("INSERT INTO relatos (memoria_id, por, registrado_por, texto, situacao) VALUES (?, 'elizete', 'elizete', '', 'rascunho')", id);
    const vazio = relato(id).id;
    const resp = await postar(relatos, '/api/relatos', { memoria: id, por: 'gui', mensagens: [texto('Publicado para citar.')] }, gui);
    expect(resp.status).toBe(201);
    const citaId = mensagens(relato(id, 'gui').id)[0].id;
    const { audio, foto } = midias();
    const [citante, som, imagem] = await gravar(id, [{ ...texto('Respondendo.'), citaId }, audio, foto], 'rascunho');
    expect(relato(id).id).toBe(vazio);
    sql("UPDATE relato_mensagens SET enviada_em = '2026-11-20 12:00:00' WHERE id = ?", citante.id!);
    return { id, vazio, citante, som, imagem, citaId };
  }

  async function gravarAte(n: number, { id, vazio, citante, som, imagem, citaId }: Awaited<ReturnType<typeof prepararRelatoParaCopia>>) {
    const atuais = mensagens(vazio).map((m, i) => i === 0 ? { ...citante, texto: 'Corrigida', citaId } :
      i === 1 ? som : i === 2 ? imagem : { id: m.id, tipo: m.tipo, texto: m.texto ?? undefined });
    const loteNovo = [...atuais, ...Array.from({ length: n - atuais.length }, (_, i) => texto(`Parágrafo ${atuais.length + i}.`))];
    await gravar(id, loteNovo);
    expect(mensagens(vazio)).toHaveLength(n);
    expect(mensagens(vazio)[0]).toMatchObject({ id: citante.id, enviada_em: '2026-11-20 12:00:00', cita_id: citaId });
  }

  it.each([80, 81, 200])('restaura a cópia oficial com citações, anexos e %i mensagens', async (n) => {
    const preparo = await prepararRelatoParaCopia(`mem8-copia-${n}`);
    await gravarAte(n, preparo);
    await conferirCopia(preparo.id);
  });

  it('leva o mesmo relato de 80 a 81 e a 200 mensagens, recusa 201 e restaura a última cópia', async () => {
    const preparo = await prepararRelatoParaCopia('mem8-copia-transicao');
    const { id, vazio } = preparo;
    for (const n of [80, 81, 200]) await gravarAte(n, preparo);
    const antes = mensagens(vazio);
    const excedeu = await salvar(id, { mensagens: Array.from({ length: 201 }, () => texto('A mais.')) });
    expect(excedeu.status).toBe(400);
    expect(mensagens(vazio)).toEqual(antes);
    await conferirCopia(id);
  });

  async function conferirCopia(id: string, noMeio?: () => Promise<void>) {
    let indices = 0;
    let editou = false;
    const acervo = await baixarCopiaEmPartes(async (endereco) => {
      const url = new URL(endereco, 'http://localhost');
      const request = new Request(url);
      const resposta = await noPedido(request, () => copia.GET({ url, request, locals: { usuario: gui } } as never));
      expect(resposta.status).toBe(200);
      const parte = await resposta.json();
      if ((parte as IndiceDaCopia).indice) indices++;
      if (noMeio && !editou && parte.tabela === 'relatos' && parte.proxima === null) {
        editou = true;
        await noMeio();
      }
      return parte;
    }, undefined, async () => undefined);
    expect(indices).toBe(noMeio ? 2 : 1);
    expect(editou).toBe(Boolean(noMeio));
    for (const tabela of ['relatos', 'relato_mensagens']) {
      expect(acervo.tabelas[tabela]).toEqual(banco.sqlite.prepare(`SELECT * FROM ${tabela} ORDER BY rowid`).all());
    }
    expect(await restaurarCopia(banco.sqlite, acervo, (db) => {
      conferirRelatos(db, id);
      for (const tabela of ['relatos', 'relato_mensagens']) {
        expect(db.prepare(`SELECT * FROM ${tabela} ORDER BY rowid`).all()).toEqual(acervo.tabelas[tabela]);
      }
    })).toBeNull();
  }

  it('restaura a cópia oficial tirada no primeiro instante visível da gravação', async () => {
    const id = memoria('mem8-copia-no-lote');
    const { audio, foto } = midias();
    let copiou = false;
    banco.batch = async (comandos) => {
      const resultado = await lote(comandos);
      if (!copiou && comandos.some((c) => /^INSERT INTO relatos\b/.test(c.sql))) {
        copiou = true;
        await conferirCopia(id);
      }
      return resultado;
    };
    try {
      expect((await salvar(id, { mensagens: [texto('Tudo junto.'), audio, foto] })).status).toBe(201);
      expect(copiou).toBe(true);
    } finally {
      banco.batch = lote;
    }
  });

  it('reinicia a cópia depois de ler os relatos e restaura a segunda sequência', async () => {
    const id = memoria('mem8-copia-edicao');
    const [antes] = await gravar(id, [texto('Primeiro instante.')]);
    await conferirCopia(id);
    await conferirCopia(id, async () => {
      await gravar(id, [{ ...antes, texto: 'Segundo instante.' }]);
    });
    expect(relato(id).texto).toBe('Segundo instante.');
  });
});
