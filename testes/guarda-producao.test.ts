import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import * as regras from '../scripts/regras-da-producao.mjs';
import { TABELAS_DA_FAMILIA } from '../scripts/copia-para-o-espelho.mjs';

const ler = (arquivo: string) => readFileSync(arquivo, 'utf8');
const banco = ler('src/lib/servidor/banco.ts');
const ambiente = ler('src/lib/servidor/ambiente.ts');
const semente = ler('src/lib/servidor/semente.ts');
const audio = ler('src/pages/audios/[...chave].ts');
const lista = ler('src/lib/audios-de-exemplo.ts');
const espelho = ler('src/lib/espelho.ts');
const servidor = ler('src/lib/servidor/espelho.ts');
const copia = ler('src/lib/servidor/copia.ts');
const sistema = ler('src/pages/sistema.astro');
const repo = ler('src/lib/servidor/repositorio.ts');
const fotos = readdirSync('exemplos/fotos');
const audios = readdirSync('exemplos/audios');
const copias = readdirSync('exemplos/fotos/copias');

const config = () => ({
  vars: { AMBIENTE: 'producao' },
  d1_databases: [{ binding: 'DB', database_name: 'bayara-memorias' }],
  r2_buckets: [{ binding: 'FOTOS', bucket_name: 'bayara-memorias' }],
  previews: {
    vars: { AMBIENTE: 'previa' },
    d1_databases: [{ binding: 'DB', database_name: 'teste' }, { binding: 'DB_HOMOLOGA', database_name: 'homologa' }],
    r2_buckets: [{ binding: 'FOTOS', bucket_name: 'teste' }, { binding: 'FOTOS_HOMOLOGA', bucket_name: 'homologa' }],
  },
});
type Config = ReturnType<typeof config>;
const ambienteCom = (mudar: (c: Config) => void) => () => {
  const c = config();
  mudar(c);
  return regras.problemasDosAmbientes(c);
};
const fonte = 'src/nova.ts';
const pacoteCom = (texto: string) => regras.problemasDasFotosDeExemplo(ambiente, [fonte], { [fonte]: texto }, fotos);
const medir = (texto: string) => regras.problemasDaMedicao({ 'scripts/desempenho/medir.mjs': texto }, {});

