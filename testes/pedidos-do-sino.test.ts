import { beforeAll, describe, expect, it, vi } from 'vitest';
import { resumoDaMensagem } from '../src/lib/conversa';
import { listaCurta, trechoDoRelato } from '../src/lib/visual';
import type { Publico, Usuario } from '../src/lib/servidor/permissoes';
import type { PedidoDoRelato } from '../src/lib/servidor/pedido-do-relato';
import { abrirBancoDeExemplo } from './apoio/banco-de-exemplo';
import { acrescentarEscondido } from './apoio/casos-escondidos';
import { temSqlite } from './apoio/d1';

const env = vi.hoisted(() => ({ AMBIENTE: 'previa', DB: undefined as unknown, FOTOS: undefined as unknown }));
vi.mock('cloudflare:workers', () => ({ env }));

const pessoas = ['gui', 'giovanna', 'elizete', 'lucas-magno'];
const publico: Publico = { visibilidade: 'todos', nucleos: [] };
type Entrada = { relatoId: number; publico: Publico };
const data = '2026-12-04 12:00:00';
const casosSemPedido = [
  { id: 'sino-descartado', caso: 'relato descartado', situacao: 'rascunho', descartadoEm: data, excluidaEm: null, espera: '[]' },
  { id: 'sino-na-lixeira', caso: 'memória na lixeira', situacao: 'publicada', descartadoEm: null, excluidaEm: data, espera: '[]' },
  { id: 'sino-liberado', caso: 'relato já liberado', situacao: 'publicada', descartadoEm: null, excluidaEm: null, espera: null },
] as const;

