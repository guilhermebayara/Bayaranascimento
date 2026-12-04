// Regras diretas da guarda da produção, com os dados de entrada separados da leitura em disco.
import { TABELAS_DA_FAMILIA } from './copia-para-o-espelho.mjs';

const PRODUCAO = { banco: 'bayara-memorias', bucket: 'bayara-memorias' };
const DOMINIOS_DE_EXEMPLO = new Set(['exemplo.com', 'example.com', 'example.org', 'b.com']);
const semComentariosDeLinhaOuBloco = (texto) => texto.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

export function problemasDosAmbientes(config) {
  const falhas = [];
  const falhar = (mensagem) => falhas.push(mensagem);
  // 1. Produção
  const bancoDaProducao = config.d1_databases?.find((b) => b.binding === 'DB')?.database_name;
  const bucketDaProducao = config.r2_buckets?.find((b) => b.binding === 'FOTOS')?.bucket_name;
  if (config.vars?.AMBIENTE !== 'producao') falhar('wrangler.jsonc: a produção precisa de AMBIENTE "producao" (é o que exige login e desliga os exemplos).');
  if (bancoDaProducao !== PRODUCAO.banco) falhar(`wrangler.jsonc: a produção deveria usar o banco ${PRODUCAO.banco}, e usa ${bancoDaProducao}.`);
  if (bucketDaProducao !== PRODUCAO.bucket) falhar(`wrangler.jsonc: a produção deveria usar o bucket ${PRODUCAO.bucket}, e usa ${bucketDaProducao}.`);

  // 2. Prévias
  const previas = config.previews;
  if (!previas) falhar('wrangler.jsonc: falta o bloco "previews", e sem ele as prévias herdariam o banco real.');
  else {
    const banco = previas.d1_databases?.find((b) => b.binding === 'DB')?.database_name;
    const bucket = previas.r2_buckets?.find((b) => b.binding === 'FOTOS')?.bucket_name;
    if (!banco || banco === PRODUCAO.banco) falhar(`wrangler.jsonc: as prévias precisam de um banco próprio de teste, e usam ${banco ?? 'o da produção'}.`);
    if (!bucket || bucket === PRODUCAO.bucket) falhar(`wrangler.jsonc: as prévias precisam de um bucket próprio de teste, e usam ${bucket ?? 'o da produção'}.`);
    if (previas.vars?.AMBIENTE === 'producao') falhar('wrangler.jsonc: as prévias não podem se declarar "producao".');
    // A homologação tem banco e bucket próprios, diferentes dos reais e dos de teste
    const bancoH = previas.d1_databases?.find((b) => b.binding === 'DB_HOMOLOGA')?.database_name;
    const bucketH = previas.r2_buckets?.find((b) => b.binding === 'FOTOS_HOMOLOGA')?.bucket_name;
    if (bancoH && (bancoH === PRODUCAO.banco || bancoH === banco)) falhar(`wrangler.jsonc: a homologação precisa de um banco só dela, e usa ${bancoH}.`);
    if (bucketH && (bucketH === PRODUCAO.bucket || bucketH === bucket)) falhar(`wrangler.jsonc: a homologação precisa de um bucket só dela, e usa ${bucketH}.`);
  }
  // A produção nunca enxerga o banco da homologação
  if (config.d1_databases?.some((b) => b.binding === 'DB_HOMOLOGA') || config.r2_buckets?.some((b) => b.binding === 'FOTOS_HOMOLOGA')) {
    falhar('wrangler.jsonc: o banco e o bucket da homologação ficam só no bloco "previews".');
  }
  return falhas;
}

