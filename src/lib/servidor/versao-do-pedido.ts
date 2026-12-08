// A versão que o pedido mostra: a do package.json ou, fora da produção, a do simulador ("?versao=1.1.0"), para ver
// o selo, o Sobre e o recado do Início de uma flor que ainda não entrou. A guarda (scripts/confere-producao.mjs,
// regra 17) confere que só este arquivo lê a "versao" do endereço e que a recusa da produção continua no começo de
// versaoSimulada (src/lib/versao.ts).
import { VERSAO_DO_SITE, versaoSimulada, type Versao } from '../versao';
import { ambiente } from './ambiente';

/** A versão simulada pelo endereço, quando o ambiente deixa */
export const versaoSimuladaDoPedido = (url: URL): Versao | undefined => versaoSimulada(url.searchParams.get('versao'), ambiente());

/** A versão que esta página mostra */
export const versaoDoPedido = (url: URL): Versao => versaoSimuladaDoPedido(url) ?? VERSAO_DO_SITE;
