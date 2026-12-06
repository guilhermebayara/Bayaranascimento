// A linha "Acessos" de Cuidar do acervo (MEM-68, decisão D1 do Gui, 6/12/2026): a leitura do segredo ACESSOS,
// válido, vazio, quebrado e com id que não existe, o que a conferência diz e o que nunca sai dela (os e-mails).
// O login continua fechado quando o segredo não lê, e o log do Worker registra a falha sem o conteúdo do segredo.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { acessosPedemAtencao, conferirAcessos, fraseDosAcessos, lerSegredoDeAcessos, numeroDosAcessos, type ConferenciaDosAcessos } from '../src/lib/acessos';
import { numeroDasPendencias, pendenciasDaAdministracao } from '../src/lib/conta';

const env = vi.hoisted(() => ({ ACESSOS: undefined as string | undefined }));
const onde = vi.hoisted(() => ({ ambiente: 'producao' as string }));
vi.mock('cloudflare:workers', () => ({ env }));
vi.mock('../src/lib/servidor/ambiente', () => ({ ambiente: () => onde.ambiente }));
vi.mock('../src/lib/servidor/repositorio', () => ({ listarIntegrantes: async () => [{ id: 'gui' }, { id: 'giovanna' }, { id: 'elizete' }] }));

const EMAILS = ['gui@exemplo.com', 'giovanna@exemplo.com', 'elizete@exemplo.com'];
const existe = (id: string) => ['gui', 'giovanna', 'elizete'].includes(id);
const semConferir = { carta: { escritaEm: '2026-12-01' }, copiaMensal: { conferida: false, ultima: null } };

describe('a leitura do segredo ACESSOS', () => {
  it('válido: o mapa liga cada e-mail, em minúsculas, ao id', () => {
    const leitura = lerSegredoDeAcessos('{"Gui@Exemplo.com":"gui","giovanna@exemplo.com":"giovanna"}');
    expect(leitura.estado).toBe('lido');
    expect([...leitura.mapa]).toEqual([
      ['gui@exemplo.com', 'gui'],
      ['giovanna@exemplo.com', 'giovanna'],
    ]);
    expect(conferirAcessos(leitura, existe)).toEqual({ estado: 'lido', emails: 2, ligados: 2, idsQueNaoExistem: [], emailsRepetidos: 0 });
  });

  it('vazio: sem o segredo, só espaços ou {}, ninguém está no mapa e nada pede atenção', () => {
    for (const bruto of [undefined, null, '', '   ', '{}', ' {} ']) {
      const leitura = lerSegredoDeAcessos(bruto);
      expect(leitura.estado, String(bruto)).toBe('vazio');
      expect(leitura.mapa.size).toBe(0);
      expect(acessosPedemAtencao(conferirAcessos(leitura, existe))).toBe(false);
    }
  });

  it('quebrado: o JSON que não lê, ou que não é um objeto, deixa o mapa vazio (ninguém entra) e pede atenção', () => {
    for (const bruto of ['{"gui@exemplo.com":"gui",}', '{"gui@exemplo.com":"gui"', "{'gui@exemplo.com':'gui'}", '[]', '"gui"', 'null', '3']) {
      const leitura = lerSegredoDeAcessos(bruto);
      expect(leitura.estado, bruto).toBe('ilegivel');
      expect(leitura.mapa.size).toBe(0);
      const conferencia = conferirAcessos(leitura, existe);
      expect(conferencia).toEqual({ estado: 'ilegivel', emails: 0, ligados: 0, idsQueNaoExistem: [], emailsRepetidos: 0 });
      expect(acessosPedemAtencao(conferencia)).toBe(true);
    }
  });

  it('quebrado: a posição do erro, quando o JSON diz, e nunca um pedaço do segredo', () => {
    const leitura = lerSegredoDeAcessos('{"gui@exemplo.com":"gui",}');
    expect(JSON.stringify({ ...leitura, mapa: [...leitura.mapa] })).not.toContain('exemplo.com');
  });

  it('id que não existe: entra na conta dos e-mails, fica fora dos ligados e aparece só o id', () => {
    const leitura = lerSegredoDeAcessos(JSON.stringify({ [EMAILS[0]]: 'gui', [EMAILS[1]]: 'vo-bella', [EMAILS[2]]: 'vo-bella', 'outro@exemplo.com': 'tio-paul' }));
    const conferencia = conferirAcessos(leitura, existe);
    expect(conferencia).toEqual({ estado: 'lido', emails: 4, ligados: 1, idsQueNaoExistem: ['vo-bella', 'tio-paul'], emailsRepetidos: 0 });
    expect(JSON.stringify(conferencia)).not.toContain('@');
    expect(acessosPedemAtencao(conferencia)).toBe(true);
  });

  it('uma linha com valor que não é um id fica fora do mapa, e o resto continua valendo', () => {
    const leitura = lerSegredoDeAcessos(JSON.stringify({ [EMAILS[0]]: 'gui', [EMAILS[1]]: 3, [EMAILS[2]]: '' }));
    expect([...leitura.mapa]).toEqual([['gui@exemplo.com', 'gui']]);
    expect(conferirAcessos(leitura, existe)).toEqual({ estado: 'lido', emails: 3, ligados: 1, idsQueNaoExistem: ['3', '""'], emailsRepetidos: 0 });
  });
});