export function problemasDaSemente(banco, fonteDoAmbiente) {
  const falhas = [];
  const falhar = (mensagem) => falhas.push(mensagem);
  // 3. Memórias de exemplo só nas prévias e no computador
  const protecao = banco.indexOf('if (AMBIENTES_COM_EXEMPLOS.includes(ambiente())) {');
  const chamadas = [...banco.matchAll(/await (semear|limpar)\w+\(/g)].map((m) => m.index);
  if (protecao < 0) falhar('src/lib/servidor/banco.ts: sumiu a proteção if (AMBIENTES_COM_EXEMPLOS.includes(ambiente())) em volta das memórias de exemplo.');
  else {
    const fimDaProtecao = banco.indexOf('\n  }', protecao);
    for (const posicao of chamadas) {
      if (posicao < protecao || posicao > fimDaProtecao) falhar('src/lib/servidor/banco.ts: há uma chamada a semear... ou limpar... fora da proteção da produção.');
    }
  }
  const ambientes = fonteDoAmbiente.match(/AMBIENTES_COM_EXEMPLOS: Ambiente\[\] = \[([^\]]*)\]/);
  if (!ambientes) falhar('src/lib/servidor/ambiente.ts: não achei a lista AMBIENTES_COM_EXEMPLOS.');
  else if (/producao|homologa/.test(ambientes[1])) falhar('src/lib/servidor/ambiente.ts: produção e homologação nunca recebem as memórias de exemplo.');
  return falhas;
}

