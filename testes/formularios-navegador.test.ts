// O pacote pequeno da crítica dos formulários (MEM-21, 30/11/2026), no navegador, com o "Continuar" que guarda e
// a linha de estado da construção (MEM-24): o defeito do “Pular esta
// etapa” com o relato escrito, nos três casos do relatório (texto enviado, áudio, rascunho reaberto), o
// “Publicar relato” que só aparece com o que publicar, com o recado junto da voz, e o “Continuar” do guiado
// de laços que guarda a escolha ainda não adicionada.
//
// Precisa do servidor local no ar, com o acervo de exemplo e os áudios de exemplo no bucket de teste, e do
// Playwright instalado na máquina:
//   npx astro preferences disable devToolbar   (com a barra do Astro, os cliques não chegam aos botões)
//   npm run dev -- --port 4400
//   npm run fotos-de-exemplo -- http://localhost:4400
//   FORMULARIOS_SERVIDOR=http://localhost:4400 NODE_PATH=$(npm root -g) npx vitest run testes/formularios-navegador.test.ts
// Sem FORMULARIOS_SERVIDOR, o arquivo inteiro é pulado (o build do Cloudflare não tem servidor nem navegador).
// Os casos gravam no banco local: memórias com o título começando por "Formulários navegador".
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

// O projeto não tem os tipos do Node: os módulos entram assim para o tsc não acusar o import (como em apoio/d1.ts)
const NODE_MODULE = 'node:module';

const B = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.FORMULARIOS_SERVIDOR;

/* eslint-disable @typescript-eslint/no-explicit-any */
type Pagina = any;

