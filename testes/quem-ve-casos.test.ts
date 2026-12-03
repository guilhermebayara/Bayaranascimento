// Os casos da AC3 (26/11/2026; auditoria AC, seção 3.3), com as rotas de verdade sobre o banco SQLite em
// memória (testes/apoio/d1.ts): V-1, o sentido da lista vazia (V-2, resposta do Gui à pergunta 2), o "Ver
// como" recusado na produção e paraOLeitor, que a D2 vai usar. As regras moram em src/lib/servidor/quem-ve.ts.
import { describe, expect, it, vi } from 'vitest';
import { temSqlite, type D1DeTeste } from './apoio/d1';
import { paraOLeitor } from '../src/lib/servidor/quem-ve';

const comSqlite = await temSqlite();

const env = vi.hoisted(() => ({ AMBIENTE: 'previa' as string, DB: undefined as unknown, FOTOS: undefined as unknown, ACESSOS: '{}' as string }));
vi.mock('cloudflare:workers', () => ({ env }));
env.FOTOS = { list: async () => ({ objects: [], truncated: false }), delete: async () => undefined, put: async () => undefined, get: async () => null, head: async () => null };

describe('paraOLeitor: a memória como pode sair do servidor (para a D2)', () => {
  // A entrada traz tudo o que a memória completa tem, e mais: o relato que espera, o nome de quem o leitor não
  // vê, os núcleos da memória restrita, a foto que veio com o relato e quem criou
  const entrada = {
    id: 'm-restrita',
    titulo: 'Festa da família',
    ano: 1998,
    mes: 12,
    dia: 24,
    aproximada: false,
    lugar: 'Sabará',
    tipo: 'outro',
    tipoOutro: 'Ceia',
    situacao: 'publicada' as const,
    visibilidade: 'nucleos' as const,
    nucleos: ['bracarense-restrita'],
    criadaPor: 'criadora-escondida',
    integrantes: ['gui', 'nome-privado', 'na-lixeira', 'giovanna'],
    capitulos: ['natais', 'capitulo-restrito'],
    temas: ['ceia', 'tema-restrito'],
    fotos: [
      { id: 1, chave: '2026/do-relato-que-espera.jpg', legenda: 'Do relato que espera', principal: true, enviadaPor: 'giovanna', relatoId: 7, copias: null },
      { id: 2, chave: '2026/da-memoria.jpg', legenda: 'A mesa', principal: false, enviadaPor: 'gui', relatoId: null, copias: null },
    ],
    relatos: 2,
    exemplo: false,
    criadaEm: '2026-11-20 10:00:00',
    relatosQueEsperam: [{ id: 7, texto: 'Texto do relato que espera', soParaNucleos: ['nucleo-so-do-relato'] }],
  };
  const visto = { naoVe: new Set(['nome-privado', 'na-lixeira']), capitulosQueVe: new Set(['natais']), temasQueVe: new Set(['ceia']) };

  it('sai só a lista de campos, sem quem criou, sem o texto dos relatos e sem as fotos de relato que ele não vê', () => {
    const saida = paraOLeitor(entrada, visto);
    // A D2 (03/12/2026) acrescentou o que os filtros e as formas de ver do Explorar usam (docs/regras/explorar.md,
    // "A lista leve"): as famílias da memória (o filtro de família, e a tela já escrevia "só Bayara e Nascimento"
    // na restrita), quantos relatos o leitor vê, as fotos que ele vê e o que cada filtro pergunta
    expect(Object.keys(saida).sort()).toEqual(
      ['ano', 'aproximada', 'capitulos', 'capitulosDaLinha', 'capitulosDoFiltro', 'comAudio', 'contei', 'criadaEm', 'dia', 'exemplo', 'fotoChave', 'fotos', 'id', 'integrantes', 'lugar', 'mes', 'nucleos', 'quantasFotos', 'relatos', 'restrita', 'situacao', 'temas', 'tipo', 'tipoOutro', 'titulo'].sort(),
    );
    expect(saida).toEqual({
      id: 'm-restrita',
      titulo: 'Festa da família',
      ano: 1998,
      mes: 12,
      dia: 24,
      aproximada: false,
      lugar: 'Sabará',
      tipo: 'outro',
      tipoOutro: 'Ceia',
      fotoChave: { chave: '2026/da-memoria.jpg', legenda: 'A mesa', copias: null },
      integrantes: ['gui', 'giovanna'],
      capitulos: ['natais'],
      temas: ['ceia'],
      situacao: 'publicada',
      nucleos: ['bracarense-restrita'],
      restrita: true,
      exemplo: false,
      criadaEm: '2026-11-20 10:00:00',
      relatos: 2,
      // A foto que veio com o relato que espera fica de fora: o leitor não vê o relato
      fotos: [{ chave: '2026/da-memoria.jpg', legenda: 'A mesa', copias: null }],
      quantasFotos: 1,
      comAudio: false,
      contei: false,
      capitulosDaLinha: [],
      capitulosDoFiltro: [],
    });
  });

  it('nada do relato que espera, do nome privado, de quem criou nem dos capítulos e temas restritos chega à saída', () => {
    const texto = JSON.stringify(paraOLeitor(entrada, visto));
    for (const escondido of ['Texto do relato que espera', 'do-relato-que-espera', 'nucleo-so-do-relato', 'nome-privado', 'na-lixeira', 'criadora-escondida', 'capitulo-restrito', 'tema-restrito', 'criadaPor', 'relatosQueEsperam', 'soParaNucleos', 'enviadaPor', 'relatoId', 'principal', 'visibilidade']) {
      expect(texto, escondido).not.toContain(escondido);
    }
  });

  it('a foto de um relato sai só quando o leitor vê o relato, e as fotos param nas três primeiras', () => {
    const comORelato = paraOLeitor(entrada, { ...visto, relatosVistos: new Set([7]) });
    expect(comORelato.fotos.map((f) => f.chave)).toEqual(['2026/do-relato-que-espera.jpg', '2026/da-memoria.jpg']);
    expect(comORelato.quantasFotos).toBe(2);
    // A foto-chave continua a da memória
    expect(comORelato.fotoChave?.chave).toBe('2026/da-memoria.jpg');
    const muitas = Array.from({ length: 6 }, (_, n) => ({ id: 20 + n, chave: `2026/f${n}.jpg`, legenda: null, principal: n === 0, enviadaPor: 'gui', relatoId: null, copias: null }));
    const comMuitas = paraOLeitor({ ...entrada, fotos: muitas }, visto);
    expect(comMuitas.fotos.map((f) => f.chave)).toEqual(['2026/f0.jpg', '2026/f1.jpg', '2026/f2.jpg']);
    expect(comMuitas.quantasFotos).toBe(6);
  });

  it('o áudio, o "você já contou" e os capítulos vêm do que o leitor vê', () => {
    const capitulos = [
      { id: 'natais', modo: 'reunido' as const, inicio: null, fim: null, dentroDe: null, pessoas: [], familias: [] },
      { id: 'anos-90', modo: 'epoca' as const, inicio: { ano: 1990, mes: null, dia: null }, fim: { ano: 1999, mes: null, dia: null }, dentroDe: null, pessoas: [], familias: [] },
      { id: 'dentro-dos-natais', modo: 'reunido' as const, inicio: null, fim: null, dentroDe: 'natais', pessoas: [], familias: [] },
    ];
    const saida = paraOLeitor({ ...entrada, capitulos: ['dentro-dos-natais', 'capitulo-restrito'] }, { ...visto, capitulos, comAudio: new Set(['m-restrita']), contei: new Set(['outra']) });
    expect(saida.comAudio).toBe(true);
    expect(saida.contei).toBe(false);
    // Na linha, a época e o capítulo de dentro; no filtro, o de fora também conta (a memória do de dentro é dele)
    expect(saida.capitulosDaLinha).toEqual(['anos-90', 'dentro-dos-natais']);
    expect(saida.capitulosDoFiltro).toEqual(['natais', 'anos-90', 'dentro-dos-natais']);
    expect(JSON.stringify(saida)).not.toContain('capitulo-restrito');
  });

  it('a foto-chave é a principal da memória; sem foto da memória, nenhuma', () => {
    const comPrincipal = { ...entrada, fotos: [...entrada.fotos, { id: 3, chave: '2026/principal.jpg', legenda: null, principal: true, enviadaPor: 'gui', relatoId: null, copias: null }] };
    expect(paraOLeitor(comPrincipal, visto).fotoChave?.chave).toBe('2026/principal.jpg');
    expect(paraOLeitor({ ...entrada, fotos: [entrada.fotos[0]!] }, visto).fotoChave).toBeNull();
  });

  it('as cópias da foto-chave saem só com os campos de Copias, mesmo quando o banco traz mais', () => {
    const copias = { formato: 'webp' as const, pequena: [400, 300] as [number, number], media: [1600, 1200] as [number, number], original: [4000, 3000] as [number, number], bytes: 250000, donaDaFoto: 'criadora-escondida', relatoQueEspera: 'Texto do relato que espera' };
    const fotos = [{ id: 9, chave: '2026/com-copias.jpg', legenda: null, principal: true, enviadaPor: 'gui', relatoId: null, copias }];
    const saida = paraOLeitor({ ...entrada, fotos }, visto).fotoChave!.copias!;
    expect(Object.keys(saida).sort()).toEqual(['bytes', 'formato', 'media', 'original', 'pequena']);
    expect(saida).toEqual({ formato: 'webp', pequena: [400, 300], media: [1600, 1200], original: [4000, 3000], bytes: 250000 });
    expect(saida.pequena).not.toBe(copias.pequena);
    expect(JSON.stringify(saida)).not.toContain('escondida');
    // Sem a medida da original, o campo não sai
    const { original: _semOriginal, ...semOriginal } = copias;
    const sem = paraOLeitor({ ...entrada, fotos: [{ ...fotos[0]!, copias: semOriginal }] }, visto).fotoChave!.copias!;
    expect(Object.keys(sem).sort()).toEqual(['bytes', 'formato', 'media', 'pequena']);
  });

  it('não muda a memória que recebeu', () => {
    paraOLeitor(entrada, { naoVe: new Set(['gui']), capitulosQueVe: new Set(), temasQueVe: new Set() });
    expect(entrada.integrantes).toHaveLength(4);
    expect(entrada.capitulos).toHaveLength(2);
  });
});

