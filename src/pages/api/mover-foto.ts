// "Mover para outra memória" (E9 da QA de UX de 6/12/2026; Gui, 7/12): leva uma foto de uma memória para outra,
// com a legenda, sem baixar e enviar de novo. A página (src/pages/memorias/[id]/mover-foto.astro) é um formulário
// comum, que funciona sem script. As regras de quem pode estão em podeMoverFoto (permissoes.ts); o lote, em
// moverFoto (repositorio.ts). Depois de mover, a pessoa vai para a memória de destino, onde a foto entrou.
import type { APIRoute } from 'astro';
import { campo, mesmaOrigem, voltar } from '../../lib/servidor/http';
import { podeMoverFoto } from '../../lib/servidor/permissoes';
import { moverFoto, obterMemoria } from '../../lib/servidor/repositorio';

export const POST: APIRoute = async ({ request, locals }) => {
  if (!mesmaOrigem(request)) return new Response('Pedido recusado.', { status: 403 });
  const { usuario } = locals;
  const dados = await request.formData();
  const deOnde = campo(dados, 'memoria', 120);
  const fotoId = Number(campo(dados, 'foto', 12));
  const paraOnde = campo(dados, 'destino', 120);

  // Quem não vê a memória recebe o mesmo que para uma memória que não existe
  const origem = deOnde ? await obterMemoria(usuario, deOnde) : undefined;
  if (!origem) return voltar(request, '/', { erro: 'Memória não encontrada.' });
  const daPagina = `/memorias/${origem.id}/mover-foto?${new URLSearchParams({ foto: String(fotoId) })}`;
  const foto = Number.isInteger(fotoId) ? origem.fotos.find((f) => f.id === fotoId) : undefined;
  if (!foto) return voltar(request, `/memorias/${origem.id}/editar`, { erro: 'A foto não está mais nesta memória.' });
  const sozinha = podeMoverFoto(usuario, foto, origem);
  if (!sozinha.ok) return voltar(request, `/memorias/${origem.id}/editar`, { erro: sozinha.motivo });

  const destino = paraOnde ? await obterMemoria(usuario, paraOnde) : undefined;
  if (!destino) return voltar(request, daPagina, { erro: 'Escolha a memória para onde a foto vai.' });
  const decisao = podeMoverFoto(usuario, foto, origem, destino);
  if (!decisao.ok) return voltar(request, daPagina, { erro: decisao.motivo });

  // O lote recusa se uma das memórias mudou desde a leitura: a pessoa volta à edição relida
  if (!(await moverFoto(foto.id, origem, destino, usuario.pessoa))) return voltar(request, `/memorias/${origem.id}/editar`, { erro: 'A memória mudou enquanto você escolhia. Confira e tente de novo.' });
  return voltar(request, `/memorias/${destino.id}`, { ok: `Foto movida de “${origem.titulo}”.` });
};
