// Guarda da produção. Roda antes de todo build (prebuild), tanto no do Cloudflare, a cada push, quanto no da máquina.
// No GitHub ela não roda desde 20/11/2026: lá só roda a gestalt (.github/workflows/confere.yml).
// O plano gratuito do GitHub não protege branches de repositório privado, então as regras
// que não podem falhar ficam aqui e travam a publicação quando são quebradas:
//
// 1. A produção usa o banco e o bucket reais e se declara "producao", o que desliga as
//    memórias de exemplo e exige login.
// 2. As prévias de branch nunca apontam para o banco ou o bucket reais.
// 3. As memórias de exemplo só são semeadas nas prévias e no computador, nunca na produção
//    nem na homologação. A homologação tem banco e bucket próprios.
// 4. Nenhum e-mail de verdade entra no repositório: quem tem acesso fica só no segredo
//    ACESSOS do Cloudflare. E-mails de exemplo (exemplo.com, example.com, b.com) passam.
// 5. Arquivos de segredo locais (.dev.vars, .env) nunca são versionados.
// 6. Nenhuma migração apaga uma tabela da qual outra ainda depende com ON DELETE CASCADE: a cascata
//    levaria as linhas da outra junto (ver scripts/migracoes.mjs).
// 7. As fotos de exemplo (o Chico e a Karol, em exemplos/fotos/) nunca chegam à produção: ficam fora
//    do pacote publicado, só são gravadas e apagadas no bucket de teste, pelas prévias e pelo
//    computador, e a homologação só lê o prefixo exemplos/ do bucket de teste. A limpeza de 7 dias
//    roda só no ambiente de teste.
// 7b. Os áudios de exemplo (voz sintetizada, em exemplos/audios/) seguem as mesmas regras: ficam fora do
//    pacote publicado, são os arquivos listados em src/lib/audios-de-exemplo.ts, a semente confere o
//    ambiente e a rota /audios/ só serve a chave de um deles onde há acervo de exemplo. O espelho da
//    homologação nunca os usa.
// 8. As telas do conceito da revisão visual (/conceito) trazem dados fixos de exemplo.
//    Só respondem onde há acervo de exemplo: na produção e na homologação, 404. A rota saiu em 26/11/2026
//    (sessão AC1); se voltar, precisa da trava de src/lib/servidor/conceito.ts, que a regra confere.
// 9. A página do sistema: fora das prévias de teste, só os administradores, sem ler o acervo.
// 10. Nenhum arquivo é apagado do bucket das fotos de verdade: só a limpeza do bucket de teste apaga, e a
//    foto sem memória há mais de 30 dias, que um administrador apaga em src/pages/api/fotos-soltas.ts,
//    junto com as cópias dela e só elas (sessão D1c), e o banco e o bucket são escolhidos só em ambiente.ts.
// 11. O espelho da homologação leva a família de verdade (decisão do Gui, 18/11/2026): nomes, datas e
//    laços passam; memórias, relatos, textos, retratos e fotos nunca passam. O espelho só lê da cópia as
//    tabelas da família, o "Sobre" sai vazio, e só a homologação (ou o computador) grava o espelho. Desde a
//    sessão D1e, o espelho só aceita a cópia para o espelho, que só lê as tabelas da família, coluna por
//    coluna, sem texto escrito nem arquivo (scripts/copia-para-o-espelho.mjs).
//    Nenhum arquivo da produção chega à homologação: o retrato é uma foto de exemplo, a cópia não lê o
//    bucket e o espelho não grava em bucket nenhum.
// 12. Os scripts de medição de desempenho (scripts/desempenho/) não tocam prévia, homologação ou produção
//    com dados de carga: a carga só grava no servidor local, pela Local Explorer, num banco com o acervo
//    de exemplo; a medição no navegador recusa a produção e a homologação; o site não os importa.
// 13. As cópias menores das fotos (sessão D1b, 23/11/2026; src/lib/copias-das-fotos.ts) só são gravadas pelas
//    rotas do site: a do envio da foto e a do ajuste da Administração, que só os administradores usam e
//    que confere de novo, foto por foto, quem vê a original e se ela já tem cópia. O nome da cópia nunca é
//    o de uma original, e a rota das fotos entrega a cópia só depois da conferência da original. As cópias
//    das fotos de exemplo ficam em exemplos/fotos/copias/, fora do pacote publicado.
//    A cópia pequena dos retratos (sessão D1c) segue o mesmo caminho: gravada só no envio do retrato e no
//    ajuste da Administração, com nome próprio, e entregue só depois da conferência do retrato.
//    Desde a sessão D1d (item 14 da revisão R-D1), a regra lê o código sem os comentários, em todos os
//    arquivos de src/: o nome da cópia montado à mão ou numa variável fora das rotas, guardarCopias fora
//    do ajuste, a gravação antes da reserva e a leitura da cópia antes da conferência são recusados, e a
//    cópia só é apagada junto da original, na rota das fotos soltas.
import { problemasDoSimuladorDeData } from './simulador-de-data.mjs';
import { problemasDaBusca } from './busca.mjs';
import { problemasDosFormularios } from './formularios-gravar.mjs';
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { cascatasPerigosas } from './migracoes.mjs';
import { apagamentosProibidosNoProjeto, copiasApagadasErradas } from './apagar-no-bucket.mjs';
import { copiasErradas } from './copias-no-bucket.mjs';
import {
  GRAVAR_O_ESPELHO,
  LISTA as LISTA_DA_COPIA_PARA_O_ESPELHO,
  MONTAGEM as MONTAGEM_DA_COPIA_PARA_O_ESPELHO,
  ROTA as ROTA_DA_COPIA_PARA_O_ESPELHO,
  ROTA_DO_ESPELHO,
  copiaParaOEspelhoErrada,
} from './copia-para-o-espelho.mjs';

