// As pessoas cadastradas pelo nome em "Quem estava", na nova memória que grava a cada passo (MEM-24; revisão
// MEM-25, ponto 4). A gravação de uma etapa devolve o id de cada pessoa nova, na ordem do pedido, e a página o
// guarda para a etapa seguinte mandar a pessoa, e não o nome de novo. A associação vale para o nome que foi
// mandado: se a pessoa mudou o nome no campo enquanto a etapa esperava a resposta, o id fica de fora, e a
// próxima etapa manda o nome novo, que é outra pessoa (e outra autoria em "Quem está contando").

/** A pessoa nova como ela foi no pedido: a linha da tela e o nome que estava nela. */
export interface NomeEnviado<L> {
  linha: L;
  nome: string;
}

/** O id que já vale para uma linha, com o nome a que ele pertence. */
export interface PessoaResolvida {
  id: string;
  nome: string;
}

/**
 * Guarda o id devolvido para cada linha mandada, só quando o campo ainda tem o nome que foi mandado.
 * `ids`: os ids da resposta, na ordem de `enviadas`; `nomeAgora`: o que o campo da linha tem agora.
 */
export function associarIds<L extends object>(
  enviadas: readonly NomeEnviado<L>[],
  ids: readonly (string | undefined)[] | undefined,
  nomeAgora: (linha: L) => string,
  resolvidas: WeakMap<L, PessoaResolvida>,
): void {
  enviadas.forEach(({ linha, nome }, i) => {
    const id = ids?.[i];
    if (id && nomeAgora(linha).trim() === nome) resolvidas.set(linha, { id, nome });
  });
}

// --- A linha de quem não está no acervo (a peça de "Quem estava?") ---------------------------------------------

/** O que a página faz com as linhas de pessoa nova: acrescentar uma, vazia ou já com o nome. */
export interface PessoasNovas {
  adicionar(nome?: string): void;
}

let contadorDeNovas = 0;

/**
 * Liga "Adicionar alguém que não está no acervo" (`data-adicionar-pessoa`) e as linhas que ele cria em
 * `data-novas-pessoas`: o nome e, junto, "Como se referir", que o site usa para escrever "sua tia" ou "seu tio"
 * (pedido do Gui, 16/11/2026). A mesma peça na nova memória e em "Editar memória" (revisão MEM-44). `aoMudar`
 * roda quando um nome muda ou uma linha sai.
 */
export function ligarPessoasNovas(form: HTMLFormElement, aoMudar: () => void = () => {}): PessoasNovas {
  const lista = form.querySelector<HTMLElement>('[data-novas-pessoas]');
  const botao = form.querySelector<HTMLButtonElement>('[data-adicionar-pessoa]');
  const adicionar = (nome?: string) => {
    if (!lista) return;
    const linha = document.createElement('div');
    linha.className = 'nova-pessoa';
    linha.dataset.novaPessoa = '';
    const grupo = `tratamento-nova-${++contadorDeNovas}`;
    linha.innerHTML = `
        <label class="campo"><span>Nome</span><input type="text" data-nome maxlength="80" placeholder="Ex.: Tia Lúcia" /></label>
        <div class="campo">
          <span id="${grupo}">Como se referir</span>
          <div class="opcoes" role="radiogroup" aria-labelledby="${grupo}">
            <label class="opcao"><input type="radio" name="${grupo}" value="ela" data-tratamento-novo /><span>Ela</span></label>
            <label class="opcao"><input type="radio" name="${grupo}" value="ele" data-tratamento-novo /><span>Ele</span></label>
            <label class="opcao"><input type="radio" name="${grupo}" value="" data-tratamento-novo checked /><span>Não informar</span></label>
          </div>
        </div>
        <button type="button" class="botao botao--leve" data-remover-pessoa>Remover</button>`;
    linha.querySelector('[data-remover-pessoa]')!.addEventListener('click', () => {
      linha.remove();
      form.dispatchEvent(new Event('change'));
      aoMudar();
    });
    const campoNome = linha.querySelector<HTMLInputElement>('[data-nome]')!;
    campoNome.addEventListener('input', aoMudar);
    lista.append(linha);
    form.dispatchEvent(new Event('change'));
    campoNome.focus();
    if (nome) {
      campoNome.value = nome;
      campoNome.dispatchEvent(new Event('input', { bubbles: true }));
    }
  };
  botao?.addEventListener('click', () => adicionar());
  return { adicionar };
}
