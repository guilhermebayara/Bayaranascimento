// A guarda dos recados de estado (MEM-62, a aplicação da E4, Gui 24/11): uma região viva por página, que já
// existe no esqueleto antes de qualquer mudança, nas telas do brief (docs/historico/briefs/feedback-de-estado.md);
// o aviso de rede num lugar só, abaixo do topo; e o que as telas do brief dizem passa pela voz do módulo
// (estado.ts, dizer). As regiões vivas de telas fora do brief ficam como estão.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const ler = (caminho: string) => readFileSync(new URL(`../${caminho}`, import.meta.url), 'utf8');
const semComentarios = (codigo: string) => codigo.replace(/\{\/\*[\s\S]*?\*\/\}/g, '').replace(/<!--[\s\S]*?-->/g, '');
/**
 * Quantas regiões vivas de recado o código põe fora dos cartões e folhas modais (a página embaixo deles fica
 * inerte, e cada um pode ter a sua): aria-live ou role="status", no HTML ou por script. O role="alert" do erro de
 * um campo, que aparece junto dele, não é recado de estado e fica de fora.
 */
const regioesVivas = (codigo: string) => (semComentarios(codigo).replace(/<dialog[\s\S]*?<\/dialog>/g, '').match(/aria-live=|role="status"|setAttribute\('aria-live'/g) ?? []).length;

/** As telas do brief, já com a peça: cada parte da aplicação acrescenta as suas */
const TELAS_DO_BRIEF = [
  // Parte 1: a busca (folha e página) e os formulários no lugar (o pedido no Início, "Como você chama")
  'src/pages/busca.astro',
  'src/lib/cliente/busca.ts',
  'src/lib/cliente/no-lugar.ts',
  'src/components/Avisos.astro',
  'src/pages/pessoas/[id]/index.astro',
  // Parte 2: a fila das fotos (a nova memória, "Acrescentar fotos") e o relato (a janela e a conversa da memória)
  'src/pages/nova.astro',
  'src/pages/memorias/[id]/fotos.astro',
  'src/lib/cliente/fotos.ts',
  'src/lib/cliente/audios.ts',
  'src/components/conversa/Janela.astro',
  'src/lib/cliente/conversa.ts',
  'src/components/memoria/ConversaEmGrupo.astro',
  'src/lib/cliente/grupo.ts',
  // Parte 3: o Explorar (a troca, a conta, o modo TV, "Me mostre outra"), as reações e a página da memória
  'src/pages/explorar.astro',
  'src/lib/explorar-tela.ts',
  'src/lib/cliente/explorar-leve.ts',
  'src/components/explorar/Palco.astro',
  'src/lib/cliente/reacoes.ts',
  'src/components/visual/Reacoes.astro',
  'src/pages/memorias/[id].astro',
];

describe('uma região viva por página (MEM-62)', () => {
  const visual = ler('src/layouts/Visual.astro');

  it('o esqueleto traz a voz da página, direto no body, antes de qualquer mudança', () => {
    expect(visual).toMatch(/<body>\s*<a class="pular"[^>]*>[^<]*<\/a>\s*(\{\/\*[\s\S]*?\*\/\}\s*)?<p class="so-leitor" aria-live="polite" data-voz><\/p>/);
  });

  it('fora da voz da página, o esqueleto só tem a voz da folha da busca, que é modal (a página embaixo fica inerte)', () => {
    const dialogo = visual.slice(visual.indexOf('<dialog class="folha-busca"'), visual.indexOf('</dialog>'));
    expect((dialogo.match(/aria-live=/g) ?? []).length).toBe(1);
    expect(dialogo).toContain('data-voz aria-live="polite"');
    expect(regioesVivas(visual)).toBe(1);
  });

  it('o módulo fala pela voz do cartão aberto, senão pela da página', () => {
    const estado = ler('src/lib/cliente/estado.ts');
    expect(estado).toContain("document.querySelector<HTMLElement>('dialog[open] [data-voz][aria-live]') ?? document.querySelector<HTMLElement>('body > [data-voz][aria-live]')");
  });

  it('a troca do Explorar só cria a voz do cartão “Como ver”, que mora dentro dele (a página embaixo fica inerte)', () => {
    const troca = ler('src/lib/cliente/explorar-troca.ts');
    expect(regioesVivas(troca)).toBe(1);
    expect(troca).toMatch(/voz\.setAttribute\('aria-live', 'polite'\);\s*corpo\.after\(voz\);/);
  });

  for (const tela of TELAS_DO_BRIEF) {
    it(`${tela}: nenhuma região viva própria; o que ela diz vai pela voz da página`, () => {
      expect(regioesVivas(ler(tela))).toBe(0);
    });
  }
});

describe('o aviso de rede (MEM-62)', () => {
  const visual = ler('src/layouts/Visual.astro');
  it('mora no topo, escondido até a rede cair, e é o único lugar dele', () => {
    const topo = visual.slice(visual.indexOf('<header class="topo'), visual.indexOf('</header>', visual.indexOf('<header class="topo')));
    expect(topo).toContain('<p class="rede" data-rede hidden></p>');
    expect(visual.match(/data-rede\b/g)).toHaveLength(1);
  });

  it('pousa logo abaixo do topo, por cima do começo da página, sem empurrar nada nem prender na borda da tela', () => {
    const css = ler('src/visual/estado.css');
    const regra = css.slice(css.indexOf('.rede {'), css.indexOf('}', css.indexOf('.rede {')));
    expect(regra).toContain('position: absolute;');
    expect(regra).toMatch(/top: calc\(100% \+ var\(--e-2\)\);/);
    expect(regra).not.toMatch(/position: (fixed|sticky)/);
  });

  it('a frase do aviso diz que o que a pessoa fizer vai quando a internet voltar (Gui, 24/11)', () => {
    expect(ler('src/lib/cliente/estado.ts')).toContain("paginaSemRede: 'Sem conexão. Você continua nesta página, e o que você fizer agora vai quando a internet voltar.'");
  });

  it('nenhum service worker nem guarda nos links: o link comum sem rede segue o caminho do navegador (Gui, 24/11)', () => {
    const estado = ler('src/lib/cliente/estado.ts');
    expect(estado).not.toMatch(/serviceWorker/);
    expect(ler('src/layouts/Visual.astro')).not.toMatch(/serviceWorker/);
  });
});

describe('nenhum recado técnico na tela (MEM-62)', () => {
  // Os scripts que rodam no navegador: o que chega à pessoa é a frase da Falha (estado.ts), nunca o e.message
  // de um erro do navegador ("Failed to fetch", "Unexpected token <")
  const fs = 'node:fs';
  it('nenhum script do navegador mostra o .message de um erro', async () => {
    const { readdirSync } = (await import(/* @vite-ignore */ fs)) as { readdirSync: (caminho: URL, opcoes: { recursive: boolean }) => string[] };
    const achados: string[] = [];
    for (const pasta of ['src/lib/cliente/', 'src/pages/', 'src/components/', 'src/layouts/']) {
      for (const arquivo of readdirSync(new URL(`../${pasta}`, import.meta.url), { recursive: true })) {
        if (!/\.(ts|astro)$/.test(arquivo) || arquivo.startsWith('api/') || arquivo.startsWith('api\\')) continue;
        let codigo = ler(pasta + arquivo);
        // Nas páginas e peças, só o que roda no navegador: os <script>
        if (arquivo.endsWith('.astro')) codigo = (codigo.match(/<script(?![^>]*is:inline)[^>]*>[\s\S]*?<\/script>/g) ?? []).join('\n');
        if (/\.message\b/.test(codigo)) achados.push(pasta + arquivo);
      }
    }
    expect(achados).toEqual([]);
  });
});
