// Os pontos pequenos das críticas de design C1 e C2 (respostas do Gui de 22/11/2026, sessão AA). As regras
// puras têm teste próprio (o "Neste dia" no Natal em testes/painel.test.ts, a ordem do Início em
// testes/qa-respostas-inicio.test.ts); aqui ficam as que moram nas telas.
import { describe, expect, it } from 'vitest';
import { fraseDoRascunho } from '../src/lib/conta';

// O projeto não tem os tipos do Node: o módulo entra assim para o tsc não acusar o import (como em apoio/d1.ts)
const NODE_FS = 'node:fs';
const { readFileSync } = (await import(/* @vite-ignore */ NODE_FS)) as { readFileSync: (caminho: URL, codificacao: string) => string };
/** O arquivo de src/, lido do disco (o CSS que o Vite importa chega vazio) */
const tela = (caminho: string): string => readFileSync(new URL(`../src/${caminho}`, import.meta.url), 'utf8');
/** Os controles do Explorar: o trecho de controlesHtml em src/lib/explorar-html.ts */
const controlesDoExplorar = (): string => {
  const desenho = tela('lib/explorar-html.ts');
  return desenho.slice(desenho.indexOf('export function controlesHtml('));
};

describe('críticas C1 e C2: os pontos pequenos', () => {
  it('a carta: a legenda de cada foto traz o título da memória, além do lugar e do ano', () => {
    expect(tela('components/Carta.astro')).toMatch(/<Polaroid id=\{m\.id\}[^>]*titulo=\{m\.titulo\}[^>]*legenda=\{legendaLugarAno\(m\.lugar, m\.ano\)\}/);
    const polaroid = tela('components/visual/Polaroid.astro');
    // As duas formas da polaroid (com e sem foto) escrevem o título acima de lugar e ano
    expect(polaroid.match(/\{titulo && <span class="polaroid__titulo">\{titulo\}<\/span>\}\s*\{legenda\}/g)).toHaveLength(2);
    expect(tela('visual/pecas.css')).toMatch(/\.polaroid__titulo\s*\{[^}]*text-transform:\s*none/);
  });

  it('Explorar no celular: as saídas ficam à vista numa linha própria, fora da fila das abas que rola', () => {
    const css = tela('visual/telas/explorar.css');
    const celular = css.slice(css.indexOf('@media (max-width: 61.99rem) {\n  .controles__formas {'));
    const bloco = celular.slice(0, celular.indexOf('\n}\n'));
    // O fio fica embaixo das abas, e só as abas rolam; as saídas ocupam a linha delas, uma linha só
    expect(bloco).toMatch(/\.controles__formas \.controle__linha \{[^}]*flex-wrap: wrap[^}]*overflow: visible/);
    expect(bloco).toMatch(/\.controles__formas \.abas \{[^}]*flex: 1 0 100%[^}]*border-bottom[^}]*overflow-x: auto/);
    expect(bloco).toMatch(/\.controles__formas \.controle__saidas \{[^}]*flex: 1 0 100%/);
    // Sem a segunda linha do esboço (escolha do Gui na E2): as saídas continuam só com o nome
    // (os controles moram em controlesHtml, em src/lib/explorar-html.ts, desde a sessão D2)
    expect(controlesDoExplorar()).toMatch(/<a class="acao acao--quieta saida"\$\{at\('href', enderecoDoExplorar\(filtros, f\)\)\}>\$\{texto\(NOMES_DAS_FORMAS\[f\]\)\}<\/a>/);
  });

  it('Explorar: no filtro "Quem estava junto", cada nome traz o parentesco de quem olha', () => {
    const pagina = tela('pages/explorar.astro');
    // Desde a sessão D2, o parentesco vem na lista leve (src/lib/servidor/lista-leve.ts), lido só para quem está
    // em alguma memória que a pessoa vê, e a tela (src/lib/explorar-tela.ts) o leva ao filtro
    const listaLeve = tela('lib/servidor/lista-leve.ts');
    expect(listaLeve).toMatch(/const presentes = new Set\(lista\.flatMap\(\(m\) => m\.integrantes\)\);\s*const parentescos = await parentescosDeQuemOlha\(usuario, integrantes\.filter\(\(i\) => presentes\.has\(i\.id\)\)\);/);
    expect(listaLeve).toMatch(/parentesco: parentescos\.get\(i\.id\)!/);
    expect(tela('lib/explorar-tela.ts')).toMatch(/\.map\(\(i\) => \(\{ id: i\.id, nome: i\.apelido \?\? i\.nome, parentesco: i\.parentesco \}\)\)/);
    // O modo TV não mostra os filtros: ali, nada é lido (a lista leve só é montada na linha do tempo, no mural e na lista)
    expect(pagina).toMatch(/const leve = forma === 'linha' \|\| forma === 'mural' \|\| forma === 'lista' \? await \(async \(\) => \{\s*const todasAsFotos = [^;]+;\s*const pacote = await pacoteDoExplorar\(/);
    expect(controlesDoExplorar()).toMatch(/<small class="escolha__parentesco suave">\$\{texto\(o\.parentesco\)\}<\/small>/);
  });

  it('Memória: "Quem estava" com retratos menores, para os relatos começarem mais perto do alto', () => {
    const css = tela('visual/telas/memoria.css');
    expect(css).toMatch(/\.quem \.retrato \{\s*width: min\(100%, 4\.75rem\);/);
    expect(css).toMatch(/\.quem \{\s*grid-template-columns: repeat\(auto-fill, minmax\(clamp\(6\.5rem, 6\.5vw, 8rem\), 1fr\)\);/);
    expect(css).toMatch(/\.quem \.retrato \{\s*width: min\(100%, 6\.5rem\);/);
  });

  it('Início: a linha do rascunho de relato diz de qual memória ele é e que ninguém viu ainda', () => {
    const nome = (id: string) => ({ 'vo-bela': 'Vó Bela' })[id] ?? id;
    expect(fraseDoRascunho({ memorias: [], relatos: [{ por: 'lucas-magno', titulo: 'Jantar de casamento' }] }, 'lucas-magno', nome)).toBe('Seu relato em “Jantar de casamento” é um rascunho: ninguém viu ainda.');
    expect(fraseDoRascunho({ memorias: [], relatos: [{ por: 'vo-bela', titulo: 'A canja' }] }, 'gui', nome)).toBe('O relato de Vó Bela em “A canja” é um rascunho: ninguém viu ainda.');
    // Uma memória em rascunho, ou mais de um rascunho: a linha conta, como antes
    expect(fraseDoRascunho({ memorias: [{}], relatos: [] }, 'gui', nome)).toBe('Você tem um rascunho.');
    expect(fraseDoRascunho({ memorias: [{}], relatos: [{ por: 'gui', titulo: 'X' }] }, 'gui', nome)).toBe('Você tem 2 rascunhos.');
  });

  it('Relato: publicar leva à memória, no relato de quem publicou (um caminho só, em JSON, MEM-24)', () => {
    const rota = readFileSync(new URL('../src/pages/api/relatos.ts', import.meta.url), 'utf8');
    expect(rota).toContain("const noRelato = (memoriaId: string, relatoId: number | undefined) => `/memorias/${memoriaId}${relatoId ? `#relato-${relatoId}` : ''}`;");
    // A resposta da gravação e a do pedido repetido levam o endereço do relato na memória
    expect(rota).toContain('return json({ url: noRelato(memoriaId, salvo?.id), situacao,');
    expect(rota).toContain('return json({ url: noRelato(memoriaId, agora?.id), situacao: agora?.situacao ?? situacao,');
    // O formulário comum, sem script, deixou de existir (resposta 4A do Gui, 30/11/2026)
    expect(rota).toContain("if (!(request.headers.get('Content-Type') ?? '').includes('application/json')) return erro(400, 'Envio inválido.');");
    expect(rota).not.toContain("texto('publicar')");
    const pagina = tela('pages/memorias/[id]/relato.astro');
    expect(pagina).toContain('<button type="button" class="botao" data-publicar hidden>');
    // Publicar o rascunho de antes leva à conversa da memória, onde as mensagens entram (MEM-36)
    expect(pagina).toMatch(/ir\.hash = '#conversa';\s*location\.assign\(ir\);/);
    expect(pagina).not.toContain('data-confirmacao');
  });

  it('o botão de contar diz "Contar como foi" em todo lugar: "Escrever meu relato" não aparece mais no site', () => {
    const fontes = import.meta.glob<string>('../src/**/*.{astro,ts}', { query: '?raw', import: 'default', eager: true });
    for (const [arquivo, texto] of Object.entries(fontes)) expect(texto, arquivo).not.toContain('Escrever meu relato');
    // O cartão leva ao lugar de contar da própria memória (MEM-30)
    expect(tela('components/painel/Contar.astro')).toMatch(/<a class="botao" href=\{`\/memorias\/\$\{memoria\.id\}#contar`\}>\s*Contar como foi/);
    // Depois de publicado, "Contar mais" (resposta 12A do Gui, 30/11/2026; antes, "Editar meu relato")
    expect(tela('pages/memorias/[id].astro')).toContain("temConteudo(meu.id) ? 'Contar mais' : 'Contar como foi';");
  });
});
