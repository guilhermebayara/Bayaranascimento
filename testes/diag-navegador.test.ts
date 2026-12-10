// Diagnóstico temporário (nada salta no GitHub): lista o que muda de lugar ou de altura na abertura.
import { describe, expect, it } from 'vitest';
const B = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.FORMULARIOS_SERVIDOR;
describe.skipIf(!B)('diag', () => {
  it('mede', async () => {
    const { createRequire } = (await import(/* @vite-ignore */ 'node:module')) as any;
    const { chromium } = createRequire(import.meta.url)('playwright');
    const nav = await chromium.launch();
    const casos = ['/capitulos/natais/editar', '/pessoas/nova'];
    for (const caminho of casos) {
      const ctx = await nav.newContext({ viewport: { width: 390, height: 844 } });
      await ctx.addCookies([{ name: 'como', value: 'elizete', url: B }]);
      const p = await ctx.newPage();
      await p.goto(B + caminho, { waitUntil: 'commit' });
      const amostras: Record<string, string>[] = [];
      for (let i = 0; i < 40; i++) {
        const a = await p.evaluate(() => {
          const r: Record<string, string> = {};
          document.querySelectorAll('main *, form *').forEach((el, n) => {
            const b = el.getBoundingClientRect();
            if (b.height > 0 && n < 400) r[`${n}:${el.tagName.toLowerCase()}.${String(el.className).slice(0, 40)}`] = `${Math.round(b.y)}/${Math.round(b.height)}`;
          });
          r.__fonte = document.fonts.status + ' ' + [...document.fonts].map((f) => f.family + f.status).join(',');
          r.__estado = document.readyState;
          return r;
        }).catch(() => ({}));
        amostras.push(a as any);
        await p.waitForTimeout(40);
      }
      const saida: string[] = [];
      for (let i = 1; i < amostras.length; i++) {
        for (const k of Object.keys(amostras[i])) if (amostras[i - 1][k] !== undefined && amostras[i - 1][k] !== amostras[i][k] && !k.startsWith('__')) saida.push(`t${i} ${k} ${amostras[i - 1][k]} -> ${amostras[i][k]}`);
        if (amostras[i].__fonte !== amostras[i - 1].__fonte) saida.push(`t${i} FONTE ${amostras[i].__fonte}`);
        if (amostras[i].__estado !== amostras[i - 1].__estado) saida.push(`t${i} ESTADO ${amostras[i].__estado}`);
      }
      console.log('DIAG ' + caminho + '\n' + saida.slice(0, 60).join('\n'));
      await ctx.close();
    }
    await nav.close();
    expect(true).toBe(true);
  }, 120_000);
});
