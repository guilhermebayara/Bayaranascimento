// A regra 16 da guarda da produção (scripts/formularios-gravar.mjs) e as peças da construção MEM-24 (o padrão
// dos formulários que grava a cada passo, escolha do Gui no conceito MEM-22, 30/11/2026): nada do que era só da
// exploração chega ao site, a ficha e a janela gravam por um caminho só, e a linha de estado diz as frases que o
// Gui escolheu. Cada recusa da guarda é conferida com o arquivo de verdade mudado de propósito.
import { describe, expect, it } from 'vitest';
import { problemasDosFormularios } from '../scripts/formularios-gravar.mjs';
import { LINHA } from '../src/lib/linha-de-estado';

const fs = 'node:fs';
const cp = 'node:child_process';
const { readFileSync, existsSync } = (await import(/* @vite-ignore */ fs)) as { readFileSync: (caminho: string, codificacao: string) => string; existsSync: (caminho: string) => boolean };
const { execFileSync } = (await import(/* @vite-ignore */ cp)) as { execFileSync: (cmd: string, args: string[], opcoes: { encoding: string }) => string };
const versionados = execFileSync('git', ['ls-files'], { encoding: 'utf8' }).split('\n').filter((a) => a && existsSync(a));
const ler = (caminho: string) => readFileSync(caminho, 'utf8');
const problemas = (troca: Record<string, (texto: string) => string> = {}, mais: string[] = []) =>
  problemasDosFormularios((caminho: string) => (troca[caminho] ? troca[caminho]!(existsSync(caminho) ? ler(caminho) : '') : ler(caminho)), [...versionados, ...mais]) as string[];

describe('a guarda dos formulários (regra 16)', () => {
  it('o site de hoje passa', () => {
    expect(problemas()).toEqual([]);
  });

  it('o módulo do conceito, a troca de proposta e o simulador são recusados', () => {
    expect(problemas({ 'src/lib/cliente/formularios-conceito.ts': () => '' }, ['src/lib/cliente/formularios-conceito.ts']).join()).toContain('só existe na branch tst-formularios-conceito');
    expect(problemas({ 'src/layouts/Visual.astro': (t) => `${t}\n<div data-faixa-do-conceito></div>` }).join()).toContain('a faixa do conceito');
    expect(problemas({ 'src/pages/nova.astro': (t) => `${t}\n<div data-proposta="b"></div>` }).join()).toContain('"data-proposta"');
    expect(problemas({ 'src/pages/nova.astro': (t) => t.replace('<SemScript />', '<SemScript /><a href="?proposta=a">A</a>') }).join()).toContain('a troca de proposta');
    expect(problemas({ 'src/lib/cliente/conversa.ts': (t) => `${t}\nawait passarPelaSimulacao();` }).join()).toContain('o simulador da linha de estado');
    expect(problemas({ 'src/lib/cliente/conversa.ts': (t) => `${t}\naddEventListener('conceito:simular', () => {});` }).join()).toContain('o simulador da linha de estado');
    expect(problemas({ 'src/visual/estado.css': (t) => `${t}\n:root[data-sem-script] .sem-script { display: flex; }` }).join()).toContain('a tela sem script simulada');
    // O campo da data que existe sem script (data-data-sem-script) não é a tela simulada
    expect(ler('src/pages/nova.astro')).toContain('data-data-sem-script');
  });

  it('a linha do cartão do laço é a peça da página: a criada pelo script, do conceito, não entra (MEM-23)', () => {
    expect(problemas({ 'src/lib/cliente/estado.ts': (t) => `${t}\nexport function criarLinhaFixa() {}` }).join()).toContain('a linha criada pelo script no cartão do laço');
    // A linha do capítulo e a do laço chegaram com a MEM-23: os textos estão em linha-de-estado.ts
    const linha = ler('src/lib/linha-de-estado.ts');
    expect(linha).toContain("capituloMudou: 'Você mudou este capítulo · falta salvar',");
    expect(linha).toContain("lacoMudou: 'Você mudou este laço · falta salvar',");
    expect(problemas({}).join()).not.toMatch(/capituloMudou|lacoMudou/);
  });

  it('o formulário comum nas rotas, a página reescrita e o formulário que manda para elas são recusados', () => {
    for (const rota of ['src/pages/api/memorias.ts', 'src/pages/api/relatos.ts']) {
      expect(problemas({ [rota]: (t) => `${t}\nconst dados = await request.formData();` }).join()).toContain(`${rota}: a rota grava só pelo pedido em JSON`);
      expect(problemas({ [rota]: (t) => t.replace('async ({ request, locals })', 'async ({ request, locals, rewrite })') }).join()).toContain(`${rota}: a rota não reescreve a página`);
      expect(problemas({ [rota]: (t) => t.replace("return erro(400, 'Envio inválido.');\n  let bruto", "return new Response(null, { status: 303 });\n  let bruto") }).join()).toContain(`${rota}: o pedido que não é JSON é recusado`);
      expect(problemas({ [rota]: (t) => t.replaceAll('chaveDoEnvioUnico(', 'outraChave(') }).join()).toContain(`${rota}: a chave do envio repetido`);
    }
    expect(problemas({ 'src/pages/nova.astro': (t) => t.replace('<form class="formulario em-frase"', '<form class="formulario em-frase" method="post" action="/api/memorias"') }).join()).toContain('src/pages/nova.astro: a tela não manda formulário comum para /api/memorias');
    expect(problemas({ 'src/pages/memorias/[id]/editar.astro': (t) => t.replace('<form class="formulario editar__formulario"', '<form class="formulario editar__formulario" method="post" action="/api/memorias"') }).join()).toContain('src/pages/memorias/[id]/editar.astro: a tela não manda formulário comum para /api/memorias');
    expect(problemas({ 'src/components/conversa/Janela.astro': (t) => t.replace('<div\n  class="janela"', '<form action="/api/relatos"\n  class="janela"') }).join()).toContain('para /api/relatos');
    expect(problemas({ 'src/lib/formulario-devolvido.ts': () => '' }, ['src/lib/formulario-devolvido.ts']).join()).toContain('a página devolvida pelo servidor saiu');
  });
});