describe.skipIf(!B)('formulários no navegador (MEM-21)', () => {
  let navegador: any;
  const abertos: any[] = [];
  let serie = Date.now() % 100000;

  beforeAll(async () => {
    const { createRequire } = (await import(/* @vite-ignore */ NODE_MODULE)) as { createRequire(de: string): (modulo: string) => any };
    const { chromium } = createRequire(import.meta.url)('playwright');
    navegador = await chromium.launch();
  }, 60_000);
  afterAll(async () => {
    for (const c of abertos) await c.close().catch(() => undefined);
    await navegador?.close();
  });

  async function como(pessoa: string) {
    const ctx = await navegador.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
    abertos.push(ctx);
    await ctx.addCookies([{ name: 'como', value: pessoa, url: B }]);
    const json = async (rota: string, corpo: Record<string, unknown>) => {
      const r = await ctx.request.post(`${B}/api/${rota}`, { headers: { Origin: B!, 'Content-Type': 'application/json' }, data: corpo });
      return { status: r.status() as number, corpo: (await r.json().catch(() => ({}))) as Record<string, any> };
    };
    const abrir = async (caminho: string): Promise<Pagina> => {
      const pagina = await ctx.newPage();
      await pagina.goto(B + caminho);
      return pagina;
    };
    return { ctx, json, abrir };
  }

  const continuar = (p: Pagina) => p.locator('[data-etapa-continuar]');
  const textoDoBotao = async (p: Pagina) => ((await continuar(p).textContent()) as string).trim();

  /** Da primeira etapa até a do relato: o título, um tipo, "Foi hoje" e as duas etapas opcionais em branco */
  /** A primeira etapa preenchida: o título e um tipo marcado */
  async function tituloETipo(p: Pagina, titulo: string) {
    // O formulário só aparece quando o script carrega (4A): com o servidor local frio, o clique antes disso caía
    // num formulário escondido e não marcava o tipo (revisão MEM-42, ponto 8). Espera o script e confere a marca
    await p.locator('[data-recado-sem-script]').waitFor({ state: 'detached', timeout: 30_000 });
    await p.fill('input[name="titulo"]', titulo);
    const tipo = p.locator('input[name="tipo"]').first();
    await expect
      .poll(async () => {
        if (!(await tipo.isChecked())) await tipo.check({ force: true }).catch(() => undefined);
        return tipo.isChecked();
      }, { timeout: 15_000 })
      .toBe(true);
  }

  /**
   * A resposta do pedido de /api/memorias que `qual` reconhece pelo corpo. Esperar data-estado="guardado" não
   * basta: o "Guardando…" só aparece depois de 400 ms, e a linha já diz "guardado" antes de o pedido sair (MEM-70)
   */
  const respostaDe = (p: Pagina, qual: (corpo: any) => boolean) =>
    p.waitForResponse((r: any) => new URL(r.url()).pathname === '/api/memorias' && qual(r.request().postDataJSON() ?? {}), { timeout: 15_000 });

  async function ateORelato(p: Pagina, titulo: string) {
    await tituloETipo(p, titulo);
    // Antes do primeiro "Continuar", a linha diz que nada foi guardado; depois, a frase inteira, uma vez (resposta 6)
    expect(await p.locator('[data-linha-de-estado="acoes"] [data-estado-texto]').textContent()).toBe('Ainda não guardada · “Continuar” guarda como rascunho, e só você vê');
    await continuar(p).click();
    await expect.poll(() => p.locator('[data-linha-de-estado="acoes"] [data-estado-texto]').textContent(), { timeout: 15_000 }).toBe('Guardada como rascunho. Só você vê, e dá para continuar de qualquer aparelho.');
    await p.click('[data-hoje]');
    await continuar(p).click();
    // As etapas opcionais vazias: o botão diz "Continuar", e a pergunta avisa que pode ficar em branco
    expect(await textoDoBotao(p)).toBe('Continuar');
    await expect.poll(() => p.locator('section[data-etapa="Quem estava"] .etapa-opcional').isVisible()).toBe(true);
    await continuar(p).click();
    expect(await textoDoBotao(p)).toBe('Continuar');
    await continuar(p).click();
    await expect.poll(() => p.locator('section[data-etapa="Relato"]').isVisible()).toBe(true);
  }

  /** Da etapa do relato até o fim, publicar, e devolve o endereço da memória */
  async function publicarDaqui(p: Pagina): Promise<string> {
    await continuar(p).click();
    await continuar(p).click();
    await p.locator('[data-salvar="publicada"][data-so-no-fim]').click();
    await p.locator('[data-confirmacao]').waitFor({ state: 'visible' });
    return (await p.locator('[data-confirmacao-link]').getAttribute('href')) as string;
  }

  it('texto enviado na janela: o botão diz “Continuar”, e o relato segue com a memória', async () => {
    const gui = await como('gui');
    const p = await gui.abrir('/nova');
    await ateORelato(p, `Formulários navegador: texto ${++serie}`);
    expect(await textoDoBotao(p)).toBe('Continuar');
    await p.fill('[data-conversa] [data-campo]', 'Foi um domingo de sol.');
    await p.click('[data-conversa] [data-botao]');
    await expect.poll(() => p.locator('[data-conversa] [data-msg]').count()).toBe(1);
    // O caso do relatório: a caixa esvaziou e a mensagem está na janela; antes, o botão voltava a "Pular esta etapa"
    expect(await p.locator('[data-conversa] [data-campo]').inputValue()).toBe('');
    expect(await textoDoBotao(p)).toBe('Continuar');
    const endereco = await publicarDaqui(p);
    const pagina = await gui.abrir(endereco);
    // Um relato só, curto, cabe inteiro na abertura da memória
    expect(await pagina.locator('main').textContent()).toContain('Foi um domingo de sol.');
  }, 60_000);

  it('áudio pelo “Áudio do celular” e o rascunho reaberto: o botão diz “Continuar”, e o relato segue com a memória', async () => {
    const gui = await como('gui');
    const p = await gui.abrir('/nova');
    await ateORelato(p, `Formulários navegador: áudio ${++serie}`);
    await p.locator('[data-conversa] [data-arquivo="audio"]').setInputFiles('exemplos/audios/vo-bela-canja.m4a');
    await expect.poll(() => p.locator('[data-conversa] [data-msg][data-tipo="audio"]').count(), { timeout: 20_000 }).toBe(1);
    expect(await textoDoBotao(p)).toBe('Continuar');
    // Não há "Salvar rascunho" (1A): o primeiro "Continuar" criou o rascunho, e o áudio entrou nele pela janela,
    // sem recarregar. O endereço já é o do rascunho, e a linha do alto diz que está guardado
    expect(await p.locator('[data-salvar="rascunho"]').count()).toBe(0);
    expect(new URL(p.url()).searchParams.get('id')).toMatch(/^[a-z0-9]{8}$/);
    await expect.poll(() => p.locator('[data-linha-de-estado="acoes"]').getAttribute('data-estado'), { timeout: 15_000 }).toBe('guardado');
    expect(await p.locator('[data-linha-de-estado="acoes"] [data-estado-texto]').textContent()).toBe('Rascunho · só você vê · guardado agora');
    await expect.poll(() => p.locator('[data-conversa] [data-msg][data-tipo="audio"]').getAttribute('data-id')).toMatch(/^\d+$/);
    // O terceiro caso, o rascunho reaberto
    const id = new URL(p.url()).searchParams.get('id');
    const reaberta = await gui.abrir(`/nova?id=${id}`);
    await reaberta.locator('section[data-etapa="Relato"]').waitFor({ state: 'attached' });
    for (let i = 0; i < 4 && !(await reaberta.locator('section[data-etapa="Relato"]').isVisible()); i++) {
      if ((await reaberta.locator('section[data-etapa="Quando e onde"]').isVisible()) && !(await reaberta.locator('input[name="ano"]').inputValue())) await reaberta.click('[data-hoje]');
      await continuar(reaberta).click();
    }
    expect(await reaberta.locator('section[data-etapa="Relato"]').isVisible()).toBe(true);
    expect(await reaberta.locator('[data-conversa] [data-msg][data-tipo="audio"]').count()).toBe(1);
    expect(await textoDoBotao(reaberta)).toBe('Continuar');
    const endereco = await publicarDaqui(reaberta);
    const pagina = await gui.abrir(endereco);
    // Na conversa da memória (MEM-36), o áudio chega num balão de quem olha
    expect(await pagina.locator('.balao--meu [data-audio], .bilhete [data-audio]').count()).toBeGreaterThan(0);
  }, 90_000);

  it('MEM-67 (A3): o rascunho reaberto e publicado não deixa “Continuar rascunho” acima de “Memória publicada”', async () => {
    const elizete = await como('elizete');
    const p = await elizete.abrir('/nova');
    await ateORelato(p, `Formulários navegador: rótulo ${++serie}`);
    const id = new URL(p.url()).searchParams.get('id');
    const reaberta = await elizete.abrir(`/nova?id=${id}`);
    expect((await reaberta.locator('.em-frase__rotulo [data-rotulo-da-memoria]').textContent())?.trim()).toBe('Continuar rascunho');
    expect(await reaberta.title()).toMatch(/^Continuar rascunho \|/);
    await reaberta.locator('section[data-etapa="Relato"]').waitFor({ state: 'attached' });
    for (let i = 0; i < 4 && !(await reaberta.locator('section[data-etapa="Relato"]').isVisible()); i++) {
      if ((await reaberta.locator('section[data-etapa="Quando e onde"]').isVisible()) && !(await reaberta.locator('input[name="ano"]').inputValue())) await reaberta.click('[data-hoje]');
      await continuar(reaberta).click();
    }
    await publicarDaqui(reaberta);
    // O rótulo do alto acompanha o estado: a confirmação diz “Nova memória”, como a de quem começou do zero
    expect(await reaberta.locator('.em-frase__rotulo').isVisible()).toBe(true);
    expect(await reaberta.locator('.em-frase__rotulo [data-rotulo-da-memoria]').textContent()).toBe('Nova memória');
    // O que se lê no alto é só o rótulo (a conta das etapas some na confirmação), em versalete
    expect((await reaberta.locator('.em-frase__rotulo').innerText()).trim().toLocaleLowerCase('pt-BR')).toBe('nova memória');
    expect(await reaberta.title()).toMatch(/^Nova memória \|/);
    expect(await reaberta.locator('[data-confirmacao] h2').textContent()).toBe('Memória publicada');
  }, 90_000);

  // “Publicar relato” na página do relato e “Relato publicado.” junto da voz saíram com o envio direto (MEM-36): a
  // conversa da memória está em testes/memoria-navegador.test.ts
  it('MEM-72 (D5): em 390 px, as décadas ficam todas à vista, em grade de 5 colunas, com “Antes de 1900” em duas', async () => {
    const gui = await como('gui');
    const p = await gui.abrir('/nova');
    // Um clique só no tipo, mesmo depois do script, às vezes não marcava (1 em 20 rodadas, MEM-73): a marca é conferida
    await tituloETipo(p, `Formulários navegador: décadas ${++serie}`);
    await continuar(p).click();
    const decadas = p.locator('[data-decadas]');
    await decadas.waitFor({ state: 'visible', timeout: 15_000 });
    const medida = await decadas.evaluate((el: any) => ({
      colunas: getComputedStyle(el).gridTemplateColumns.split(' ').length,
      rola: el.scrollWidth > el.clientWidth,
      botoes: [...el.querySelectorAll('button')].map((b: any) => {
        const r = b.getBoundingClientRect();
        return { texto: b.textContent, esquerda: r.left, direita: r.right, largura: r.width };
      }),
    }));
    expect(medida.colunas).toBe(5);
    expect(medida.rola).toBe(false);
    // Todas dentro da tela, nenhuma cortada
    for (const b of medida.botoes) expect(b.esquerda >= 0 && b.direita <= 390, b.texto).toBe(true);
    const umaColuna = medida.botoes[0]!.largura;
    const antes = medida.botoes.find((b: { texto: string }) => b.texto === 'Antes de 1900')!;
    expect(antes.largura).toBeGreaterThan(umaColuna * 1.9);
    // 1960 escolhida dá os anos de 1960 a 1969, na grade de baixo
    await p.getByRole('button', { name: 'Anos 1960' }).click();
    expect(await p.locator('[data-anos] button').first().textContent()).toBe('1960');
    // “Antes de 1900” abre as décadas antigas, ainda na grade, sem rolar de lado
    await p.getByRole('button', { name: 'Antes de 1900' }).click();
    expect(await decadas.evaluate((el: any) => el.scrollWidth > el.clientWidth)).toBe(false);
    expect(await decadas.locator('button').count()).toBeGreaterThan(13);
  });

  it('MEM-72 (D3): em 390 px, “Editar a ficha” abre com a ficha aberta e “Editar laços” entra nos laços, sem o índice', async () => {
    const gui = await como('gui');
    const p = await gui.abrir('/pessoas/vo-bela');
    await p.getByRole('link', { name: 'Editar a ficha' }).click();
    await p.waitForURL(/\/pessoas\/vo-bela\/editar#ficha$/);
    await expect.poll(() => p.locator('[data-ficha-cartao]').evaluate((d: any) => d.open)).toBe(true);
    expect(await p.locator('.indice-lacos').isVisible()).toBe(false);
    await p.goto(`${B}/pessoas/vo-bela`);
    await p.getByRole('link', { name: 'Editar laços' }).click();
    await p.waitForURL(/\/pessoas\/vo-bela\/editar#lacos$/);
    expect(await p.locator('[data-ficha-cartao]').evaluate((d: any) => d.open)).toBe(false);
    // A página parou nos laços: o título deles está no alto da tela
    const topo = await p.locator('#lacos').evaluate((el: any) => el.getBoundingClientRect().top);
    expect(topo).toBeLessThan(200);
  });

  it('MEM-25: a etapa leva a versão e não leva “Quem pode ver”; a etapa da aba velha recebe 409, com o recado na linha', async () => {
    const gui = await como('gui');
    const p = await gui.abrir('/nova');
    const corpos: any[] = [];
    p.on('request', (r: any) => new URL(r.url()).pathname === '/api/memorias' && corpos.push(r.postDataJSON()));
    // O tipo marcado só depois de o script carregar, como em ateORelato: antes, o clique não mudava a marca e o
    // caso falhava (6 em 46 rodadas, MEM-70)
    await tituloETipo(p, `Formulários navegador: duas abas ${++serie}`);
    await continuar(p).click();
    await p.waitForURL(/\/nova\?id=/, { timeout: 15_000 });
    await p.click('[data-hoje]');
    // A outra aba abre com a versão que a segunda etapa gravou: espera a resposta dela, e não só a linha
    const segunda = respostaDe(p, (c) => typeof c.id === 'string' && c.escolha === undefined);
    await continuar(p).click();
    expect((await segunda).status()).toBe(200);
    expect(corpos).toHaveLength(2);
    await expect.poll(() => p.locator('[data-linha-de-estado="acoes"]').getAttribute('data-estado')).toBe('guardado');
    // A primeira etapa cria; a segunda leva o id e a versão. Nenhuma leva o público
    expect(corpos[0].versao).toBeUndefined();
    expect(corpos[1]).toMatchObject({ id: expect.any(String), versao: expect.any(Number) });
    for (const c of corpos) expect('visibilidade' in c || 'nucleos' in c).toBe(false);
    // A mesma memória noutra aba anda uma etapa; a aba de antes, que não sabe, anda outra: recebe 409
    const outra = await gui.abrir(new URL(p.url()).pathname + new URL(p.url()).search);
    await outra.locator('[data-frase-da-memoria] [data-parte="data"]').click();
    await outra.fill('input[name="lugar"]', 'Lugar da outra aba');
    await continuar(outra).click();
    await expect.poll(() => outra.locator('[data-linha-de-estado="acoes"]').getAttribute('data-estado'), { timeout: 15_000 }).toBe('guardado');
    await continuar(p).click();
    await expect.poll(() => p.locator('[data-linha-de-estado="acoes"]').getAttribute('data-estado'), { timeout: 15_000 }).toBe('recusado');
    expect(await p.locator('[data-linha-de-estado="acoes"] [data-estado-texto]').textContent()).toBe('Esta memória mudou enquanto você editava. Abra de novo para ver como ficou.');
    // O lugar da outra aba ficou
    const reaberta = await gui.abrir(new URL(p.url()).pathname + new URL(p.url()).search);
    expect(await reaberta.locator('input[name="lugar"]').inputValue()).toBe('Lugar da outra aba');
  }, 90_000);

  it('Gui, 1º/12: “Quem pode ver” no rascunho grava na hora da escolha, e quem fecha a página sem publicar não a perde', async () => {
    const gui = await como('gui');
    const p = await gui.abrir('/nova');
    const corpos: any[] = [];
    p.on('request', (r: any) => new URL(r.url()).pathname === '/api/memorias' && corpos.push(r.postDataJSON()));
    await ateORelato(p, `Formulários navegador: quem vê ${++serie}`);
    await continuar(p).click();
    await continuar(p).click();
    await expect.poll(() => p.locator('section[data-etapa="Quem vê"]').isVisible()).toBe(true);
    await expect.poll(() => p.locator('[data-linha-de-estado="acoes"]').getAttribute('data-estado'), { timeout: 15_000 }).toBe('guardado');
    const antes = corpos.length;
    // A escolha vai sozinha, num pedido próprio, com a versão. A linha já dizia "guardado" antes do "Continuar"
    // (o "Guardando…" só aparece depois de 400 ms), então a etapa da última etapa pode sair depois daqui: o caso
    // espera a resposta do pedido da escolha, e não o pedido seguinte (MEM-70)
    const respostaDaEscolha = p.waitForResponse(
      (r: any) => new URL(r.url()).pathname === '/api/memorias' && r.request().postDataJSON()?.escolha === 'publico',
      { timeout: 15_000 },
    );
    await p.locator('input[name="visibilidade"][value="nucleos"]').check({ force: true });
    const resposta = await respostaDaEscolha;
    expect(resposta.status()).toBe(200);
    const escolha = resposta.request().postDataJSON();
    expect(escolha).toMatchObject({ escolha: 'publico', visibilidade: 'nucleos', versao: expect.any(Number), envio: expect.any(String) });
    expect(escolha.titulo).toBeUndefined();
    // Um pedido só leva a escolha, e a etapa que saiu junto não leva o público
    const depois = corpos.slice(antes);
    expect(depois.filter((c) => c.escolha === 'publico')).toHaveLength(1);
    for (const c of depois) if (c.escolha !== 'publico') expect('visibilidade' in c || 'nucleos' in c).toBe(false);
    await expect.poll(() => p.locator('[data-linha-de-estado="acoes"]').getAttribute('data-estado'), { timeout: 15_000 }).toBe('guardado');
    // A página fecha sem publicar; reaberta, a escolha está lá
    const endereco = new URL(p.url()).pathname + new URL(p.url()).search;
    await p.close();
    const reaberta = await gui.abrir(endereco);
    expect(await reaberta.locator('input[name="visibilidade"][value="nucleos"]').isChecked()).toBe(true);
  }, 90_000);

  it('MEM-41: quem estava traz as famílias; quem é de uma família só restringe sem lista, e a etiqueta volta inteira', async () => {
    const gui = await como('gui');
    const p = await gui.abrir('/nova?com=lucas-magno');
    await ateORelato(p, `Formulários navegador: famílias ${++serie}`);
    await continuar(p).click();
    await continuar(p).click();
    await expect.poll(() => p.locator('section[data-etapa="Quem vê"]').isVisible()).toBe(true);
    const marcadas = () => p.$$eval('input[name="nucleos"]:checked', (cs: HTMLInputElement[]) => cs.map((c) => c.value).sort());
    // O Magno traz as duas famílias dele; o Gui não é membro delas, e a etiqueta aceita
    expect(await marcadas()).toEqual(['bayara-bracarense', 'bracarense']);
    expect(await p.locator('[data-nucleos-sugeridos]').isVisible()).toBe(true);
    expect(await p.locator('[data-familias] input[name="nucleos"]').count()).toBe(3);
    // A opção direta tem o nome da família do Gui, e a lista some
    expect((await p.locator('input[name="visibilidade"][value="nucleos"] + span').textContent())?.trim()).toMatch(/^Só a família Bayara( Nascimento)?$/);
    await expect.poll(() => p.locator('[data-linha-de-estado="acoes"]').getAttribute('data-estado'), { timeout: 15_000 }).toBe('guardado');
    // Cada escolha pela resposta do pedido dela: o pedido seguinte pode ser a etapa que saiu atrasada (MEM-70)
    let escolha = respostaDe(p, (c) => c.escolha === 'publico' && c.visibilidade === 'nucleos');
    await p.locator('input[name="visibilidade"][value="nucleos"]').check({ force: true });
    let resposta = await escolha;
    expect(resposta.status()).toBe(200);
    expect(resposta.request().postDataJSON()).toMatchObject({ escolha: 'publico', visibilidade: 'nucleos', nucleos: ['bayara-nascimento'] });
    expect(await p.locator('[data-familias]').isVisible()).toBe(false);
    await expect.poll(() => p.locator('[data-linha-de-estado="acoes"]').getAttribute('data-estado'), { timeout: 15_000 }).toBe('guardado');
    // De volta a toda a família, a etiqueta de antes volta inteira
    escolha = respostaDe(p, (c) => c.escolha === 'publico' && c.visibilidade === 'todos');
    await p.locator('input[name="visibilidade"][value="todos"]').check({ force: true });
    resposta = await escolha;
    expect(resposta.status()).toBe(200);
    const deVolta = resposta.request().postDataJSON();
    expect(deVolta).toMatchObject({ escolha: 'publico', visibilidade: 'todos' });
    expect([...deVolta.nucleos].sort()).toEqual(['bayara-bracarense', 'bracarense']);
    expect(await marcadas()).toEqual(['bayara-bracarense', 'bracarense']);

    // O Magno, de duas famílias: "Famílias escolhidas" com a lista só das dele
    const magno = await como('lucas-magno');
    const m = await magno.abrir('/nova?com=gui');
    await ateORelato(m, `Formulários navegador: famílias do Magno ${++serie}`);
    await continuar(m).click();
    await continuar(m).click();
    await expect.poll(() => m.locator('section[data-etapa="Quem vê"]').isVisible()).toBe(true);
    expect((await m.locator('input[name="visibilidade"][value="nucleos"] + span').textContent())?.trim()).toBe('Famílias escolhidas');
    await m.locator('input[name="visibilidade"][value="nucleos"]').check({ force: true });
    const visiveis = await m.$$eval('[data-familias] label.opcao', (ls: HTMLElement[]) => ls.filter((l) => !l.hidden).map((l) => l.textContent?.trim()));
    expect(visiveis.length).toBe(2);
    expect(visiveis.some((v: string) => /Nascimento/.test(v) || v === 'Bayara')).toBe(false);
    // Nenhuma das dele estava marcada (o Gui traz a Bayara Nascimento): ficam todas as dele, e a Bayara sai
    expect(await m.$$eval('input[name="nucleos"]:checked', (cs: HTMLInputElement[]) => cs.map((c) => c.value).sort())).toEqual(['bayara-bracarense', 'bracarense']);
  }, 120_000);

  it('MEM-26: publicar de outra aba não repõe o público antigo, e “Publicar memória” não leva o público', async () => {
    const gui = await como('gui');
    const a = await gui.abrir('/nova');
    await ateORelato(a, `Formulários navegador: publicar de outra aba ${++serie}`);
    await continuar(a).click();
    await continuar(a).click();
    await expect.poll(() => a.locator('section[data-etapa="Quem vê"]').isVisible()).toBe(true);
    await expect.poll(() => a.locator('[data-linha-de-estado="acoes"]').getAttribute('data-estado'), { timeout: 15_000 }).toBe('guardado');
    const endereco = new URL(a.url()).pathname + new URL(a.url()).search;
    // A segunda aba abre o mesmo rascunho antes da escolha, e vai até "Quem vê" pela frase (a ida guarda a etapa)
    const b = await gui.abrir(endereco);
    await b.locator('[data-frase-da-memoria] [data-parte="quemve"]').click();
    await expect.poll(() => b.locator('section[data-etapa="Quem vê"]').isVisible()).toBe(true);
    await expect.poll(() => b.locator('[data-linha-de-estado="acoes"]').getAttribute('data-estado'), { timeout: 15_000 }).toBe('guardado');
    // A primeira aba recarrega (fica com a versão de agora) e volta a "Quem vê"
    await a.reload();
    await a.locator('[data-frase-da-memoria] [data-parte="quemve"]').click();
    await expect.poll(() => a.locator('[data-linha-de-estado="acoes"]').getAttribute('data-estado'), { timeout: 15_000 }).toBe('guardado');
    // A primeira aba restringe às famílias escolhidas, e a escolha grava na hora
    const familia = a.locator('input[name="nucleos"]:not(:disabled)').first();
    if (!(await familia.isChecked())) {
      const marcada = a.waitForResponse((r: any) => new URL(r.url()).pathname === '/api/memorias' && r.request().postDataJSON()?.escolha === 'publico');
      await familia.check({ force: true });
      expect((await marcada).status()).toBe(200);
    }
    const escolha = a.waitForResponse((r: any) => new URL(r.url()).pathname === '/api/memorias' && r.request().postDataJSON()?.visibilidade === 'nucleos');
    await a.locator('input[name="visibilidade"][value="nucleos"]').check({ force: true });
    expect((await escolha).status()).toBe(200);
    // A segunda aba, que ainda mostra “Toda a família”, publica
    const corpos: any[] = [];
    b.on('request', (r: any) => new URL(r.url()).pathname === '/api/memorias' && corpos.push(r.postDataJSON()));
    await b.locator('[data-salvar="publicada"][data-so-no-fim]').click();
    await b.locator('[data-confirmacao]').waitFor({ state: 'visible', timeout: 15_000 });
    const publicar = corpos.find((c) => c.situacao === 'publicada');
    expect('visibilidade' in publicar || 'nucleos' in publicar).toBe(false);
    // A memória saiu com o público que a primeira aba escolheu (a publicada se edita em "Editar memória", MEM-43)
    const corrigir = await gui.abrir(`/memorias/${new URLSearchParams(endereco.split('?')[1]).get('id')}/editar`);
    expect(await corrigir.locator('input[name="visibilidade"][value="nucleos"]').isChecked()).toBe(true);
  }, 120_000);

  it('guiado de laços: “Continuar” com uma pessoa escolhida e não adicionada guarda o laço e abre a pergunta seguinte', async () => {
    const gio = await como('giovanna');
    const p = await gio.abrir('/pessoas/nova');
    const nome = `Tia Guiada ${String(++serie).replace(/\d/g, (d) => 'abcdefghij'[Number(d)]!)}`;
    await p.fill('input[name="nome"]', nome);
    await Promise.all([p.waitForURL(/novo=1/), p.click('form[data-ficha] button[type="submit"]')]);
    const id = new URL(p.url()).pathname.split('/')[2];
    await Promise.all([p.waitForURL(/passo=pais/), p.click('a.escolha >> nth=0')]);
    // A Elizete pela busca, como quem usa: escreve e toca na sugestão
    await p.fill('form.guia__form .busca__campo', 'Elizete');
    await p.locator('form.guia__form [role="option"]', { hasText: 'Elizete' }).first().dispatchEvent('mousedown');
    expect(await p.locator('form.guia__form select[name="pessoa"]').inputValue()).toBe('elizete');
    // Toca em "Continuar" sem "Adicionar": antes, a escolha se perdia
    await Promise.all([p.waitForURL(/passo=casal/), p.click('form.guia__form a[data-seguir]')]);
    expect(new URL(p.url()).searchParams.get('ok')).toMatch(/^Laço adicionado/);
    expect(await p.locator('#guia h2').textContent()).toContain('tem ou teve um casal');
    // O laço existe: a pergunta dos pais mostra a Elizete
    const pais = await gio.abrir(`/pessoas/${id}/editar?novo=1&passo=pais&ramo=familia`);
    expect(await pais.locator('#guia ul.lacos').textContent()).toContain('Elizete');
    // Sem escolha pendente, "Continuar" só segue, sem pedido nenhum
    let pedidos = 0;
    pais.on('request', (r: any) => {
      if (r.method() === 'POST') pedidos++;
    });
    await Promise.all([pais.waitForURL(/passo=casal/), pais.click('form.guia__form a[data-seguir]')]);
    expect(pedidos).toBe(0);
  }, 60_000);

  it('QA do Codex, 9/12: em 390 px, a lista de sugestões dos centros nunca cobre “Salvar os centros”', async () => {
    const gui = await como('gui');
    const p = await gui.abrir('/admin/arvore');
    await p.waitForLoadState('networkidle');
    const campos = p.locator('[data-centros] .busca__campo');
    for (let i = 0; i < (await campos.count()); i++) {
      // Sem rolar antes: o campo fica onde a página abre, o mais perto possível da barra
      await campos.nth(i).focus();
      await p.waitForTimeout(400);
      const medida = await p.evaluate(() => {
        const lista = document.activeElement!.parentElement!.querySelector('.busca__lista')!;
        const barra = document.querySelector('.barra-de-acoes')!.getBoundingClientRect();
        const botao = document.querySelector('.barra-de-acoes button[type=submit]')!;
        const caixa = botao.getBoundingClientRect();
        return { aberta: !(lista as HTMLElement).hidden, fimDaLista: lista.getBoundingClientRect().bottom, inicioDaLista: lista.getBoundingClientRect().top, barra: barra.top, noBotao: document.elementFromPoint(caixa.x + caixa.width / 2, caixa.y + caixa.height / 2) === botao };
      });
      expect(medida.aberta).toBe(true);
      expect(medida.inicioDaLista).toBeGreaterThanOrEqual(0);
      expect(medida.fimDaLista).toBeLessThanOrEqual(medida.barra);
      expect(medida.noBotao).toBe(true);
      await p.keyboard.press('Escape');
      await p.locator('h1').click();
      await p.evaluate(() => scrollTo(0, 0));
    }
  }, 60_000);

  it('QA do Codex, 9/12 (7.1): o texto da carta tocado na parte de cima sai de trás da barra', async () => {
    const gui = await como('gui');
    const p = await gui.abrir('/admin/carta');
    await p.waitForLoadState('networkidle');
    const texto = p.locator('textarea[name="texto"]');
    const antes = (await texto.boundingBox())!;
    const barra = await p.evaluate(() => document.querySelector('.barra-de-acoes')!.getBoundingClientRect().top);
    // O caso do relatório: o campo começa acima da barra e termina atrás dela
    expect(antes.y).toBeLessThan(barra);
    expect(antes.y + antes.height).toBeGreaterThan(barra);
    await p.touchscreen.tap(antes.x + 40, antes.y + 10);
    await p.waitForTimeout(800);
    const depois = (await texto.boundingBox())!;
    expect(await p.evaluate(() => (document.activeElement as HTMLTextAreaElement).name)).toBe('texto');
    expect(depois.y + depois.height).toBeLessThanOrEqual(barra);
  }, 60_000);

  it('QA do Codex, 9/12 (7.2): depois de salvar, a linha presa embaixo diz que salvou', async () => {
    const gui = await como('gui');
    const p = await gui.abrir('/admin/familias');
    await p.waitForLoadState('networkidle');
    await Promise.all([p.waitForURL(/\/admin\/familias/), p.waitForEvent('load'), p.locator('.barra-de-acoes button[type=submit]').last().click()]);
    const linha = p.locator('.barra-de-acoes [data-linha-de-estado]');
    expect(await linha.getAttribute('data-estado')).toBe('guardado');
    expect(await linha.locator('[data-estado-texto]').textContent()).toContain('atualizados');
  }, 60_000);
});
