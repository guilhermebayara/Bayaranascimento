import { Miniflare, convertV4MiniflareOptions } from 'miniflare';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { usuarioDaPessoa } from '../src/lib/servidor/acesso';
import { prepararBanco } from '../src/lib/servidor/banco';
import {
  coresDosCapitulosNoBanco,
  listarCapitulos,
  memoriasDoCapitulo,
  memoriasDosMarcos,
  resumosDosCapitulos,
} from '../src/lib/servidor/repositorio';

const env = vi.hoisted(() => ({ AMBIENTE: 'previa', DB: undefined as unknown, FOTOS: undefined as unknown }));
vi.mock('cloudflare:workers', () => ({ env }));

// O workerd do Astro no bisect da MEM-15 reproduz o limite de expansão de subconsultas.
const miniflare = new Miniflare(convertV4MiniflareOptions({
  host: '127.0.0.1',
  modules: true,
  script: 'export default { fetch: () => new Response(null, { status: 404 }) };',
  d1Databases: ['DB'],
  r2Buckets: ['FOTOS'],
}));

// Subir o Miniflare e preparar o banco passa dos 10 s de sempre quando a suíte inteira disputa a CPU,
// como no build do Cloudflare (13,7 s em 30/11/2026, e a publicação parou): o gancho tem 60 s.
beforeAll(async () => {
  env.DB = await miniflare.getD1Database('DB');
  env.FOTOS = await miniflare.getR2Bucket('FOTOS');
  await prepararBanco();
}, 60_000);

afterAll(() => miniflare.dispose());

it.each(['gui', 'giovanna', 'elizete', 'lucas-magno'])('Capítulos no D1, como %s', async (pessoa) => {
  const usuario = await usuarioDaPessoa(pessoa);
  expect(usuario).toBeDefined();
  const capitulos = await listarCapitulos(usuario!);
  const natais = capitulos.find((capitulo) => capitulo.id === 'natais');
  expect(natais).toBeDefined();

  // A lista e a página de Natais pedem os mesmos agregados para todos os capítulos visíveis.
  const [cores, resumos, memorias] = await Promise.all([
    coresDosCapitulosNoBanco(usuario!, capitulos),
    resumosDosCapitulos(usuario!, capitulos),
    memoriasDoCapitulo(usuario!, natais!, capitulos),
  ]);

  expect(resumos.size).toBe(capitulos.length);
  expect(cores.has('natais')).toBe(true);
  expect(memorias.length).toBeGreaterThan(0);
  expect(resumos.get('natais')?.memorias).toBe(memorias.length);
  const epoca = capitulos.find((capitulo) => capitulo.id === 'os-anos-90')!;
  for (const capitulo of [natais!, epoca]) {
    const marcos = await memoriasDosMarcos(usuario!, capitulo, capitulos);
    expect(marcos.map((m) => m.id)).toEqual((await memoriasDoCapitulo(usuario!, capitulo, capitulos)).map((m) => m.id));
  }
});
