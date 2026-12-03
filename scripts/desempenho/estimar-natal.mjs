// Estima as linhas lidas do D1 no dia 25 de dezembro, com o acervo cheio, e falha se passar de 3 milhões
// (sessão D1a, 23/11/2026; o limite do plano gratuito é 5 milhões por dia, e a folga combinada com o Gui
// é ficar abaixo de 3 milhões, ver docs/briefs/desempenho.md). Roda à mão, no computador, fora do build.
//
//   npm run build && npx astro preview --host 127.0.0.1 --port 4321     # com dist/server/.dev.vars (AMBIENTE=previa)
//   node scripts/desempenho/carga-local.mjs                              # o acervo cheio
//   node scripts/desempenho/estimar-natal.mjs                            # falha (saída 1) acima de 3 milhões
//
// Como a estimativa é montada:
// - As linhas de cada página são medidas agora, no servidor local, pelos rastros que ele guarda de cada
//   pedido (Local Explorer, como scripts/historico/medir-servidor.mjs), como o Gui (administra) e como a Elizete (não).
// - 7 pessoas no dia: 3 que administram (contadas como o Gui) e 4 que não (como a Elizete).
// - Cada pessoa abre 20 páginas no dia, nesta mistura (PAGINAS_POR_PESSOA): Início 3, Explorar na linha do
//   tempo 3, no mural 2, na lista 1, filtrado por família 2, "Me mostre uma memória" 2, memória 4, pessoa 1,
//   Pessoas 1 e árvore 1. É a mesma conta da medição M1 (umas 20 páginas por pessoa).
// - O Explorar com a lista leve (sessão D2, 3/12/2026; docs/regras/explorar.md, "A lista leve"): só abrir o
//   Explorar pede a página. Trocar para o mural, para a lista ou de família é um toque no celular, que desenha
//   a tela a partir da lista que já chegou, sem pedido (TOQUE: 0 linhas). A abertura é medida sem o cache do
//   pacote por padrão, inclusive na busca. Com --entre-aberturas=coracao, a família reage entre os pedidos.
//   O Início usa o cache da visita. Com --inicio-frio, uma gravação também ocorre antes de cada abertura dele.
// - Cada pessoa vê 150 fotos e 20 retratos diferentes no dia, cada um uma vez: as fotos ficam guardadas
//   no aparelho por 7 dias (decisão do Gui de 23/11, da sessão D1b). Sem essa guarda, cada foto vista de
//   novo voltaria ao servidor.
// - Uma hora de modo TV na sala, passando sozinho a cada 10 segundos: 360 memórias, como quem liga a TV, que é
//   uma das 7. Desde a aplicação da E1 (causa 6), a TV da sala abre uma vez a página do modo TV com a ordem
//   (`sala=1`) e cada passagem pede só a rota de uma memória (/explorar/palco, a busca de antemão pede a
//   seguinte, que é a próxima a passar), mais as fotos dela (uma por passagem, em média, já que as outras
//   ficam guardadas na TV) e, numa de cada três passagens, a voz de quem contou (VOZES_POR_PASSAGEM).
// - A busca (aplicação da E2): cada pessoa procura 3 vezes no dia (BUSCAS_POR_PESSOA). Cada busca pede o resultado
//   4 vezes enquanto se digita (PEDIDOS_POR_BUSCA, uma a cada pausa na digitação), pela rota sem o esqueleto
//   (/busca/resultado), e abre uma vez o Explorar com a busca ("Ver no Explorar"). As linhas de cada pedido são
//   a média de seis buscas (BUSCAS), da palavra solta à frase, com as duas palavras comuns que mais leem ("vó" e
//   "eu", que acham centenas de relatos: a revisão MEM-3 mediu o pior caso com elas).
// - A conversa (MEM-36, MEM-41 e MEM-43 entraram depois da medição da MEM-6; sessão D2, 3/12/2026): cada
//   pessoa abre 2 vezes no dia uma memória com conversa longa (a de mais mensagens que todos veem, além das 4
//   da memória simples acima: no dia 25 a família lê as histórias que outros contaram), manda 2 mensagens
//   (CONVERSA_POR_PESSOA; cada mensagem é um pedido a /api/relatos com a conversa da pessoa naquela memória),
//   reage 6 vezes (o gesto mais barato da página, um pedido a /api/reacoes cada) e diz "Eu estava lá" uma
//   vez, entrando em "Quem estava" (dois pedidos: a reação e a entrada). Quem administra abre uma vez
//   "Editar memória" (a tela única da MEM-43), sem gravar: corrigir uma memória no dia 25 é raro.
// - O que não entra: o começo de cada processo do servidor (migrações e exemplos, causa 9), criar memória ou
//   relato do zero, gravar a edição de uma memória e o "Ver como" das prévias.
const ENDERECOS_LOCAIS = new Set(['127.0.0.1', 'localhost', '[::1]']);
const endereco = new URL(process.argv.includes('--base') ? process.argv[process.argv.indexOf('--base') + 1] : 'http://127.0.0.1:4321');
if (endereco.protocol !== 'http:' || !ENDERECOS_LOCAIS.has(endereco.hostname)) {
  process.exit(1);
}
const BASE = endereco.origin;
if (/^(memorias|homologa\.memorias)\.bayara\.com\.br$/.test(new URL(BASE).hostname)) {
  throw new Error('A estimativa só roda no servidor local.');
}
const API = new URL('/cdn-cgi/local/explorer/api', endereco).href;
const LIMITE = 3_000_000;
const PESSOAS = [
  { como: 'gui', quantas: 3, quem: 'quem administra (como o Gui)' },
  { como: 'elizete', quantas: 4, quem: 'quem não administra (como a Elizete)' },
];
const PAGINAS_POR_PESSOA = [
  ['Início', '/', 3, process.argv.includes('--inicio-frio') ? 'sem cache' : undefined],
  ['Explorar, linha do tempo', '/explorar', 3, 'sem cache'],
  ['Explorar, mural', '/explorar?ver=mural', 2, 'toque'],
  ['Explorar, lista', '/explorar?ver=lista', 1, 'toque'],
  ['Explorar, filtro de família', '/explorar?nucleo=bracarense', 2, 'toque'],
  ['Me mostre uma memória', '/explorar?ver=acaso&m=1992-chegada-do-gui', 2],
  ['Memória', '/memorias/1992-chegada-do-gui', 4],
  ['Pessoa', '/pessoas/gui', 1],
  ['Pessoas', '/pessoas', 1],
  ['Árvore', '/arvore', 1],
];
const FOTOS_POR_PESSOA = 150;
const RETRATOS_POR_PESSOA = 20;
const PASSAGENS_DO_MODO_TV = 360;
const MODO_TV = '/explorar?ver=tv&sala=1';
const VOZES_POR_PASSAGEM = 1 / 3;
const BUSCAS_POR_PESSOA = 3;
const PEDIDOS_POR_BUSCA = 4;
const BUSCAS = ['natal', 'natal casa vó', 'minha mãe', 'sabará', 'vó', 'eu'];
const CONVERSA_POR_PESSOA = { abrir: 2, mensagens: 2, reacoes: 6, estava: 1, editar: { gui: 1, elizete: 0 } };