import { lerProjeto } from './codigo-lido.mjs';
import {
  problemasDaEscolhaDoBancoEBucket, problemasDaFotoSolta, problemasDaMedicao,
  problemasDaPaginaDoSistema, problemasDaSemente, problemasDasCopiasDeExemplo,
  problemasDasFotosDeExemplo, problemasDosAmbientes, problemasDosAudiosDeExemplo,
  problemasDoConceito, problemasDoEspelho, problemasDosVersionados,
} from './regras-da-producao.mjs';

const falhas = [];
const falhar = (mensagem) => falhas.push(mensagem);
const somar = (problemas) => falhas.push(...problemas);
const leituras = new Map();
function ler(arquivo) {
  if (!leituras.has(arquivo)) leituras.set(arquivo, readFileSync(arquivo, 'utf8'));
  return leituras.get(arquivo);
}
const listar = (pasta, opcoes) => existsSync(pasta) ? readdirSync(pasta, opcoes) : [];
const ehCodigo = (arquivo) => /\.(astro|ts|mjs|js)$/.test(arquivo);
const fontesDe = (arquivos) => Object.fromEntries(arquivos.map((arquivo) => [arquivo, ler(arquivo)]));

// Pelas pastas, para conferir também os arquivos ainda fora do git.
const arquivosDoPacote = ['src', 'public'].flatMap((pasta) =>
  listar(pasta, { recursive: true }).map((arquivo) => `${pasta}/${arquivo.replaceAll('\\', '/')}`));
const arquivosDoCodigo = arquivosDoPacote.filter((arquivo) => ehCodigo(arquivo) && !statSync(arquivo).isDirectory());
const fontes = fontesDe(arquivosDoCodigo.filter((arquivo) => arquivo.startsWith('src/')));
const codigoDoPacote = { ...fontes, ...fontesDe(arquivosDoCodigo.filter((arquivo) => arquivo.startsWith('public/'))) };
const projeto = lerProjeto(fontes);
const versionados = execFileSync('git', ['ls-files'], { encoding: 'utf8' }).split('\n').filter(Boolean);

// wrangler.jsonc tem comentários: tira os comentários de linha antes de ler.
const config = JSON.parse(ler('wrangler.jsonc').replace(/^\s*\/\/.*$/gm, '').replace(/,(\s*[}\]])/g, '$1'));
const ambiente = ler('src/lib/servidor/ambiente.ts');
const banco = ler('src/lib/servidor/banco.ts');
const espelho = ler('src/lib/espelho.ts');

somar(problemasDosAmbientes(config));
somar(problemasDaSemente(banco, ambiente));
somar(problemasDasFotosDeExemplo(ambiente, arquivosDoPacote, codigoDoPacote, listar('exemplos/fotos')));
somar(problemasDosAudiosDeExemplo(
  ler('src/lib/audios-de-exemplo.ts'), arquivosDoPacote, listar('exemplos/audios'),
  ler('src/lib/servidor/semente.ts'), ler('src/pages/audios/[...chave].ts'), espelho,
));

const textosVersionados = Object.create(null);
for (const arquivo of versionados) {
  if (arquivo === 'package-lock.json' || /\.(png|jpe?g|webp|avif|gif|woff2?|ico)$/i.test(arquivo)) continue;
  try {
    textosVersionados[arquivo] = ler(arquivo);
  } catch {
    // Um arquivo removido da pasta mas ainda no índice só entra na conferência pelo nome.
  }
}
somar(problemasDosVersionados(versionados, textosVersionados));
if (existsSync('src/pages/conceito')) {
  const trava = 'src/lib/servidor/conceito.ts';
  somar(problemasDoConceito(existsSync(trava) ? ler(trava) : '', fontesDe(versionados.filter((a) => a.startsWith('src/pages/conceito/')))));
}
if (existsSync('src/pages/sistema.astro')) somar(problemasDaPaginaDoSistema(ler('src/pages/sistema.astro'), ambiente));

