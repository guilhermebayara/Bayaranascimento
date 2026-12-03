// Os símbolos dos controles: os sinais que todo mundo conhece do controle da TV e do tocador de
// música (anterior, próxima, tocar, pausar, tela cheia, ajustes). Nasceram no modo TV (decisão do
// Gui, 22/11/2026: "os botões de texto podem ser símbolos de play, pause... vamos usar a lógica de
// interface de tv") e ficam no sistema para a navegação usar depois.
//
// O traço é o dos rabiscos (src/visual/rabiscos.ts): caixa de 24 por 24, traço de 1,6 com pontas e
// cantos redondos, sem preenchimento nem transformação. A espessura e as pontas vêm de
// Simbolo.astro. Nenhum vem de biblioteca. Conferido em testes/simbolos.test.ts.
//
// Símbolo nunca fica sozinho: quem usa põe o nome (BotaoDeSimbolo.astro), que o leitor de tela lê e
// que aparece escrito junto do botão no foco e no ponteiro.

export interface Simbolo {
  id: string;
  /** o nome do desenho, para a página do sistema; o nome da ação é de quem usa */
  nome: string;
  /** o miolo do SVG */
  desenho: string;
}

export const SIMBOLOS = [
  { id: 'anterior', nome: 'Anterior', desenho: '<path d="M6.5 6v12"/><path d="M18.5 6.5 9.5 12l9 5.5z"/>' },
  { id: 'proxima', nome: 'Próxima', desenho: '<path d="M17.5 6v12"/><path d="M5.5 6.5l9 5.5-9 5.5z"/>' },
  { id: 'tocar', nome: 'Tocar', desenho: '<path d="M7.5 5.5v13L18.5 12z"/>' },
  { id: 'pausar', nome: 'Pausar', desenho: '<path d="M8.5 6v12"/><path d="M15.5 6v12"/>' },
  { id: 'tela-cheia', nome: 'Tela cheia', desenho: '<path d="M4 9V4h5"/><path d="M15 4h5v5"/><path d="M20 15v5h-5"/><path d="M9 20H4v-5"/>' },
  { id: 'sair-da-tela-cheia', nome: 'Sair da tela cheia', desenho: '<path d="M9 4v5H4"/><path d="M20 9h-5V4"/><path d="M15 20v-5h5"/><path d="M4 15h5v5"/>' },
  {
    id: 'ajustes',
    nome: 'Ajustes',
    desenho:
      '<path d="M10.3 5.3L10.7 3.1L13.3 3.1L13.7 5.3L15.6 6.1L17.4 4.8L19.2 6.6L17.9 8.4L18.7 10.3L20.9 10.7L20.9 13.3L18.7 13.7L17.9 15.6L19.2 17.4L17.4 19.2L15.6 17.9L13.7 18.7L13.3 20.9L10.7 20.9L10.3 18.7L8.4 17.9L6.6 19.2L4.8 17.4L6.1 15.6L5.3 13.7L3.1 13.3L3.1 10.7L5.3 10.3L6.1 8.4L4.8 6.6L6.6 4.8L8.4 6.1z"/><circle cx="12" cy="12" r="3"/>',
  },
  { id: 'mostrar', nome: 'Mostrar', desenho: '<path d="M3 12c2.2-4 5.2-6 9-6s6.8 2 9 6c-2.2 4-5.2 6-9 6s-6.8-2-9-6z"/><circle cx="12" cy="12" r="2.6"/>' },
  { id: 'ocultar', nome: 'Ocultar', desenho: '<path d="M3 12c2.2-4 5.2-6 9-6s6.8 2 9 6c-2.2 4-5.2 6-9 6s-6.8-2-9-6z"/><circle cx="12" cy="12" r="2.6"/><path d="M4.5 4.5l15 15"/>' },
  // A lupa da busca e o fechar da folha (aplicação da E2): os sinais que todo mundo conhece para procurar e fechar
  { id: 'procurar', nome: 'Procurar', desenho: '<circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5.5 5.5"/>' },
  { id: 'fechar', nome: 'Fechar', desenho: '<path d="M6 6l12 12"/><path d="M18 6L6 18"/>' },
  // O som da voz de quem contou, no modo TV (aplicação da E1)
  { id: 'som', nome: 'Som', desenho: '<path d="M3.5 9.5h3.5l5-4v13l-5-4H3.5z"/><path d="M15.5 9a4 4 0 0 1 0 6"/><path d="M18 6.5a7.5 7.5 0 0 1 0 11"/>' },
  { id: 'sem-som', nome: 'Sem som', desenho: '<path d="M3.5 9.5h3.5l5-4v13l-5-4H3.5z"/><path d="M15.5 9.5l5 5"/><path d="M20.5 9.5l-5 5"/>' },
  // A navegação (MEM-50, Gui, 3/12): todo botão de navegação tem o símbolo e a palavra juntos
  { id: 'inicio', nome: 'Início', desenho: '<path d="M4 11.5 12 4.5l8 7"/><path d="M6 10v9.5h4.5v-5h3v5H18V10"/>' },
  { id: 'memorias', nome: 'Memórias', desenho: '<path d="M3.5 7.5h13v12h-13z"/><path d="M7.5 4.5h13v12"/><path d="M3.5 16l4-3.5 3.5 3 2-1.5 3.5 2.5"/>' },
  { id: 'contar', nome: 'Contar', desenho: '<path d="M12 5v14"/><path d="M5 12h14"/>' },
  { id: 'familia', nome: 'Família', desenho: '<circle cx="8.5" cy="8" r="3"/><circle cx="16.5" cy="9.5" r="2.5"/><path d="M3 19.5c.8-3.4 2.9-5.2 5.5-5.2s4.7 1.8 5.5 5.2"/><path d="M14.5 14.8c2.6-.6 5.2.6 6.3 4.2"/>' },
  { id: 'sino', nome: 'Sino', desenho: '<path d="M6 16.5v-5a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2.2 2.2 0 0 0 4 0"/>' },
  { id: 'arvore', nome: 'Árvore', desenho: '<circle cx="12" cy="5.5" r="2.2"/><circle cx="6" cy="18.5" r="2.2"/><circle cx="18" cy="18.5" r="2.2"/><path d="M12 7.7V12"/><path d="M6 16.3V12h12v4.3"/>' },
  { id: 'pessoa', nome: 'Pessoa', desenho: '<circle cx="12" cy="8.5" r="4"/><path d="M4.5 20.5c1.2-4 4-6 7.5-6s6.3 2 7.5 6"/>' },
  { id: 'circulo', nome: 'Círculo', desenho: '<circle cx="12" cy="12" r="2.5"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="9.5"/>' },
  { id: 'rascunho', nome: 'Rascunho', desenho: '<path d="M4.5 19.5l1-4 10.5-10.5 3 3-10.5 10.5z"/><path d="M13.5 7.5l3 3"/>' },
  { id: 'acervo', nome: 'Acervo', desenho: '<path d="M3.5 8.5h17v11h-17z"/><path d="M5 4.5h14v4"/><path d="M10 12.5h4"/>' },
  { id: 'sair', nome: 'Sair', desenho: '<path d="M14 4.5H5.5v15H14"/><path d="M10 12h10"/><path d="M16.5 8.5 20 12l-3.5 3.5"/>' },
  { id: 'seguir', nome: 'Seguir', desenho: '<path d="M9.5 6l6 6-6 6"/>' },
  { id: 'voltar', nome: 'Voltar', desenho: '<path d="M14.5 6l-6 6 6 6"/>' },
  // As formas de ver e o que mais o cartão "Como ver e filtrar" traz (MEM-50, B4, Gui, 3/12)
  { id: 'linha-do-tempo', nome: 'Linha do tempo', desenho: '<path d="M5.5 4v16"/><circle cx="5.5" cy="7.5" r="2"/><circle cx="5.5" cy="16.5" r="2"/><path d="M10.5 7.5h9"/><path d="M10.5 12h6"/><path d="M10.5 16.5h9"/>' },
  { id: 'lista', nome: 'Lista', desenho: '<path d="M4 6.5h2"/><path d="M9 6.5h11"/><path d="M4 12h2"/><path d="M9 12h11"/><path d="M4 17.5h2"/><path d="M9 17.5h11"/>' },
  { id: 'capitulos', nome: 'Capítulos', desenho: '<path d="M5 3.5h13.5v17H5z"/><path d="M8.5 3.5v17"/><path d="M11.5 9h4"/><path d="M11.5 12.5h4"/>' },
  { id: 'filtrar', nome: 'Filtrar', desenho: '<path d="M4 7h9"/><path d="M17 7h3"/><circle cx="15" cy="7" r="2"/><path d="M4 17h3"/><path d="M11 17h9"/><circle cx="9" cy="17" r="2"/>' },
  { id: 'ao-acaso', nome: 'Ao acaso', desenho: '<path d="M4.5 4.5h15v15h-15z"/><circle cx="9" cy="9" r="1"/><circle cx="15" cy="15" r="1"/><circle cx="12" cy="12" r="1"/>' },
  { id: 'tv', nome: 'TV', desenho: '<path d="M3.5 5.5h17v11.5h-17z"/><path d="M8.5 20.5h7"/>' },
] as const satisfies readonly Simbolo[];

export type IdDoSimbolo = (typeof SIMBOLOS)[number]['id'];

export function simbolo(id: IdDoSimbolo): Simbolo {
  return SIMBOLOS.find((s) => s.id === id)!;
}
