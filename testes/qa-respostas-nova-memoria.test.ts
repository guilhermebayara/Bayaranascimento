// Regras que nasceram das respostas do Gui ao QA de design de 17/11/2026, nas telas "Nova memória"
// (P126 a P146) e "Meu relato" (P147). As perguntas estão em docs/historico/qa/2026-11-17-perguntas.md.
import { describe, expect, it } from 'vitest';
import { SEM_ANO, SEM_DATA, dataNaFrase, formatarData, problemaNoAno } from '../src/lib/datas';
import { carimboDaData } from '../src/lib/visual';

// A leitura de arquivos segue o jeito de testes/visual.test.ts, que não pede os tipos do Node
const fs = 'node:fs';
const { readFileSync } = (await import(/* @vite-ignore */ fs)) as { readFileSync: (caminho: URL, codificacao: string) => string };
const ler = (caminho: string) => readFileSync(new URL(`../${caminho.replace(/\[/g, '%5B').replace(/\]/g, '%5D')}`, import.meta.url), 'utf8');

const nova = ler('src/pages/nova.astro');
const relato = ler('src/pages/memorias/[id]/relato.astro');
const css = ler('src/visual/telas/formulario.css');
const pecas = ler('src/visual/pecas.css');
const api = ler('src/pages/api/memorias.ts');

describe('P132: o rascunho pode ser salvo só com o título', () => {
  it('o rascunho sem ano escreve "sem data", e nunca o número guardado', () => {
    const semAno = { ano: SEM_ANO, mes: null, dia: null, aproximada: false };
    expect(formatarData(semAno)).toBe(SEM_DATA);
    expect(carimboDaData(semAno)).toBe(SEM_DATA);
    expect(formatarData({ ...semAno, mes: 3, dia: 12, aproximada: true })).toBe(SEM_DATA);
    expect(dataNaFrase({ ano: SEM_ANO })).toBe('em que data?');
    // Com ano, tudo como sempre
    expect(formatarData({ ano: 1994, mes: 3, dia: 12, aproximada: false })).toBe('12 de março de 1994');
  });
  it('o servidor só aceita a falta do ano no rascunho, e confere o ano que vier', () => {
    expect(api).toMatch(/ano: z\.number\(\)\.int\(\)\.nullable\(\)\.optional\(\)/);
    expect(api).toMatch(/if \(ano === undefined && situacao === 'publicada'\) return erro\(400, 'Informe o ano, mesmo que seja aproximado\.'\);/);
    expect(api).toMatch(/const erroData = ano === undefined \? undefined : validarData\(ano, pedido\.mes, pedido\.dia\);/);
    expect(api).toMatch(/ano: ano \?\? SEM_ANO,/);
    // A situação que vale é a calculada: memória publicada não volta a rascunho para fugir do ano
    expect(api.indexOf("const situacao = anterior?.situacao === 'publicada'")).toBeLessThan(api.indexOf("if (ano === undefined && situacao === 'publicada')"));
  });
  it('o formulário só pede o ano para publicar, e não mostra o ano guardado de um rascunho sem data', () => {
    // Publicar pede o ano (o "Publicar memória" e o "Salvar" da correção); o rascunho que cada "Continuar"
    // guarda vai sem ano, quando não há (MEM-24)
    expect(nova).toContain('if (ano === undefined || !Number.isInteger(ano)) {');
    expect(nova).toContain("const ano = anoEscrito && Number.isInteger(Number(anoEscrito)) ? Number(anoEscrito) : undefined;");
    expect(nova).toContain("const intencao = montarPedido('rascunho', true);");
    expect(nova).toMatch(/<CampoData ano=\{memoria\?\.ano \|\| undefined\}/);
  });
});