describe('os casos da revisão MEM-69 (defeito 1)', () => {
  it('um id só com espaços não conta como ligado nem entra no mapa: fica entre os valores que não são um id', () => {
    const leitura = lerSegredoDeAcessos(JSON.stringify({ [EMAILS[0]]: 'gui', [EMAILS[1]]: '   ' }));
    expect([...leitura.mapa]).toEqual([['gui@exemplo.com', 'gui']]);
    const conferencia = conferirAcessos(leitura, (id) => id.trim() === '' || existe(id));
    expect(conferencia).toEqual({ estado: 'lido', emails: 2, ligados: 1, idsQueNaoExistem: ['"   "'], emailsRepetidos: 0 });
    expect(numeroDosAcessos(conferencia)).toEqual({ valor: '2 e-mails', linha: '1 ligado · 1 id não existe', alerta: true });
  });

  it('o mesmo e-mail com outras maiúsculas: o id da linha de cima não some, e o número e o cartão contam igual', () => {
    const leitura = lerSegredoDeAcessos('{"Gui.Falso@exemplo.com":"id-que-sumiu","gui.falso@exemplo.com":"gui"}');
    // O login fica com a última linha, como o JSON faria
    expect([...leitura.mapa]).toEqual([['gui.falso@exemplo.com', 'gui']]);
    const conferencia = conferirAcessos(leitura, existe);
    expect(conferencia).toEqual({ estado: 'lido', emails: 2, ligados: 1, idsQueNaoExistem: ['id-que-sumiu'], emailsRepetidos: 1 });
    expect(acessosPedemAtencao(conferencia)).toBe(true);
    expect(numeroDosAcessos(conferencia)).toEqual({ valor: '2 e-mails', linha: '1 ligado · 1 id não existe · 1 e-mail repetido', alerta: true });
    expect(fraseDosAcessos(conferencia)).toMatch(/^O segredo ACESSOS tem 2 e-mails, 1 ligado a alguém do acervo\. Um e-mail aparece em mais de uma linha/);
    const [pendencia] = pendenciasDaAdministracao({ ...semConferir, acessos: conferencia }, new Date());
    expect(pendencia).toMatchObject({ tipo: 'acessos', situacao: 'Um id sem ninguém no acervo · Um e-mail repetido' });
    expect(JSON.stringify([conferencia, numeroDosAcessos(conferencia), fraseDosAcessos(conferencia), pendencia])).not.toContain('@');
  });

  it('repetido com dois ids que existem: nunca "Todos ligados", e a repetição sozinha já é pendência', () => {
    const conferencia = conferirAcessos(lerSegredoDeAcessos('{"Gui@exemplo.com":"giovanna","gui@exemplo.com":"gui"}'), existe);
    expect(conferencia).toEqual({ estado: 'lido', emails: 2, ligados: 1, idsQueNaoExistem: [], emailsRepetidos: 1 });
    expect(numeroDosAcessos(conferencia)).toEqual({ valor: '2 e-mails', linha: '1 ligado · 1 e-mail repetido', alerta: true });
    expect(fraseDosAcessos(conferencia)).not.toMatch(/todos ligados/i);
    expect(pendenciasDaAdministracao({ ...semConferir, acessos: conferencia }, new Date())[0]).toMatchObject({ situacao: 'Um e-mail repetido' });
  });
});

