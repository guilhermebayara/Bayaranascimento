// A prova roda sobre as tabelas e os gatilhos instalados pelas migrações.
// Cada escrita compara os pacotes refeitos do banco, sem o cache do servidor.
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { acrescentarEscondido } from './apoio/casos-escondidos';
import { criarD1, temSqlite } from './apoio/d1';
import { COLUNAS_CONFERIDAS_DO_PACOTE, precisaDosGatilhos, tabelaDaCopia } from '../src/lib/servidor/marca-da-copia';

const env = vi.hoisted(() => ({ AMBIENTE: 'previa', DB: undefined as unknown, FOTOS: { list: async () => ({ objects: [], truncated: false }) } }));
vi.mock('cloudflare:workers', () => ({ env }));
describe.skipIf(!(await temSqlite()))('a marca da lista leve acompanha as gravações', async () => {
  const banco = await criarD1();
  env.DB = banco;
  const { prepararBanco } = await import('../src/lib/servidor/banco');
  const { montarPacote } = await import('../src/lib/servidor/lista-leve');
  const { usuarioDaPessoa } = await import('../src/lib/servidor/acesso');
  const { guardarApelidosDoPedido, noPedido } = await import('../src/lib/servidor/ambiente');
  const repo = await import('../src/lib/servidor/repositorio');
  const d = banco.sqlite;
  const leitores = ['gui', 'giovanna', 'elizete', 'lucas-magno'];
  const marca = () => (d.prepare('SELECT valor - fora_do_pacote AS n FROM marca_da_copia').get() as { n: number }).n;
  const pacotes = () => Promise.all(leitores.map(id => noPedido(new Request('https://teste.invalid/explorar'), async () => {
    const u = await usuarioDaPessoa(id);
    if (!u) return null;
    guardarApelidosDoPedido(await repo.listarMeusApelidos(id));
    // A versão do mural também cobre legendas e cópias depois da terceira foto.
    return JSON.stringify(await montarPacote(u, true));
  })));
  async function conferir(nome: string, gravar: () => unknown) {
    const antes = await pacotes();
    const n = marca();
    await gravar();
    const depois = await pacotes();
    if (depois.some((pacote, i) => pacote !== antes[i])) expect(marca(), nome).toBeGreaterThan(n);
    return { mudou: marca() !== n, pacote: depois.some((pacote, i) => pacote !== antes[i]) };
  }
  beforeAll(async () => {
    await prepararBanco();
    acrescentarEscondido(d, 'gui');
    // Uma linha independente também nas tabelas que costumam começar vazias.
    d.exec(`
      INSERT INTO integrantes(id,nome,tipo) VALUES ('mem48','Pessoa de teste','pessoa'), ('mem48-solta','Pessoa sem vínculos','pessoa');
      INSERT INTO nucleos(id,nome) VALUES ('mem48','Família de teste');
      INSERT INTO versoes(tipo,item_id,dados,autor) VALUES ('memoria','zz-restrita','{}','gui');
      INSERT INTO lacos_resumidos(a_id,b_id,papel) VALUES ('gui','mem48','primo');
      INSERT INTO visitas(pessoa,primeira_em,visita_em,ultima_em) VALUES ('gui','2026-12-01','2026-12-01','2026-12-01');
      INSERT INTO acessos(pessoa) VALUES ('gui');
      INSERT INTO proximidades(dono_id,pessoa_id,valor) VALUES ('gui','mem48',50);
      INSERT INTO copias_mensais DEFAULT VALUES;
      INSERT INTO retratos_enviados(chave,tamanho) VALUES ('mem48.jpg',64);
      INSERT INTO ex_para_mim(dono_id,pessoa_id,modo) VALUES ('gui','mem48','discreto');
      INSERT INTO apagados_de_vez(tipo,item_id,por) VALUES ('memoria','mem48','gui');
      INSERT INTO sugestoes(memoria_id,de,para,tipo) VALUES ('zz-restrita','gui','giovanna','recado');
      INSERT INTO pedidos_de_exclusao(pessoa_id,pedido_por) VALUES ('mem48','gui');
      INSERT INTO casal_nucleos(casal_id,nucleo_id) SELECT id,'bracarense' FROM casais LIMIT 1;
      INSERT INTO ajustes(chave,valor) VALUES ('mem48','{}');
      INSERT INTO envios(codigo) VALUES ('mem48');
      INSERT INTO reacoes(memoria_id,alvo,alvo_id,pessoa,simbolo) VALUES ('zz-restrita','memoria',0,'gui','coracao');
    `);
    d.exec("INSERT INTO apelidos_meus(dono_id,pessoa_id,apelido) VALUES ('gui','elizete','Mãe')");
    d.exec("INSERT INTO capitulo_familias(capitulo_id,nucleo_id) SELECT id,'bracarense' FROM capitulos LIMIT 1");
  });

  it('toda tabela do acervo invalida em cada operação, exceto as parcelas conferidas campo a campo', () => {
    const tabelas = d.prepare("SELECT name FROM sqlite_master WHERE type='table'").all() as { name: string }[];
    for (const { name } of tabelas.filter(t => precisaDosGatilhos(t.name))) {
      for (const op of ['insert', 'update', 'delete']) {
        const r = d.prepare("SELECT sql FROM sqlite_master WHERE type='trigger' AND name=?").get(`marca_da_copia_${name}_${op}`) as { sql: string };
        expect(r.sql, name).toContain('SET valor = valor + 1');
        const excecao = ['reacoes', 'relato_mensagens'].includes(name) || (op === 'update' && Object.hasOwn(COLUNAS_CONFERIDAS_DO_PACOTE, name));
        expect(r.sql.includes('fora_do_pacote'), name + ' ' + op).toBe(excecao);
      }
    }
    for (const [tabela, comparadas] of Object.entries(COLUNAS_CONFERIDAS_DO_PACOTE)) {
      const especiais = tabela === 'memorias' ? ['versao'] : tabela === 'relatos' ? ['texto', 'atualizado_em', 'publicado_em'] : [];
      const colunas = d.prepare(`PRAGMA table_info(${tabela})`).all() as { name: string }[];
      expect(colunas.map(c => c.name).sort()).toEqual([...comparadas.split(' '), ...especiais].sort());
    }
  });

  it('apagar e inserir linhas do exemplo, ou alterar os campos que aparecem e os que autorizam', async () => {
    const tabelas = d.prepare("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name").all() as { name: string }[];
    for (const { name } of tabelas.filter(t => tabelaDaCopia(t.name))) {
      let conferida = false;
      // Escolhe uma linha que o próprio esquema permite apagar sem quebrar uma referência.
      const ids = d.prepare(`SELECT rowid AS id FROM "${name}" ORDER BY rowid DESC`).all() as { id: number }[];
      for (const { id } of ids) {
        d.exec('SAVEPOINT ensaio');
        try {
          const linha = d.prepare(`SELECT * FROM "${name}" WHERE rowid=?`).get(id) as Record<string, string | number | null>;
          const primeira = Object.keys(linha)[0]!;
          await conferir('atualizar ' + name, () => d.prepare(`UPDATE "${name}" SET "${primeira}"="${primeira}" WHERE rowid=?`).run(id));
          const apagar = () => d.prepare(`DELETE FROM "${name}" WHERE rowid=?`).run(id);
          await conferir('apagar ' + name, apagar);
          const colunas = Object.keys(linha);
          await conferir('inserir ' + name, () => d.prepare(`INSERT INTO "${name}" (${colunas.map(c => '"'+c+'"')}) VALUES (${colunas.map(() => '?')})`).run(...Object.values(linha)));
          conferida = true;
          break;
        } catch (e) {
          if (!String(e).includes('FOREIGN KEY constraint failed')) throw e;
        } finally {
          d.exec('ROLLBACK TO ensaio; RELEASE ensaio');
        }
      }
      expect(conferida, 'falta uma linha de exemplo para ' + name).toBe(true);
    }
    const alteracoes = [
      "UPDATE memorias SET visibilidade='todos',titulo=titulo||'!' WHERE id='zz-restrita'",
      "UPDATE integrantes SET nome=nome||'!' WHERE id='gui'",
      "UPDATE apelidos_meus SET apelido='Outro apelido'",
      "UPDATE nucleo_membros SET papel='parente' WHERE integrante_id='gui'",
      "UPDATE nucleos SET nome=nome||'!'",
      "UPDATE lacos_coracao SET privado=0 WHERE pessoa_id='zz-pessoa'",
      "UPDATE casais SET visibilidade='todos' WHERE b_id='zz-pessoa'",
      "UPDATE capitulos SET titulo=titulo||'!'",
      "UPDATE temas SET nome=nome||'!'",
      "UPDATE fotos SET legenda='Legenda nova' WHERE memoria_id IS NOT NULL",
      "UPDATE fotos SET removida_em='2026-12-01' WHERE relato_id IS NOT NULL",
      "UPDATE audios SET removido_em='2026-12-01'",
      "UPDATE relatos SET so_para_nucleos='[]' WHERE por='zz-pessoa'",
      "UPDATE relatos SET situacao='rascunho' WHERE por='zz-pessoa'",
      "UPDATE relatos SET texto='' WHERE texto IS NOT NULL",
    ];
    for (const sql of alteracoes) {
      d.exec('SAVEPOINT alteracao');
      try {
        expect((await conferir(sql, () => d.exec(sql))).mudou, sql).toBe(true);
      } finally { d.exec('ROLLBACK TO alteracao; RELEASE alteracao'); }
    }
  }, 60_000);

  it('o coração e acrescentar texto a uma conversa conservam os quatro pacotes e a marca', async () => {
    const gui = (await usuarioDaPessoa('gui'))!;
    const memoria = '1992-chegada-do-gui';
    const geral = () => (d.prepare('SELECT valor FROM marca_da_copia').get() as { valor: number }).valor;
    const antes = geral();
    expect(await conferir('coração', () => repo.alternarReacao(memoria, 'memoria', 0, 'coracao', gui))).toEqual({ mudou: false, pacote: false });
    const aposCoracao = geral();
    expect(aposCoracao).toBeGreaterThan(antes);
    const r = d.prepare("SELECT id, memoria_id, por, registrado_por FROM relatos WHERE situacao='publicada' AND TRIM(texto)<>'' LIMIT 1").get() as { id: number; memoria_id: string; por: string; registrado_por: string };
    const u = (await usuarioDaPessoa(r.registrado_por))!;
    const anterior = (await repo.obterRelatoRegistradoPor(r.memoria_id, r.por, u))!;
    const memoriaDoRelato = (await repo.obterMemoria(u, r.memoria_id))!;
    const junto = [banco.prepare("INSERT INTO relato_mensagens(relato_id,ordem,tipo,texto) VALUES (?,999,'texto','Mais uma')").bind(r.id)];
    expect(await conferir('mensagem', () => repo.salvarRelato(r.memoria_id, r.por, anterior.texto + ' Mais uma', 'publicada', u, anterior, { guardar: false }, { conferir: memoriaDoRelato.versao, junto: junto as never }))).toEqual({ mudou: false, pacote: false });
    expect(geral()).toBeGreaterThan(aposCoracao);
  });
});
