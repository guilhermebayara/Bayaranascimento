// Regras que nasceram das respostas do Gui ao QA de design de 17/11/2026, no esqueleto do site:
// topo, menu e rodapé (P2 a P12 de docs/historico/qa/2026-11-17-perguntas.md).
import { describe, expect, it } from 'vitest';

// A leitura de arquivos segue o jeito de testes/visual.test.ts, que não pede os tipos do Node
const fs = 'node:fs';
const { readFileSync } = (await import(/* @vite-ignore */ fs)) as { readFileSync: (caminho: URL, codificacao: string) => string };
const ler = (caminho: string) => readFileSync(new URL(`../${caminho.replace(/\[/g, '%5B').replace(/\]/g, '%5D')}`, import.meta.url), 'utf8');
/** O corpo da primeira regra do CSS com exatamente este seletor. */
const regra = (css: string, seletor: string) => {
  const inicio = css.indexOf(`\n${seletor} {`);
  expect(inicio, seletor).toBeGreaterThan(-1);
  return css.slice(inicio, css.indexOf('}', inicio));
};

const esqueleto = ler('src/layouts/Visual.astro');
const css = ler('src/visual/estrutura.css');
const topo = esqueleto.slice(esqueleto.indexOf('<header class="topo">'), esqueleto.indexOf('</header>'));
const rodape = esqueleto.slice(esqueleto.indexOf('<footer'), esqueleto.indexOf('</footer>'));