describe('o que a linha "Acessos" diz', () => {
  const lido = (emails: number, ligados: number, ids: string[] = [], emailsRepetidos = 0): ConferenciaDosAcessos => ({ estado: 'lido', emails, ligados, idsQueNaoExistem: ids, emailsRepetidos });

  it('o número: quantos e-mails e, embaixo, se todos estão ligados; a tinta de alerta só no que pede ação', () => {
    expect(numeroDosAcessos(lido(24, 24))).toEqual({ valor: '24 e-mails', linha: 'Todos ligados a alguém do acervo', alerta: false });
    expect(numeroDosAcessos(lido(1, 1))).toEqual({ valor: '1 e-mail', linha: 'Ligado a alguém do acervo', alerta: false });
    expect(numeroDosAcessos(lido(24, 22, ['vo-bella', 'tio-paul']))).toEqual({ valor: '24 e-mails', linha: '22 ligados · 2 ids não existem', alerta: true });
    expect(numeroDosAcessos(lido(2, 1, ['vo-bella']))).toEqual({ valor: '2 e-mails', linha: '1 ligado · 1 id não existe', alerta: true });
    expect(numeroDosAcessos({ estado: 'ilegivel', emails: 0, ligados: 0, idsQueNaoExistem: [], emailsRepetidos: 0 })).toEqual({ valor: 'Com erro', linha: 'O segredo ACESSOS não lê', alerta: true });
    expect(numeroDosAcessos({ estado: 'vazio', emails: 0, ligados: 0, idsQueNaoExistem: [], emailsRepetidos: 0 }).alerta).toBe(false);
    expect(numeroDosAcessos({ estado: 'fora', emails: 0, ligados: 0, idsQueNaoExistem: [], emailsRepetidos: 0 })).toEqual({ valor: 'Sem conferir', linha: 'Só a produção e a homologação conferem', alerta: false });
  });

  it('a frase do cartão conta o segredo sem e-mail nenhum e diz o que fazer quando ele não lê', () => {
    expect(fraseDosAcessos(lido(24, 24))).toBe('O segredo ACESSOS tem 24 e-mails, todos ligados a alguém do acervo.');
    expect(fraseDosAcessos(lido(3, 1, ['x', 'y']))).toBe('O segredo ACESSOS tem 3 e-mails, 1 ligado a alguém do acervo.');
    expect(fraseDosAcessos({ estado: 'ilegivel', emails: 0, ligados: 0, idsQueNaoExistem: [], emailsRepetidos: 0 })).toContain('ninguém entra na produção, quem administra inclusive');
  });

  it('o segredo que não lê e o id sem ninguém viram pendência, que leva ao cartão "Acessos"; o vazio e o certo, não', () => {
    const quebrado = pendenciasDaAdministracao({ ...semConferir, acessos: { estado: 'ilegivel', emails: 0, ligados: 0, idsQueNaoExistem: [], emailsRepetidos: 0 } }, new Date());
    expect(quebrado).toEqual([expect.objectContaining({ tipo: 'acessos', titulo: 'Acessos', situacao: 'O segredo ACESSOS não lê', acao: 'Conferir os acessos', href: '#acessos' })]);
    expect(numeroDasPendencias(quebrado)).toEqual({ valor: '1', linha: 'Acessos', alerta: true });
    const umId = pendenciasDaAdministracao({ ...semConferir, acessos: lido(3, 2, ['vo-bella']) }, new Date());
    expect(umId[0]).toMatchObject({ tipo: 'acessos', situacao: 'Um id sem ninguém no acervo' });
    expect(JSON.stringify(umId)).not.toContain('vo-bella');
    for (const acessos of [lido(3, 3), { estado: 'vazio' as const, emails: 0, ligados: 0, idsQueNaoExistem: [], emailsRepetidos: 0 }, { estado: 'fora' as const, emails: 0, ligados: 0, idsQueNaoExistem: [], emailsRepetidos: 0 }, undefined]) {
      expect(pendenciasDaAdministracao({ ...semConferir, acessos }, new Date())).toEqual([]);
    }
  });
});

describe('o segredo no Worker (src/lib/servidor/acesso.ts)', () => {
  afterEach(() => {
    env.ACESSOS = undefined;
    onde.ambiente = 'producao';
    vi.restoreAllMocks();
  });

  it('válido: o login acha a pessoa pelo e-mail; nada vai para o log', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { lerAcessos } = await import('../src/lib/servidor/acesso');
    env.ACESSOS = JSON.stringify({ 'Gui@Exemplo.com': 'gui' });
    expect(lerAcessos().get('gui@exemplo.com')).toBe('gui');
    expect(log).not.toHaveBeenCalled();
  });

  it('quebrado: o login fica fechado para todos e o log registra a falha, sem nada do segredo', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { lerAcessos, conferenciaDosAcessos } = await import('../src/lib/servidor/acesso');
    env.ACESSOS = `{"${EMAILS[0]}":"gui","${EMAILS[1]}":"giovanna",}`;
    expect(lerAcessos().size).toBe(0);
    expect(log).toHaveBeenCalled();
    const escrito = log.mock.calls.flat().map(String).join(' ');
    expect(JSON.parse(log.mock.calls[0][0] as string)).toMatchObject({ evento: 'acessos-ilegivel' });
    for (const trecho of ['exemplo.com', '@', 'gui"', 'giovanna']) expect(escrito).not.toContain(trecho);
    expect((await conferenciaDosAcessos()).estado).toBe('ilegivel');
  });

  it('a conferência vale na produção, na homologação e no computador; na prévia, que não tem login nem a família de verdade, não', async () => {
    const { conferenciaDosAcessos } = await import('../src/lib/servidor/acesso');
    env.ACESSOS = JSON.stringify({ [EMAILS[0]]: 'gui', [EMAILS[1]]: 'vo-bella' });
    for (const ambiente of ['producao', 'homologa', 'desenvolvimento']) {
      onde.ambiente = ambiente;
      expect(await conferenciaDosAcessos(), ambiente).toEqual({ estado: 'lido', emails: 2, ligados: 1, idsQueNaoExistem: ['vo-bella'], emailsRepetidos: 0 });
    }
    onde.ambiente = 'previa';
    expect(await conferenciaDosAcessos()).toEqual({ estado: 'fora', emails: 0, ligados: 0, idsQueNaoExistem: [], emailsRepetidos: 0 });
  });
});
