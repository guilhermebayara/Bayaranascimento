// A regra 16 da guarda da produção (scripts/confere-producao.mjs): o padrão dos formulários que grava a cada
// passo (MEM-24, escolha do Gui no conceito MEM-22, 30/11/2026; brief em docs/historico/briefs/formularios.md). Separada
// num módulo para o teste (testes/guarda-formularios.test.ts) conferir cada recusa.
//
// - Nada do que era só da exploração chega ao site: a troca de proposta (`?proposta`, `data-proposta`), o
//   simulador da linha (`?simular`, `data-simular`, o evento `conceito:simular`, o guardar de mentira), a tela
//   sem script simulada (`?sem-script=1`), a faixa do conceito e o módulo src/lib/cliente/formularios-conceito.ts.
//   A linha "falta salvar" do capítulo e do laço chegou com a MEM-23 (1º/12/2026), com a peça de sempre
//   (LinhaDeEstado.astro, na página): a linha criada pelo script no cartão do laço, do conceito, continua de fora.
// - Um caminho só de gravação (4A): a ficha da memória e a janela do relato gravam só pelo pedido em JSON.
//   As rotas não leem formulário comum nem reescrevem a página, e as telas não têm formulário que mande
//   para elas.

/** O que era só da exploração (um trecho ou uma expressão), com o nome de onde ele vinha. */
export const DA_EXPLORACAO = [
  ['formularios-conceito', 'o módulo do conceito'],
  ['data-proposta', 'a troca de proposta'],
  ["searchParams.get('proposta')", 'a troca de proposta'],
  ["pedido.get('proposta')", 'a troca de proposta'],
  ['?proposta=', 'a troca de proposta'],
  ['data-simular', 'o simulador da linha de estado'],
  ['conceito:simular', 'o simulador da linha de estado'],
  ['?simular=', 'o simulador da linha de estado'],
  ['passarPelaSimulacao', 'o simulador da linha de estado'],
  ['guardarDeMentira', 'o guardar de mentira das etapas'],
  ['demonstrarNaLinha', 'o simulador da linha de estado'],
  ['ligarFaixaDoConceito', 'a faixa do conceito'],
  ['teste--conceito', 'a faixa do conceito'],
  ['data-faixa-do-conceito', 'a faixa do conceito'],
  ['sem-script=1', 'a tela sem script simulada'],
  [/(?<![\w-])data-sem-script\b/, 'a tela sem script simulada'],
  ['dataset.semScript', 'a tela sem script simulada'],
  ['criarLinhaFixa', 'a linha criada pelo script no cartão do laço (a MEM-23 usa a peça da página)'],
];

const ROTAS = ['src/pages/api/memorias.ts', 'src/pages/api/relatos.ts'];

/**
 * Os problemas de um conjunto de arquivos versionados. `ler(caminho)` devolve o texto; `versionados`, os caminhos.
 * O próprio módulo e os testes ficam de fora da busca da exploração (eles citam os nomes para recusá-los).
 */
export function problemasDosFormularios(ler, versionados) {
  const problemas = [];
  for (const arquivo of versionados) {
    if (!arquivo.startsWith('src/')) continue;
    if (arquivo === 'src/lib/cliente/formularios-conceito.ts') {
      problemas.push(`${arquivo}: o módulo do conceito dos formulários (MEM-22) só existe na branch tst-formularios-conceito.`);
      continue;
    }
    if (!/\.(astro|ts|mjs|js|css)$/.test(arquivo)) continue;
    const texto = ler(arquivo);
    for (const [marca, oQue] of DA_EXPLORACAO) {
      const achou = typeof marca === 'string' ? texto.includes(marca) : marca.test(texto);
      if (achou) problemas.push(`${arquivo}: "${typeof marca === 'string' ? marca : marca.source}" é ${oQue}, que só existe na exploração (MEM-22) e não chega ao site.`);
    }
  }
  for (const rota of ROTAS) {
    if (!versionados.includes(rota)) continue;
    const texto = ler(rota);
    if (/\.formData\(/.test(texto)) problemas.push(`${rota}: a rota grava só pelo pedido em JSON (4A); o formulário comum saiu.`);
    if (/\brewrite\b/.test(texto)) problemas.push(`${rota}: a rota não reescreve a página: a recusa responde em JSON, na linha de estado.`);
    if (!texto.includes("if (!(request.headers.get('Content-Type') ?? '').includes('application/json')) return erro(400, 'Envio inválido.');")) {
      problemas.push(`${rota}: o pedido que não é JSON é recusado logo no começo, com 400 "Envio inválido.", sem ler nada.`);
    }
    if (!texto.includes('chaveDoEnvioUnico(')) problemas.push(`${rota}: a chave do envio repetido é calculada com chaveDoEnvioUnico.`);
  }
  for (const [tela, alvo] of [
    ['src/pages/nova.astro', '/api/memorias'],
    // "Editar memória" (MEM-43): a ficha e as fotos vão num pedido só, em JSON
    ['src/pages/memorias/[id]/editar.astro', '/api/memorias'],
    ['src/components/conversa/Janela.astro', '/api/relatos'],
  ]) {
    if (!versionados.includes(tela)) continue;
    if (new RegExp(`action=["'{][^"'}]*${alvo.replace(/\//g, '\\/')}`).test(ler(tela))) problemas.push(`${tela}: a tela não manda formulário comum para ${alvo} (4A).`);
  }
  if (versionados.includes('src/lib/formulario-devolvido.ts')) problemas.push('src/lib/formulario-devolvido.ts: a página devolvida pelo servidor saiu com o caminho sem script (4A).');
  return problemas;
}
