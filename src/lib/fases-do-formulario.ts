// As fases do casal como chegam dos formulários (decisões do Gui, 18/11/2026). Funções puras, testadas em
// testes/casal-fases.test.ts.
//
// Dois jeitos de chegar:
// - numeradas, da edição do casal: fase-0-tipo, fase-0-inicioAno, fase-0-inicioMes, fase-0-inicioDia,
//   fase-0-fimAno (e mês e dia), fase-0-remover. As linhas de "Adicionar o que aconteceu depois" seguem a
//   numeração;
// - em linhas paralelas, do cadastro do casal: faseTipo, faseInicioAno, faseInicioMes, faseInicioDia, uma
//   linha por fase, na ordem. A primeira é "Como estão hoje?"; as outras, o que aconteceu depois.
// Linha sem tipo é ignorada. Mês e dia são opcionais, como nas outras datas do site, e só valem com o ano.
import { FASES, FASES_JUNTOS, type Fase, type TipoDeFase } from './parentesco';
import { validarData } from './servidor/conteudo';

/** As fases que encerram um casal, na ordem em que aparecem em "Como terminou?" (Gui, 2/12). */
export const FASES_DE_FIM: readonly TipoDeFase[] = ['separacao', 'amizade'];

export interface Formulario {
  get(nome: string): FormDataEntryValue | null;
  getAll(nome: string): FormDataEntryValue[];
  keys(): IterableIterator<string>;
}

type Data = { ano: number | null; mes: number | null; dia: number | null };

const numero = (v: FormDataEntryValue | null | undefined): number | null => {
  const texto = typeof v === 'string' ? v.trim() : '';
  return texto ? Number(texto) : null;
};

/** O nome antigo do ano (fase-0-inicio, faseInicio) continua valendo, para a página aberta antes da troca. */
const lerAno = (dados: Formulario, base: string) => numero(dados.get(`${base}Ano`)) ?? numero(dados.get(base));

function conferir(data: Data, qual: string): string | undefined {
  if (data.ano === null) return data.mes || data.dia ? `${qual}: informe pelo menos o ano.` : undefined;
  const problema = validarData(data.ano, data.mes ?? undefined, data.dia ?? undefined);
  return problema ? `${qual}: ${problema.charAt(0).toLowerCase()}${problema.slice(1)}` : undefined;
}