describe('as peças da construção (MEM-24)', () => {
  it('as frases da linha são as que o Gui escolheu no conceito (respostas 6 e 7, e o ponto 2)', () => {
    expect(LINHA.semNada).toBe('Ainda não guardada · “Continuar” guarda como rascunho, e só você vê');
    expect(LINHA.primeiraVez).toBe('Guardada como rascunho. Só você vê, e dá para continuar de qualquer aparelho.');
    expect(LINHA.rascunho).toBe('Rascunho · só você vê · guardado agora');
    expect(LINHA.naMemoria).toBe('Na memória · cada mensagem entra na hora');
    expect(LINHA.semScript).toBe('O site ainda não terminou de carregar. Toque para tentar de novo.');
    // "Salvo na memória." deu lugar ao estado
    for (const arquivo of versionados.filter((a) => a.startsWith('src/'))) expect(ler(arquivo), arquivo).not.toContain('Salvo na memória.');
  });

  it('"Salvar rascunho" saiu da nova memória, e "Editar memória" tem "Salvar" sem "Continuar" (1A, 6A e MEM-43)', () => {
    const nova = ler('src/pages/nova.astro');
    expect(nova).not.toContain('Salvar rascunho');
    expect(nova).not.toContain('data-salvar="rascunho"');
    // A memória publicada não se edita mais pelo passo a passo: ela vai para "Editar memória" (MEM-43, Gui, 2/12)
    expect(nova).toContain("if (memoria?.situacao === 'publicada') return Astro.redirect(`/memorias/${memoria.id}/editar`);");
    const editar = ler('src/pages/memorias/[id]/editar.astro');
    expect(editar).toMatch(/<a class="botao botao--leve acoes__saida" href=\{`\/memorias\/\$\{m\.id\}`\}>Voltar<\/a>\s*<button type="submit" class="botao" data-salvar>Salvar<\/button>/);
    expect(editar).not.toContain('data-etapa-continuar');
    expect(nova).toContain('<LinhaDeEstado slot="estado" lugar="acoes" escondida />');
    // Cada passo adiante guarda, e a página não recarrega
    expect(nova).toContain('if (montou && indice > etapaAtual) guardarPasso();');
    expect(nova).not.toContain('location.replace(');
    expect(nova).not.toContain('sessionStorage');
  });

  it('a janela do relato: a linha logo abaixo da caixa, "Publicar relato" dentro dela e "Ver na memória" depois (respostas 1 e 7)', () => {
    const janela = ler('src/components/conversa/Janela.astro');
    expect(janela).toMatch(/aoVivo && <LinhaDeEstado lugar="acoes"/);
    expect(janela.indexOf('data-escrever')).toBeLessThan(janela.indexOf('<LinhaDeEstado'));
    const relato = ler('src/pages/memorias/[id]/relato.astro');
    expect(relato).toContain('if (publicar) linha.acao(publicar);\n    else verNaMemoria();');
    expect(relato).toContain("textContent: 'Ver na memória'");
  });

  it('sem script, a página traz o recado de saída e o que grava escondido, e o script troca (4A)', () => {
    expect(ler('src/components/formularios/SemScript.astro')).toContain('data-recado-sem-script');
    expect(ler('src/pages/nova.astro')).toMatch(/<SemScript \/>\s*<form class="formulario em-frase"[^>]* hidden data-espera-o-script>/);
    expect(ler('src/components/conversa/Janela.astro')).toContain('<div class="janela__escrever" data-escrever data-modo="voz" data-espera-o-script hidden>');
    expect(ler('src/lib/cliente/sem-script.ts')).toContain("for (const recado of raiz.querySelectorAll('[data-recado-sem-script]')) recado.remove();");
    expect(ler('src/pages/nova.astro')).toContain('scriptCarregou(document);');
    expect(ler('src/pages/memorias/[id]/relato.astro')).toContain('scriptCarregou(janela);');
  });

  it('a etapa guardada para depois reusa o código da intenção, e a criação usa um código só enquanto não há id', () => {
    const nova = ler('src/pages/nova.astro');
    expect(nova).toContain("return { pedido, envio: idDaMemoria ? crypto.randomUUID() : envioDaCriacao, novas, fotos: fotos.map((f) => f.id), etapa: passo };");
    // A etapa sem resposta vai de novo, igual, antes da etapa nova; a nova sai com o id e a versão de agora
    // A fila é a de src/lib/cliente/fila-de-gravacao.ts, testada em testes/fila-de-gravacao.test.ts
    expect(nova).toContain('const fila: FilaDeGravacao<Intencao, Resultado> = new FilaDeGravacao<Intencao, Resultado>({');
    // A escolha de "Quem pode ver" no rascunho vai num pedido próprio, nunca junto de uma etapa (Gui, 1º/12)
    expect(nova).toContain("const pedido: Pedido = { escolha: 'publico',");
    // Em "Editar memória", o público vai só quando a pessoa mexeu nele nesta página (revisão MEM-26, item 3; MEM-43)
    expect(ler('src/pages/memorias/[id]/editar.astro')).toContain("...(mexeuNoPublico ? { nucleos: dados.getAll('nucleos').map(String), visibilidade: dados.get('visibilidade') ?? 'todos' } : {}),");
    expect(nova).toContain('intencao.pedido = { ...intencao.pedido, id: idDaMemoria, versao: versaoConhecida };');
    expect(nova).toContain("addEventListener('online', () => {\n      if (esperandoARede) void rodar();");
    const conversa = ler('src/lib/cliente/conversa.ts');
    expect(conversa).toContain('if (pendente?.corpo !== corpo) pendente = { corpo, envio: crypto.randomUUID() };');
  });
});