describe.skipIf(!comSqlite)('V-1, a lista vazia e o "Ver como" na produção', async () => {
  const { criarD1 } = await import('./apoio/d1');
  const banco: D1DeTeste = await criarD1();
  env.DB = banco;
  const { prepararBanco } = await import('../src/lib/servidor/banco');
  await prepararBanco();
  const repo = await import('../src/lib/servidor/repositorio');
  const rotas = { memorias: await import('../src/pages/api/memorias'), relatos: await import('../src/pages/api/relatos') };
  const comoRota = await import('../src/pages/como/[id]');
  const { pessoaQuePede } = await import('../src/lib/servidor/acesso');
  const { relatoNaTv } = await import('../src/lib/sala');
  type Usuario = import('../src/lib/servidor/permissoes').Usuario;
  const tipos = await repo.listarTipos();

  const sql = (texto: string, ...valores: (string | number | null)[]) => banco.sqlite.prepare(texto).run(...valores);
  const linha = <T>(texto: string, ...valores: (string | number | null)[]) => banco.sqlite.prepare(texto).get(...valores) as T;
  const usuarioDe = (pessoa: string): Usuario => {
    const i = linha<{ nome: string; admin: number }>('SELECT nome, admin FROM integrantes WHERE id = ?', pessoa);
    const nucleos = (banco.sqlite.prepare(`SELECT nucleo_id FROM nucleo_membros WHERE integrante_id = ? AND papel = 'membro'`).all(pessoa) as { nucleo_id: string }[]).map((n) => n.nucleo_id);
    return { pessoa, nome: i.nome, admin: Boolean(i.admin), nucleos };
  };
  const pedir = async (rota: keyof typeof rotas, quem: Usuario, corpo: Record<string, unknown>) => {
    const request = new Request(`http://localhost/api/${rota}`, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: 'http://localhost' }, body: JSON.stringify(corpo) });
    const resposta = await rotas[rota].POST({ request, locals: { usuario: quem, tipos } } as never);
    return { status: resposta.status, corpo: (await resposta.json()) as Record<string, unknown> };
  };
  const [gui, giovanna] = ['gui', 'giovanna'].map(usuarioDe);

  describe('V-1: o laço aberto com quem está na lixeira não conta', () => {
    // X está num laço "só eu vejo" do Gui, e o único laço aberto de X é com Y, que está na lixeira. Para a
    // família, Y sumiu, e o laço com ele também: X só existe para o Gui
    sql(`INSERT INTO integrantes (id, nome, criado_por) VALUES ('t-v1-x', 'Dona Xis', 'gui'), ('t-v1-casal', 'Seu Casal', 'gui')`);
    sql(`INSERT INTO integrantes (id, nome, criado_por, excluida_em, excluida_por) VALUES ('t-v1-y', 'Seu Ipsilon', 'gui', '2026-11-20 10:00:00', 'gui')`);
    sql(`INSERT INTO lacos_coracao (dono_id, pessoa_id, nome, privado) VALUES ('gui', 't-v1-x', 'amiga', 1), ('gui', 't-v1-casal', 'amigo', 1)`);
    sql(`INSERT INTO lacos_coracao (dono_id, pessoa_id, nome, privado) VALUES ('t-v1-y', 't-v1-x', 'vizinha', 0)`);
    sql(`INSERT INTO casais (a_id, b_id, visibilidade, criado_por) VALUES ('t-v1-casal', 't-v1-y', 'todos', 'gui')`);

    it('as duas pessoas são só do Gui, e a Giovanna não vê nenhuma', async () => {
      const soDoGui = await repo.pessoasQueSoVoceVe(gui);
      expect(soDoGui.has('t-v1-x')).toBe(true);
      expect(soDoGui.has('t-v1-casal')).toBe(true);
      const naoVe = await repo.pessoasQueONaoVe(giovanna);
      expect(naoVe.has('t-v1-x')).toBe(true);
      expect(naoVe.has('t-v1-casal')).toBe(true);
    });

    it('publicar uma memória com ela recebe o aviso de “alguém que só você vê”, sem salvar nada', async () => {
      const antes = linha<{ n: number }>('SELECT COUNT(*) AS n FROM memorias').n;
      const { status, corpo } = await pedir('memorias', gui, { titulo: 'V-1: tarde com a vizinha', ano: 2010, tipo: 'causo', pessoas: ['gui', 't-v1-x'] });
      expect(status).toBe(409);
      expect(corpo.codigo).toBe('pessoa-privada');
      expect(corpo.pessoas).toEqual([{ id: 't-v1-x', nome: 'Dona Xis' }]);
      expect(corpo.erro).toContain('Dona Xis só aparece para você');
      expect(linha<{ n: number }>('SELECT COUNT(*) AS n FROM memorias').n).toBe(antes);
    });

    it('restaurar Y da lixeira devolve o laço aberto, e X deixa de ser só do Gui', async () => {
      sql(`UPDATE integrantes SET excluida_em = NULL, excluida_por = NULL WHERE id = 't-v1-y'`);
      try {
        const soDoGui = await repo.pessoasQueSoVoceVe(gui);
        expect(soDoGui.has('t-v1-x')).toBe(false);
        expect(soDoGui.has('t-v1-casal')).toBe(false);
      } finally {
        sql(`UPDATE integrantes SET excluida_em = '2026-11-20 10:00:00', excluida_por = 'gui' WHERE id = 't-v1-y'`);
      }
    });
  });

  describe('V-2: a lista de famílias vazia espera o sim (resposta do Gui, 26/11)', () => {
    // Quem escreve não é membro de família nenhuma, numa memória que já teve mais de um público, com a página
    // de antes (sem o campo do público): a página mostrava só as famílias de quem escreve, nenhuma
    sql(`INSERT INTO integrantes (id, nome) VALUES ('t-v2-sem-familia', 'Pessoa Sem Família')`);
    const semFamilia = usuarioDe('t-v2-sem-familia');
    const BN = 'bayara-nascimento';
    const abertaDepois = async (titulo: string) => {
      const ficha = { titulo, ano: 2021, tipo: 'causo', pessoas: ['giovanna'], visibilidade: 'nucleos', nucleos: [BN] };
      const id = (await pedir('memorias', giovanna, ficha)).corpo.id as string;
      expect((await pedir('memorias', giovanna, { ...ficha, id, visibilidade: 'todos' })).status).toBe(200);
      return id;
    };

    it('o relato nasce com a lista vazia, fica só com quem escreveu e não vai à TV', async () => {
      expect(semFamilia.nucleos).toEqual([]);
      const id = await abertaDepois('V-2: sem família, memória que mudou');
      expect((await pedir('relatos', semFamilia, { memoria: id, por: 't-v2-sem-familia', texto: 'Escrito por quem não tem família.' })).status).toBe(201);
      const gravado = linha<{ id: number; so_para_nucleos: string | null }>(`SELECT id, so_para_nucleos FROM relatos WHERE memoria_id = ? AND por = 't-v2-sem-familia'`, id);
      expect(gravado.so_para_nucleos).toBe('[]');
      const relato = (await repo.obterRelato(id, 't-v2-sem-familia', semFamilia))!;
      expect(relato.soParaNucleos).toEqual([]);
      // Quem escreveu vê; quem vê a memória não vê o relato até o sim
      expect((await repo.listarRelatos(semFamilia, id)).map((r) => r.id)).toContain(gravado.id);
      for (const outro of [gui, giovanna]) expect((await repo.listarRelatos(outro, id)).map((r) => r.id), outro.pessoa).not.toContain(gravado.id);
      // Nem na TV, nem para quem escreveu: o lado mais fechado
      expect(relatoNaTv(relato)).toBe(false);
      expect(await repo.relatosQueVaoATv([gravado.id])).toEqual(new Set());
      // E o pedido para liberar chega a quem escreveu, como nos outros relatos que esperam
      expect(linha<{ n: number }>(`SELECT COUNT(*) AS n FROM avisos WHERE relato_id = ? AND para = 't-v2-sem-familia' AND tipo = 'liberar-relato' AND resolvido_em IS NULL`, gravado.id).n).toBe(1);
    });

    it('sem espera, o site grava NULL, e o relato vai à TV', async () => {
      const id = (await pedir('memorias', giovanna, { titulo: 'V-2: sempre aberta', ano: 2021, tipo: 'causo', pessoas: ['giovanna'], visibilidade: 'todos' })).corpo.id as string;
      expect((await pedir('relatos', semFamilia, { memoria: id, por: 't-v2-sem-familia', texto: 'Na memória que nunca mudou.' })).status).toBe(201);
      const gravado = linha<{ id: number; so_para_nucleos: string | null }>(`SELECT id, so_para_nucleos FROM relatos WHERE memoria_id = ? AND por = 't-v2-sem-familia'`, id);
      expect(gravado.so_para_nucleos).toBeNull();
      expect(await repo.relatosQueVaoATv([gravado.id])).toEqual(new Set([gravado.id]));
    });

    it('os relatos que já existem com a lista vazia continuam esperando, sem migração', async () => {
      const id = (await pedir('memorias', giovanna, { titulo: 'V-2: lista vazia de antes', ano: 2021, tipo: 'causo', pessoas: ['giovanna'], visibilidade: 'todos' })).corpo.id as string;
      sql(`INSERT INTO relatos (memoria_id, por, registrado_por, texto, situacao, so_para_nucleos) VALUES (?, 'giovanna', 'giovanna', 'De antes', 'publicada', '[]')`, id);
      const relato = linha<{ id: number }>(`SELECT id FROM relatos WHERE memoria_id = ? AND por = 'giovanna'`, id).id;
      expect((await repo.listarRelatos(gui, id)).map((r) => r.id)).not.toContain(relato);
      expect((await repo.listarRelatos(giovanna, id)).map((r) => r.id)).toContain(relato);
      expect(await repo.relatosQueVaoATv([relato])).toEqual(new Set());
    });
  });

  describe('o "Ver como" na produção', () => {
    const verComo = (id: string) => comoRota.GET({ params: { id }, url: new URL(`http://localhost/como/${id}?volta=/`) } as never) as Response;

    it('nas prévias, troca a pessoa vista', () => {
      env.AMBIENTE = 'previa';
      const resposta = verComo('elizete');
      expect(resposta.status).toBe(303);
      expect(resposta.headers.get('Set-Cookie')).toContain('como=elizete');
    });

    it('na produção, /como/<id> responde como um endereço que não existe, sem cookie, para qualquer pessoa', async () => {
      vi.stubEnv('DEV', false);
      env.AMBIENTE = 'producao';
      try {
        for (const id of ['gui', 'giovanna', 'elizete', 'lucas-magno']) {
          const resposta = verComo(id);
          expect(resposta.status, id).toBe(404);
          expect(resposta.headers.get('Set-Cookie'), id).toBeNull();
          expect(resposta.headers.get('Location'), id).toBeNull();
        }
        // E o cookie de antes não vale: sem o login do Access, ninguém é ninguém
        const comCookie = new Request('http://localhost/', { headers: { Cookie: 'como=elizete' } });
        expect(await pessoaQuePede(comCookie)).toBeUndefined();
      } finally {
        env.AMBIENTE = 'previa';
        vi.unstubAllEnvs();
      }
    });
  });
});