async function consultar(sql, params) {
  const r = await fetch(`${API}/local/observability/query`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ sql, params }) });
  const d = await r.json();
  return d.result.rows.map((linha) => Object.fromEntries(d.result.columns.map((c, i) => [c, linha[i]])));
}

/**
 * As linhas lidas por um pedido a este endereço, pelo rastro dele (a mediana de 3 pedidos). `pedido`, quando
 * vem, monta as opções de cada vez (vez -1 é o pedido de aquecer), para as gravações da conversa.
 */
async function linhasDe(caminho, como, peso = 0, pedido) {
  const url = `${BASE}${caminho}`;
  const opcoes = async (vez) => {
    const extra = pedido ? await pedido(vez) : {};
    return { ...extra, headers: { cookie: `como=${como}`, ...(extra.headers ?? {}) }, redirect: 'manual' };
  };
  await (await fetch(url, await opcoes(-1))).arrayBuffer();
  const medidas = [];
  const escritas = [];
  for (let vez = 0; vez < 3; vez++) {
    const [anterior] = await consultar(`SELECT trace_id FROM spans WHERE parent_id IS NULL AND json_extract(attributes, '$."url.full"') = ? AND duration_ms IS NOT NULL ORDER BY start_ms DESC LIMIT 1`, [url]);
    await (await fetch(url, await opcoes(vez))).arrayBuffer();
    let linhas = null;
    for (let tentativa = 0; tentativa < 80 && linhas === null; tentativa++) {
      const [raiz] = await consultar(`SELECT trace_id FROM spans WHERE parent_id IS NULL AND json_extract(attributes, '$."url.full"') = ? AND duration_ms IS NOT NULL ORDER BY start_ms DESC LIMIT 1`, [url]);
      if (raiz && raiz.trace_id !== anterior?.trace_id) {
        const [soma] = await consultar(`SELECT COALESCE(SUM(json_extract(attributes, '$."cloudflare.d1.response.rows_read"')), 0) AS linhas, COALESCE(SUM(json_extract(attributes, '$."cloudflare.d1.response.rows_written"')), 0) AS escritas FROM spans WHERE trace_id = ? AND kind = 'd1'`, [raiz.trace_id]);
        linhas = soma.linhas;
        escritas.push(soma.escritas);
      } else await new Promise((ok) => setTimeout(ok, 150));
    }
    if (linhas === null) throw new Error(`Sem rastro novo: ${url}`);
    medidas.push(linhas);
  }
  gravacoes.push({ caminho, como, peso, rows_written: escritas.sort((a, b) => a - b)[1] });
  return medidas.sort((a, b) => a - b)[1];
}