describe.skipIf(!(await temSqlite()))('Os pedidos do sino em lote equivalem à leitura de cada aviso', () => {
  let exemplo: Awaited<ReturnType<typeof abrirBancoDeExemplo>>;
  let pedidos: Entrada[];
  const de = new Map<string, number>();
  let restrito: number;
  const semPedido = new Map<string, number>();
  beforeAll(async () => {
    exemplo = await abrirBancoDeExemplo(env);
    const { banco, sql, ultimoRelato } = exemplo;
    acrescentarEscondido(banco.sqlite, 'gui');
    sql("INSERT INTO nucleo_membros (nucleo_id, integrante_id, papel) VALUES ('bracarense', 'zz-pessoa', 'membro')");
    for (const pessoa of pessoas) {
      const memoria = `sino-${pessoa}`;
      sql("INSERT INTO memorias (id, titulo, ano, tipo, criada_por, situacao) VALUES (?, 'Memória do sino', 2000, 'outro', ?, 'publicada')", memoria, pessoa);
      sql("INSERT INTO relatos (memoria_id, por, registrado_por, texto, situacao, so_para_nucleos) VALUES (?, ?, ?, '', 'publicada', '[]')", memoria, pessoa, pessoa);
      const id = ultimoRelato();
      sql("INSERT INTO relato_mensagens (relato_id, tipo, texto, ordem, enviada_em) VALUES (?, 'texto', 'Começo vindo das mensagens', 0, '2026-12-03 09:00:00')", id);
      de.set(pessoa, id);
    }
    sql("INSERT INTO relatos (memoria_id, por, registrado_por, texto, situacao, so_para_nucleos) VALUES ('zz-restrita', 'gui', 'gui', 'Relato em memória restrita', 'publicada', '[]')");
    restrito = ultimoRelato();
    for (const { id, situacao, descartadoEm, excluidaEm, espera } of casosSemPedido) {
      sql(`INSERT INTO memorias (id, titulo, ano, tipo, criada_por, situacao, excluida_em)
        VALUES (?, 'Memória do sino', 2000, 'outro', 'gui', 'publicada', ?)`, id, excluidaEm);
      sql(`INSERT INTO relatos (memoria_id, por, registrado_por, texto, situacao, so_para_nucleos, descartado_em)
        VALUES (?, 'gui', 'gui', 'Começo do relato', ?, ?, ?)`, id, situacao, espera, descartadoEm);
      semPedido.set(id, ultimoRelato());
    }
    pedidos = [...de.values(), restrito, ...semPedido.values(), -1].map((relatoId) => ({ relatoId, publico }));
  });

  async function pedidosAnteriores(quemOlha: Usuario, entradas: Entrada[]) {
    const { paraQuemPassouAVer, comoPublicoAntigo } = await import('../src/lib/servidor/avisos');
    const { quemPassaALer } = await import('../src/lib/servidor/pedido-do-relato');
    const { repo } = exemplo;
    const [nucleos, integrantes] = await Promise.all([repo.listarNucleos(), repo.listarIntegrantes()]);
    const nome = (id: string) => {
      const i = integrantes.find((x) => x.id === id);
      return i?.apelido ?? i?.nome ?? id;
    };
    const resultado = new Map<number, PedidoDoRelato>();
    for (const { relatoId, publico } of entradas) {
      const relato = await repo.obterRelatoPorId(relatoId);
      if (!relato || relato.registradoPor !== quemOlha.pessoa || !relato.soParaNucleos || relato.descartadoEm) continue;
      if (!(await repo.obterMemoria(quemOlha, relato.memoriaId))) continue;
      const texto = relato.texto.trim();
      const comeco = texto ? trechoDoRelato(texto) : resumoDaMensagem((await repo.listarMensagensDosRelatos([relato])).get(relato.id)?.[0] ?? { tipo: 'texto', texto: '' });
      const paraQuem = paraQuemPassouAVer(comoPublicoAntigo(relato.publicoConhecido ?? relato.soParaNucleos), publico, nucleos);
      const nomes = (await quemPassaALer(relato, publico, quemOlha)).map(nome).sort((a, b) => a.localeCompare(b, 'pt-BR'));
      resultado.set(relatoId, { comeco, paraQuem, acao: `Liberar para ${paraQuem}`, leitores: nomes.length ? listaCurta(nomes) : '' });
    }
    return resultado;
  }

  async function comparar(pessoa: string) {
    const { pedidosDosRelatos } = await import('../src/lib/servidor/pedido-do-relato');
    const leitor = exemplo.usuarioDe(pessoa);
    const resultado = await pedidosDosRelatos(leitor, pedidos);
    expect(resultado).toEqual(await pedidosAnteriores(leitor, pedidos));
    return resultado;
  }
  it.each(pessoas)('preserva os pedidos e o começo da conversa para %s', async (pessoa) => {
    expect((await comparar(pessoa)).get(de.get(pessoa)!)?.comeco).toBe('Começo vindo das mensagens');
  });
  it('preserva a resposta para quem não vê um laço privado', async () => {
    expect((await exemplo.repo.pessoasQueONaoVe(exemplo.usuarioDe('gui'))).has('zz-pessoa')).toBe(true);
    expect((await comparar('gui')).get(de.get('gui')!)?.leitores).not.toContain('Pessoa Escondida');
  });
  it('preserva a recusa para quem registrou o relato e deixou de ver a memória restrita', async () => {
    expect(await exemplo.repo.obterRelatoPorId(restrito)).toMatchObject({ registradoPor: 'gui' });
    expect(await exemplo.repo.obterMemoria(exemplo.usuarioDe('gui'), 'zz-restrita')).toBeUndefined();
    expect((await comparar('gui')).has(restrito)).toBe(false);
  });

  it.each(casosSemPedido)('preserva a ausência do pedido para $caso', async ({ id, excluidaEm, descartadoEm, espera }) => {
    const relatoId = semPedido.get(id)!;
    expect(await exemplo.repo.obterRelatoPorId(relatoId)).toMatchObject({
      registradoPor: 'gui', descartadoEm, soParaNucleos: espera === null ? null : [],
    });
    const memoria = await exemplo.repo.obterMemoria(exemplo.usuarioDe('gui'), id);
    expect(memoria?.id).toBe(excluidaEm ? undefined : id);
    const resultado = await comparar('gui');
    expect(resultado.has(de.get('gui')!)).toBe(true);
    expect(resultado.has(relatoId)).toBe(false);
  });
});
