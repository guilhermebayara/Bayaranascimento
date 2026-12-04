// Consulta e montagem de Capítulos na referência 0b4fc82, para a equivalência da MEM-59.
import { ehEpoca, formatarPeriodo, sqlMemoriaDoCapitulo, type Capitulo } from '../../src/lib/capitulos';
import { coresDosTrilhos, trilhosDosTrechos } from '../../src/lib/linha-capitulos';
import { banco } from '../../src/lib/servidor/ambiente';
import type { Usuario } from '../../src/lib/servidor/permissoes';
import { sqlVeMemoria } from '../../src/lib/servidor/quem-ve';

const FILTRO_VISIVEL = sqlVeMemoria();
const FILTRO_PUBLICADA = sqlVeMemoria({ so: 'publicada' });
const ORDEM_INVERSA = 'm.ano DESC, COALESCE(m.mes, 0) DESC, COALESCE(m.dia, 0) DESC, m.criada_em DESC, m.rowid DESC';
const comFilhos = (c: Capitulo, capitulos: Capitulo[]) => capitulos.filter((x) => x.dentroDe === c.id).map((x) => x.id);

export async function sumarioAnterior(usuario: Usuario, capitulos: Capitulo[]) {
  const valores = [usuario.pessoa, JSON.stringify(capitulos.map(c => ({
    capitulo: { id:c.id, modo:c.modo, inicio:c.inicio, fim:c.fim, pessoas:c.pessoas, familias:c.familias },
    filhos:comFilhos(c,capitulos), dentro:c.dentroDe, epoca:ehEpoca(c),
  })))];
  const ordem = 'm.ano * 10000 + COALESCE(m.mes, 1) * 100 + COALESCE(m.dia, 1)';
  const antes = `${ordem}, m.ano, COALESCE(m.mes, 0), COALESCE(m.dia, 0), m.criada_em, m.desempate`;
  const depois = `${ordem} DESC, m.ano DESC, COALESCE(m.mes, 0) DESC, COALESCE(m.dia, 0) DESC, m.criada_em DESC, m.desempate DESC`;
  const { results } = await banco().prepare(`WITH
    cs AS MATERIALIZED (SELECT json_extract(value, '$.capitulo') AS dados, json_extract(value, '$.capitulo.id') AS id,
      json_extract(value, '$.capitulo.modo') AS modo, json_extract(value, '$.filhos') AS filhos,
      json_extract(value, '$.dentro') AS dentro, json_extract(value, '$.epoca') AS epoca FROM json_each(?2)),
    visiveis AS MATERIALIZED (SELECT m.id, m.ano, m.mes, m.dia, m.criada_em, m.rowid AS desempate,
      ROW_NUMBER() OVER (ORDER BY ${ORDEM_INVERSA}) - 1 AS posicao FROM memorias m WHERE ${FILTRO_PUBLICADA}),
    vinculadas AS MATERIALIZED (
      SELECT DISTINCT c.id AS capitulo, m.id FROM cs c JOIN capitulo_memorias cm ON cm.capitulo_id = c.id
      JOIN visiveis m ON m.id = cm.memoria_id WHERE ${sqlMemoriaDoCapitulo('m','c.dados',"'[]'",'reunido','cm')}),
    proprias AS MATERIALIZED (SELECT v.capitulo, v.id FROM vinculadas v JOIN cs c ON c.id = v.capitulo WHERE c.modo = 'reunido'
      UNION ALL SELECT c.id, m.id FROM cs c JOIN visiveis m WHERE c.modo = 'epoca' AND ${sqlMemoriaDoCapitulo('m','c.dados',"'[]'",'epoca')}),
    alcances AS MATERIALIZED (SELECT c.id AS capitulo, j.value AS vinculo FROM cs c JOIN json_each(json_insert(c.filhos, '$[#]', c.id)) j WHERE c.modo = 'reunido'),
    membros AS MATERIALIZED (
      SELECT DISTINCT a.capitulo, v.id FROM alcances a JOIN vinculadas v ON v.capitulo = a.vinculo
      UNION ALL SELECT p.capitulo, p.id FROM proprias p JOIN cs c ON c.id = p.capitulo WHERE c.modo = 'epoca'),
    datas AS MATERIALIZED (SELECT p.capitulo, json_object('ano',m.ano,'mes',m.mes,'dia',m.dia) AS data,
      ROW_NUMBER() OVER (PARTITION BY p.capitulo ORDER BY ${antes}) AS primeira,
      ROW_NUMBER() OVER (PARTITION BY p.capitulo ORDER BY ${depois}) AS ultima
      FROM membros p JOIN visiveis m ON m.id = p.id),
    resumos AS (SELECT capitulo, COUNT(*) AS n, MAX(data) FILTER (WHERE primeira = 1) AS inicio,
      MAX(data) FILTER (WHERE ultima = 1) AS fim FROM datas GROUP BY capitulo),
    faixas AS (SELECT c.id AS capitulo, m.posicao, 1 AS tem_trilho FROM cs c JOIN cs fonte ON fonte.id = c.id OR fonte.dentro = c.id
      JOIN proprias p ON p.capitulo = fonte.id JOIN visiveis m ON m.id = p.id WHERE NOT c.epoca AND NOT fonte.epoca
      UNION ALL SELECT c.id, m.posicao, 0 FROM cs c JOIN visiveis m WHERE NOT c.epoca AND c.modo = 'epoca'
        AND ${sqlMemoriaDoCapitulo('m', `json_set(c.dados, '$.pessoas', json('[]'), '$.familias', json('[]'))`, "'[]'",'epoca')}),
    pontas AS (SELECT capitulo, MIN(posicao) AS primeira, MAX(posicao) AS ultima FROM faixas GROUP BY capitulo HAVING MAX(tem_trilho)),
    -- A conta do alto de /capitulos, a mesma da linha do tempo do Explorar sem filtro: na mesma leitura
    vistas AS (SELECT COUNT(*) AS total, MIN(m.ano) AS primeiro, MAX(m.ano) AS ultimo FROM memorias m WHERE ${FILTRO_VISIVEL})
    SELECT c.id AS capitulo, COALESCE(r.n,0) AS n, r.inicio, r.fim, p.primeira, p.ultima, t.total, t.primeiro, t.ultimo
      FROM vistas t LEFT JOIN cs c ON 1 LEFT JOIN resumos r ON r.capitulo = c.id LEFT JOIN pontas p ON p.capitulo = c.id`)
    .bind(...valores).all<{ capitulo: string | null; n: number; inicio: string | null; fim: string | null; primeira: number | null; ultima: number | null; total: number; primeiro: number | null; ultimo: number | null }>();
  const trechos = capitulos.flatMap((c) => {
    const r = results.find((r) => r.capitulo === c.id)!;
    return r.primeira === null ? [] : [{ id: c.id, titulo: c.titulo, dentroDe: c.dentroDe, periodo: '', primeira: r.primeira, ultima: r.ultima! }];
  });
  const resumos = new Map(capitulos.map((c) => {
    const r = results.find((r) => r.capitulo === c.id)!;
    const p = c.modo === 'epoca' ? c.inicio && { inicio: c.inicio, fim: c.fim } : r.n ? { inicio: JSON.parse(r.inicio!), fim: JSON.parse(r.fim!) } : null;
    return [c.id, { memorias: r.n, datas: p, periodo: p ? formatarPeriodo(p.inicio, p.fim, c.modo === 'epoca', c.modo === 'epoca') : '',
      ordem: p ? p.inicio.ano * 100 + (p.inicio.mes ?? 0) + (c.modo === 'epoca' && p.inicio.mes ? (p.inicio.dia ?? 0) / 100 : 0) : 999999 }];
  }));
  const vistas = results[0] ?? { total: 0, primeiro: null, ultimo: null };
  return {
    resumos,
    cores: coresDosTrilhos(trilhosDosTrechos(trechos), capitulos.map((c) => ({ ...c, deTodos: ehEpoca(c) }))),
    memorias: { total: vistas.total, primeiro: vistas.primeiro, ultimo: vistas.ultimo },
  };
}
