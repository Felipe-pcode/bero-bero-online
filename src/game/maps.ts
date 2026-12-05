/**
 * Lista de mapas do jogo, na ordem da trilha do "Mapa do mundo".
 * Para criar um mapa novo: copie um JSON de src/data/maps/, mude o id e
 * acrescente aqui.
 *
 * REGIÕES: a cada 5 mapas começa uma região nova. O 5º mapa de cada região
 * tem um Mini Boss (campo "miniBoss" no JSON do mapa).
 */
import prado from '../data/maps/prado.json';
import bosque from '../data/maps/bosque_sussurrante.json';
import costa from '../data/maps/costa_das_conchas.json';
import pantano from '../data/maps/pantano_das_ninfeias.json';
import colinas from '../data/maps/colinas_de_algodao.json';
import vila from '../data/maps/vila_do_amanhecer.json';
import type { MapDef } from '../render/ground';

export const MAPAS: MapDef[] = [prado, bosque, costa, pantano, colinas] as unknown as MapDef[];

/** A primeira cidade (sem monstros). Fica antes do 1º mapa na trilha. */
export const CIDADE: MapDef = vila as unknown as MapDef;

/** Cidade + mapas, na ordem das setas do painel de mapa. */
export const TODOS: MapDef[] = [CIDADE, ...MAPAS];

export const MAPAS_POR_REGIAO = 5;

/** Nomes das regiões, na ordem. A próxima aparece como "Em breve". */
const NOMES_REGIAO = ['Terras do Amanhecer', 'Região 2'];

export interface Regiao {
  numero: number;
  nome: string;
  mapas: MapDef[];
}

export const REGIOES: Regiao[] = Array.from({ length: Math.ceil(MAPAS.length / MAPAS_POR_REGIAO) }, (_, k) => ({
  numero: k + 1,
  nome: NOMES_REGIAO[k] ?? `Região ${k + 1}`,
  mapas: MAPAS.slice(k * MAPAS_POR_REGIAO, (k + 1) * MAPAS_POR_REGIAO),
}));

export function regiaoDoMapa(id: string): Regiao {
  return REGIOES.find((r) => r.mapas.some((m) => m.id === id)) ?? REGIOES[0];
}

export function mapaPorId(id: string | undefined): MapDef {
  return TODOS.find((m) => m.id === id) ?? MAPAS[0];
}
