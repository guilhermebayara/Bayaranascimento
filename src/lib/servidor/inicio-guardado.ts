import type { Dia } from '../painel';
import type { Usuario } from './permissoes';
import { guardadoPorMarca } from './guardado-por-marca';
import { memoriasDoInicio } from './repositorio';

/** Os cartões que o banco escolhe para esta visita e este dia. O registro da visita é sempre ao vivo. */
export async function cartoesDoInicio(usuario: Usuario, origem: string, desde: string | null, hoje: Dia, soCarta: boolean) {
  const dados = await guardadoPorMarca({
    nome: 'inicio',
    usuario,
    origem,
    validade: 6 * 60 * 60,
    contexto: [desde, hoje.ano, hoje.mes, hoje.dia, soCarta],
    montar: async () => {
      const inicio = await memoriasDoInicio(usuario, desde, hoje, { soCarta });
      return { ...inicio, novasIds: [...inicio.novasIds] };
    },
  });
  return { ...dados, novasIds: new Set(dados.novasIds) };
}
