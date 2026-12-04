// Regra 15 da guarda da produção: a privacidade na busca (testes/guarda-busca.test.ts).
// A presença da busca e o efeito de q na TV são conferidos com o acervo e no navegador.
// - src/lib/servidor/busca.ts não escreve SQL de quem vê o quê à mão. Desde a AC3 (src/lib/servidor/quem-ve.ts,
//   "consulta nova que precisa de quem vê o quê usa o fragmento de lá"), a regra entra no SQL só por um fragmento
//   importado de quem-ve.ts (`${sqlVeMemoria(...)}`, `${sqlVeORelato(...)}`); qualquer outra interpolação sql…
//   é recusada, e o texto escrito no SQL continua sem FILTRO_VISIVEL nem condição de visibilidade, núcleo,
//   situação, espera do relato, lixeira ou remoção. A memória passa por sqlVeMemoria; o relato, pelo predicado
//   veORelato (ou pelo fragmento sqlVeORelato), e a espera dele é lida só por lerEspera, que mantém '[]' como
//   espera (MEM-3, defeito 1).

const SO_CODIGO = (texto) => texto.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

/** Os problemas da regra 15 no caminho de quem vê. */
export function problemasDaBusca(ler) {
  const problemas = [];
  const busca = SO_CODIGO(ler('src/lib/servidor/busca.ts'));
  const sqls = [...busca.matchAll(/`([^`]*\b(?:SELECT|INSERT|UPDATE|DELETE)\b[^`]*)`/g)].map((m) => m[1]);
  const VISIBILIDADE = /FILTRO_VISIVEL|FILTRO_SEM_LIXEIRA|\bvisibilidade\b|\bnucleo_membros\b|\bmemoria_nucleos\b|\bso_para_nucleos\b|\bregistrado_por\s*(?:=|<>|IN)|\bsituacao\s*(?:=|<>|IN)|\bexcluida_em\s+IS|\bremovid[ao]_em\s+IS|\bdescartado_em\b/i;
  for (const sql of sqls) {
    // Ler a coluna para o código decidir é permitido (SELECT ... visibilidade ...); filtrar por ela no SQL, não
    const filtro = sql.split(/\bWHERE\b/i).slice(1).join(' WHERE ');
    if (VISIBILIDADE.test(filtro) || /FILTRO_VISIVEL|FILTRO_SEM_LIXEIRA/.test(sql)) {
      problemas.push(`src/lib/servidor/busca.ts: SQL de quem vê o quê na busca (${sql.replace(/\s+/g, ' ').slice(0, 90)}…). Quem decide é o código, com permissoes.ts.`);
    }
  }
  // Os fragmentos de quem vê o quê: só os importados de quem-ve.ts
  const importados = new Set(
    [...busca.matchAll(/import\s*\{([^}]*)\}\s*from\s*['"]\.\/quem-ve['"]/g)].flatMap((m) => m[1].split(',').map((n) => n.trim().split(/\s+as\s+/).pop()).filter(Boolean)),
  );
  for (const sql of sqls) {
    for (const [, nome] of sql.matchAll(/\$\{\s*([A-Za-z_$][\w$]*)\s*\(/g)) {
      if (/^sql/i.test(nome) && !importados.has(nome)) problemas.push(`src/lib/servidor/busca.ts: o fragmento ${nome} não vem de quem-ve.ts. Regra de quem vê o quê no SQL só pelos fragmentos de lá.`);
    }
  }
  const usa = (nome) => importados.has(nome) && sqls.some((sql) => new RegExp(`\\$\\{\\s*${nome}\\s*\\(`).test(sql));
  if (!usa('sqlVeMemoria')) problemas.push('src/lib/servidor/busca.ts: a memória que a busca lê passa pela regra de quem-ve.ts (sqlVeMemoria).');
  // O relato: decidido no código, com o predicado de quem-ve.ts (veORelato), ou pelo fragmento (sqlVeORelato)
  if (!(importados.has('veORelato') && /\bveORelato\(/.test(busca)) && !usa('sqlVeORelato')) problemas.push('src/lib/servidor/busca.ts: o relato que a busca lê passa pela regra de quem-ve.ts (veORelato ou sqlVeORelato).');
  // A espera do relato (so_para_nucleos) só é lida por lerEspera, de quem-ve.ts: '[]' espera como qualquer lista
  // (MEM-3, defeito 1: uma leitura própria tratava '[]' como sem espera)
  if (/so_para_nucleos/.test(busca.replace(/`[^`]*`/g, '')) && !(importados.has('lerEspera') && /\blerEspera\(/.test(busca))) problemas.push('src/lib/servidor/busca.ts: a espera do relato é lida por lerEspera, de quem-ve.ts.');
  if (/JSON\.parse\([^)]*so_para_nucleos/.test(busca) || /so_para_nucleos[^\n]*JSON\.parse/.test(busca)) problemas.push('src/lib/servidor/busca.ts: a espera do relato não é lida à mão (JSON.parse); use lerEspera, de quem-ve.ts.');
  return problemas;
}
