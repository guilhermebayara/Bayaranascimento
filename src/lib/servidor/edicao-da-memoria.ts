// O que a tela de editar uma memória publicada precisa ler (MEM-43, Gui, 2/12/2026): a memória, quem pode mexer
// em quê e as listas de "Quem estava?", dos tipos, dos capítulos, dos temas e das famílias. As regras de quem pode
// o quê continuam em permissoes.ts; aqui só se junta o que a tela mostra, travado ou aberto.
import { comArtigo } from './conteudo';
import { Familia } from '../parentesco';
import { alcanceDaCorrecao, podeEditarMemoria, podeExcluirMemoria, podeMoverFoto, podeRemoverFoto } from './permissoes';
import type { Usuario } from './permissoes';
import { familiasDe, listarCapitulos, listarCasais, contarMemoriasPorTipo, listarFiliacoes, exesForaDoSeletor, listarIntegrantes, listarIntegrantesParaMarcar, listarNucleos, sinalDosExes, listarTemasVisiveis, obterMemoria, type Memoria } from './repositorio';
import type { Tipo } from '../tipos';

/** Com mais de oito tipos, ficam à vista os seis mais usados nas memórias que a pessoa vê; com poucos, todos. */
const LIMITE_DE_TIPOS = 8;
const A_VISTA = 6;

export type EdicaoDaMemoria = NonNullable<Awaited<ReturnType<typeof lerEdicaoDaMemoria>>>;

/**
 * Tudo o que a tela de editar mostra. `undefined` quando a memória não existe para quem olha (a mesma resposta de
 * uma memória que não existe); `{ semPermissao: true }` quando a pessoa a vê, mas não pode editá-la.
 */
export async function lerEdicaoDaMemoria(usuario: Usuario, id: string, todosOsTipos: Tipo[]) {
  const memoria = await obterMemoria(usuario, id);
  if (!memoria || memoria.situacao !== 'publicada') return undefined;
  if (!podeEditarMemoria(usuario, memoria).ok) return { semPermissao: true as const, memoria };

  const todosOsIntegrantes = await listarIntegrantes();
  // Quem só existe num laço privado de outra pessoa não é oferecido nem aparece marcado (C1, 17/11/2026)
  // e o seletor segue a busca: sem o ex que a pessoa deixou discreto ou fora (QA do Codex, A2, 9/12)
  const integrantes = await listarIntegrantesParaMarcar(usuario);
  const marcaveis = new Set(integrantes.map((i) => i.id));
  // Só quem criou muda quem pode ver; o administrador fora da memória corrige só os dados
  const travaQuemVe = memoria.criadaPor !== usuario.pessoa;
  const soDados = alcanceDaCorrecao(usuario, memoria) === 'dados';
  const travaNucleos = travaQuemVe && (memoria.visibilidade === 'nucleos' || soDados);
  const criadora = todosOsIntegrantes.find((i) => i.id === memoria.criadaPor);
  const quemCriou = criadora ? comArtigo(criadora) : 'quem criou';
  const nucleos = await listarNucleos();
  const arvore = new Familia(await listarFiliacoes(), await listarCasais(usuario));
  const porNome = [...integrantes].sort((a, b) => (a.apelido ?? a.nome).localeCompare(b.apelido ?? b.nome, 'pt-BR'));
  const gruposDePessoas = [
    ...nucleos.map((n) => ({ nome: n.nome, ids: porNome.filter((i) => familiasDe(i)[0] === n.id).map((i) => i.id) })),
    { nome: 'De fora das famílias', ids: porNome.filter((i) => !familiasDe(i).some((f) => nucleos.some((n) => n.id === f))).map((i) => i.id) },
  ];
  const proximos = Object.fromEntries(
    integrantes.map((i) => [
      i.id,
      [...new Set([...arvore.casais(i.id).map((c) => c.outro), ...arvore.pais(i.id).map((p) => p.responsavel), ...arvore.filhos(i.id).map((f) => f.filho), ...arvore.irmaos(i.id).map((x) => x.id)])].filter((id) => marcaveis.has(id)),
    ]),
  );
  // As famílias da memória (MEM-41): a etiqueta de uma memória aberta a todos aceita qualquer família; a lista de
  // uma restrita, só as de quem criou, mais as que ela já tinha
  const familiasPorPessoa = Object.fromEntries(integrantes.map((i) => [i.id, familiasDe(i)]));
  const restritaAntes = memoria.visibilidade === 'nucleos' ? memoria.nucleos : [];
  const deQuemCriou = new Set([...(travaQuemVe ? [] : usuario.nucleos), ...restritaAntes]);
  // "Só a família Fulana" só quando a lista teria uma família: a restrita a duas, de quem hoje é de uma só,
  // mostra as duas, em vez de um público menor que o gravado (revisão MEM-42, Gui, 7/12)
  const idDaUnica = deQuemCriou.size === 1 ? [...deQuemCriou][0] : undefined;
  const familiaUnica = idDaUnica ? nucleos.find((n) => n.id === idDaUnica) : undefined;
  const capitulosReunidos = (await listarCapitulos(usuario)).filter((c) => c.modo === 'reunido');
  const usoDosTipos = await contarMemoriasPorTipo(usuario);
  const maisUsados = new Set(
    todosOsTipos.length <= LIMITE_DE_TIPOS
      ? todosOsTipos.map((t) => t.id)
      : [...todosOsTipos].sort((a, b) => (usoDosTipos.get(b.id) ?? 0) - (usoDosTipos.get(a.id) ?? 0)).slice(0, A_VISTA).map((t) => t.id),
  );
  const todosOsTemas = await listarTemasVisiveis(usuario);
  const temasDaMemoria = memoria.temas.map((t) => todosOsTemas.find((x) => x.id === t)?.nome).filter(Boolean).join(', ');
  // As fotos na ordem da memória, cada uma com o que a pessoa pode fazer com ela
  const fotos = memoria.fotos.map((f) => ({ ...f, podeTirar: podeRemoverFoto(usuario, f.enviadaPor).ok, podeMover: podeMoverFoto(usuario, f, memoria).ok }));
  return {
    semPermissao: false as const,
    memoria: memoria as Memoria,
    fotos,
    integrantes,
    marcados: memoria.integrantes.filter((p) => marcaveis.has(p)),
    sinalDosExes: await sinalDosExes(await exesForaDoSeletor(usuario)),
    gruposDePessoas,
    proximos,
    soDados,
    travaQuemVe,
    travaNucleos,
    quemCriou,
    podeExcluir: podeExcluirMemoria(usuario, memoria).ok,
    nucleos,
    familiasPorPessoa,
    deQuemCriou: [...deQuemCriou],
    familiaUnica,
    capitulosReunidos,
    tiposAVista: todosOsTipos.filter((t) => maisUsados.has(t.id)),
    tiposRecolhidos: todosOsTipos.filter((t) => !maisUsados.has(t.id)),
    todosOsTemas,
    temasDaMemoria,
  };
}