somar(problemasDaEscolhaDoBancoEBucket(fontes));
for (const mensagem of apagamentosProibidosNoProjeto(fontes, projeto)) falhar(mensagem);
somar(problemasDaFotoSolta(ler('src/lib/servidor/repositorio.ts')));
somar(copiasApagadasErradas(ler('src/lib/copias-das-fotos.ts')));

somar(problemasDoEspelho(espelho, ler(GRAVAR_O_ESPELHO), ler('src/lib/servidor/copia.ts')));
const fontesDaCopia = [LISTA_DA_COPIA_PARA_O_ESPELHO, MONTAGEM_DA_COPIA_PARA_O_ESPELHO, ROTA_DA_COPIA_PARA_O_ESPELHO, ROTA_DO_ESPELHO, GRAVAR_O_ESPELHO];
somar(copiaParaOEspelhoErrada(fontesDe(fontesDaCopia.filter((arquivo) => existsSync(arquivo)))));

if (existsSync('scripts/desempenho')) {
  const scripts = listar('scripts/desempenho').filter((a) => /\.(mjs|js|ts)$/.test(a)).map((a) => `scripts/desempenho/${a}`);
  somar(problemasDaMedicao(fontesDe(scripts), fontes));
}
somar(copiasErradas(fontes, projeto));
somar(problemasDasCopiasDeExemplo(arquivosDoPacote, listar('exemplos/fotos/copias')));

// 6. Migrações que apagariam dados por cascata
for (const problema of cascatasPerigosas(banco)) falhar(`src/lib/servidor/banco.ts, migração ${problema}`);

// 14. O simulador de data (aplicação da E1): "?hoje=AAAA-MM-DD" mostra o Início como num outro dia, para ver o
// cartão "Na TV da sala" antes do Natal. Ele nunca vale na produção: diaSimulado (src/lib/sala.ts) recusa a
// produção logo no começo, e só src/lib/servidor/dia-do-pedido.ts lê o "hoje" do endereço, passando o ambiente
// do pedido. As regras estão em scripts/simulador-de-data.mjs, com teste em testes/sala.test.ts.
for (const problema of problemasDoSimuladorDeData(ler, versionados)) falhar(problema);

// 15. Os controles, a escolha de busca em cada chamada e a privacidade da consulta.
somar(problemasDaBusca(ler, versionados));

// 16. Os formulários que gravam a cada passo (MEM-24): nada do que era só da exploração (a troca de proposta, o
// simulador da linha de estado, a tela sem script simulada, a linha do capítulo e do laço) chega ao site, e a
// ficha e a janela gravam por um caminho só, o pedido em JSON. As regras estão em scripts/formularios-gravar.mjs,
// com teste em testes/guarda-formularios.test.ts.
for (const problema of problemasDosFormularios(ler, versionados)) falhar(problema);

// 17. O simulador de versão (linha G, Gui, 8/12): "?versao=1.1.0" mostra o selo, o Sobre e o recado do Início de uma
// flor que ainda não entrou. Ele nunca vale na produção: versaoSimulada (src/lib/versao.ts) recusa a produção logo
// no começo, e só src/lib/servidor/versao-do-pedido.ts lê a "versao" do endereço, passando o ambiente do pedido.
{
  const regra = ler('src/lib/versao.ts').replace(/\/\*[\s\S]*?\*\//g, '');
  if (!/export function versaoSimulada\([^)]*\)[^{]*\{\s*if \(ambiente === 'producao'\) return undefined;/.test(regra)) {
    falhar("src/lib/versao.ts: versaoSimulada começa recusando a produção (if (ambiente === 'producao') return undefined;).");
  }
  const pedido = ler('src/lib/servidor/versao-do-pedido.ts');
  if (!/versaoSimulada\(url\.searchParams\.get\('versao'\), ambiente\(\)\)/.test(pedido)) {
    falhar("src/lib/servidor/versao-do-pedido.ts: o simulador de versão recebe o ambiente do pedido (versaoSimulada(url.searchParams.get('versao'), ambiente())).");
  }
  for (const arquivo of versionados.filter((a) => /^src\/.*\.(ts|astro|mjs|js)$/.test(a) && a !== 'src/lib/servidor/versao-do-pedido.ts' && a !== 'src/lib/versao.ts')) {
    const codigo = ler(arquivo).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    if (/\.(get|getAll|has)\(\s*['"`]versao['"`]\s*\)|\bversaoSimulada\(/.test(codigo)) falhar(`${arquivo}: só src/lib/servidor/versao-do-pedido.ts lê a "versao" do endereço (o simulador de versão).`);
  }
}

if (falhas.length) {
  console.error('Guarda da produção: algo que protege o acervo real foi quebrado.\n');
  for (const f of falhas) console.error(`- ${f}`);
  process.exit(1);
}
console.log('Guarda da produção: tudo certo.');
