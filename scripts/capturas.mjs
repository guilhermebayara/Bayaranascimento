// Capturas das páginas com o acervo de exemplo, para conferir mudanças de padrão.
//
//   npm run capturas -- tirar <pasta>          tira as capturas de todas as páginas
//   npm run capturas -- comparar <antes> <depois>   compara pixel a pixel
//
// "tirar" precisa do servidor local rodando (npm run dev) com o acervo de exemplo.
// Nunca aponte para a produção nem para a homologação: o endereço é sempre o local,
// e o script recusa outro. As capturas saem em largura de celular (390 px) e de
// desktop (1280 px), com movimento reduzido, como "Gui" no "Ver como".
//
// As telas do visual novo saem também em 1920 px.
// As da fase 3 saem por grupo: CAPTURAS_SO=^explorar npm run capturas -- tirar <pasta>
// As da fase 3 saem por grupo também: CAPTURAS_SO=^pessoal
// A página do sistema (/sistema) sai com CAPTURAS_SO=sistema.
//
// "comparar" abre as duas capturas de cada página no navegador e compara os pixels.
// Termina com erro se alguma página mudou, e grava a diferença em <depois>/diferencas.

import { mkdirSync, readdirSync, readFileSync, existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { carregarPlaywright } from './carregar-playwright.mjs';

const BASE = process.env.CAPTURAS_BASE ?? 'http://localhost:4321';
if (!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(BASE)) {
  console.error('As capturas só rodam no servidor local, com o acervo de exemplo.');
  process.exit(1);
}

const LARGURAS = [
  { nome: 'celular', width: 390, height: 844 },
  { nome: 'desktop', width: 1280, height: 900 },
  // A tela grande, de ver juntos na TV: só as páginas que pedem (larguras: TODAS)
  { nome: 'tv', width: 1920, height: 1080 },
];
const TODAS = LARGURAS.map((l) => l.nome);
const PADRAO = ['celular', 'desktop'];

// Cada página: nome do arquivo, endereço, quem está vendo e, se preciso, o que fazer antes da captura
// Na nova memória não há trilha numerada (a frase é a trilha): ali, "Continuar" até a etapa
const etapa = (n) => async (pagina) => {
  if ((await pagina.locator('ol.etapas button').count()) > 0) return pagina.locator('ol.etapas button').nth(n).click();
  for (let i = 0; i < n; i++) await pagina.locator('[data-etapa-continuar]').click();
};
// Abre o editor do primeiro laço e a pergunta de remover, para a zona de perigo aparecer
// Pessoas: no celular, abre "Famílias e ordem" (no computador o controle não aparece)
const abrirFamiliasEOrdem = async (pagina) => {
  const abre = pagina.locator('.pessoas-pagina__abre-controles');
  if (await abre.isVisible()) await abre.click();
};
// Pessoas: fecha a faixa da primeira família
const fecharFamilia = async (pagina) => {
  await pagina.locator('details.familia-de-gente > summary').first().click();
};
const abrirLaco = async (pagina) => {
  await pagina.locator('details.editar > summary').first().click();
  await pagina.locator('details.editar[open] details.confirmar > summary').first().click();
};
// /admin/tipos: abre a cor e o desenho de um tipo, com as duas grades à vista
const abrirTipo = async (pagina) => {
  await pagina.locator('details.tipo-da-lista:has(input[name="id"][value="viagem"]) > summary').click();
};
// No celular, os filtros moram na segunda etapa do cartão “Como ver e filtrar” (linha C); no computador, no painel
// "Filtrar" da fileira
const abrirFiltros = async (pagina) => {
  const comoVer = pagina.locator('button.como-ver');
  if (await comoVer.isVisible()) {
    await comoVer.click();
    await pagina.locator('[data-abrir-filtros]').click();
    await pagina.waitForTimeout(300);
    return;
  }
  await pagina.locator('.filtros > summary').click();
};

// O painel depende das visitas de cada pessoa. Para a captura sair sempre igual, o banco local é
// arrumado antes: "primeira" apaga as visitas da pessoa (a carta aparece no alto) e "seguinte" põe a
// visita anterior um minuto atrás e publica agora duas memórias e um relato de exemplo, para o
// painel ter o que mostrar em "o que entrou de novo". Só mexe no banco local (.wrangler).
const NOVAS_DE_EXEMPLO = ['2026-pao-de-queijo-da-vo-bela', '2025-festa-junina'];
const RELATO_NOVO_DE_EXEMPLO = { memoria: '2023-chico-chega', por: 'lucas-magno' };
async function prepararVisita(pessoa, qual, comNovidades = false) {
  const { DatabaseSync } = await import('node:sqlite');
  const pasta = '.wrangler/state/v3/d1/miniflare-D1DatabaseObject';
  const arquivo = readdirSync(pasta).find((a) => a.endsWith('.sqlite') && a !== 'metadata.sqlite');
  const banco = new DatabaseSync(join(pasta, arquivo));
  const texto = (d) => d.toISOString().slice(0, 19).replace('T', ' ');
  const agora = new Date();
  banco.prepare('DELETE FROM visitas WHERE pessoa = ?').run(pessoa);
  if (qual === 'seguinte') {
    const antes = texto(new Date(agora.getTime() - 60000));
    banco
      .prepare('INSERT INTO visitas (pessoa, primeira_em, visita_em, ultima_em, anterior_em, carta_em) VALUES (?, ?, ?, ?, ?, ?)')
      .run(pessoa, '2026-01-01 12:00:00', texto(agora), texto(agora), antes, '2026-01-01 12:00:00');
    banco.prepare(`UPDATE memorias SET publicada_em = criada_em WHERE situacao = 'publicada'`).run();
    banco.prepare(`UPDATE relatos SET publicado_em = criado_em WHERE situacao = 'publicada'`).run();
    if (comNovidades) for (const id of NOVAS_DE_EXEMPLO) banco.prepare('UPDATE memorias SET publicada_em = ? WHERE id = ?').run(texto(agora), id);
    if (comNovidades) banco.prepare('UPDATE relatos SET publicado_em = ? WHERE memoria_id = ? AND por = ?').run(texto(agora), RELATO_NOVO_DE_EXEMPLO.memoria, RELATO_NOVO_DE_EXEMPLO.por);
  }
  banco.close();
}

// Na Nova memória, o título e o tipo são obrigatórios para chegar à etapa "Quando e onde"
const ateAFrase = async (pagina) => {
  await pagina.locator('[name="titulo"]').fill('Almoço de aniversário da Vó Bela');
  await pagina.locator('input[name="tipo"]').first().check({ force: true });
  await pagina.locator('[data-etapa-continuar]').click();
};
// Ajustes depois da fase 3: a foto-chave da lista ao passar o mouse (só onde há mouse) e o foco no título
const mouseNaLinha = async (pagina) => {
  if (!(await pagina.evaluate(() => matchMedia('(min-width: 62rem)').matches))) return;
  await pagina.locator('.lista__bloco:nth-child(2) .lista__item:nth-child(1) .lista__linha').hover();
  await pagina.waitForTimeout(300);
};
const focoNoTitulo = async (pagina) => {
  await pagina.locator('.entrada__titulo a').first().focus();
  await pagina.keyboard.press('Shift+Tab');
  await pagina.keyboard.press('Tab');
};
// A ordem: no computador, o menu da fileira; no celular, ela mora no cartão “Como ver e filtrar”
const abrirOrdem = async (pagina) => {
  const menu = pagina.locator('details.ordenar[data-menu="ordem"] > summary');
  if (await menu.isVisible()) return menu.click();
  await pagina.locator('button.como-ver').click();
  await pagina.waitForTimeout(300);
};
// A árvore: "Ajustar a árvore", no painel do mapa
const abrirAjustesDaArvore = async (pagina) => {
  const ajustar = pagina.locator('details[data-painel] > summary');
  if (!(await ajustar.isVisible())) await pagina.locator('[data-abrir-painel], .pm__abrir, button:has-text("Ajustes")').first().click();
  await ajustar.click();
};
// Modo TV: "Só as fotos", em Ajustes
const soAsFotos = async (pagina) => {
  await pagina.locator('details:has([data-palco-so-fotos]) > summary').first().click();
  await pagina.locator('[data-palco-so-fotos]').first().click();
  // E fecha Ajustes, para a captura mostrar as fotos sozinhas
  await pagina.evaluate(() => document.querySelector('details[data-palco-ajustes]')?.removeAttribute('open'));
};
// Abre a galeria pela foto e espera a foto inteira chegar
const abrirGaleria = (seletor) => async (pagina) => {
  await pagina.locator(`${seletor}[data-galeria]`).first().click();
  await pagina.locator('dialog.galeria[open]').waitFor();
  await pagina.evaluate(() => Promise.all([...document.querySelectorAll('dialog.galeria[open] img')].filter((i) => i.getClientRects().length > 0).map((i) => Promise.race([i.decode().catch(() => {}), new Promise((ok) => setTimeout(ok, 3000))]))));
  await pagina.waitForTimeout(200);
};
const PAGINAS = [
  // A carta é vista como Elizete, que a recebe. O painel, a linha do tempo e a memória, como Giovanna,
  // que está em duas famílias, vê todos os capítulos e ainda não contou o Natal de 2025.
  // "corte" limita a altura da captura da linha do tempo, que é muito longa, e "desde" começa a
  // captura num ponto da página.
  // Fase 3, grupo "explorar": o Explorar nas quatro formas de ver e a página da memória, nas três
  // larguras, como Giovanna. Para tirar só elas: CAPTURAS_SO=^explorar npm run capturas -- tirar <pasta>
  { nome: 'explorar-1-linha-do-tempo', url: '/explorar', como: 'giovanna', larguras: TODAS, corte: 9000 },
  // O trecho com um capítulo dentro de outro (Natais na Vó Vivica, dentro de Natais) e as épocas
  { nome: 'explorar-1-linha-capitulos', url: '/explorar', como: 'giovanna', larguras: TODAS, desde: '#ano-2006', corte: 9000 },
  { nome: 'explorar-1-linha-familia', url: '/explorar?nucleo=bayara-nascimento', como: 'giovanna', larguras: TODAS, corte: 4000 },
  // A família com duas marcadas: as memórias de qualquer uma delas, e a assinatura junta os sobrenomes
  { nome: 'explorar-1-linha-duas-familias', url: '/explorar?nucleo=bayara-nascimento&nucleo=bracarense', como: 'giovanna', larguras: TODAS, corte: 4000 },
  { nome: 'explorar-2-filtros-abertos', url: '/explorar', como: 'giovanna', larguras: TODAS, corte: 3200, antes: abrirFiltros },
  { nome: 'explorar-2-filtros-ligados', url: '/explorar?tipo=viagem&foto=1', como: 'giovanna', larguras: TODAS, corte: 1300 },
  { nome: 'explorar-2-ordem-aberta', url: '/explorar', como: 'giovanna', larguras: TODAS, corte: 1300, antes: abrirOrdem },
  { nome: 'explorar-2-filtrado', url: '/explorar?tipo=viagem&foto=1&ordem=contadas', como: 'giovanna', larguras: TODAS },
  { nome: 'explorar-2-antigas', url: '/explorar?ordem=antigas&capitulo=natais', como: 'giovanna', larguras: TODAS, corte: 5000 },
  { nome: 'explorar-2-sem-resultado', url: '/explorar?tipo=viagem&decada=1950', como: 'giovanna', larguras: TODAS },
  { nome: 'explorar-3-mural', url: '/explorar?ver=mural', como: 'giovanna', larguras: TODAS, corte: 5000 },
  { nome: 'explorar-3-mural-pequenas', url: '/explorar?ver=mural&tamanho=pequenas', como: 'giovanna', larguras: TODAS, corte: 3000 },
  { nome: 'explorar-3-mural-grandes', url: '/explorar?ver=mural&tamanho=grandes', como: 'giovanna', larguras: TODAS, corte: 3000 },
  // Fora da ordem do tempo, o mural fica sem os cartões de década e as abas de ano
  { nome: 'explorar-3-mural-mais-contadas', url: '/explorar?ver=mural&ordem=contadas', como: 'giovanna', larguras: TODAS, corte: 3000 },
  { nome: 'explorar-4-modo-tv', url: '/explorar?ver=tv&m=2025-natal', como: 'giovanna', larguras: TODAS },
  // "Passar sozinho" ligado em 15 segundos e pausado, para a captura não trocar de memória
  { nome: 'explorar-4-modo-tv-passando', url: '/explorar?ver=tv&m=2025-natal&passar=15&pausa=1', como: 'giovanna', larguras: TODAS },
  // As três animações do modo TV (Álbum, Revelação e Mesa) e "Só as fotos", em Ajustes. As capturas rodam com
  // movimento reduzido, então mostram onde cada animação termina
  { nome: 'explorar-4-modo-tv-revelacao', url: '/explorar?ver=tv&m=2025-natal&mov=b', como: 'giovanna', larguras: TODAS },
  { nome: 'explorar-4-modo-tv-mesa', url: '/explorar?ver=tv&m=2025-natal&mov=c', como: 'giovanna', larguras: TODAS },
  { nome: 'explorar-4-modo-tv-so-as-fotos', url: '/explorar?ver=tv&m=2025-natal', como: 'giovanna', larguras: TODAS, antes: soAsFotos },
  { nome: 'explorar-4-modo-tv-sem-foto', url: '/explorar?ver=tv&m=2026-primeira-noite-em-casa', como: 'giovanna', larguras: TODAS },
  { nome: 'explorar-5-ao-acaso', url: '/explorar?ver=acaso&m=1994-festa-de-aniversario', como: 'giovanna', larguras: TODAS },
  { nome: 'explorar-6-memoria', url: '/memorias/2025-natal', como: 'giovanna', larguras: TODAS },
  { nome: 'explorar-6-memoria-com-fotos', url: '/memorias/1994-festa-de-aniversario', como: 'giovanna', larguras: TODAS },
  // A galeria aberta pela foto-chave, e a da página da pessoa, aberta por uma foto de "Nas palavras de"
  { nome: 'explorar-6-memoria-galeria', url: '/memorias/1994-festa-de-aniversario', como: 'giovanna', larguras: TODAS, depois: abrirGaleria('.polaroid__foto') },
  { nome: 'explorar-6-memoria-sem-foto', url: '/memorias/2026-primeira-noite-em-casa', como: 'giovanna', larguras: TODAS },
  // Fase 3, grupo "pessoal": o painel (a carta na primeira visita e uma visita seguinte, na véspera de
  // Natal), a carta, a conta, a página da pessoa e o sistema. CAPTURAS_SO=^pessoal npm run capturas -- tirar <pasta>
  { nome: 'pessoal-1-carta-no-painel', url: '/?hoje=2026-12-24', como: 'elizete', larguras: TODAS, visita: 'primeira' },
  { nome: 'pessoal-1-painel', url: '/?hoje=2026-12-24', como: 'giovanna', larguras: TODAS, visita: 'seguinte' },
  { nome: 'pessoal-1-painel-sem-novidade', url: '/?hoje=2026-08-14', como: 'gui', larguras: TODAS, visita: 'seguinte-sem-novidade' },
  { nome: 'pessoal-2-carta', url: '/carta', como: 'giovanna', larguras: TODAS },
  { nome: 'pessoal-3-conta', url: '/conta', como: 'giovanna', larguras: TODAS },
  { nome: 'pessoal-3-conta-admin', url: '/conta', como: 'gui', larguras: TODAS },
  { nome: 'pessoal-3-conta-elizete', url: '/conta', como: 'elizete', larguras: TODAS },
  { nome: 'pessoal-4-pessoa-voce', url: '/pessoas/giovanna', como: 'giovanna', larguras: TODAS },
  { nome: 'pessoal-4-pessoa-parente', url: '/pessoas/vo-bela', como: 'giovanna', larguras: TODAS },
  { nome: 'pessoal-4-pessoa-bicho', url: '/pessoas/chico', como: 'giovanna', larguras: TODAS },
  // A galeria da página da pessoa, aberta por uma foto de "Nas palavras de"
  { nome: 'pessoal-4-pessoa-galeria', url: '/pessoas/giovanna', como: 'gui', larguras: TODAS, depois: abrirGaleria('.msg__foto a') },
  { nome: 'pessoal-4-pessoa-de-fora', url: '/pessoas/ex-caio-amigo', como: 'gui', larguras: TODAS },
  // Fase 3, grupo "familia": capítulos, tema, pessoas e árvore, nas três larguras.
  // Para tirar só elas: CAPTURAS_SO=^familia npm run capturas -- tirar <pasta>
  { nome: 'familia-1-capitulos', url: '/capitulos', como: 'giovanna', larguras: TODAS },
  { nome: 'familia-2-capitulo-reunido', url: '/capitulos/natais', como: 'giovanna', larguras: TODAS },
  { nome: 'familia-2-capitulo-por-periodo', url: '/capitulos/infancia-da-giovanna', como: 'giovanna', larguras: TODAS, corte: 5000 },
  { nome: 'familia-2-capitulo-epoca', url: '/capitulos/os-anos-90', como: 'giovanna', larguras: TODAS, corte: 5000 },
  { nome: 'familia-2-capitulo-de-dentro', url: '/capitulos/natais-na-vo-vivica', como: 'giovanna', larguras: TODAS },
  // A página do laço: casal com fases e datas, casal separado sem datas, o ex que virou amigo e um par só com laço do coração
  { nome: 'familia-6-laco-casal', url: '/lacos/ex-tia-cida/ex-tio-paulo', como: 'gui', larguras: TODAS },
  { nome: 'familia-6-laco-separado', url: '/lacos/aguilar/elizete', como: 'gui', larguras: TODAS, corte: 5000 },
  { nome: 'familia-6-laco-amigos', url: '/lacos/ex-thiago/giovanna', como: 'giovanna', larguras: TODAS },
  { nome: 'familia-6-laco-do-coracao', url: '/lacos/elizete/ex-dona-fatima', como: 'elizete', larguras: TODAS },
  { nome: 'familia-3-tema', url: '/temas/natal', como: 'giovanna', larguras: TODAS, corte: 5000 },
  { nome: 'familia-4-pessoas', url: '/pessoas', como: 'giovanna', larguras: TODAS },
  { nome: 'familia-4-pessoas-familias-e-ordem', url: '/pessoas', como: 'giovanna', larguras: [390], antes: abrirFamiliasEOrdem },
  { nome: 'familia-4-pessoas-filtrada', url: '/pessoas?familia=bracarense&ordem=nome', como: 'giovanna', larguras: TODAS },
  { nome: 'familia-4-pessoas-faixa-fechada', url: '/pessoas', como: 'giovanna', larguras: TODAS, antes: fecharFamilia },
  // A árvore: como abre, com alguém em foco (a ficha), com um ramo aberto e com os ajustes abertos
  { nome: 'familia-5-arvore', url: '/arvore', larguras: TODAS },
  { nome: 'familia-5-arvore-foco', url: '/arvore', larguras: TODAS, antes: (pagina) => pagina.locator('.mapa a.no[data-id="elizete"]').dispatchEvent('click') },
  { nome: 'familia-5-arvore-ramo', url: '/arvore', larguras: TODAS, antes: (pagina) => pagina.locator('.no__ramo').first().dispatchEvent('click') },
  { nome: 'familia-5-arvore-ajustes', url: '/arvore', larguras: TODAS, antes: abrirAjustesDaArvore },
  // Ajustes depois da fase 3 (docs/historico/visual-ate-2026-11-17.md, "Ajustes depois da fase 3"): a lista no Explorar e na
  // página da pessoa, as formas de ver da pessoa, "Quem aparece" no capítulo e o foco no título.
  // Para tirar só elas: CAPTURAS_SO=^ajustes npm run capturas -- tirar <pasta>
  { nome: 'ajustes-1-lista', url: '/explorar?ver=lista', como: 'giovanna', larguras: TODAS, corte: 4000 },
  { nome: 'ajustes-1-lista-com-a-foto', url: '/explorar?ver=lista', como: 'giovanna', larguras: TODAS, corte: 1700, depois: mouseNaLinha },
  { nome: 'ajustes-1-lista-filtrada', url: '/explorar?ver=lista&tipo=viagem&foto=1', como: 'giovanna', larguras: TODAS },
  { nome: 'ajustes-1-lista-mais-contadas', url: '/explorar?ver=lista&ordem=contadas', como: 'giovanna', larguras: TODAS, corte: 2400 },
  { nome: 'ajustes-2-pessoa-linha-do-tempo', url: '/pessoas/gui', como: 'giovanna', larguras: TODAS, desde: '#memorias-com', corte: 2400 },
  { nome: 'ajustes-2-pessoa-mural', url: '/pessoas/gui?ver=mural', como: 'giovanna', larguras: TODAS, desde: '#memorias-com', corte: 2400 },
  { nome: 'ajustes-2-pessoa-lista', url: '/pessoas/gui?ver=lista', como: 'giovanna', larguras: TODAS, desde: '#memorias-com', corte: 2400 },
  { nome: 'ajustes-3-capitulo-quem-aparece', url: '/capitulos/natais', como: 'giovanna', larguras: TODAS, corte: 1700 },
  // Parte 2: a zona de perigo de "Editar memória" (a correção em etapas deu lugar a ela na MEM-43, 2/12/2026)
  { nome: 'ajustes-4-editar-memoria-zona', url: '/memorias/2025-natal/editar', larguras: TODAS },
  { nome: 'ajustes-5-rascunho-quem-estava', url: '/nova?id=2024-almoco-de-domingo', larguras: TODAS, antes: etapa(2) },
  { nome: 'ajustes-5-relato', url: '/memorias/2025-natal/relato', larguras: TODAS },
  { nome: 'ajustes-6-capitulo-editar-zona', url: '/capitulos/natais/editar', larguras: TODAS },
  { nome: 'ajustes-6-pessoa-editar-laco', url: '/pessoas/vo-bela/editar', larguras: TODAS, antes: abrirLaco },
  { nome: 'ajustes-7-titulo-em-foco', url: '/explorar', como: 'giovanna', larguras: TODAS, corte: 1300, depois: focoNoTitulo },
  // O sistema (fase 2): a marca, as fontes, os tokens e as peças
  { nome: 'sistema-c', url: '/sistema', larguras: TODAS },
  // Fase 3, grupo "formularios", primeira metade: a Nova memória etapa a etapa, o relato e o capítulo.
  // Para tirar só elas: CAPTURAS_SO=^formularios npm run capturas -- tirar <pasta>
  { nome: 'formularios-1-nova-1-o-que-aconteceu', url: '/nova', larguras: TODAS },
  { nome: 'formularios-1-nova-1-erro', url: '/nova', larguras: TODAS, antes: (pagina) => pagina.locator('[data-etapa-continuar]').click() },
  { nome: 'formularios-1-nova-2-data-vazia', url: '/nova', larguras: TODAS, antes: ateAFrase },
  { nome: 'formularios-1-nova-2-data-so-o-ano', url: '/nova', larguras: TODAS, antes: async (pagina) => (await ateAFrase(pagina), pagina.locator('[data-anos] button').nth(5).click()) },
  // "Editar memória" (MEM-43), no lugar da correção em etapas
  { nome: 'formularios-1-editar-memoria', url: '/memorias/2013-estrada-ate-porto-seguro/editar', como: 'giovanna', larguras: TODAS },
  { nome: 'formularios-1-editar-memoria-admin', url: '/memorias/2013-estrada-ate-porto-seguro/editar', como: 'lucas-magno', larguras: TODAS },
  { nome: 'formularios-1-rascunho-5-relato', url: '/nova?id=2024-almoco-de-domingo', larguras: TODAS, antes: etapa(4) },
  { nome: 'formularios-1-rascunho-7-resumo', url: '/nova?id=2024-almoco-de-domingo', larguras: TODAS, antes: etapa(6) },
  { nome: 'formularios-2-relato', url: '/memorias/2025-natal/relato', larguras: TODAS },
  { nome: 'formularios-3-capitulo-novo', url: '/capitulos/novo', larguras: TODAS },
  { nome: 'formularios-3-capitulo-novo-por-periodo', url: '/capitulos/novo', larguras: TODAS, antes: (pagina) => pagina.locator('input[name="modo"][value="periodo"]').check({ force: true }) },
  { nome: 'formularios-3-capitulo-editar', url: '/capitulos/natais/editar', larguras: TODAS, corte: 2600 },
  { nome: 'formularios-3-capitulo-epoca-editar', url: '/capitulos/os-anos-90/editar', larguras: TODAS },
  // Fase 3, grupo "formularios", segunda metade: a pessoa e os laços, as utilitárias e a administração
  { nome: 'formularios-4-pessoa-nova', url: '/pessoas/nova', larguras: TODAS },
  { nome: 'formularios-4-pessoa-nova-como-magno', url: '/pessoas/nova', como: 'lucas-magno', larguras: TODAS },
  { nome: 'formularios-4-guiado-1-inicio', url: '/pessoas/ex-caio-amigo/editar?novo=1', larguras: TODAS },
  { nome: 'formularios-4-guiado-2-pais', url: '/pessoas/ex-caio-amigo/editar?novo=1&passo=pais&ramo=familia', larguras: TODAS },
  { nome: 'formularios-4-guiado-3-casal', url: '/pessoas/ex-caio-amigo/editar?novo=1&passo=casal&ramo=familia', larguras: TODAS },
  { nome: 'formularios-4-guiado-4-coracao', url: '/pessoas/ex-caio-amigo/editar?novo=1&passo=coracao&ramo=coracao', larguras: TODAS },
  { nome: 'formularios-4-guiado-5-fim', url: '/pessoas/ex-caio-amigo/editar?novo=1&passo=fim&ramo=coracao', larguras: TODAS },
  { nome: 'formularios-4-todos-os-lacos', url: '/pessoas/ex-caio-amigo/editar?novo=1&passo=outro', larguras: TODAS },
  { nome: 'formularios-5-pessoa-editar', url: '/pessoas/vo-bela/editar', larguras: TODAS },
  // Um laço em edição com a confirmação de remover aberta, e o casal com uma fase aberta
  {
    nome: 'formularios-5-laco-em-edicao',
    url: '/pessoas/vo-bela/editar',
    larguras: TODAS,
    desde: '#lacos',
    antes: (pagina) => pagina.evaluate(() => { for (const d of document.querySelectorAll('#lacos .laco:first-child :is([data-editar], [data-confirmar])')) d.open = true; }),
  },
  {
    nome: 'formularios-5-casal-em-edicao',
    url: '/pessoas/giovanna/editar',
    como: 'giovanna',
    larguras: TODAS,
    desde: '#lacos',
    antes: (pagina) => pagina.evaluate(() => { for (const d of document.querySelectorAll('.laco--casal [data-editar], .laco--casal .fase:first-of-type')) d.open = true; }),
  },
  // Editar pessoa e laços, proposta A da sessão E: a ficha num resumo e cada grupo num cartão com o seu "Adicionar"
  { nome: 'editar-1-muitos-lacos', url: '/pessoas/elizete/editar', larguras: TODAS },
  { nome: 'editar-1-ficha-aberta', url: '/pessoas/elizete/editar#ficha', larguras: TODAS },
  { nome: 'editar-1-de-fora', url: '/pessoas/ex-caio-amigo/editar', larguras: TODAS },
  { nome: 'editar-1-bicho', url: '/pessoas/chico/editar', larguras: TODAS },
  { nome: 'editar-1-sem-administracao', url: '/pessoas/elizete/editar', como: 'elizete', larguras: TODAS },
  { nome: 'editar-2-laco-aberto', url: '/pessoas/elizete/editar', larguras: TODAS, antes: abrirLaco },
  { nome: 'editar-2-adicionar-coracao', url: '/pessoas/gui/editar', larguras: TODAS, antes: (pagina) => pagina.locator('#grupo-coracao details.adicionar > summary').click() },
  { nome: 'formularios-6-historico', url: '/memorias/2025-natal/historico', larguras: TODAS },
  { nome: 'formularios-6-memoria-excluir', url: '/memorias/2025-natal/excluir', larguras: TODAS },
  { nome: 'formularios-6-capitulo-excluir', url: '/capitulos/natais/excluir', larguras: TODAS },
  { nome: 'formularios-6-lixeira', url: '/lixeira', larguras: TODAS, corte: 2400 },
  { nome: 'formularios-7-admin-tipos', url: '/admin/tipos', larguras: TODAS },
  // Tipos de momento: a cor numa paleta ampliada e o desenho à escolha (tst-visual-tipos).
  // Para tirar só elas: CAPTURAS_SO=^tipos npm run capturas -- tirar <pasta>
  { nome: 'tipos-1-admin', url: '/admin/tipos', larguras: TODAS },
  { nome: 'tipos-1-admin-editando', url: '/admin/tipos', larguras: TODAS, antes: abrirTipo, desde: 'details.tipo-da-lista[open]', corte: 1900 },
  { nome: 'tipos-2-sistema-paleta', url: '/sistema', larguras: TODAS, desde: '#paleta-ampliada', corte: 1900 },
  { nome: 'tipos-2-sistema-rabiscos', url: '/sistema', larguras: TODAS, desde: '#todos-os-rabiscos', corte: 900 },
  // Cuidar do acervo (MEM-52): a página e o cartão "Já entraram"
  { nome: 'acervo-1-cuidar', url: '/admin', larguras: TODAS },
  { nome: 'acervo-2-ja-entraram', url: '/admin', larguras: TODAS, antes: (pagina) => pagina.locator('[data-abrir-cartao="ja-entraram"]').click() },
  { nome: 'formularios-7-admin-familias', url: '/admin/familias', larguras: TODAS },
  { nome: 'formularios-7-admin-carta', url: '/admin/carta', larguras: TODAS },
  { nome: 'formularios-7-admin-espelho', url: '/admin/espelho', larguras: TODAS },
];

async function tirar(pasta) {
  const { chromium } = carregarPlaywright();
  mkdirSync(pasta, { recursive: true });
  const navegador = await chromium.launch();
  const filtro = process.env.CAPTURAS_SO ? new RegExp(process.env.CAPTURAS_SO) : null;
  const falharam = [];
  for (const largura of LARGURAS) {
    const contexto = await navegador.newContext({
      viewport: { width: largura.width, height: largura.height },
      deviceScaleFactor: 1,
      reducedMotion: 'reduce',
      locale: 'pt-BR',
      timezoneId: 'America/Sao_Paulo',
    });
    const pagina = await contexto.newPage();
    for (const p of PAGINAS) {
      if (filtro && !filtro.test(p.nome)) continue;
      if (!(p.larguras ?? PADRAO).includes(largura.nome)) continue;
      if (p.visita) await prepararVisita(p.como ?? 'gui', p.visita === 'primeira' ? 'primeira' : 'seguinte', p.visita === 'seguinte');
      const endereco = `${BASE}/como/${p.como ?? 'gui'}?volta=${encodeURIComponent(p.url)}`;
      // A primeira visita a uma página no servidor local pode demorar enquanto ele compila
      await pagina.goto(endereco, { waitUntil: 'networkidle', timeout: 60000 }).catch(() => pagina.goto(endereco, { waitUntil: 'networkidle', timeout: 60000 }));
      // Um passo de "antes" que não acha o que tocar (a tela mudou) não derruba as outras capturas: a página fica
      // de fora, e a lista das que falharam sai no fim, com erro
      if (p.antes) {
        try {
          await p.antes(pagina);
        } catch (erro) {
          falharam.push(`${p.nome}--${largura.nome}: ${erro.message.split('\n')[0]}`);
          continue;
        }
      }
      await pagina.evaluate(() => document.fonts.ready);
      // Sem a barra de ferramentas do Astro, que só existe no servidor local
      await pagina.evaluate(() => document.querySelector('astro-dev-toolbar')?.remove());
      // Sem cursor piscando nem foco deixado pelo script
      await pagina.evaluate(() => (document.activeElement instanceof HTMLElement ? document.activeElement.blur() : null));
      // Passa pela página inteira, para as fotos de carregamento tardio entrarem na captura
      await pagina.evaluate(async () => {
        const altura = document.documentElement.scrollHeight;
        for (let y = 0; y < altura; y += 600) {
          scrollTo(0, y);
          await new Promise((ok) => setTimeout(ok, 40));
        }
        scrollTo(0, 0);
      });
      await pagina.waitForLoadState('networkidle');
      // Só as imagens que estão na página: as de dentro de uma caixa fechada (a galeria da memória)
      // só carregam quando ela abre, e esperar por elas não termina nunca
      // Vale também para as de uma lista recolhida (<details>): cada espera tem um limite
      await pagina.evaluate(() =>
        Promise.all([...document.images].filter((i) => i.getClientRects().length > 0).map((i) => Promise.race([i.decode().catch(() => {}), new Promise((ok) => setTimeout(ok, 3000))]))),
      );
      await pagina.waitForTimeout(300);
      // "depois": o que precisa valer na hora da captura (o mouse em cima de algo, o foco do teclado)
      if (p.depois) await p.depois(pagina);
      const arquivo = join(pasta, `${p.nome}--${largura.nome}.png`);
      const altura = await pagina.evaluate(() => document.documentElement.scrollHeight);
      // "desde" é um ponto da página (um seletor): a captura começa um pouco acima dele
      const desde = p.desde ? await pagina.evaluate((seletor) => Math.max(0, Math.round((document.querySelector(seletor)?.getBoundingClientRect().top ?? 0) + scrollY - 160)), p.desde) : 0;
      const ate = Math.min(altura - desde, p.corte ?? altura);
      const corte = desde > 0 || ate < altura ? { clip: { x: 0, y: desde, width: largura.width, height: ate } } : {};
      await pagina.screenshot({ path: arquivo, fullPage: true, animations: 'disabled', caret: 'hide', ...corte });
      console.log(arquivo);
    }
    await contexto.close();
  }
  await navegador.close();
  if (falharam.length) {
    console.error(`\nFicaram de fora (o passo de antes falhou):\n${falharam.join('\n')}`);
    process.exitCode = 1;
  }
}

async function comparar(antes, depois) {
  const { chromium } = carregarPlaywright();
  const navegador = await chromium.launch();
  const pagina = await navegador.newPage();
  const arquivos = readdirSync(antes).filter((a) => a.endsWith('.png'));
  const pastaDiferencas = join(depois, 'diferencas');
  let mudaram = 0;
  for (const arquivo of arquivos) {
    const caminhoDepois = join(depois, arquivo);
    if (!existsSync(caminhoDepois)) {
      console.log(`falta   ${arquivo}`);
      mudaram++;
      continue;
    }
    const a = 'data:image/png;base64,' + readFileSync(join(antes, arquivo)).toString('base64');
    const b = 'data:image/png;base64,' + readFileSync(caminhoDepois).toString('base64');
    const resultado = await pagina.evaluate(
      async ([a, b]) => {
        const carregar = (src) =>
          new Promise((ok, falha) => {
            const img = new Image();
            img.onload = () => ok(img);
            img.onerror = falha;
            img.src = src;
          });
        const [ia, ib] = await Promise.all([carregar(a), carregar(b)]);
        if (ia.width !== ib.width || ia.height !== ib.height) {
          return { diferentes: -1, tamanho: `${ia.width}x${ia.height} → ${ib.width}x${ib.height}` };
        }
        const ler = (img) => {
          const c = document.createElement('canvas');
          c.width = img.width;
          c.height = img.height;
          const ctx = c.getContext('2d');
          ctx.drawImage(img, 0, 0);
          return ctx.getImageData(0, 0, img.width, img.height);
        };
        const da = ler(ia);
        const db = ler(ib);
        const saida = new ImageData(da.width, da.height);
        let diferentes = 0;
        for (let i = 0; i < da.data.length; i += 4) {
          const igual = da.data[i] === db.data[i] && da.data[i + 1] === db.data[i + 1] && da.data[i + 2] === db.data[i + 2] && da.data[i + 3] === db.data[i + 3];
          if (!igual) diferentes++;
          saida.data[i] = igual ? da.data[i] : 255;
          saida.data[i + 1] = igual ? da.data[i + 1] : 0;
          saida.data[i + 2] = igual ? da.data[i + 2] : 0;
          saida.data[i + 3] = igual ? 60 : 255;
        }
        if (!diferentes) return { diferentes };
        const c = document.createElement('canvas');
        c.width = da.width;
        c.height = da.height;
        c.getContext('2d').putImageData(saida, 0, 0);
        return { diferentes, imagem: c.toDataURL('image/png') };
      },
      [a, b],
    );
    if (resultado.diferentes === 0) {
      console.log(`igual   ${arquivo}`);
      continue;
    }
    mudaram++;
    if (resultado.diferentes < 0) {
      console.log(`mudou   ${arquivo} (tamanho ${resultado.tamanho})`);
    } else {
      console.log(`mudou   ${arquivo} (${resultado.diferentes} pixels)`);
      mkdirSync(pastaDiferencas, { recursive: true });
      writeFileSync(join(pastaDiferencas, arquivo), Buffer.from(resultado.imagem.split(',')[1], 'base64'));
    }
  }
  await navegador.close();
  console.log(mudaram ? `\n${mudaram} de ${arquivos.length} capturas mudaram.` : `\nAs ${arquivos.length} capturas estão iguais.`);
  process.exit(mudaram ? 1 : 0);
}

const [comando, ...args] = process.argv.slice(2);
if (comando === 'tirar' && args[0]) await tirar(args[0]);
else if (comando === 'comparar' && args[0] && args[1]) await comparar(args[0], args[1]);
else {
  console.error('Uso: npm run capturas -- tirar <pasta> | comparar <antes> <depois>');
  process.exit(1);
}