describe('recusas diretas da guarda da produção', () => {
  const casos: [string, string, () => string[]][] = [
    ['produção se declara prévia', 'precisa de AMBIENTE', ambienteCom((c) => { c.vars.AMBIENTE = 'previa'; })],
    ['banco errado na produção', 'deveria usar o banco', ambienteCom((c) => { c.d1_databases[0].database_name = 'teste'; })],
    ['bucket errado na produção', 'deveria usar o bucket', ambienteCom((c) => { c.r2_buckets[0].bucket_name = 'teste'; })],
    ['prévias ausentes', 'falta o bloco "previews"', () => {
      const { previews: _, ...semPrevias } = config();
      return regras.problemasDosAmbientes(semPrevias);
    }],
    ['prévia usa banco real', 'banco próprio de teste', ambienteCom((c) => { c.previews.d1_databases[0].database_name = 'bayara-memorias'; })],
    ['prévia usa bucket real', 'bucket próprio de teste', ambienteCom((c) => { c.previews.r2_buckets[0].bucket_name = 'bayara-memorias'; })],
    ['prévia se declara produção', 'não podem se declarar', ambienteCom((c) => { c.previews.vars.AMBIENTE = 'producao'; })],
    ['homologação usa banco de teste', 'um banco só dela', ambienteCom((c) => { c.previews.d1_databases[1].database_name = 'teste'; })],
    ['homologação usa bucket de teste', 'um bucket só dela', ambienteCom((c) => { c.previews.r2_buckets[1].bucket_name = 'teste'; })],
    ['produção conhece o banco de homologação', 'ficam só no bloco', ambienteCom((c) => { c.d1_databases.push(c.previews.d1_databases[1]); })],
    ['produção conhece o bucket de homologação', 'ficam só no bloco', ambienteCom((c) => { c.r2_buckets.push(c.previews.r2_buckets[1]); })],
    ['semente sem proteção', 'sumiu a proteção', () => regras.problemasDaSemente('', ambiente)],
    ['semente fora da proteção', 'fora da proteção', () => regras.problemasDaSemente(banco + '\nawait semearMemorias(db);', ambiente)],
    ['lista de ambientes ausente', 'não achei a lista', () => regras.problemasDaSemente(banco, '')],
    ['produção ou homologação na lista', 'nunca recebem', () => regras.problemasDaSemente(banco, "const AMBIENTES_COM_EXEMPLOS: Ambiente[] = ['producao', 'homologa']")],
    ['leitura de exemplos na produção', 'devolver null', () => regras.problemasDasFotosDeExemplo(ambiente.replace("? null : env.FOTOS", '? env.FOTOS : null'), [], {}, fotos)],
    ['escrita de exemplos sem barreira', 'precisa recusar', () => regras.problemasDasFotosDeExemplo(ambiente.replace('|| ehHomologacao()) throw', ') throw'), [], {}, fotos)],
    ['foto no pacote publicado', 'fora do pacote publicado', () => regras.problemasDasFotosDeExemplo(ambiente, ['public/chico-1.jpg'], {}, fotos)],
    ['importação de foto de exemplo', 'não importa nada', () => pacoteCom("import foto from '../exemplos/fotos/chico-1.jpg';")],
    ['escrita pelo bucket de leitura', 'só para ler', () => pacoteCom('bucketDosExemplos()?.put(chave, corpo);')],
    ['escrita no bucket de teste sem conferir ambiente', 'confere antes', () => pacoteCom('bucketDeTesteParaGravar().put(chave, corpo);')],
    ['lista incompleta de fotos', 'são 11 fotos', () => regras.problemasDasFotosDeExemplo(ambiente, [], {}, [])],
    ['áudio faltando na pasta', 'exatamente os de AUDIOS_DE_EXEMPLO', () => regras.problemasDosAudiosDeExemplo(lista, [], audios.slice(1), semente, audio, espelho)],
    ['áudio no pacote publicado', 'fora do pacote publicado', () => regras.problemasDosAudiosDeExemplo(lista, ['public/voz.m4a'], audios, semente, audio, espelho)],
    ['semente de áudio sem barreira', 'começa conferindo', () => regras.problemasDosAudiosDeExemplo(lista, [], audios, '', audio, espelho)],
    ['rota de áudio sem barreira', 'só é servida', () => regras.problemasDosAudiosDeExemplo(lista, [], audios, semente, '', espelho)],
    ['áudio de exemplo no espelho', 'não leva os áudios', () => regras.problemasDosAudiosDeExemplo(lista, [], audios, semente, audio, espelho + '\nAUDIOS_DE_EXEMPLO;')],
    ['segredo versionado', 'não pode ser versionado', () => regras.problemasDosVersionados(['.env.local'], {})],
    ['endereço fora dos domínios de exemplo', 'parece um e-mail de verdade', () => regras.problemasDosVersionados([fonte], { [fonte]: ['alguem', 'dominio.invalid'].join('@') })],
    ['conceito sem barreira de ambiente', 'conceitoDisponivel() só vale', () => regras.problemasDoConceito('', {})],
    ['rota de conceito sem a barreira', 'toda rota do conceito', () => regras.problemasDoConceito('return AMBIENTES_COM_EXEMPLOS.includes(ambiente()) && !ehHomologacao();', { 'src/pages/conceito/index.astro': '' })],
    ['sistema aberto a quem não administra', 'só os administradores', () => regras.problemasDaPaginaDoSistema(sistema.replace(' && !usuario.admin', ''), ambiente)],
    ['sistema lê o acervo fora dos exemplos', 'só é lida', () => regras.problemasDaPaginaDoSistema(sistema.replace('const memorias = comExemplos ?', 'const memorias = true ?') + '\nlistarMemorias(usuario);', ambiente)],
    ['sistema aponta para mídia', 'não aponta para foto', () => regras.problemasDaPaginaDoSistema(sistema + '\n/fotos/uma', ambiente)],
    ['sistema considera exemplos na homologação', 'temAcervoDeExemplo() só vale', () => regras.problemasDaPaginaDoSistema(sistema, ambiente.replaceAll(' && !ehHomologacao()', ''))],
    ['acesso direto ao banco ou bucket', 'nunca por env.DB ou env.FOTOS', () => regras.problemasDaEscolhaDoBancoEBucket({ [fonte]: 'env.FOTOS_HOMOLOGA;' })],
    ['foto solta apagada antes de 30 dias', 'esperar 30 dias', () => regras.problemasDaFotoSolta(repo.replace('DIAS_DA_FOTO_SOLTA = 30', 'DIAS_DA_FOTO_SOLTA = 7'))],
    ['espelho lê tabela privada', 'só as tabelas da família', () => regras.problemasDoEspelho(espelho + "\nt('memorias');", servidor, copia)],
    ['espelho burla a lista de tabelas', 'lida pela função t()', () => regras.problemasDoEspelho(espelho + '\ncopia.tabelas.fotos;', servidor, copia)],
    ['espelho leva texto escrito', '"Sobre"', () => regras.problemasDoEspelho(espelho.replace('sobre: null', 'sobre: p.sobre'), servidor, copia)],
    ['produção grava o espelho', 'só é gravado', () => regras.problemasDoEspelho(espelho, servidor.replace('return ehHomologacao()', 'return true'), copia)],
    ['espelho lê retrato real', 'retrato de verdade não é lido', () => regras.problemasDoEspelho(espelho + '\np.retrato;', servidor, copia)],
    ['espelho escreve arquivo', 'grava só o banco', () => regras.problemasDoEspelho(espelho, servidor + '\nbucket.put(chave, corpo);', copia)],
    ['cópia lê arquivo', 'não lê fotos nem retratos', () => regras.problemasDoEspelho(espelho, servidor, copia + '\nbucket.get(chave);')],
    ['medição aponta para a API remota', 'não usa o Wrangler nem a API', () => medir('const url = "https://api.cloudflare.com";')],
    ['carga grava sem conferir o ambiente', 'só grava no servidor local', () => medir('fetch("/d1/database");')],
    ['navegador da medição sem barreira', 'recusa a produção e a homologação', () => medir('chromium.launch();')],
    ['site importa a medição', 'não usa os scripts de medição', () => regras.problemasDaMedicao({}, { [fonte]: "import '../scripts/desempenho/medir';" })],
    ['faltam cópias de exemplo', 'são as 22 cópias', () => regras.problemasDasCopiasDeExemplo([], copias.slice(1))],
    ['cópia de exemplo no pacote publicado', 'fora do pacote publicado', () => regras.problemasDasCopiasDeExemplo(['public/karol-1.media.webp'], copias)],
  ];
  it.each(casos)('%s', (_caso, recado, conferir) => {
    expect(conferir()).toEqual([expect.stringContaining(recado)]);
  });

  it('o espelho e a cópia para o espelho usam a mesma lista fechada', () => {
    expect(TABELAS_DA_FAMILIA).toEqual(['integrantes', 'nucleo_membros', 'filiacoes', 'casais', 'casal_nucleos', 'casal_fases', 'lacos_coracao', 'lacos_resumidos']);
    expect(regras.problemasDoEspelho(espelho, servidor, copia)).toEqual([]);
  });
});
