// O que fica guardado na aba leva quem está logado na chave (revisão MEM-63, achado 8): o texto de uma pessoa não
// volta para outra que entra na mesma aba, e a guarda antiga, sem dono, é descartada ao ler. Sem navegador: o
// document e o sessionStorage são simulados, como em estado.test.ts.
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TIPOS_DA_ABA, apagarDaAba, chaveDaAba, descartarAlheias, gravarNaAba, lerDaAba } from '../src/lib/cliente/aba';

const ler = (arquivo: string) => readFileSync(new URL(`../${arquivo}`, import.meta.url), 'utf8');

/** Um sessionStorage de mentira, com as chaves na ordem em que entraram */
function abaFalsa() {
  const mapa = new Map<string, string>();
  return {
    mapa,
    get length() {
      return mapa.size;
    },
    key: (i: number) => [...mapa.keys()][i] ?? null,
    getItem: (c: string) => mapa.get(c) ?? null,
    setItem: (c: string, v: string) => void mapa.set(c, String(v)),
    removeItem: (c: string) => void mapa.delete(c),
  };
}

describe('a guarda da aba tem dono (revisão MEM-63, achado 8)', () => {
  let aba: ReturnType<typeof abaFalsa>;
  const entrar = (pessoa: string) => vi.stubGlobal('document', { documentElement: { dataset: pessoa ? { eu: pessoa } : {} } });
  beforeEach(() => {
    aba = abaFalsa();
    vi.stubGlobal('sessionStorage', aba);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('a chave leva quem está logado, além do alvo', () => {
    entrar('gui');
    expect(chaveDaAba('no-lugar', '/pessoas/ex-vo-tonho:como-chama')).toBe('no-lugar:dono=gui:/pessoas/ex-vo-tonho:como-chama');
    entrar('giovanna');
    expect(chaveDaAba('no-lugar', '/pessoas/ex-vo-tonho:como-chama')).toBe('no-lugar:dono=giovanna:/pessoas/ex-vo-tonho:como-chama');
  });

  it('o apelido que o Gui escreveu na aba não volta para a Giovanna, e sai da aba quando ela lê', () => {
    entrar('gui');
    gravarNaAba(chaveDaAba('no-lugar', '/pessoas/ex-vo-tonho:como-chama'), '{"campos":[]}');
    entrar('giovanna');
    expect(lerDaAba(chaveDaAba('no-lugar', '/pessoas/ex-vo-tonho:como-chama'))).toBeNull();
    expect(aba.mapa.size).toBe(0);
  });

  it('o rascunho de título e lugar no aparelho tem dono e descarta a chave antiga', async () => {
    const guarda = await import('../src/lib/cliente/aba');
    const local = abaFalsa();
    vi.stubGlobal('localStorage', local);
    local.setItem('rascunho-nova-memoria', 'antigo');
    entrar('gui');
    expect(guarda.lerRascunhoDaNova()).toBeNull();
    expect(local.getItem('rascunho-nova-memoria')).toBeNull();
    guarda.guardarRascunhoDaNova('texto do Gui');
    entrar('giovanna');
    expect(guarda.lerRascunhoDaNova()).toBeNull();
    entrar('gui');
    expect(guarda.lerRascunhoDaNova()).toBe('texto do Gui');
    expect(ler('src/pages/nova.astro')).not.toContain('localStorage.');
  });

  it('a guarda antiga, sem dono, é descartada ao ler', () => {
    aba.setItem('no-lugar:/pessoas/ex-vo-tonho:como-chama', '{"campos":[]}');
    aba.setItem('relato-nao-enviado:2026-jantar-de-casamento:gui:/memorias/2026-jantar-de-casamento/relato', '["Oi"]');
    aba.setItem('formulario:/nova:/api/memorias:0', '{}');
    aba.setItem('ficha-pendente:/pessoas/ex-vo-tonho/editar', '{}');
    aba.setItem('outra-coisa', 'fica');
    entrar('gui');
    expect(lerDaAba(chaveDaAba('no-lugar', '/pessoas/ex-vo-tonho:como-chama'))).toBeNull();
    expect([...aba.mapa.keys()]).toEqual(['outra-coisa']);
  });

  it('a guarda da própria pessoa continua até ela ou a gravação apagar', () => {
    entrar('gui');
    const chave = chaveDaAba('conversa-pendente', '2026-jantar-de-casamento:aguilar:/memorias/2026-jantar-de-casamento');
    gravarNaAba(chave, '{"textos":[]}');
    descartarAlheias();
    expect(lerDaAba(chave)).toBe('{"textos":[]}');
    apagarDaAba(chave);
    expect(lerDaAba(chave)).toBeNull();
  });

  it('sem ninguém logado, nada é guardado', () => {
    entrar('');
    expect(chaveDaAba('no-lugar', '/x')).toBeNull();
    gravarNaAba(chaveDaAba('no-lugar', '/x'), 'a');
    expect(aba.mapa.size).toBe(0);
  });

  it('todo layout diz quem está logado, e só o módulo da aba mexe no sessionStorage', () => {
    expect(ler('src/layouts/Visual.astro')).toContain('data-eu={usuario.pessoa}');
    for (const arquivo of ['src/lib/cliente/no-lugar.ts', 'src/lib/cliente/conversa.ts', 'src/lib/cliente/grupo.ts', 'src/lib/cliente/guardar-formulario.ts', 'src/pages/pessoas/[id]/editar.astro']) {
      const codigo = ler(arquivo).replace(/\/\/.*$/gm, '');
      expect(codigo, arquivo).not.toMatch(/sessionStorage\./);
      expect(codigo, arquivo).toMatch(/chaveDaAba\('(no-lugar|relato-nao-enviado|conversa-pendente|formulario|ficha-pendente)'/);
    }
    expect(TIPOS_DA_ABA).toEqual(['no-lugar', 'formulario', 'relato-nao-enviado', 'ficha-pendente', 'conversa-pendente']);
  });
});

describe('a conversa guarda o texto até gravar (revisão MEM-63, achados 5 e 8)', () => {
  const grupo = ler('src/lib/cliente/grupo.ts');
  const conversa = ler('src/lib/cliente/conversa.ts');

  it('a conversa principal tem uma espera de rede por pessoa: o texto por outra pessoa não cancela a anterior', () => {
    expect(grupo).toContain('const desistirDaRede = new Map<string, () => void>();');
    expect(grupo).toContain('pararDeEsperar(intencao.quem);');
    expect(grupo).not.toMatch(/desistirDaRede\s*=\s*null/);
    // O código do envio é de cada pessoa em cujo nome se escreve
    expect(grupo).toContain('const pendentes = new Map<string, { corpo: string; envio: string }>();');
  });

  it('a conversa principal guarda o texto na aba quando sai da caixa e o devolve ao recarregar, sem repetir o que a página já traz', () => {
    expect(grupo).toContain("chaveDaAba('conversa-pendente', `${memoria}:${quem}:${location.pathname}`)");
    expect(grupo).toMatch(/citarEm\(li\);\s*regravarAba\(li\.dataset\.por!\);/);
    expect(grupo).toContain("const novoBalao = (tipo: TipoDeMensagem, por = escrevendoPor()): HTMLElement =>");
    expect(grupo).toContain('!jaGravados.has(t.texto.trim())');
    // Apagar a que não foi enviada é descartar, sem rede, e a cópia sai junto
    expect(grupo).toMatch(/if \(!li\.dataset\.id && q\('\[data-sinal\]', li\)\?\.dataset\.sinal === 'falhou'\) \{\s*li\.remove\(\);\s*regravarAba\(quem\);/);
  });

  it('na janela antiga, a cópia da aba só sai depois de enviada', () => {
    const devolucao = conversa.slice(conversa.indexOf('const guardados = JSON.parse(lerDaAba(naAba)'), conversa.indexOf('atualizarBotao();\n  atualizarVazio();'));
    expect(devolucao).toContain('devolvido = ');
    expect(devolucao).not.toContain('apagarDaAba');
    expect(conversa).toContain('if (devolvido) textos.push(devolvido);');
    expect(conversa).toMatch(/nova\('texto', corpo, extra\);[\s\S]{0,200}devolvido = null;/);
  });
});