export function lerFasesDoFormulario(dados: Formulario): { fases: Fase[] } | { erro: string } {
  const numeradas = [...new Set([...dados.keys()].map((k) => /^fase-(\d+)-tipo$/.exec(k)?.[1]).filter((n) => n !== undefined))].map(Number).sort((x, y) => x - y);
  const linhas: { tipo: string; inicio: Data; fim: Data }[] = numeradas.length
    ? numeradas.map((n) => ({
        tipo: dados.get(`fase-${n}-remover`) === 'on' ? '' : String(dados.get(`fase-${n}-tipo`) ?? ''),
        inicio: { ano: lerAno(dados, `fase-${n}-inicio`), mes: numero(dados.get(`fase-${n}-inicioMes`)), dia: numero(dados.get(`fase-${n}-inicioDia`)) },
        fim: { ano: lerAno(dados, `fase-${n}-fim`), mes: numero(dados.get(`fase-${n}-fimMes`)), dia: numero(dados.get(`fase-${n}-fimDia`)) },
      }))
    : (() => {
        const tipos = dados.getAll('faseTipo').map(String);
        const anos = dados.getAll('faseInicioAno').length ? dados.getAll('faseInicioAno') : dados.getAll('faseInicio');
        const meses = dados.getAll('faseInicioMes');
        const dias = dados.getAll('faseInicioDia');
        return tipos.map((tipo, i) => ({
          tipo,
          inicio: { ano: numero(anos[i]), mes: numero(meses[i]), dia: numero(dias[i]) },
          fim: { ano: null, mes: null, dia: null },
        }));
      })();

  const fases: Fase[] = [];
  for (const linha of linhas) {
    if (!linha.tipo) continue;
    if (!(linha.tipo in FASES)) return { erro: 'Fase desconhecida.' };
    const nome = FASES[linha.tipo as TipoDeFase];
    const problema = conferir(linha.inicio, nome) ?? conferir(linha.fim, `Fim de ${nome.toLowerCase()}`);
    if (problema) return { erro: problema };
    const { inicio, fim } = linha;
    if (inicio.ano && fim.ano && antes(fim, inicio)) return { erro: 'Uma fase não pode terminar antes de começar.' };
    fases.push({
      tipo: linha.tipo as TipoDeFase,
      inicioAno: inicio.ano,
      inicioMes: inicio.ano ? inicio.mes : null,
      inicioDia: inicio.ano && inicio.mes ? inicio.dia : null,
      fimAno: fim.ano,
      fimMes: fim.ano ? fim.mes : null,
      fimDia: fim.ano && fim.mes ? fim.dia : null,
    });
  }
  if (fases.length === 0) return { erro: 'Informe pelo menos uma fase, como namoro ou casamento.' };

  // "Estão juntos hoje?" no cadastro do casal (Gui, 2/12): Sim deixa "Como terminou?" em branco; Não pede a fase de fim
  const juntosBruto = numeradas.length === 0 ? dados.get('estaoJuntos') : null;
  if (juntosBruto !== null) {
    const juntos = String(juntosBruto).trim();
    if (juntos !== 'sim' && juntos !== 'nao') return { erro: 'Informe se estão juntos hoje.' };
    const fimTipo = String(dados.get('faseFimTipo') ?? '').trim();
    const fimData: Data = {
      ano: numero(dados.get('faseFimAno')),
      mes: numero(dados.get('faseFimMes')),
      dia: numero(dados.get('faseFimDia')),
    };
    const preencheuFim = Boolean(fimTipo) || fimData.ano !== null || fimData.mes !== null || fimData.dia !== null;
    if (juntos === 'sim') {
      if (preencheuFim) return { erro: 'Se estão juntos hoje, deixe “Como terminou?” em branco. Se não estão, marque “Não”.' };
      const ultima = fases[fases.length - 1];
      if (!FASES_JUNTOS.includes(ultima.tipo)) return { erro: 'Se não estão mais juntos, marque “Não” em “Estão juntos hoje?”.' };
    } else {
      if (!fimTipo) return { erro: 'Escolha como terminou, em “Como terminou?”.' };
      if (!FASES_DE_FIM.includes(fimTipo as TipoDeFase)) return { erro: 'Escolha como terminou, em “Como terminou?”.' };
      const nome = FASES[fimTipo as TipoDeFase];
      const problema = conferir(fimData, nome);
      if (problema) return { erro: problema };
      const anterior = fases[fases.length - 1];
      if (anterior?.inicioAno && fimData.ano && antes(fimData, { ano: anterior.inicioAno, mes: anterior.inicioMes ?? null, dia: anterior.inicioDia ?? null })) {
        return { erro: 'O fim não pode ser antes do começo.' };
      }
      fases.push({
        tipo: fimTipo as TipoDeFase,
        inicioAno: fimData.ano,
        inicioMes: fimData.ano ? fimData.mes : null,
        inicioDia: fimData.ano && fimData.mes ? fimData.dia : null,
        fimAno: null,
        fimMes: null,
        fimDia: null,
      });
    }
  }

  if (fases.length > 12) return { erro: 'São fases demais para um casal só.' };
  return { fases };
}

/** `a` vem antes de `b`? Mês e dia só contam quando os dois têm. */
function antes(a: Data, b: Data): boolean {
  if (a.ano! !== b.ano!) return a.ano! < b.ano!;
  if (a.mes && b.mes && a.mes !== b.mes) return a.mes < b.mes;
  if (a.mes && b.mes && a.dia && b.dia) return a.dia < b.dia;
  return false;
}

/**
 * "Já é da família" (migração 100). Vale o que o formulário mandou quando ele fez a pergunta
 * (jaDaFamiliaPergunta, posto ao lado da caixa); sem a pergunta, fica como estava.
 */
export function lerJaDaFamilia(dados: Formulario, anterior: boolean | undefined): boolean {
  if (dados.get('jaDaFamiliaPergunta') === null) return anterior ?? false;
  return dados.get('jaDaFamilia') === 'on';
}