describe('P143: o ano fora do intervalo ganha aviso ao lado', () => {
  it('o texto é o aprovado, com os limites do campo', () => {
    expect(problemaNoAno(1700, 1800, 2026)).toBe('O ano vai de 1800 a 2026.');
    expect(problemaNoAno(2090, 1800, 2026)).toBe('O ano vai de 1800 a 2026.');
    expect(problemaNoAno(1994.5, 1800, 2026)).toBe('O ano vai de 1800 a 2026.');
  });
  it('ano dentro do intervalo ou ainda vazio não avisa', () => {
    for (const ano of [1800, 1994, 2026, undefined]) expect(problemaNoAno(ano, 1800, 2026)).toBeUndefined();
  });
  it('o aviso mora junto do da data que não existe, e a frase não escreve o ano inválido', () => {
    const datas = ler('src/lib/cliente/datas.ts');
    expect(datas).toMatch(/problemaNoAno\(numero\(ano\), Number\(limites\.min\), Number\(limites\.max\)\)/);
    expect(datas).toMatch(/ano\.setCustomValidity\(doAno\);/);
    expect(nova).toContain('ano: anoInformado(),');
  });
});

describe('Nova memória: as etapas', () => {
  it('P127: guardar o rascunho não tira a pessoa da etapa em que estava (a página não recarrega, MEM-24)', () => {
    // Antes, "Salvar rascunho" recarregava a página e ela voltava na etapa guardada em sessionStorage. Agora
    // cada "Continuar" guarda sem sair do lugar: o endereço passa a ser o do rascunho, sem recarregar
    expect(nova).not.toContain('sessionStorage');
    expect(nova).not.toContain('location.replace(');
    expect(nova).toContain("if (nova && resultado.situacao === 'rascunho') history.replaceState(history.state, '', resultado.url);");
    expect(nova).toContain('if (montou && indice > etapaAtual) guardarPasso();');
  });
  it('P141 e P142: "Fotos" é pergunta, e a etapa do capítulo não abre outra aba', () => {
    expect(nova).toMatch(/<section data-etapa="Fotos">[\s\S]{0,300}<legend>Tem fotos desse dia\?<\/legend>/);
    expect(nova).not.toMatch(/target="_blank"/);
    expect(nova).toContain('Dá para criar o capítulo depois e colocar esta memória nele.');
  });
  it('P135 revista pela 6A (Gui, 30/11) e pela MEM-43 (Gui, 2/12): em "Editar memória", "Salvar" é o cheio, sem "Continuar", com "Voltar para a memória" em texto', () => {
    const editar = ler('src/pages/memorias/[id]/editar.astro');
    const barra = editar.slice(editar.indexOf('<div class="editar__barra"'), editar.indexOf('</form>'));
    // MEM-50, parte 2: a barra de ações, com o mesmo "Voltar" de todo formulário
    expect(barra).toContain('<BarraDeAcoes voltar={`/memorias/${m.id}`}');
    expect(barra).toContain('<button type="submit" class="botao" data-salvar>Salvar</button>');
    expect(barra).not.toContain('data-etapa-continuar');
    expect(barra).not.toContain('data-etapa-voltar');
    // No caminho (memória nova ou rascunho), "Voltar", "Continuar" e, só no fim, "Publicar memória"
    // "Voltar" vem do componente (BarraDeAcoes.astro), com o passo anterior nas etapas (Gui, 8/12)
    const caminho = nova.slice(nova.indexOf('<BarraDeAcoes '), nova.indexOf('</form>'));
    expect(caminho).toMatch(/<BarraDeAcoes [^>]*\betapas>/);
    expect(caminho.indexOf('Publicar memória')).toBeGreaterThan(caminho.indexOf('data-etapa-continuar'));
    expect(caminho).not.toContain('Salvar rascunho');
    expect(css).toMatch(/\.pagina-de-formulario \.barra-de-acoes__voltar \{\s*flex-shrink: 0;\s*margin-right: auto;/);
  });
});

describe('a zona de perigo quieta', () => {
  it('P131: sem fundo e sem caixa, só o fio em cima e o título na cor de alerta', () => {
    const regra = pecas.slice(pecas.indexOf('\n.perigo {'), pecas.indexOf('}', pecas.indexOf('\n.perigo {')));
    expect(regra).toMatch(/border-top: var\(--traco\) solid var\(--alerta\);/);
    expect(regra).not.toMatch(/background|border-radius|border:/);
    expect(regra).toMatch(/width: fit-content;/);
    expect(css).toMatch(/\.botao\.botao--perigo::after \{\s*content: none;/);
  });
  it('P136: na memória, com script, só aparece na última etapa; sem script, fica escondida com o formulário (4A)', () => {
    expect(nova).toMatch(/if \(zonaDePerigo\) zonaDePerigo\.hidden = indice !== ultima;/);
    // Sem script a ficha não grava, e a zona fica escondida com ela: o script a mostra e depois a esconde
    // fora da última etapa
    expect(nova).toMatch(/<div data-zona-de-perigo hidden data-espera-o-script>/);
  });
  it('P145: o sublinhado da ação de perigo não troca de cor ao passar o mouse', () => {
    expect(pecas).toMatch(/\.perigo \.acao:hover \{\s*text-decoration-color: currentColor;/);
    expect(css).toMatch(/\.perigo \.botao\.botao--leve:hover \{\s*text-decoration-color: currentColor;/);
  });
});

describe('P137 e P147: o relato', () => {
  it('"Quem está contando" fica numa linha recolhida, depois do texto, na memória nova (na conversa, desde a MEM-36, é "Por outra pessoa", no "+")', () => {
    // O relato como conversa: a linha vem depois da janela de escrever
    for (const tela of [nova]) {
      const linha = tela.indexOf('<summary>Estou escrevendo por outra pessoa</summary>');
      expect(linha).toBeGreaterThan(tela.indexOf('<Janela modo='));
      expect(tela.slice(linha, linha + 400)).toMatch(/<span>Quem está contando<\/span>\s*<select name="(relatoPor|por)"/);
    }
  });
  it('fechar a linha volta para quem está escrevendo', () => {
    expect(nova).toMatch(/relatoPor\.selectedIndex = 0;\s*relatoPor\.dispatchEvent\(new Event\('change', \{ bubbles: true \}\)\);/);
    // A página do relato não escolhe mais quem conta (MEM-36): ela só serve ao rascunho de antes, de quem já está no endereço
    expect(relato).not.toContain('Estou escrevendo por outra pessoa');
  });
  it('o relato tem o caminho de volta sem salvar, ao lado do botão', () => {
    const acoes = relato.slice(relato.indexOf('<p class="relato-conversa__acoes">'), relato.indexOf('</Janela>'));
    expect(acoes).toContain('Voltar para a memória');
  });
});

describe('a grade dos formulários no computador', () => {
  const computador = css.slice(css.indexOf('@media (min-width: 62rem)'));
  it('P130: todo formulário com etapas começa a pergunta na mesma coluna', () => {
    expect(computador).toMatch(/\.pagina-de-formulario > \.formulario\.com-etapas > \* \{\s*grid-column: 4 \/ -1;/);
    expect(computador).toMatch(/\.pagina-de-formulario > \.formulario\.com-etapas > ol\.etapas \{\s*grid-column: 1 \/ 4;/);
  });
  it('P138 e P139: a abertura usa a largura do miolo, e as ações param na largura dos campos', () => {
    expect(computador).toMatch(/:has\(\.com-etapas\) \.pagina-de-formulario__abre \{\s*grid-column: 1 \/ -1;/);
    expect(computador).toMatch(/\.formulario\.com-etapas > :is\(\.situacao, \.acoes\) \{\s*max-width: min\(var\(--coluna\), var\(--medida\)\);/);
  });
  it('a zona de perigo do fim da página fecha com a coluna da pergunta: o vão do formulário é o da página', () => {
    expect(computador).toMatch(/\.formulario\.com-etapas \{[^}]*grid-template-columns: subgrid;[^}]*column-gap: var\(--calha\);/);
  });
});