/** Uma foto e um retrato de verdade, que a pessoa vê */
async function arquivos(como) {
  const memoria = await (await fetch(`${BASE}/memorias/1992-chegada-do-gui`, { headers: { cookie: `como=${como}` } })).text();
  const pessoas = await (await fetch(`${BASE}/pessoas`, { headers: { cookie: `como=${como}` } })).text();
  return { foto: /(?:src|srcset)="(\/fotos\/[^"\s]+)"/.exec(memoria)?.[1], retrato: /src="(\/retratos\/[^"\s]+)"/.exec(pessoas)?.[1] };
}

/** Uma consulta ao banco local, só para escolher as memórias da conversa (a Local Explorer, só no computador) */
async function noBanco(sql, params = []) {
  const bancos = await (await fetch(`${API}/d1/database`)).json();
  const id = bancos.result[0].uuid ?? bancos.result[0].id;
  const r = await (await fetch(`${API}/d1/database/${id}/raw`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ sql, params }) })).json();
  const { columns, rows } = r.result[0].results;
  return rows.map((linha) => Object.fromEntries(columns.map((c, i) => [c, linha[i]])));
}

// A estimativa lê o banco pela Local Explorer para escolher as memórias da conversa e grava mensagens e
// reações pelo site: só num banco com o acervo de exemplo, que é o do computador (guarda, regra 12)
// Por padrão, perde o cache antes de toda abertura. Com --entre-aberturas=coracao,
// intercala o gesto real da família: a marca geral sobe e a do pacote pode continuar.
const entreCoracoes = process.argv.includes('--entre-aberturas=coracao');
async function entreAberturas() {
  if (entreCoracoes) {
    const memoria = '1992-chegada-do-gui';
    const body = new URLSearchParams({ memoria, acao: 'reagir', simbolo: 'coracao', alvo: 'memoria', volta: `/memorias/${memoria}` });
    const r = await fetch(`${BASE}/api/reacoes`, { method: 'POST', headers: { Origin: BASE, Accept: 'application/json', Cookie: 'como=gui' }, body });
    if (!r.ok) throw new Error(`Coração entre aberturas: ${r.status}`);
    await r.arrayBuffer();
  } else {
    await noBanco('UPDATE marca_da_copia SET valor = valor + 1 WHERE id = 1');
  }
  return {};
}

const [{ exemplos }] = await noBanco(`SELECT count(*) AS exemplos FROM integrantes WHERE id LIKE 'ex-%'`);
if (!exemplos) {
  console.error('Este banco não tem o acervo de exemplo. A estimativa só roda no banco local do computador.');
  process.exit(1);
}

/**
 * A conversa no dia 25 (MEM-36): a memória aberta a todos com mais mensagens publicadas que não esperam ninguém,
 * entre as em que a pessoa ainda não contou (para a primeira mensagem dela nascer ali), e as memórias abertas
 * a todos em que ela não está, para "Eu estava lá".
 */
