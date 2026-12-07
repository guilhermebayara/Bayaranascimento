// O esmaecimento entre páginas só ao entrar e ao sair do modo TV (QA de 7/12, espera; src/lib/cliente/esmaecer.ts)
import { describe, expect, it } from 'vitest';
import { ehModoTv, esmaeceEntre } from '../src/lib/cliente/esmaecer';

const fs = 'node:fs';
const { readFileSync } = (await import(/* @vite-ignore */ fs)) as { readFileSync: (caminho: URL, codificacao: string) => string };
const ler = (arquivo: string) => readFileSync(new URL(`../${arquivo}`, import.meta.url), 'utf8');

const B = 'https://homologa.memorias.bayara.com.br';

describe('o esmaecimento entre páginas', () => {
  it('reconhece o modo TV pelo endereço do Explorar com ver=tv', () => {
    expect(ehModoTv(`${B}/explorar?ver=tv`)).toBe(true);
    expect(ehModoTv(`${B}/explorar?familia=bayara&ver=tv`)).toBe(true);
    expect(ehModoTv('/explorar?ver=tv', B)).toBe(true);
    expect(ehModoTv(`${B}/explorar`)).toBe(false);
    expect(ehModoTv(`${B}/explorar?ver=acaso`)).toBe(false);
    expect(ehModoTv(`${B}/pessoas/vo-bela?ver=tv`)).toBe(false);
    expect(ehModoTv('nada que leia')).toBe(false);
  });

  it('esmaece ao entrar e ao sair do modo TV, e não entre o Explorar, a pessoa, os capítulos e os temas', () => {
    expect(esmaeceEntre(`${B}/explorar`, `${B}/explorar?ver=tv`)).toBe(true);
    expect(esmaeceEntre(`${B}/explorar?ver=tv`, `${B}/explorar`)).toBe(true);
    expect(esmaeceEntre(`${B}/capitulos/natais`, '/explorar?ver=tv&capitulo=natais')).toBe(true);
    expect(esmaeceEntre(`${B}/explorar`, `${B}/pessoas/vo-bela`)).toBe(false);
    expect(esmaeceEntre(`${B}/pessoas/vo-bela`, `${B}/capitulos/natais`)).toBe(false);
    expect(esmaeceEntre(`${B}/temas/festa`, undefined)).toBe(false);
  });

  it('a página que sai confere o destino em toda tela fora do modo TV', () => {
    const visual = ler('src/layouts/Visual.astro');
    const script = visual.slice(visual.indexOf("import { ligarEsmaecimentoDaTv } from '../lib/cliente/esmaecer';"));
    expect(script).toContain('ligarEsmaecimentoDaTv();');
    // No script das páginas fora do palco: a saída do modo TV esmaece sempre, então ali não há o que desligar
    expect(visual.indexOf('ligarEsmaecimentoDaTv();')).toBeGreaterThan(visual.indexOf('!palco && (\n        <script>'));
    expect(ler('src/lib/cliente/esmaecer.ts')).toContain('troca.viewTransition.skipTransition()');
  });
});