describe('"Contar" à vista na barra do celular (P2, refeito na MEM-50)', () => {
  const barra = ler('src/components/navegacao/BarraDeNavegacao.astro');
  it('está na barra, em destaque escuro, e o topo do celular não traz mais "Nova memória"', () => {
    expect(barra).toMatch(/<ItemDaBarra href="\/nova" simbolo="contar" palavra="Contar"[^>]*destaque \/>/);
    expect(topo).not.toContain('topo__nova');
    expect(topo).not.toContain('<details class="menu">');
  });
  it('no computador, o topo traz "Contar uma memória", e a barra some', () => {
    expect(topo).toMatch(/<a class="topo__contar botao" href="\/nova"/);
    const computador = css.slice(css.indexOf('@media (min-width: 62rem)'));
    expect(computador).toMatch(/\.barra--navegacao\.barra--flutuante \{\s*display: none;/);
  });
});

describe('o rodapé traz "Para você continuar" (P3, refeito na MEM-50)', () => {
  it('sem a lista de seções nem o "Voltar ao alto": a barra resolve', () => {
    expect(rodape).not.toContain('rodape__links');
    expect(rodape).not.toMatch(/href="#alto"|rodape__alto/);
    expect(css).not.toContain('.rodape__alto');
  });
  it('com "Sua página" e "Contar uma memória", que funcionam sem script', () => {
    expect(rodape).toMatch(/Para você continuar/);
    expect(rodape).toMatch(/<a class="acao" href=\{`\/pessoas\/\$\{usuario\.pessoa\}`\}>\s*Sua página/);
    expect(rodape).toMatch(/<a class="botao" href="\/nova">\s*Contar uma memória/);
  });
});

describe('"Sair" só onde há login (P4)', () => {
  const acesso = ler('src/lib/servidor/acesso.ts');
  it('o login existe na produção e na homologação, e a saída é a do Cloudflare Access', () => {
    expect(acesso).toMatch(/export function temLogin\(\): boolean \{\s*return ambiente\(\) === 'producao' \|\| ambiente\(\) === 'homologa';/);
    expect(acesso).toMatch(/https:\/\/\$\{env\.ACCESS_TEAM_DOMAIN\}\/cdn-cgi\/access\/logout/);
  });
  it('"Sair" mora no cartão Você e em Sua conta, quando há login (MEM-50)', () => {
    expect(esqueleto).toMatch(/const saida = temLogin\(\) \? enderecoDeSaida\(\) : undefined;/);
    const voce = esqueleto.slice(esqueleto.indexOf('<CartaoDaNavegacao id="voce"'), esqueleto.indexOf('</CartaoDaNavegacao>', esqueleto.indexOf('<CartaoDaNavegacao id="voce"')));
    expect(voce).toMatch(/\{saida && \(\s*<li>\s*<ItemDoCartao href=\{saida\} simbolo="sair" nome="Sair"/);
    // Uma vez só no esqueleto, e nenhuma no rodapé
    expect(esqueleto.match(/href=\{saida\}/g)).toHaveLength(1);
    expect(esqueleto.slice(esqueleto.indexOf('<footer'))).not.toMatch(/saida|>\s*Sair\s*</);
    // Sem script, o retrato leva a Sua conta, que traz o "Sair" também
    const conta = ler('src/pages/conta.astro');
    expect(conta).toMatch(/const saida = temLogin\(\) \? enderecoDeSaida\(\) : undefined;/);
    expect(conta.match(/href=\{saida\}/g)).toHaveLength(1);
  });
});

describe('a carta mora também em "Sua conta" (P5)', () => {
  it('para todos, com o carimbo do Natal, quando a carta existe', () => {
    const conta = ler('src/pages/conta.astro');
    const trecho = conta.slice(conta.indexOf('carta && ('), conta.indexOf('</Visual>'));
    expect(trecho).toMatch(/<Carimbo itens=\{\[`Natal de \$\{carta\.escritaEm\.slice\(0, 4\)\}`\]\} \/>/);
    expect(trecho).toMatch(/href="\/carta"/);
    expect(trecho).not.toContain('admin');
  });
});

describe('a assinatura do rodapé pela metade nos formulários e nas telas utilitárias (P7)', () => {
  it('o esqueleto decide num lugar só, e o padrão é a assinatura inteira', () => {
    expect(esqueleto).toMatch(/const rodape = Astro\.props\.rodape \?\? \(secao === 'conta' \|\| secao === 'administracao' \? 'metade' : 'inteiro'\);/);
    expect(esqueleto).toMatch(/<footer class="rodape" data-assinatura=\{rodape === 'metade' \? 'metade' : undefined\}>/);
    expect(regra(css, ".rodape[data-assinatura='metade'] .assinatura")).toMatch(/width: 50%/);
  });
  it('os formulários e a página não encontrada pedem a metade, e a conta já nasce com ela', () => {
    expect(ler('src/pages/conta.astro')).toMatch(/<Visual [^>]*secao="conta"/);
    for (const tela of ['src/components/formularios/Pagina.astro', 'src/pages/404.astro']) expect(ler(tela), tela).toMatch(/<Visual [^>]*rodape="metade"/);
  });
  it('as telas de leitura ficam com a inteira', () => {
    for (const tela of ['src/pages/index.astro', 'src/pages/memorias/[id].astro', 'src/pages/pessoas/[id]/index.astro', 'src/pages/capitulos/[id]/index.astro']) {
      expect(ler(tela), tela).not.toMatch(/rodape="metade"/);
    }
  });
});

describe('quem avisar quando o acesso ou o espaço falha (P8)', () => {
  it('os dois recados citam os três administradores', () => {
    expect(ler('src/middleware.ts')).toContain('Avise o Gui, a Giovanna ou o Magno para liberarem seu acesso.');
    expect(ler('src/pages/api/audios.ts')).toContain('Avise o Gui, a Giovanna ou o Magno.');
  });
});

describe('os cartões da navegação fecham com Esc e com o toque fora (P9, refeito na MEM-50)', () => {
  const cartoes = ler('src/lib/cliente/cartoes.ts');
  it('são <dialog> abertos com showModal, que o Esc fecha sozinho, e o toque no fundo fecha também', () => {
    expect(ler('src/components/visual/CartaoDaNavegacao.astro')).toMatch(/<dialog/);
    expect(cartoes).toMatch(/alvo\.showModal\(\)/);
    expect(cartoes).toMatch(/if \(evento\.target === c\) c\.close\(\);/);
    expect(esqueleto).toMatch(/ligarCartoes\(\);/);
  });
  it('sem script, quem abre cada cartão é um link para a página com o mesmo conteúdo', () => {
    expect(topo).toMatch(/<a class="topo__item" href="\/familia"[^>]*data-abrir-cartao="familia"/);
    expect(topo).toMatch(/<a class="topo__voce" href="\/conta"[^>]*data-abrir-cartao="voce"/);
    expect(topo).toMatch(/class="topo__sino"\s+href="\/avisos"/);
  });
});

describe('o item aceso em "Contar" e no relato (P10)', () => {
  it('"Contar" acende em /nova, no topo do computador e na barra do celular', () => {
    expect(topo).toMatch(/<a class="topo__contar botao" href="\/nova" aria-current=\{secao === 'nova' \? 'page' : undefined\}>/);
    expect(ler('src/components/navegacao/BarraDeNavegacao.astro')).toMatch(/palavra="Contar" atual=\{!noCartao && secao === 'nova' \? 'page' : undefined\}/);
    expect(ler('src/pages/nova.astro')).toMatch(/<Pagina [^>]*secao="nova"/);
  });
  it('o relato acende "Memórias", como a memória, e a carta segue em "Início"', () => {
    expect(ler('src/pages/memorias/[id]/relato.astro')).toMatch(/<Pagina [^>]*secao="explorar"/);
    expect(ler('src/pages/carta.astro')).toMatch(/<Visual [^>]*secao="painel"/);
  });
});

describe('/temas leva aos capítulos (P11)', () => {
  it('no ponto onde os temas começam', () => {
    expect(ler('src/pages/temas/index.ts')).toMatch(/redirect\('\/capitulos#temas', 302\)/);
    expect(ler('src/pages/capitulos/index.astro')).toMatch(/id="temas"/);
  });
});

describe('"Sua conta" pelo retrato (P12, refeito na MEM-50)', () => {
  it('o retrato leva a Sua conta, e o cartão Você traz "Seus rascunhos e dados"', () => {
    expect(topo).toMatch(/<a class="topo__voce" href="\/conta"/);
    expect(esqueleto).toMatch(/<ItemDoCartao href="\/conta" simbolo="rascunho" nome="Seus rascunhos e dados"/);
  });
});

// Decisão do Gui (17/11/2026), "Revisão de estrutura das telas": o rodapé some só nas telas de mapa
describe('o rodapé some nas telas de mapa', () => {
  it('o esqueleto só deixa de desenhar o rodapé quando a tela pede, e o padrão é desenhar', () => {
    expect(esqueleto).toMatch(/mapa\?: boolean;/);
    expect(esqueleto).toMatch(/palco = false, mapa = false, formulario = false, rascunho \} = Astro\.props;\nconst barra = Astro\.props\.barra \?\? !formulario;/);
    expect(esqueleto).toMatch(/!palco && !mapa && \(\s*<footer class="rodape"/);
    expect(esqueleto).toMatch(/data-tela-de-mapa=\{mapa \? '' : undefined\}/);
  });
  it('o mapa ocupa a janela inteira abaixo do menu, sem prender nada à rolagem', () => {
    expect(css).toMatch(/\[data-tela-de-mapa\] body \{\s*display: flex;\s*flex-direction: column;\s*min-height: 100svh;/);
    expect(css).toMatch(/\[data-tela-de-mapa\] main \{\s*flex: 1;\s*display: grid;\s*min-height: 24rem;/);
    expect(css).not.toMatch(/position\s*:\s*(fixed|sticky)[^}]*\}\s*\[data-tela-de-mapa\]/);
  });
  it('só as telas de mapa pedem: a árvore pede, e as outras telas ficam com o rodapé', () => {
    expect(ler('src/pages/arvore.astro')).toMatch(/<Visual titulo="Árvore" secao="arvore" mapa>/);
    for (const tela of ['src/pages/index.astro', 'src/pages/explorar.astro', 'src/pages/pessoas/index.astro', 'src/pages/conta.astro', 'src/pages/capitulos/index.astro']) {
      expect(ler(tela), tela).not.toMatch(/<Visual[^>]*\smapa[\s>]/);
    }
  });
});
