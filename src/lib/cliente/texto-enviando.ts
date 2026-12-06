// O texto do botão enquanto o pedido vai ("Salvar" vira "Salvando…"), à parte de enviando.ts: os formulários
// no lugar (no-lugar.ts, no script de toda página) usam só ele, e a página não baixa o resto (MEM-62).

const VERBOS: [RegExp, string][] = [
  [/^salvar/i, 'Salvando…'],
  [/^adicionar/i, 'Adicionando…'],
  [/^remover/i, 'Removendo…'],
  [/^apagar/i, 'Apagando…'],
  [/^excluir/i, 'Excluindo…'],
  [/^descartar/i, 'Descartando…'],
  [/^restaurar/i, 'Restaurando…'],
  [/^criar/i, 'Criando…'],
  [/^cadastrar/i, 'Cadastrando…'],
  [/^publicar/i, 'Publicando…'],
  [/^juntar/i, 'Juntando…'],
  [/^trocar/i, 'Trocando…'],
  [/^refazer/i, 'Refazendo…'],
  // Os gerúndios novos da peça de estado (E4): a resposta ao pedido e "Voltar a…" de "Como você chama"
  [/^liberar/i, 'Liberando…'],
  [/^manter/i, 'Respondendo…'],
  [/^voltar a/i, 'Voltando…'],
];

export function textoEnviando(rotulo: string): string {
  const achado = VERBOS.find(([verbo]) => verbo.test(rotulo.trim()));
  return achado ? achado[1] : 'Enviando…';
}
