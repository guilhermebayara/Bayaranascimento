// Interação sem recarregar a página (premissa do Gui de 18/11/2026, docs/visual.md): os formulários do dia
// a dia trocam só o que mudou, no lugar, e sem script continuam formulários comuns, que recarregam.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const arquivos = (pasta: string): string[] =>
  readdirSync(pasta).flatMap((nome) => {
    const caminho = join(pasta, nome);
    return statSync(caminho).isDirectory() ? arquivos(caminho) : /\.(astro|ts)$/.test(nome) ? [caminho] : [];
  });
const fontes = arquivos('src').map((caminho) => ({ caminho, texto: readFileSync(caminho, 'utf-8') }));
const cliente = readFileSync('src/lib/cliente/no-lugar.ts', 'utf-8');

describe('formulários no lugar', () => {
  // As regiões com nome fixo; os nomes montados com o id (liberar-12, avisos-sino) são conferidos à parte
  const pedidas = fontes.flatMap(({ caminho, texto }) =>
    [...texto.matchAll(/data-no-lugar="([^"]+)"/g)].flatMap((m) => m[1]!.split(/\s+/).map((regiao) => ({ caminho, regiao }))),
  );
  const existentes = new Set(fontes.flatMap(({ texto }) => [...texto.matchAll(/data-regiao="([^"]+)"/g)].map((m) => m[1]!)));

  it('as interações do dia a dia passam pelo script', () => {
    const usos = fontes.filter(({ texto }) => texto.includes('data-no-lugar')).map(({ caminho }) => caminho.replace(/\\/g, '/'));
    for (const esperado of ['src/components/Avisos.astro', 'src/pages/memorias/[id].astro', 'src/pages/memorias/[id]/sugestoes.astro', 'src/pages/admin/duplicados/index.astro', 'src/pages/pessoas/[id]/historico.astro']) {
      expect(usos).toContain(esperado);
    }
  });
  it('toda região com nome fixo pedida por um formulário existe numa página', () => {
    expect(pedidas.length).toBeGreaterThan(2);
    for (const { caminho, regiao } of pedidas) expect(existentes.has(regiao), `${caminho}: ${regiao}`).toBe(true);
  });
  it('o número do sino acompanha: o sino é uma região, e o rodapé também (MEM-50)', () => {
    const esqueleto = readFileSync('src/layouts/Visual.astro', 'utf-8');
    expect(esqueleto).toContain('data-regiao="sino"');
    expect(esqueleto).toContain('data-regiao="continuar"');
  });
  it('o esqueleto liga os formulários no lugar em toda página', () => {
    expect(readFileSync('src/layouts/Visual.astro', 'utf-8')).toContain('ligarNoLugar();');
  });
  // A peça de estado (E4): a falha fica no formulário, em português, com "Tentar de novo", e a pessoa não sai
  // do site. O formulário comum continua só para quem está sem script
  it('sem script é o formulário comum; com o script falhando, a falha fica no formulário', () => {
    expect(cliente).toContain('evento.preventDefault();');
    expect(cliente).not.toContain('form.submit();');
    expect(cliente).toMatch(/void agir\(\{\s*linha: linhaDoFormulario\(form\),/);
    expect(cliente).toContain("leve: form.dataset.leve !== undefined,");
    // Depois de trocar, as regiões novas são ligadas de novo e o recado é dito ao leitor de tela
    expect(cliente).toContain('ligarReacoes(regiao);');
    expect(cliente).toContain("anunciar(erro ?? ok ?? 'Pronto.');");
  });
  it('o recado de erro fica à vista também quando a troca leva o formulário embora (W3, revisão Y2 do PR #160)', () => {
    // A resposta recusada ao pedido para liberar volta com o pedido de agora: o recado vai para o mesmo formulário na página nova
    expect(cliente).toContain('form[data-chave="${CSS.escape(chave)}"]');
    expect(readFileSync('src/components/Avisos.astro', 'utf-8')).toContain('data-chave={`aviso-${onde}-${a.id}`}');
    // A linha de liberar mora em cima da caixa da conversa desde a MEM-36
    expect(readFileSync('src/components/memoria/ConversaEmGrupo.astro', 'utf-8')).toContain('data-chave={`liberar-${relatoId}`}');
  });
  it('os dois formulários de resposta ao pedido mandam o público lido, e a linha do relato diz para quem libera (W3)', () => {
    const memoria = readFileSync('src/pages/memorias/[id].astro', 'utf-8');
    expect(readFileSync('src/components/Avisos.astro', 'utf-8')).toContain('name="publico" value={chaveDoPublico(a.publico)}');
    // A página monta o público que ela mostra (chaveDoPublico) e a conversa o manda na linha de liberar (MEM-36)
    expect(memoria).toContain('publico: chaveDoPublico(memoria) }] as const)');
    expect(readFileSync('src/components/memoria/ConversaEmGrupo.astro', 'utf-8')).toContain('<input type="hidden" name="publico" value={linha.publico} />');
    // A ação tem o mesmo nome do aviso (pedidosDosRelatos, crítica C2), com a mesma conta de para quem libera
    expect(memoria).toMatch(/Liberar para \$\{paraQuemPassouAVer\(comoPublicoAntigo\(relato\.publicoConhecido \?\? relato\.soParaNucleos\), memoria, nucleos\)\}/);
    expect(readFileSync('src/lib/servidor/pedido-do-relato.ts', 'utf-8')).toContain('paraQuemPassouAVer(comoPublicoAntigo(relato.publicoConhecido ?? relato.soParaNucleos), publico, nucleos)');
  });
  it('sem formulário onde mostrar, o recado vai para a faixa de recados do alto (decisão do Gui, 22/11/2026)', () => {
    // O recado só vai para o alto quando nem o formulário nem o mesmo formulário na página nova (data-chave) existem
    expect(cliente).toContain('if ((erro || ok) && !onde) trocarRecados(nova);');
    // A faixa de agora dá lugar à da página nova, a mesma que ela mostra depois de recarregar
    expect(cliente).toMatch(/document\.querySelectorAll\('\[data-recados\]'\)/);
    expect(cliente).toMatch(/nova\.querySelectorAll\('\[data-recados\]'\)/);
    // O leitor de tela continua ouvindo o recado uma vez só: pelo anúncio, e não pela faixa nova
    expect(cliente).toContain("comPapel.removeAttribute('role')");
  });
  it('o foco vai para a região que mudou, também quando ela não tem caixa (.regiao)', () => {
    // display: contents não recebe foco: sem isto, o foco caía no body
    expect(cliente).toContain("getComputedStyle(regiao).display === 'contents' ? regiao.querySelector<HTMLElement>(':scope > *') : regiao");
  });
  it('toda página com formulário no lugar tem a faixa de recados, mesmo vazia, e ela usa o recado de sempre', () => {
    // As páginas que montam um formulário no lugar, direto ou por um componente
    const componentes = fontes.filter(({ caminho, texto }) => caminho.includes('components') && texto.includes('data-no-lugar')).map(({ caminho }) => caminho.split(/[\\/]/).pop()!.replace('.astro', ''));
    const paginas = fontes.filter(({ caminho, texto }) => caminho.includes('pages') && caminho.endsWith('.astro') && (texto.includes('data-no-lugar') || componentes.some((c) => new RegExp(`<${c}\\b`).test(texto))));
    expect(paginas.length).toBeGreaterThan(5);
    const pagina = readFileSync('src/components/formularios/Pagina.astro', 'utf-8');
    for (const { caminho, texto } of paginas) {
      const temFaixa = texto.includes('data-recados') || /<Pagina\b/.test(texto);
      expect(temFaixa, caminho).toBe(true);
      // Vazia, a faixa existe escondida, para o script achar onde ela mora
      if (!/<Pagina\b/.test(texto)) expect(texto, caminho).toContain('<p data-recados hidden />');
    }
    expect(pagina).toContain('<p data-recados hidden />');
    expect(pagina).toContain('<Recado erro data-recados>');
    expect(readFileSync('src/components/visual/Recado.astro', 'utf-8')).toContain('{...resto}');
  });
  it('o formulário que fica na página nova é achado pela chave, e o recado de erro continua junto dele', () => {
    // Os formulários de dentro de uma região trocada: sem a chave, o recado de erro iria para o alto
    for (const [caminho, chave] of [
      ['src/pages/memorias/[id]/sugestoes.astro', 'data-chave={`sugestao-${s.id}`}'],
      ['src/pages/admin/duplicados/index.astro', 'data-chave={`duplicados-${a.id}-${b.id}`}'],
      ['src/pages/memorias/[id].astro', 'data-chave="quem-estava"'],
      ['src/pages/pessoas/[id]/index.astro', 'data-chave="como-chama"'],
      ['src/pages/pessoas/[id]/historico.astro', 'data-chave={`versao-${v.id}`}'],
    ]) {
      expect(readFileSync(caminho!, 'utf-8'), caminho).toContain(chave);
    }
  });
  // Recarregamentos (docs/historico/briefs/recarregamentos.md, 7/12/2026): o "Restaurar" do histórico da pessoa grava no
  // lugar, e a pessoa continua no mesmo ponto da lista, com o recado de pronto junto do botão
  it('o formulário que fica (data-fica) recebe o recado de pronto e o foco de volta, sem ir para o alto', () => {
    const historico = readFileSync('src/pages/pessoas/[id]/historico.astro', 'utf-8');
    expect(historico).toContain('<section class="painel" data-regiao="historico-ficha">');
    expect(historico).toContain('<section class="painel" data-regiao="historico-lacos">');
    expect(historico.match(/data-no-lugar="historico-ficha historico-lacos" data-chave=\{`versao-\$\{v\.id\}`\} data-fica>/g)).toHaveLength(2);
    expect(cliente).toContain("const ficou = onde && onde !== form && onde.dataset.fica !== undefined ? onde : null;");
    expect(cliente).toContain("if (ok && !erro && ficou) linhaDoFormulario(ficou).mostrar('feito', ok, { dizer: false });");
    // O foco vai para o botão do formulário que voltou, e não para o começo da região trocada
    expect(cliente).toContain('window.scrollBy(0, botao.getBoundingClientRect().top - alturaAntes);');
    expect(cliente.indexOf('if (ficou) {')).toBeLessThan(cliente.indexOf('else if (nomeDaRegiao && !document.contains(form))'));
  });
  it('a região não muda o desenho', () => {
    expect(readFileSync('src/visual/base.css', 'utf-8')).toMatch(/\.regiao \{\s*display: contents;/);
  });
});

// A região (.regiao) não tem caixa, mas continua na marcação: um seletor de filho (">") olha a marcação,
// e não as caixas. No cartão de avisos da conta, `.conta__grade > .avisos--conta` nunca valia, e o cartão
// ficava numa coluna só da grade (observação do Gui, 18/11/2026). A regra: nenhuma folha de estilo pega
// por ">" o primeiro elemento de dentro de uma região sem passar pela região.
describe('o que está dentro de uma região', () => {
  const css = [...readdirSync('src/visual/telas').map((n) => join('src/visual/telas', n)), 'src/visual/pecas.css', 'src/visual/estrutura.css'].map((c) => readFileSync(c, 'utf-8')).join('\n');
  // As classes do primeiro elemento de dentro de cada <div class="regiao">
  const deDentro = new Set(
    fontes.flatMap(({ texto }) =>
      [...texto.matchAll(/<div class="regiao"[^>]*>\s*(?:\{[^<]*)?<(\w+)\s[^>]*?class(?::list)?=\{?\[?['"`]?([\w-]+)/g)].map((m) => m[2]!),
    ),
  );
  it('acha as regiões que embrulham um elemento com classe', () => {
    expect(deDentro.has('avisos')).toBe(true);
  });
  it('nenhum seletor de filho pula a região', () => {
    for (const classe of deDentro) {
      const pulando = new RegExp(`(?<!\\.regiao\\s*)>\\s*(?::is\\([^)]*)?\\.${classe}(?:--[\\w-]+)?\\b`);
      expect(css, classe).not.toMatch(pulando);
    }
  });
  it('o foco não se perde quando a própria região some: o recado no alto ou o título da seção (sessão AA)', () => {
    expect(cliente).toContain('const titulo = tituloDaSecao(regiaoDoForm ?? form);');
    expect(cliente).toMatch(/if \(regiaoSumiu\) \{[\s\S]*?const alvo = recado \?\? \(titulo && document\.contains\(titulo\) \? titulo : null\);/);
    // O título é guardado antes da troca, e o recado só depois de a faixa do alto ser trocada
    expect(cliente.indexOf('tituloDaSecao(regiaoDoForm')).toBeLessThan(cliente.indexOf('const trocadas = trocar('));
    expect(cliente.indexOf('trocarRecados(nova);')).toBeLessThan(cliente.indexOf('if (regiaoSumiu) {'));
  });
});