async function conversa(como) {
  const [comConversa] = await noBanco(
    `SELECT m.id, COUNT(*) AS n FROM memorias m JOIN relatos r ON r.memoria_id = m.id JOIN relato_mensagens rm ON rm.relato_id = r.id
     WHERE m.situacao = 'publicada' AND m.visibilidade = 'todos' AND m.excluida_em IS NULL AND r.situacao = 'publicada' AND r.so_para_nucleos IS NULL
       AND NOT EXISTS (SELECT 1 FROM relatos x WHERE x.memoria_id = m.id AND x.por = ?1)
     GROUP BY m.id ORDER BY n DESC, m.id LIMIT 1`,
    [como],
  );
  const semEla = await noBanco(
    `SELECT m.id FROM memorias m WHERE m.situacao = 'publicada' AND m.visibilidade = 'todos' AND m.excluida_em IS NULL
       AND NOT EXISTS (SELECT 1 FROM memoria_integrantes mi WHERE mi.memoria_id = m.id AND mi.integrante_id = ?1)
       AND NOT EXISTS (SELECT 1 FROM reacoes re WHERE re.memoria_id = m.id AND re.pessoa = ?1 AND re.simbolo = 'estava')
     ORDER BY m.id LIMIT 4`,
    [como],
  );
  return { memoria: comConversa.id, semEla: semEla.map((m) => m.id) };
}

/** As linhas de cada gesto da conversa, como a página pede (src/lib/cliente/grupo.ts) */
async function linhasDaConversa(como, quantas) {
  const { memoria, semEla } = await conversa(como);
  const pagina = await linhasDe(`/memorias/${memoria}`, como, CONVERSA_POR_PESSOA.abrir * quantas);
  const origem = { Origin: BASE };
  // Mandar mensagem: a conversa inteira da pessoa naquela memória, com a marca que a última resposta deu
  const papo = await (await fetch(`${BASE}/memorias/${memoria}`, { headers: { cookie: `como=${como}` } })).text();
  const publico = /data-papo[^>]*data-publico="([^"]*)"/.exec(papo)?.[1] || undefined;
  const ditas = [];
  let marca = '';
  const mandar = async (vez) => {
    ditas.push({ tipo: 'texto', texto: `Mensagem ${vez + 2} do dia 25.` });
    return {
      method: 'POST',
      headers: { ...origem, 'Content-Type': 'application/json' },
      body: JSON.stringify({ memoria, por: como, publico, situacao: 'publicada', mensagens: ditas, marca, envio: crypto.randomUUID() }),
    };
  };
  // A resposta traz os ids das mensagens e a marca nova: o fetch de linhasDe descarta o corpo, então a conta
  // é refeita a cada vez pelo banco (as mensagens da pessoa e a marca de agora, que a página mostra)
  const comIds = async (vez) => {
    if (vez >= 0) {
      const minhas = await noBanco(`SELECT rm.id FROM relato_mensagens rm JOIN relatos r ON r.id = rm.relato_id WHERE r.memoria_id = ?1 AND r.por = ?2 ORDER BY rm.ordem`, [memoria, como]);
      minhas.forEach((m, i) => (ditas[i] = { id: m.id, ...ditas[i] }));
      const html = await (await fetch(`${BASE}/memorias/${memoria}`, { headers: { cookie: `como=${como}` } })).text();
      const marcas = JSON.parse((/data-marcas="([^"]*)"/.exec(html)?.[1] ?? '{}').replace(/&quot;/g, '"'));
      marca = marcas[como] ?? '';
    }
    return mandar(vez);
  };
  const mensagem = await linhasDe('/api/relatos', como, CONVERSA_POR_PESSOA.mensagens * quantas, comIds);
  // Reagir à memória (um toque marca, o seguinte desmarca: os dois acontecem)
  const reagir = (simbolo, alvo) => async () => {
    const dados = new FormData();
    for (const [k, v] of Object.entries({ memoria: alvo, acao: 'reagir', simbolo, alvo: 'memoria', volta: `/memorias/${alvo}` })) dados.append(k, v);
    return { method: 'POST', headers: { ...origem, Accept: 'application/json' }, body: dados };
  };
  const reacao = await linhasDe('/api/reacoes', como, CONVERSA_POR_PESSOA.reacoes * quantas, reagir('coracao', memoria));
  // "Eu estava lá" e entrar em "Quem estava": uma memória diferente a cada vez
  const estava = async (vez) => {
    const alvo = semEla[vez + 1];
    const dados = new FormData();
    for (const [k, v] of Object.entries({ memoria: alvo, acao: 'reagir', simbolo: 'estava', alvo: 'memoria', volta: `/memorias/${alvo}` })) dados.append(k, v);
    await fetch(`${BASE}/api/reacoes`, { method: 'POST', headers: { ...origem, Accept: 'application/json', cookie: `como=${como}` }, body: dados });
    const entrar = new FormData();
    for (const [k, v] of Object.entries({ memoria: alvo, acao: 'entrar', volta: `/memorias/${alvo}` })) entrar.append(k, v);
    return { method: 'POST', headers: { ...origem, Accept: 'application/json' }, body: entrar };
  };
  // A reação "estava" é um pedido como o de reagir acima; o que se mede à parte é a entrada
  const entrada = await linhasDe('/api/reacoes', como, CONVERSA_POR_PESSOA.estava * quantas, estava);
  const editar = CONVERSA_POR_PESSOA.editar[como] ? await linhasDe(`/memorias/${memoria}/editar`, como, CONVERSA_POR_PESSOA.editar[como] * quantas) : 0;
  return { memoria, pagina, mensagem, reacao, entrada, editar };
}

