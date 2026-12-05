/**
 * Sorteio com "semente" (seeded RNG).
 *
 * Toda aleatoriedade do jogo passa por aqui. Com a mesma semente, os mesmos
 * sorteios saem na mesma ordem. Isso permite:
 *  - repetir uma luta ou um refino exatamente igual (para testar e balancear);
 *  - no futuro, o servidor ser quem sorteia, e o cliente só mostrar o resultado.
 *
 * Este arquivo faz parte do "core": lógica pura, sem nada de desenho/tela.
 */
export class Rng {
  private state: number;

  constructor(seed: number) {
    this.state = seed >>> 0 || 1;
  }

  /** Número entre 0 (inclusivo) e 1 (exclusivo). Algoritmo mulberry32. */
  next(): number {
    let t = (this.state = (this.state + 0x6d2b79f5) >>> 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** Número decimal entre min e max. */
  range(min: number, max: number): number {
    return min + (max - min) * this.next();
  }

  /** Inteiro entre min e max (os dois inclusivos). */
  int(min: number, max: number): number {
    return Math.floor(this.range(min, max + 1));
  }

  /** true com a chance informada (0 a 1). */
  chance(p: number): boolean {
    return this.next() < p;
  }

  /** Um elemento aleatório da lista. */
  pick<T>(list: readonly T[]): T {
    return list[Math.floor(this.next() * list.length)];
  }
}

/** Hash determinístico de 2 inteiros -> 0..1 (útil para ruído de textura). */
export function hash2(x: number, y: number, seed = 0): number {
  let h = (x * 374761393 + y * 668265263 + seed * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/** Ruído suave (value noise) em 2D -> 0..1. Usado para manchas de cor no chão. */
export function smoothNoise(x: number, y: number, seed = 0): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const fx = x - xi;
  const fy = y - yi;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const a = hash2(xi, yi, seed);
  const b = hash2(xi + 1, yi, seed);
  const c = hash2(xi, yi + 1, seed);
  const d = hash2(xi + 1, yi + 1, seed);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}
