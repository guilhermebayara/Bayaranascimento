// Roda no navegador. "Quem pode ver?" e as famílias da memória (MEM-41, Gui, 2/12/2026), a mesma peça na nova
// memória e em "Editar memória" (MEM-43). Numa memória aberta a todos, quem entra em "Quem estava?" traz as famílias
// dela para a etiqueta, como membro ou como parente. Soma, nunca tira: tirar a pessoa não tira a família, e a marca
// feita à mão fica até alguém de novo entrar com aquela família. É a mesma soma que o servidor faz no lote, quando o
// pedido não traz a lista (comandoDaSomaDasFamilias): a tela mostra o que vai ficar. A memória restrita nunca muda
// por aqui.
//
// A explicação colada no seletor e o rótulo das famílias dizem o que a escolha de agora quer dizer. Ao restringir, a
// lista de quem vê fica só com as famílias de quem criou: na opção "Só a família Fulana", a dela; na lista, as dela
// que estavam marcadas, ou todas as dela se nenhuma estava. As outras não viram acesso. Ao voltar para "Toda a
// família", a etiqueta de antes volta inteira (só nesta página).

export interface FamiliasDaMemoria {
  /** Soma as famílias de quem entrou em "Quem estava" nesta página */
  somarFamilias: () => void;
  /** Depois de gravar: quem foi gravado não soma de novo */
  gravou: (pessoas: string[]) => void;
}

/** Liga "Quem pode ver?" e as famílias do formulário. `jaGravadas`: quem já estava na memória gravada. */
export function ligarFamiliasDaMemoria(form: HTMLFormElement, jaGravadasAoAbrir: string[]): FamiliasDaMemoria {
  const familiasPorPessoa = JSON.parse(form.querySelector('[data-familias-pessoas]')?.textContent ?? '{}') as Record<string, string[]>;
  const caixasDeFamilia = [...form.querySelectorAll<HTMLInputElement>('input[name="nucleos"]')];
  const blocoDasFamilias = form.querySelector<HTMLElement>('[data-familias]');
  const avisoDasFamilias = form.querySelector<HTMLElement>('[data-nucleos-sugeridos]');
  const restrita = () => form.querySelector<HTMLInputElement>('input[name="visibilidade"]:checked')?.value === 'nucleos';
  const pessoasMarcadas = () => [...form.querySelectorAll<HTMLInputElement>('input[name="pessoas"]:checked')].map((c) => c.value);
  // Quem já estava na memória gravada não soma de novo; quem entrou nesta página soma uma vez, e de novo se sair e voltar
  let jaGravadas = new Set(jaGravadasAoAbrir);
  const somadas = new Set<string>();
  const somarFamilias = () => {
    const marcadas = new Set(pessoasMarcadas());
    for (const p of somadas) if (!marcadas.has(p)) somadas.delete(p);
    if (restrita()) return;
    let acrescentou = false;
    for (const p of marcadas) {
      if (jaGravadas.has(p) || somadas.has(p)) continue;
      somadas.add(p);
      for (const c of caixasDeFamilia) {
        if ((familiasPorPessoa[p] ?? []).includes(c.value) && !c.checked) {
          c.checked = true;
          acrescentou = true;
        }
      }
    }
    if (acrescentou && avisoDasFamilias) avisoDasFamilias.hidden = false;
  };
  form.addEventListener('change', (e) => {
    if ((e.target as HTMLInputElement).name === 'pessoas') somarFamilias();
  });

  const explicaQuemVe = form.querySelector<HTMLElement>('[data-quem-ve-explica]');
  let etiqueta: string[] | undefined;
  const explicarQuemVe = (mudou = false) => {
    const so = restrita();
    const livres = caixasDeFamilia.filter((c) => !c.disabled);
    if (mudou && livres.length) {
      if (so) {
        etiqueta = livres.filter((c) => c.checked).map((c) => c.value);
        const dela = livres.filter((c) => c.dataset.deQuemCriou !== undefined);
        const algumaDela = dela.some((c) => c.checked);
        for (const c of livres) c.checked = dela.includes(c) && (algumaDela ? c.checked : true);
      } else if (etiqueta) {
        for (const c of livres) c.checked = etiqueta.includes(c.value);
        etiqueta = undefined;
      }
    }
    for (const c of caixasDeFamilia) c.closest('label')!.hidden = so && c.dataset.deQuemCriou === undefined;
    if (blocoDasFamilias) blocoDasFamilias.hidden = so && Boolean(blocoDasFamilias.dataset.familiaUnica);
    if (so && avisoDasFamilias) avisoDasFamilias.hidden = true;
    const textos = explicaQuemVe?.dataset.quemVeExplica ? (JSON.parse(explicaQuemVe.dataset.quemVeExplica) as Record<string, string>) : undefined;
    if (explicaQuemVe && textos) explicaQuemVe.textContent = so ? textos.nucleos : textos.todos;
    const rotuloNucleos = form.querySelector<HTMLElement>('[data-rotulo-nucleos]');
    if (rotuloNucleos) rotuloNucleos.textContent = so ? 'Quais famílias podem ver?' : 'De quais famílias é esta memória?';
    const nucleosExplica = form.querySelector<HTMLElement>('[data-nucleos-explica]');
    if (nucleosExplica) nucleosExplica.hidden = so;
  };
  for (const r of form.querySelectorAll<HTMLInputElement>('input[name="visibilidade"]')) r.addEventListener('change', () => explicarQuemVe(true));
  explicarQuemVe();
  // O atalho "Nova memória com Fulano" já marca a pessoa: a família dela entra desde o começo
  somarFamilias();

  return {
    somarFamilias,
    gravou: (pessoas) => {
      jaGravadas = new Set(pessoas.filter((p) => !p.startsWith('nova:')));
    },
  };
}