export function problemasDasFotosDeExemplo(fonteDoAmbiente, fontes, codigoDoPacote, arquivosDeExemplo) {
  const falhas = [];
  const falhar = (mensagem) => falhas.push(mensagem);
  if (!fonteDoAmbiente.includes("return ambiente() === 'producao' ? null : env.FOTOS;")) {
    falhar('src/lib/servidor/ambiente.ts: bucketDosExemplos() precisa devolver null na produção.');
  }
  if (!fonteDoAmbiente.includes("if (!AMBIENTES_COM_EXEMPLOS.includes(ambiente()) || ehHomologacao()) throw")) {
    falhar('src/lib/servidor/ambiente.ts: bucketDeTesteParaGravar() precisa recusar a produção e a homologação.');
  }
  for (const arquivo of fontes) {
    if (/(^|\/)(chico|karol)-\d+\.(jpe?g|png|webp)$/i.test(arquivo)) falhar(`${arquivo}: as fotos de exemplo ficam em exemplos/fotos/, fora do pacote publicado.`);
    const texto = codigoDoPacote[arquivo];
    if (texto === undefined) continue;
    if (/from\s+['"][./]*exemplos\//.test(texto) || /import\(\s*['"][./]*exemplos\//.test(texto) || texto.includes('exemplos/fotos/*')) {
      falhar(`${arquivo}: o código do site não importa nada de exemplos/: as fotos iriam para o pacote publicado.`);
    }
    // A leitura do bucket das fotos de exemplo é só leitura
    for (const uso of texto.matchAll(/bucketDosExemplos\(\)\??\.(\w+)/g)) {
      if (!['get', 'head'].includes(uso[1])) falhar(`${arquivo}: bucketDosExemplos() é só para ler (get ou head), e aqui faz ${uso[1]}.`);
    }
    // Gravar e apagar no bucket de teste passa por bucketDeTesteParaGravar(), que recusa a produção e a homologação
    if (texto.includes('bucketDeTesteParaGravar()') && arquivo !== 'src/lib/servidor/ambiente.ts' && !/AMBIENTES_COM_EXEMPLOS\.includes\(ambiente\(\)\) && !ehHomologacao\(\)/.test(texto)) {
      falhar(`${arquivo}: quem grava no bucket de teste confere antes se está numa prévia de teste (AMBIENTES_COM_EXEMPLOS e não homologação).`);
    }
  }
  if (arquivosDeExemplo.filter((n) => n.endsWith('.jpg')).length !== 11) {
    falhar('exemplos/fotos/: são 11 fotos de exemplo (chico-1 a chico-5, karol-1 a karol-6).');
  }
  return falhas;
}

export function problemasDosAudiosDeExemplo(lista, fontes, arquivosDeExemplo, semente, rota, espelho) {
  const falhas = [];
  const falhar = (mensagem) => falhas.push(mensagem);
  const nomes = [...lista.matchAll(/nome: '([^']+\.m4a)'/g)].map((m) => m[1]).sort();
  const arquivos = arquivosDeExemplo.filter((n) => !n.startsWith('.')).sort();
  if (nomes.length === 0 || JSON.stringify(nomes) !== JSON.stringify(arquivos)) {
    falhar('exemplos/audios/: os arquivos precisam ser exatamente os de AUDIOS_DE_EXEMPLO, em src/lib/audios-de-exemplo.ts.');
  }
  for (const arquivo of fontes) {
    if (/\.(m4a|mp3|ogg|opus|wav|webm)$/i.test(arquivo)) falhar(`${arquivo}: os áudios de exemplo ficam em exemplos/audios/, fora do pacote publicado.`);
  }
  const funcao = semente.slice(semente.indexOf('export async function semearAudiosDeExemplo'));
  if (!funcao.startsWith('export async function semearAudiosDeExemplo(db: D1Database): Promise<void> {\n  if (!AMBIENTES_COM_EXEMPLOS.includes(ambiente()) || ehHomologacao()) return;')) {
    falhar('src/lib/servidor/semente.ts: semearAudiosDeExemplo() começa conferindo que está numa prévia de teste (AMBIENTES_COM_EXEMPLOS e não homologação).');
  }
  if (!rota.includes('const deExemplo = temAcervoDeExemplo() && ehChaveDeAudioDeExemplo(chave);')) {
    falhar('src/pages/audios/[...chave].ts: a chave de um áudio de exemplo só é servida onde há acervo de exemplo (temAcervoDeExemplo).');
  }
  if (/audios-de-exemplo|AUDIOS_DE_EXEMPLO/.test(espelho)) {
    falhar('src/lib/espelho.ts: o espelho da homologação não leva os áudios de exemplo.');
  }
  return falhas;
}

export function problemasDosVersionados(versionados, fontes) {
  const falhas = [];
  const falhar = (mensagem) => falhas.push(mensagem);
  for (const arquivo of versionados) {
    if (/(^|\/)(\.dev\.vars|\.env)(\..*)?$/.test(arquivo) && !arquivo.endsWith('.exemplo')) falhar(`${arquivo}: arquivo de segredo local não pode ser versionado.`);
    const texto = fontes[arquivo];
    if (texto === undefined) continue;
    for (const [email, dominio] of texto.matchAll(/[A-Za-z0-9._%+-]+@([A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+)/g)) {
      if (DOMINIOS_DE_EXEMPLO.has(dominio.toLowerCase()) || /^noreply@/i.test(email)) continue;
      falhar(`${arquivo}: parece um e-mail de verdade (${email.replace(/^(.).*@/, '$1…@')}). E-mails de acesso ficam só no segredo ACESSOS.`);
    }
  }
  return falhas;
}

export function problemasDoConceito(trava, rotas) {
  const falhas = [];
  const falhar = (mensagem) => falhas.push(mensagem);
  if (!trava.includes('return AMBIENTES_COM_EXEMPLOS.includes(ambiente()) && !ehHomologacao();')) {
    falhar('src/lib/servidor/conceito.ts: conceitoDisponivel() só vale nas prévias de teste e no computador (AMBIENTES_COM_EXEMPLOS e não homologação).');
  }
  for (const arquivo of Object.keys(rotas)) {
    if (!/if \(!conceitoDisponivel\(\)[^\n]*return naoEncontrado\(\);/.test(rotas[arquivo])) {
      falhar(`${arquivo}: toda rota do conceito começa com "if (!conceitoDisponivel()) return naoEncontrado();": ela usa dados fixos de exemplo.`);
    }
  }
  return falhas;
}

export function problemasDaPaginaDoSistema(sistema, ambiente) {
  const falhas = [];
  const falhar = (mensagem) => falhas.push(mensagem);
  if (!/const comExemplos = temAcervoDeExemplo\(\);\nif \(!comExemplos && !usuario\.admin\) return naoEncontrado\(\);/.test(sistema)) {
    falhar('src/pages/sistema.astro: fora das prévias de teste, só os administradores abrem a página do sistema.');
  }
  if (/listarMemorias\(/.test(sistema) && !/const memorias = comExemplos \? \(await listarMemorias\(usuario\)\)/.test(sistema)) {
    falhar('src/pages/sistema.astro: a memória de exemplo da foto revelada só é lida onde há acervo de exemplo (comExemplos).');
  }
  if (/exemplos\/|\/fotos\/|\/retratos\//.test(sistema)) falhar('src/pages/sistema.astro: a página do sistema não aponta para foto nem retrato.');
  if (!ambiente.includes('export function temAcervoDeExemplo(): boolean {\n  return AMBIENTES_COM_EXEMPLOS.includes(ambiente()) && !ehHomologacao();')) {
    falhar('src/lib/servidor/ambiente.ts: temAcervoDeExemplo() só vale nas prévias de teste e no computador.');
  }
  return falhas;
}

export function problemasDaEscolhaDoBancoEBucket(fontes) {
  const falhas = [];
  const falhar = (mensagem) => falhas.push(mensagem);
  for (const [arquivo, texto] of Object.entries(fontes)) {
    if (arquivo !== 'src/lib/servidor/ambiente.ts' && /\benv\.(DB|FOTOS)\w*/.test(texto)) {
      falhar(`${arquivo}: o banco e o bucket são escolhidos só em src/lib/servidor/ambiente.ts (banco(), bucketDeFotos()), nunca por env.DB ou env.FOTOS.`);
    }
  }
  return falhas;
}

export function problemasDaFotoSolta(repo) {
  const falhas = [];
  const falhar = (mensagem) => falhas.push(mensagem);
  const regra = /const FOTO_SOLTA = `([\s\S]*?)`;/.exec(repo)?.[1] ?? '';
  if (!/export const DIAS_DA_FOTO_SOLTA = 30;/.test(repo) || !regra.includes("f.chave NOT LIKE 'exemplos/%'") || !regra.includes('f.memoria_id IS NULL') || !regra.includes('f.relato_id IS NULL') || !regra.includes("datetime('now', '-${DIAS_DA_FOTO_SOLTA} days')")) {
    falhar('src/lib/servidor/repositorio.ts: FOTO_SOLTA precisa deixar de fora as fotos de exemplo e as presas a memória ou relato, e esperar 30 dias.');
  }
  return falhas;
}

export function problemasDoEspelho(espelho, servidor, copia) {
  const falhas = [];
  const falhar = (mensagem) => falhas.push(mensagem);
  const lidas = [...espelho.matchAll(/\bt\('(\w+)'\)/g)].map((m) => m[1]);
  for (const tabela of lidas) if (!TABELAS_DA_FAMILIA.includes(tabela)) falhar(`src/lib/espelho.ts: o espelho lê "${tabela}" da cópia; só as tabelas da família passam (nomes, retratos e laços).`);
  if (/copia\.tabelas\[(?!nome\])|copia\.tabelas\./.test(espelho)) falhar('src/lib/espelho.ts: a cópia só é lida pela função t(), para a guarda ver cada tabela lida.');
  if (!/\n      sobre: null,\n/.test(espelho)) falhar('src/lib/espelho.ts: o "Sobre" de cada pessoa é texto escrito e não passa para a homologação (sobre: null).');
  if (!servidor.includes("if (!podeEspelhar()) throw new Error('O espelho só pode ser gravado na homologação.');") || !servidor.includes('return ehHomologacao() || import.meta.env.DEV;')) {
    falhar('src/lib/servidor/espelho.ts: o espelho só é gravado na homologação ou no computador.');
  }
  // Nenhum arquivo da produção chega à homologação (observação do Gui, 18/11/2026)
  if (!/\n      retrato: retratoDeExemplo\(String\(p\.id\), tratamento, bicho\),\n/.test(espelho) || /p\.retrato|copia\.retratos|base64/.test(semComentariosDeLinhaOuBloco(espelho))) {
    falhar('src/lib/espelho.ts: o retrato de cada pessoa no espelho é uma foto de exemplo (retratoDeExemplo); o retrato de verdade não é lido.');
  }
  if (/bucket|\.put\(/i.test(semComentariosDeLinhaOuBloco(servidor))) falhar('src/lib/servidor/espelho.ts: o espelho grava só o banco; nenhum arquivo vai para o bucket da homologação.');
  if (/bucket/i.test(semComentariosDeLinhaOuBloco(copia))) falhar('src/lib/servidor/copia.ts: a cópia do acervo leva só o banco; ela não lê fotos nem retratos do bucket.');
  return falhas;
}

export function problemasDaMedicao(scripts, fontes) {
  const falhas = [];
  const falhar = (mensagem) => falhas.push(mensagem);
  for (const [arquivo, texto] of Object.entries(scripts)) {
    const codigo = semComentariosDeLinhaOuBloco(texto);
    if (/--remote|wrangler\s+(d1|r2|deploy)|api\.cloudflare\.com/.test(codigo)) falhar(`${arquivo}: medição não usa o Wrangler nem a API do Cloudflare para chegar a um banco ou bucket remoto.`);
    if (/\/d1\/database|\/r2\/buckets/.test(codigo)) {
      // Quem grava no banco ou no bucket: só o servidor local, e só o acervo de exemplo
      const local = codigo.includes("const ENDERECOS_LOCAIS = new Set(['127.0.0.1', 'localhost', '[::1]']);") && /if \(endereco\.protocol !== 'http:' \|\| !ENDERECOS_LOCAIS\.has\(endereco\.hostname\)\) \{[^}]*process\.exit\(1\);/.test(codigo) && codigo.includes("const API = new URL('/cdn-cgi/local/explorer/api', endereco).href;");
      const soExemplo = /FROM integrantes WHERE id LIKE 'ex-%'/.test(codigo) && /if \(!exemplos\) \{[^}]*process\.exit\(1\);/.test(codigo);
      if (!local || !soExemplo) falhar(`${arquivo}: a carga só grava no servidor local (127.0.0.1, pela Local Explorer) e só num banco com o acervo de exemplo.`);
    }
    if (/chromium|fetch\(/.test(codigo) && !/\/d1\/database|\/r2\/buckets/.test(codigo) && !/const BASE = 'http:\/\/127\.0\.0\.1:4321';/.test(codigo) && !/new Error\('O proxy só repassa para o servidor local\.'\)/.test(codigo)) {
      if (!codigo.includes("if (/^(memorias|homologa\\.memorias)\\.bayara\\.com\\.br$/.test(new URL(BASE).hostname)) {")) falhar(`${arquivo}: a medição no navegador recusa a produção e a homologação.`);
    }
  }
  for (const [arquivo, texto] of Object.entries(fontes)) if (/scripts\/desempenho/.test(texto)) falhar(`${arquivo}: o site não usa os scripts de medição (scripts/desempenho/).`);
  return falhas;
}

export function problemasDasCopiasDeExemplo(pacote, deExemplo) {
  const falhas = [];
  const falhar = (mensagem) => falhas.push(mensagem);
  if (deExemplo.length !== 22 || deExemplo.some((n) => !/^(chico|karol)-\d+\.(pequena|media)\.webp$/.test(n))) falhar('exemplos/fotos/copias/: são as 22 cópias das fotos de exemplo, a pequena e a média de cada uma.');
  for (const arquivo of pacote) if (/(^|\/)(chico|karol)-\d+\.(pequena|media)\.\w+$/i.test(arquivo)) falhar(`${arquivo}: as cópias das fotos de exemplo ficam em exemplos/fotos/copias/, fora do pacote publicado.`);
  return falhas;
}
