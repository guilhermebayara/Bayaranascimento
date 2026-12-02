// O pacote pequeno da crítica dos formulários (MEM-21, respostas do Gui de 30/11/2026 às perguntas do
// relatório docs/critica/2026-11-30-formularios.md). Só o que não muda rota, permissão nem a forma de gravar.
// Os casos que só se veem no navegador estão em testes/formularios-navegador.test.ts.
import { describe, expect, it } from 'vitest';

// O projeto não tem os tipos do Node: o módulo entra assim para o tsc não acusar o import (como em qa-design.test.ts)
const fs = 'node:fs';
const { readFileSync } = (await import(/* @vite-ignore */ fs)) as { readFileSync: (caminho: string, codificacao: string) => string };
const ler = (arquivo: string) => readFileSync(arquivo, 'utf8');
const nova = ler('src/pages/nova.astro');
const editarPessoa = ler('src/pages/pessoas/[id]/editar.astro');
const capitulo = ler('src/components/FichaDoCapitulo.astro');
const relato = ler('src/pages/memorias/[id]/relato.astro');
const memoria = ler('src/pages/memorias/[id].astro');
const css = ler('src/visual/telas/formulario.css');

describe('2A: a etapa opcional diz na pergunta que pode ficar em branco', () => {
  it('o botão de seguir não troca de nome: "Continuar" sempre, sem a função que olhava se a etapa estava vazia', () => {
    const etapas = ler('src/lib/cliente/etapas.ts');
    expect(etapas).not.toContain("'Pular esta etapa'");
    expect(etapas).not.toContain('const vazia');
    expect(etapas).not.toContain('continuar.textContent');
  });
  it('um jeito só de dizer: a linha curta logo abaixo da pergunta, terminando em “é só continuar”, na nova memória, no capítulo e no guiado', () => {
    const linhas = [...`${nova}\n${capitulo}`.matchAll(/<p class="dica etapa-opcional">([^<]+)<\/p>/g)].map((m) => m[1]);
    expect(linhas).toEqual(['Se não tiver, é só continuar.', 'Se quiser contar depois, é só continuar.', 'Se não fizer parte, é só continuar.']);
    // O capítulo ficou numa tela (MEM-23): sem "Continuar", a linha "Se não souber agora, é só continuar." saiu,
    // e o opcional fica no recolhido com o valor de sempre
    expect(capitulo).not.toContain('é só continuar');
    expect(capitulo).toContain('<details class="recolhido" data-recolhido>');
    expect(nova).toContain('<QuemEstava opcional="Se não lembrar agora, é só continuar."');
    expect(ler('src/components/QuemEstava.astro')).toContain('{opcional && <p class="dica etapa-opcional">{opcional}</p>}');
    // No guiado, cada pergunta tem a sua linha, e o seguir diz "Continuar"
    const doGuiado = [...editarPessoa.matchAll(/opcional: '([^']+)'/g)].map((m) => m[1]);
    expect(doGuiado).toHaveLength(5);
    for (const linha of doGuiado) expect(linha).toMatch(/^Se [^,]+, é só continuar\.$/);
    expect(editarPessoa).toContain('<p class="dica etapa-opcional">{PERGUNTAS[passo].opcional}</p>');
    expect(editarPessoa).not.toMatch(/Pular esta pergunta|Próxima pergunta|Tudo aqui é opcional/);
    expect(capitulo).not.toContain('Tudo aqui é opcional');
  });
});

describe('3A: “Publicar relato” só com o que publicar', () => {
  it('nasce escondido, aparece com a primeira mensagem ou com texto na caixa, dentro da linha de estado, e sem script não aparece', () => {
    // Nasce escondido e só o script o mostra: sem script nada grava (resposta 4A do Gui, MEM-24), e a tela é a
    // de leitura, com o recado. Com script, ele mora na linha de estado (resposta 1 do Gui no conceito)
    expect(relato).toContain('<button type="button" class="botao" data-publicar hidden>');
    expect(relato).toContain('if (publicar) linha.acao(publicar);');
    expect(relato).toContain("const temMensagem = () => Boolean(lista.querySelector('[data-msg]'));");
    expect(relato).toContain('publicar.hidden = !temMensagem() && !caixa.value.trim();');
    expect(relato).toContain('new MutationObserver(mostrarPublicar).observe(lista, { childList: true });');
    expect(relato).toContain("caixa.addEventListener('input', mostrarPublicar);");
    expect(relato).not.toContain('<noscript>');
  });
  it('o perdão continua: o texto que ficou na caixa vai junto ao publicar', () => {
    expect(ler('src/lib/cliente/conversa.ts')).toMatch(/publicar: async \(\) => \{\s*if \(campo\.value\.trim\(\)\) enviarTexto\(\);/);
  });
});

describe('7A: “Relato publicado.” saiu com o envio direto (MEM-36)', () => {
  it('não há mais "Publicar relato" na memória: cada mensagem entra na hora, e a página não lê ?voz=', () => {
    expect(memoria).not.toContain("searchParams.get('voz')");
    expect(memoria).not.toContain('Relato publicado.');
    // Publicar o rascunho de antes, pela página do relato, leva à conversa
    expect(relato).toMatch(/ir\.hash = '#conversa';/);
    const cadastro = ler('src/pages/pessoas/nova.astro');
    expect([...cadastro.matchAll(/<span>(Quem é|Laços)<\/span>/g)].map((m) => m[1])).toEqual(['Quem é', 'Laços']);
  });
});

describe('12A: “Contar mais” na porta de volta ao relato publicado', () => {
  it('a ação do alto e o sinal dos relatos, e o recado que manda mudar o próprio relato', () => {
    // A linha do fim ("Você já contou esse dia.") saiu na MEM-30: o lugar de contar é a caixa do pé dos relatos, e
    // o sinal no alto deles diz "Contar mais" para quem já contou
    // Desde a MEM-36, a ação do alto leva à caixa da conversa: "Contar mais" para quem já mandou mensagem
    expect(memoria).toContain("const textoDaAcao = meu?.situacao === 'publicada' && temConteudo(meu.id) ? 'Contar mais' : 'Contar como foi';");
    expect(memoria).not.toContain('Você já contou esse dia.');
    expect(ler('src/lib/servidor/permissoes.ts')).toContain('mude direto em “Contar mais”.');
    const fontes = import.meta.glob<string>('../src/**/*.{astro,ts}', { query: '?raw', import: 'default', eager: true });
    for (const [arquivo, texto] of Object.entries(fontes)) expect(texto.replace(/\/\/.*$/gm, ''), arquivo).not.toContain('Editar meu relato');
  });
});
