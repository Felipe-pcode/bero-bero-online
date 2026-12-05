/**
 * Conversão entre posição no mapa (tiles i, j) e posição na tela (pixels da arte).
 * Cada tile é um losango de 32x16 pixels (proporção isométrica 2:1).
 */
export const TILE_W = 32;
export const TILE_H = 16;

export function toScreen(i: number, j: number): { x: number; y: number } {
  return { x: (i - j) * (TILE_W / 2), y: (i + j) * (TILE_H / 2) };
}

export function toTile(x: number, y: number): { i: number; j: number } {
  const u = x / (TILE_W / 2);
  const v = y / (TILE_H / 2);
  return { i: (u + v) / 2, j: (v - u) / 2 };
}
