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

describe('7A: “Relato publicado.” junto da voz de quem publicou', () => {
  it('a janela manda a voz em ?voz=, e a página põe o recado no slot da voz, acima do nome à mão', () => {
    expect(relato).toMatch(/const voz = \/\^#relato-\(\\d\+\)\$\/\.exec\(ir\.hash\)\?\.\[1\];\s*if \(voz\) ir\.searchParams\.set\('voz', voz\);/);
    // A página passa a voz e o recado às vozes (MEM-30, src/components/memoria/Vozes.astro), que os põem no slot
    expect(memoria).toContain('vozDoRecado={vozDoRecado}');
    expect(memoria).toContain('recado={ok}');
    expect(ler('src/components/memoria/Vozes.astro')).toContain("{relato.id === p.vozDoRecado && <Recado slot=\"recado\">{p.recado}</Recado>}");
    const voz = ler('src/components/conversa/Voz.astro');
    expect(voz.indexOf('<slot name="recado" />')).toBeLessThan(voz.indexOf('<h3 class="voz__quem">'));
  });
  it('só uma voz que quem olha registrou e publicou; sem ela na conversa, o recado fica no alto, como antes', () => {
    expect(memoria).toContain("const meusPublicados = relatos.filter((r) => r.situacao === 'publicada' && r.registradoPor === usuario.pessoa);");
    expect(memoria).toContain("ok === 'Relato publicado.' && !erro && relatos.length > 0\n");
    // A voz de quem olha aparece sempre (MEM-33): o relato que coube na abertura não tira mais o recado da voz
    expect(memoria).not.toContain('relatos.length > 0 && !relatoSoNaAbertura');
    expect(memoria).toContain('const recadoNoAlto = vozDoRecado === undefined ? ok : null;');
    expect(memoria).toContain('{(recadoNoAlto || erro) && <Recado erro={Boolean(erro)}>{erro ?? recadoNoAlto}</Recado>}');
  });
});

describe('9A: a seta só em “Continuar”', () => {
  it('nas telas de formulário o botão cheio perde a seta, e só o seguir das etapas e do guiado a leva', () => {
    expect(css).toMatch(/\.pagina-de-formulario \.botao::after \{\s*content: none;\s*\}/);
    expect(css).toMatch(/\.pagina-de-formulario \.botao\[data-etapa-continuar\]::after,\s*\.pagina-de-formulario \.botao\[data-seguir\]:not\(\.botao--leve\)::after \{\s*content: '→';\s*\}/);
    // A regra geral de fora (base.css) continua: os links de ir a outra página, fora dos formulários, ficam com a seta
    expect(ler('src/visual/base.css')).toMatch(/\.botao::after \{\s*content: '→';/);
  });
  it('todo “Continuar” dos formulários é um desses dois', () => {
    for (const arquivo of ['src/pages/nova.astro', 'src/components/FichaDoCapitulo.astro', 'src/pages/pessoas/[id]/editar.astro']) {
      for (const m of ler(arquivo).matchAll(/<(button|a)\b([^>]*)>Continuar<\/\1>/g)) expect(m[2], arquivo).toMatch(/data-etapa-continuar|data-seguir/);
    }
  });
});

describe('10A: o botão com o mesmo verbo do recado', () => {
  it('corrigir a memória: “Salvar” e “Salvo”', () => {
    expect(nova).toContain('<button type="submit" class="botao" data-salvar="publicada">Salvar</button>');
    expect(nova).not.toContain('>Salvar alterações<');
    expect(nova).toContain("<h2>{publicada ? 'Salvo' : 'Memória publicada'}</h2>");
    // O recado "Salvo. A versão anterior está no histórico." era do formulário sem script, que saiu (4A,
    // MEM-24): com script, quem diz "Salvo" é a confirmação da página, com o lembrete do histórico
    expect(nova).toContain("<p>{publicada ? 'A versão anterior ficou guardada no histórico da memória.' : 'Ela já está na linha do tempo.'}</p>");
    const rota = ler('src/pages/api/memorias.ts');
    expect(rota).not.toContain("'Memória atualizada");
  });
  it('pessoa: “Cadastrar pessoa” e “Pessoa cadastrada”; “Salvar página” e “Página salva”', () => {
    expect(ler('src/components/FichaDoIntegrante.astro')).toContain("{i ? 'Salvar página' : 'Cadastrar pessoa'}");
    const rota = ler('src/pages/api/integrantes.ts');
    expect(rota).toContain("{ ok: 'Pessoa cadastrada. Agora, os laços.' }");
    expect(rota).toContain("{ ok: 'Página salva.' }");
  });
  it('laço: “Adicionar” diz “Laço adicionado”, e “Salvar” continua dizendo “salvo”', () => {
    const rota = ler('src/pages/api/lacos.ts');
    expect(rota).toContain("const adicionando = acao === 'adicionar';");
    expect(rota).toContain("const lacoGravado = adicionando ? 'Laço adicionado' : 'Laço salvo';");
    expect(rota).toContain("{ ok: `${adicionando ? 'Laço adicionado' : 'Casal salvo'}.${aviso}` }");
  });
  it('capítulo: a edição tem um "Salvar" só, com o recado "Salvo.", e o novo diz "Criar capítulo" (MEM-23)', () => {
    const rota = ler('src/pages/api/capitulos.ts');
    // Os dois salvar da edição viraram um, no pedido único: o recado é um só
    expect(rota).not.toContain('Memórias do capítulo salvas.');
    expect(rota).not.toContain('Capítulo salvo.');
    expect(rota).toContain("ok: atual ? 'Salvo.' :");
    expect(rota).toContain("return voltar(request, `/capitulos/${atual.id}`, { ok: 'Salvo.' });");
    const editar = ler('src/pages/capitulos/[id]/editar.astro');
    expect(editar.match(/<button[^>]*type="submit"[^>]*>([^<]+)<\/button>/g)).toEqual(['<button class="botao" type="submit">Salvar</button>']);
    expect(ler('src/pages/capitulos/novo.astro')).toContain('<button type="submit" class="botao">Criar capítulo</button>');
    expect(capitulo).not.toMatch(/Salvar capítulo|Salvar memórias do capítulo/);
  });
});

describe('o “Continuar” do guiado de laços guarda a escolha ainda não adicionada (1A e 2A)', () => {
  it('com script, faz o pedido de “Adicionar” e segue; recusado, volta na mesma pergunta; sem escolha, só segue', () => {
    const script = editarPessoa.slice(editarPessoa.indexOf("for (const form of document.querySelectorAll<HTMLFormElement>('form.guia__form'))"));
    expect(script).toContain("const pendente = () => Boolean(valor('pessoa') || valor('nomeNovo') || valor('nomeDoLaco'));");
    expect(script).toMatch(/if \(!pendente\(\)\) return;\s*evento\.preventDefault\(\);\s*if \(!form\.reportValidity\(\)\) return;\s*seguindo = true;\s*form\.requestSubmit\(adicionar\);/);
    expect(script).toContain("if (!resposta.ok || chegada.searchParams.has('erro') || chegada.pathname !== location.pathname) {");
    // A rota de laços não mudou: o pedido é o mesmo formulário de "Adicionar"
    expect(script).toContain("await fetch(form.action, { method: 'POST', body: new FormData(form) });");
  });
});

describe('11A: a trilha da pessoa nova tem sempre duas marcas', () => {
  it('“Quem é” e “Laços”, do cadastro ao fim do guiado, com a pergunta contada dentro de “Laços”', () => {
    const trilha = editarPessoa.slice(editarPessoa.indexOf('<ol class="etapas etapas--fluxo"'), editarPessoa.indexOf('</ol>', editarPessoa.indexOf('<ol class="etapas etapas--fluxo"')));
    expect([...trilha.matchAll(/<b>(\d)<\/b>/g)].map((m) => m[1])).toEqual(['1', '2']);
    expect(trilha).toContain('<span>Quem é</span>');
    expect(trilha).toContain('Laços{contaDaPergunta && <span class="etapas__pergunta">, {contaDaPergunta}</span>}');
    expect(editarPessoa).toContain('`pergunta ${numeroDaPergunta} de ${PASSOS.length}`');
    expect(editarPessoa).not.toMatch(/TRILHA|NOMES_DOS_PASSOS/);
    const cadastro = ler('src/pages/pessoas/nova.astro');
    expect([...cadastro.matchAll(/<span>(Quem é|Laços)<\/span>/g)].map((m) => m[1])).toEqual(['Quem é', 'Laços']);
  });
});

describe('12A: “Contar mais” na porta de volta ao relato publicado', () => {
  it('a ação do alto e o sinal dos relatos, e o recado que manda mudar o próprio relato', () => {
    // A linha do fim ("Você já contou esse dia.") saiu na MEM-30: o lugar de contar é a caixa do pé dos relatos, e
    // o sinal no alto deles diz "Contar mais" para quem já contou
    expect(memoria).toContain("const textoDaAcao = lugar.estado === 'rascunho' ? 'Continuar meu relato' : lugar.estado === 'publicado' ? 'Contar mais' : 'Contar como foi';");
    expect(ler('src/components/memoria/Vozes.astro')).toContain("{estado === 'publicado' ? 'Contar mais' : estado === 'rascunho' ? 'Continuar meu relato' : 'Contar como foi'}");
    expect(memoria).not.toContain('Você já contou esse dia.');
    expect(ler('src/lib/servidor/permissoes.ts')).toContain('mude direto em “Contar mais”.');
    const fontes = import.meta.glob<string>('../src/**/*.{astro,ts}', { query: '?raw', import: 'default', eager: true });
    for (const [arquivo, texto] of Object.entries(fontes)) expect(texto.replace(/\/\/.*$/gm, ''), arquivo).not.toContain('Editar meu relato');
  });
});
