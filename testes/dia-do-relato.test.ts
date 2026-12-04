import { beforeAll, describe, expect, it, vi } from 'vitest';
import { diaDe, mensagensNaTela, type Mensagem } from '../src/lib/conversa';
import { abrirBancoDeExemplo } from './apoio/banco-de-exemplo';
import { acrescentarEscondido, memoriaAberta } from './apoio/casos-escondidos';
import { temSqlite } from './apoio/d1';

const env = vi.hoisted(() => ({ AMBIENTE: 'previa', DB: undefined as unknown, FOTOS: undefined as unknown }));
vi.mock('cloudflare:workers', () => ({ env }));

function diaAnterior(momento: string): string {
  const data = new Date(`${momento.replace(' ', 'T')}${/Z|[+-]\d\d:?\d\d$/.test(momento) ? '' : 'Z'}`);
  if (Number.isNaN(data.getTime())) return momento.slice(0, 10);
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(data);
}

describe.skipIf(!(await temSqlite()))('O dia do relato na MEM-59', () => {
  let exemplo: Awaited<ReturnType<typeof abrirBancoDeExemplo>>;
  beforeAll(async () => {
    exemplo = await abrirBancoDeExemplo(env);
    acrescentarEscondido(exemplo.banco.sqlite, 'gui');
    // Um dia diferente em São Paulo forma a linha de “Contou mais”, inclusive com um offset explícito.
    for (const [ordem, enviada] of ['2026-12-03 02:00:00', '2026-12-03T01:00:00-03:00'].entries()) {
      exemplo.sql(`INSERT INTO relato_mensagens (relato_id, tipo, texto, ordem, enviada_em)
        SELECT r.id, 'texto', 'Mensagem de exemplo', ?, ? FROM relatos r WHERE r.memoria_id = 'zz-restrita'`, ordem, enviada);
    }
  });

  function comparar(mensagens: Mensagem[]) {
    const tela = mensagensNaTela(mensagens, new Map(), new Map(), () => undefined);
    for (const m of mensagens) {
      if (!m.enviadaEm) continue;
      const dia = diaAnterior(m.enviadaEm);
      expect(diaDe(m.enviadaEm)).toBe(dia);
      const montada = tela.find((x) => x.id === m.id);
      if (montada) expect(montada.dia).toBe(dia);
    }
  }

  it.each(['gui', 'giovanna', 'elizete', 'lucas-magno'])('preserva o dia dos relatos visíveis para %s', async (pessoa) => {
    const { repo, usuarioDe } = exemplo;
    const relatos = await repo.listarRelatosDe(usuarioDe(pessoa), 'gui');
    const mensagens = [...(await repo.listarMensagensDosRelatos(relatos)).values()].flat();
    expect(mensagens.some((m) => m.enviadaEm)).toBe(true);
    comparar(mensagens);
  });

  it('preserva os dias visíveis com relato de quem só existe em laço privado', async () => {
    const { repo, usuarioDe, banco } = exemplo;
    const relatos = await repo.listarRelatos(usuarioDe('gui'), memoriaAberta(banco.sqlite));
    expect(relatos.some((r) => r.por === 'zz-pessoa')).toBe(false);
    for (const mensagens of (await repo.listarMensagensDosRelatos(relatos)).values()) comparar(mensagens);
  });

  it('preserva as duas datas em São Paulo na memória restrita para quem pode abri-la', async () => {
    const { repo, usuarioDe } = exemplo;
    expect(await repo.obterMemoria(usuarioDe('gui'), 'zz-restrita')).toBeUndefined();
    const relatos = await repo.listarRelatos(usuarioDe('lucio'), 'zz-restrita');
    const mensagens = [...(await repo.listarMensagensDosRelatos(relatos)).values()].flat();
    expect(mensagens.filter((m) => m.tipo === 'texto')).toHaveLength(2);
    comparar(mensagens);
    expect(mensagensNaTela(mensagens, new Map(), new Map(), () => undefined).map((m) => m.contouMais))
      .toEqual([null, 'Contou mais em 3 de dezembro de 2026']);
  });
});
