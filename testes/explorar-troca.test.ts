// A troca sem recarregar do Explorar (src/lib/cliente/explorar-troca.ts) diante de erros de rede.
// Achado do QA de código de 17/11/2026: quando o pedido de uma escolha antiga falhava depois de a pessoa
// já ter feito outra escolha, a página ia para o endereço antigo e desfazia a escolha nova.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { trocar } from '../src/lib/cliente/explorar-troca';

function pedidoPendente() {
  let falhar!: (erro: Error) => void;
  const promessa = new Promise<Response>((_, rejeitar) => (falhar = rejeitar));
  return { promessa, falhar };
}

function prepararNavegador(pedidos: Promise<Response>[]) {
  const conta = { innerHTML: '12 memórias', hidden: false, dataset: {} as Record<string, string>, style: { setProperty() {}, removeProperty() {} }, classList: { contains: () => false, add() {}, remove() {} }, querySelector: () => ({ textContent: '' }), append() {}, contains: () => false };
  const regiao = { setAttribute: vi.fn(), removeAttribute: vi.fn(), querySelector: () => conta };
  const assign = vi.fn();
  const voz = { textContent: '' };
  vi.stubGlobal('document', {
    querySelector: (seletor: string) => (seletor.includes('data-voz') ? (seletor.startsWith('dialog') ? null : voz) : seletor.includes('data-rede') ? null : regiao),
    documentElement: { dataset: {} },
    createElement: () => ({ addEventListener() {}, append() {} }),
    activeElement: null,
  });
  vi.stubGlobal('location', { assign });
  vi.stubGlobal('navigator', { onLine: true });
  vi.stubGlobal('fetch', vi.fn(() => pedidos.shift()!));
  return { assign, conta };
}

const esperar = () => new Promise((r) => setTimeout(r, 0));

describe('troca sem recarregar com erro de rede (MEM-62: a falha fica no site)', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('erro de uma escolha antiga não aparece nem leva de volta ao endereço antigo', async () => {
    const antigo = pedidoPendente();
    const novo = pedidoPendente();
    const { assign, conta } = prepararNavegador([antigo.promessa, novo.promessa]);
    const a = trocar(new URL('http://site/explorar?tipo=festa'), { empurrar: true });
    const b = trocar(new URL('http://site/explorar?tipo=viagem'), { empurrar: true });
    antigo.falhar(new TypeError('Failed to fetch'));
    await a;
    await esperar();
    expect(assign).not.toHaveBeenCalled();
    expect(['sem-rede', 'falhou']).not.toContain(conta.dataset.estado);
    // O erro da escolha mais nova fica no alto da lista, no lugar da conta, sem sair do site
    novo.falhar(new TypeError('Failed to fetch'));
    await b;
    expect(assign).not.toHaveBeenCalled();
    expect(conta.dataset.estado).toBe('sem-rede');
  });

  it('o site fora do ar também fica no site, com a falha no alto da lista', async () => {
    const unico = pedidoPendente();
    const { assign, conta } = prepararNavegador([unico.promessa]);
    const a = trocar(new URL('http://site/explorar?ver=mural'), { empurrar: true });
    unico.falhar(new Error('qualquer'));
    await a;
    expect(assign).not.toHaveBeenCalled();
    expect(conta.dataset.estado).toBe('falhou');
  });
});
