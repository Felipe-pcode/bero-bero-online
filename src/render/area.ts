/**
 * MAPA GRANDE: a área onde se anda é um retângulo na TELA (bem maior que a
 * tela), e a câmera vai mostrando parte por parte conforme o personagem anda.
 *
 * As posições continuam em tiles (i, j), mas os limites são o retângulo:
 * use limitar() em vez de prender i/j entre 0 e largura.
 *
 * Caça: cada tipo de monstro tem a sua ZONA no mapa (a maioria nasce perto
 * dela) e o Mini Boss tem um COVIL fixo, mostrado no minimapa.
 */
import type { Rng } from '../core/rng';
import { toScreen, toTile } from './iso';
import type { MapDef } from './ground';

/** Retângulo onde se anda, em coordenadas do mundo (as mesmas de toScreen). */
export interface Area {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/**
 * Prepara o mapa grande: escolhe um losango de tiles que contém o retângulo
 * (assim os limites antigos por tile nunca atrapalham) e guarda a área.
 */
export function prepararArea(map: MapDef): void {
  const g = map.grande;
  if (!g) return;
  const n = Math.ceil(g.largura / 32 + g.altura / 16) + 4;
  map.largura = n;
  map.altura = n;
  const cy = n * 8;
  map.area = { x0: -g.largura / 2, x1: g.largura / 2, y0: cy - g.altura / 2, y1: cy + g.altura / 2 };
}

/** Prende (i, j) dentro do mapa. margem em tiles. */
export function limitar(map: MapDef, i: number, j: number, margem = 0.5): { i: number; j: number } {
  const a = map.area;
  if (!a) {
    return {
      i: Math.min(map.largura - margem, Math.max(margem, i)),
      j: Math.min(map.altura - margem, Math.max(margem, j)),
    };
  }
  const p = toScreen(i, j);
  const mx = margem * 18;
  const my = margem * 9;
  const x = Math.min(a.x1 - mx, Math.max(a.x0 + mx, p.x));
  const y = Math.min(a.y1 - my, Math.max(a.y0 + my, p.y));
  const t = toTile(x, y);
  // Cenário de verdade: nada de parar dentro de árvore, pedra ou água
  return map.cen ? map.cen.livreMaisPerto(t.i, t.j) : t;
}

/** Ponto do mapa em fração da área (0..1) → tile. */
export function pontoDaArea(map: MapDef, fx: number, fy: number): { i: number; j: number } {
  const a = map.area!;
  return toTile(a.x0 + (a.x1 - a.x0) * fx, a.y0 + (a.y1 - a.y0) * fy);
}

/** Tile → fração da área (0..1), para o minimapa. */
export function fracaoNaArea(map: MapDef, i: number, j: number): { x: number; y: number } {
  const a = map.area!;
  const p = toScreen(i, j);
  return { x: (p.x - a.x0) / (a.x1 - a.x0), y: (p.y - a.y0) / (a.y1 - a.y0) };
}

/** Centro da zona de caça de um tipo de monstro (fração da área). */
export function zonaDe(map: MapDef, monsterId: string): { x: number; y: number } {
  const z = map.grande?.zonas?.[monsterId];
  if (z) return { x: z[0], y: z[1] };
  const k = Math.max(0, map.monstros.findIndex((m) => m.id === monsterId));
  const n = Math.max(1, map.monstros.length);
  // Sem zona marcada: as zonas vão da esquerda para a direita, alternando em cima e embaixo
  return { x: 0.15 + (0.7 * (k + 0.5)) / n, y: k % 2 ? 0.68 : 0.34 };
}

/** Covil do Mini Boss (fração da área). */
export function covilDoChefe(map: MapDef): { x: number; y: number } {
  const c = map.grande?.covil;
  return c ? { x: c[0], y: c[1] } : { x: 0.88, y: 0.22 };
}

/** Lugar para um monstro nascer: perto da zona dele (ou em qualquer canto, às vezes). */
export function lugarDeNascer(map: MapDef, rng: Rng, monsterId: string): { i: number; j: number } {
  if (!map.area) {
    return { i: rng.range(1.5, map.largura - 1.5), j: rng.range(1.5, map.altura - 1.5) };
  }
  // Cenário de verdade: sorteia de novo se cair fora do chão
  for (let k = 0; k < 12; k++) {
    const t = sortearNascer(map, rng, monsterId);
    if (!map.cen) return limitar(map, t.i, t.j, 1);
    if (map.cen.livreTile(t.i, t.j)) return t;
  }
  const t = sortearNascer(map, rng, monsterId);
  return limitar(map, t.i, t.j, 1);
}

function sortearNascer(map: MapDef, rng: Rng, monsterId: string): { i: number; j: number } {
  let fx: number;
  let fy: number;
  if (rng.chance(0.25)) {
    fx = rng.range(0.06, 0.94);
    fy = rng.range(0.08, 0.92);
  } else {
    const z = zonaDe(map, monsterId);
    // Espalha em volta do centro (soma de dois sorteios = mais perto do meio)
    fx = z.x + (rng.range(-0.5, 0.5) + rng.range(-0.5, 0.5)) * 0.32;
    fy = z.y + (rng.range(-0.5, 0.5) + rng.range(-0.5, 0.5)) * 0.42;
  }
  return pontoDaArea(map, Math.min(0.96, Math.max(0.04, fx)), Math.min(0.94, Math.max(0.06, fy)));
}

/** Lugar qualquer da área (para passeios). */
export function lugarQualquer(map: MapDef, rng: Rng): { i: number; j: number } {
  if (!map.area) return { i: rng.range(1.2, map.largura - 1.2), j: rng.range(1.2, map.altura - 1.2) };
  const p = pontoDaArea(map, rng.range(0.05, 0.95), rng.range(0.08, 0.92));
  return map.cen ? map.cen.livreMaisPerto(p.i, p.j) : p;
}