const formatar = (n) => Math.round(n).toLocaleString('pt-BR');
const partes = [];
const gravacoes = [];
for (const { como, quantas, quem } of PESSOAS) {
  let paginas = 0;
  for (const [nome, caminho, vezes, modo] of PAGINAS_POR_PESSOA) {
    if (modo === 'toque') {
      console.log(`  ${como.padEnd(8)} ${nome.padEnd(30)} ${'0'.padStart(8)} linhas × ${vezes}   (toque no celular, sem pedido)`);
      continue;
    }
    const linhas = await linhasDe(caminho, como, vezes * quantas, modo === 'sem cache' ? entreAberturas : undefined);
    paginas += linhas * vezes;
    console.log(`  ${como.padEnd(8)} ${nome.padEnd(30)} ${formatar(linhas).padStart(8)} linhas × ${vezes}${modo === 'sem cache' ? (entreCoracoes ? '   (após um coração)' : '   (sem o cache)') : ''}`);
  }
  const { foto, retrato } = await arquivos(como);
  const porFoto = foto ? await linhasDe(foto, como, FOTOS_POR_PESSOA * quantas) : 0;
  const porRetrato = retrato ? await linhasDe(retrato, como, RETRATOS_POR_PESSOA * quantas) : 0;
  console.log(`  ${como.padEnd(8)} ${'uma foto'.padEnd(30)} ${formatar(porFoto).padStart(8)} linhas × ${FOTOS_POR_PESSOA}`);
  console.log(`  ${como.padEnd(8)} ${'um retrato'.padEnd(30)} ${formatar(porRetrato).padStart(8)} linhas × ${RETRATOS_POR_PESSOA}`);
  partes.push({ parte: `Páginas de ${quantas} ${quem}`, linhas: paginas * quantas });
  // A busca: a média das buscas de exemplo, na rota do resultado e no Explorar com a busca
  let porResultado = 0;
  let porExplorar = 0;
  for (const b of BUSCAS) {
    porResultado += (await linhasDe(`/busca/resultado?q=${encodeURIComponent(b)}`, como, BUSCAS_POR_PESSOA * quantas / BUSCAS.length * PEDIDOS_POR_BUSCA)) / BUSCAS.length;
    porExplorar += (await linhasDe(`/explorar?q=${encodeURIComponent(b)}`, como, BUSCAS_POR_PESSOA * quantas / BUSCAS.length, entreAberturas)) / BUSCAS.length;
  }
  console.log(`  ${como.padEnd(8)} ${'busca, o resultado'.padEnd(30)} ${formatar(porResultado).padStart(8)} linhas × ${BUSCAS_POR_PESSOA * PEDIDOS_POR_BUSCA}`);
  console.log(`  ${como.padEnd(8)} ${'busca, "Ver no Explorar"'.padEnd(30)} ${formatar(porExplorar).padStart(8)} linhas × ${BUSCAS_POR_PESSOA}`);
  partes.push({ parte: `A busca de ${quantas} ${quem}`, linhas: (porResultado * PEDIDOS_POR_BUSCA + porExplorar) * BUSCAS_POR_PESSOA * quantas });
  partes.push({ parte: `Fotos e retratos de ${quantas} ${quem}`, linhas: (porFoto * FOTOS_POR_PESSOA + porRetrato * RETRATOS_POR_PESSOA) * quantas });
  const c = await linhasDaConversa(como, quantas);
  const { abrir, mensagens, reacoes, estava, editar } = CONVERSA_POR_PESSOA;
  console.log(`  ${como.padEnd(8)} ${`memória com conversa`.padEnd(30)} ${formatar(c.pagina).padStart(8)} linhas × ${abrir}   (${c.memoria})`);
  console.log(`  ${como.padEnd(8)} ${'mandar mensagem'.padEnd(30)} ${formatar(c.mensagem).padStart(8)} linhas × ${mensagens}`);
  console.log(`  ${como.padEnd(8)} ${'reagir'.padEnd(30)} ${formatar(c.reacao).padStart(8)} linhas × ${reacoes}`);
  console.log(`  ${como.padEnd(8)} ${'"Eu estava lá" e entrar'.padEnd(30)} ${formatar(c.reacao + c.entrada).padStart(8)} linhas × ${estava}`);
  if (editar[como]) console.log(`  ${como.padEnd(8)} ${'Editar memória (abrir)'.padEnd(30)} ${formatar(c.editar).padStart(8)} linhas × ${editar[como]}`);
  partes.push({ parte: `A conversa de ${quantas} ${quem}`, linhas: (c.pagina * abrir + c.mensagem * mensagens + c.reacao * reacoes + (c.reacao + c.entrada) * estava + c.editar * (editar[como] ?? 0)) * quantas });
}
// A primeira página do modo TV da sala, com a ordem, e uma passagem do meio da ordem pela rota de uma memória
const primeira = await linhasDe(MODO_TV, 'gui', 1);
const pagina = await (await fetch(`${BASE}${MODO_TV}`, { headers: { cookie: 'como=gui' } })).text();
const ordem = JSON.parse(/data-ordem-da-tv>([^<]*)</.exec(pagina)?.[1] ?? '[]');
const meio = Math.floor(ordem.length / 2);
const passagem = `/explorar/palco?ver=tv&sala=1&m=${ordem[meio]}&antes=${ordem[meio - 1]}&depois=${ordem[meio + 1]}`;
const porPassagem = ordem.length > 2 ? await linhasDe(passagem, 'gui', PASSAGENS_DO_MODO_TV) : primeira;
const { foto } = await arquivos('gui');
const fotoDaTv = foto ? await linhasDe(foto, 'gui', PASSAGENS_DO_MODO_TV) : 0;
const vozDaTv = await linhasDe('/audios/exemplos/vo-bela-canja.m4a', 'gui', PASSAGENS_DO_MODO_TV * VOZES_POR_PASSAGEM);
console.log(`  gui      ${'modo TV, a primeira página'.padEnd(30)} ${formatar(primeira).padStart(8)} linhas × 1`);
console.log(`  gui      ${'modo TV, uma passagem'.padEnd(30)} ${formatar(porPassagem).padStart(8)} linhas + uma foto (${formatar(fotoDaTv)}) + 1/3 de voz (${formatar(vozDaTv)}) × ${PASSAGENS_DO_MODO_TV}`);
partes.push({ parte: `Uma hora de modo TV (${PASSAGENS_DO_MODO_TV} passagens)`, linhas: primeira + (porPassagem + fotoDaTv + vozDaTv * VOZES_POR_PASSAGEM) * PASSAGENS_DO_MODO_TV });

const total = partes.reduce((s, p) => s + p.linhas, 0);
console.log('\nO dia 25, com o acervo cheio:');
for (const p of partes) console.log(`  ${p.parte.padEnd(58)} ${formatar(p.linhas).padStart(12)}`);
console.log(`  ${'Total'.padEnd(58)} ${formatar(total).padStart(12)}   (limite da conferência: ${formatar(LIMITE)}; do plano: 5.000.000)`);
const rows_written = gravacoes.reduce((s, g) => s + g.rows_written * g.peso, 0);
console.log(`Gravações no mesmo cenário: ${formatar(rows_written)} rows_written (${(rows_written / 1000).toFixed(2)}% das 100.000/dia). Não inclui criação de conteúdo, como a estimativa de leituras.`);
if (process.argv.includes('--json')) console.log(JSON.stringify({ partes, total, rows_written, gravacoes }, null, 2));
if (total > LIMITE) {
  console.error(`\nPassa de ${formatar(LIMITE)} linhas lidas: faltam ${formatar(total - LIMITE)}.`);
  process.exit(1);
}
console.log(`\nAbaixo de ${formatar(LIMITE)} linhas lidas.`);
