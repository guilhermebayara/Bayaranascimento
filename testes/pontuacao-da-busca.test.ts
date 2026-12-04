import { beforeAll, describe, expect, it, vi } from 'vitest';
import * as pontuacao from '../src/lib/busca';
import type { DocumentoDaBusca } from '../src/lib/busca';
import { abrirBancoDeExemplo } from './apoio/banco-de-exemplo';
import { buscarAntes } from './apoio/busca-anterior';
import { acrescentarEscondido } from './apoio/casos-escondidos';
import { temSqlite } from './apoio/d1';

const env = vi.hoisted(() => ({ AMBIENTE: 'previa', DB: undefined as unknown, FOTOS: undefined as unknown }));
vi.mock('cloudflare:workers', () => ({ env }));

describe.skipIf(!(await temSqlite()))('A pontuação da busca preserva os empates, os trechos e os motivos', () => {
  let exemplo: Awaited<ReturnType<typeof abrirBancoDeExemplo>>;
  beforeAll(async () => {
    exemplo = await abrirBancoDeExemplo(env);
    acrescentarEscondido(exemplo.banco.sqlite, 'gui');
  });

  async function documentos(pessoa: string): Promise<DocumentoDaBusca[]> {
    const { repo, usuarioDe } = exemplo;
    const leitor = usuarioDe(pessoa);
    const [memorias, pessoas, temas, capitulos, tipos] = await Promise.all([
      repo.listarMemorias(leitor), repo.listarIntegrantesQueVe(leitor), repo.listarTemasVisiveis(leitor),
      repo.listarCapitulos(leitor), repo.listarTipos(),
    ]);
    return Promise.all(memorias.map(async (m) => ({
      id: m.id, titulo: m.titulo, ano: m.ano, lugar: m.lugar, tipo: tipos.find((t) => t.id === m.tipo)?.rotulo ?? null,
      capitulos: capitulos.filter((c) => m.capitulos.includes(c.id)).map((c) => c.titulo),
      temas: temas.filter((t) => m.temas.includes(t.id)).map((t) => t.nome),
      pessoas: pessoas.filter((i) => m.integrantes.includes(i.id)).map((i) => ({ id: i.id, nome: i.apelido ?? i.nome, outrosNomes: [i.nome] })),
      textos: [...(await repo.listarRelatos(leitor, m.id)).filter((r) => r.situacao === 'publicada').map((r) => ({
        campo: 'relato' as const, por: r.por, texto: r.texto,
      })), ...m.fotos.flatMap((f) => f.legenda ? [{ campo: 'legenda' as const, por: '', texto: f.legenda }] : [])],
    })));
  }

  function conferir(docs: DocumentoDaBusca[], consultas: string[]) {
    for (const q of consultas) expect(pontuacao.buscar(docs, q), q).toEqual(buscarAntes(docs, q));
  }

  it.each(['gui', 'giovanna', 'elizete', 'lucas-magno'])('preserva o resultado do acervo de %s', async (pessoa) => {
    const docs = await documentos(pessoa);
    conferir(docs, ['natal casa vó', 'natal', 'vo vivica', 'casamentos', 'sabará', '1994', 'buquê', 'praia casa', 'festa']);
  });
  it('preserva os motivos de parentesco e da transcrição de áudio', () => {
    const docs: DocumentoDaBusca[] = [{
      id: 'memoria-com-audio', titulo: 'Um dia no quintal', ano: 1994, lugar: null, tipo: null, capitulos: [], temas: [],
      pessoas: [{ id: 'bela', nome: 'Bela', outrosNomes: [], parentesco: 'sua avó' }],
      textos: [{ campo: 'audio', por: 'Bela', texto: 'Plantamos uma castanheira perto do portão.' }],
    }];
    const busca = 'vovó castanheira';
    conferir(docs, [busca]);
    expect(pontuacao.buscar(docs, busca)).toEqual([{
      id: 'memoria-com-audio', pontos: 6, motivos: [
        { campo: 'pessoa', nome: 'Bela', parentesco: 'sua avó' },
        { campo: 'audio', por: 'Bela', trecho: { antes: 'Plantamos uma ', achado: 'castanheira', depois: ' perto do portão.' } },
      ],
    }]);
  });

  it('preserva a resposta da busca no acervo com o trecho de um áudio de exemplo', async () => {
    const { buscarNoAcervo } = await import('../src/lib/servidor/busca');
    const leitor = exemplo.usuarioDe('gui');
    const tipos = await exemplo.repo.listarTipos();
    const busca = 'panela';
    const atual = await buscarNoAcervo(leitor, tipos, busca);
    const pontuarAntes = vi.spyOn(pontuacao, 'buscar').mockImplementation(buscarAntes);
    try {
      const anterior = await buscarNoAcervo(leitor, tipos, busca);
      expect(pontuarAntes).toHaveBeenCalledWith(expect.any(Array), busca);
      expect(atual).toEqual(anterior);
      expect(atual.achados[0]).toMatchObject({
        id: '1992-chegada-do-gui', motivos: [{ campo: 'audio', trecho: { achado: 'panela' } }],
      });
    } finally {
      pontuarAntes.mockRestore();
    }
  });

  it('preserva o resultado quando um relato só existe num laço privado', async () => {
    const docs = await documentos('gui');
    expect(docs.flatMap((d) => d.textos).some((t) => t.por === 'zz-pessoa')).toBe(false);
    conferir(docs, ['relato escondido', 'pessoa escondida']);
  });
  it('preserva o resultado da memória restrita só para quem pode vê-la', async () => {
    const gui = await documentos('gui');
    const lucio = await documentos('lucio');
    expect(gui.some((m) => m.id === 'zz-restrita')).toBe(false);
    expect(lucio.some((m) => m.id === 'zz-restrita')).toBe(true);
    for (const docs of [gui, lucio]) conferir(docs, ['escondida', 'texto escondido']);
  });
});
