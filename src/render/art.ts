/**
 * Arte PROVISÓRIA gerada por código (árvores, flores, slimes, personagem).
 * Cada função devolve um PixelCanvas. Os nomes que o jogo usa para cada
 * imagem estão em src/data/assets.json.
 */
import { PixelCanvas, mix } from './pixel';
import { hash2, Rng } from '../core/rng';
import type { Look } from '../core/types';

const OUTLINE = '#4a3550';

/** Escolhe o tom pela luz (luz vem de cima à esquerda). */
function shade(nx: number, ny: number, noise: number, tones: string[]): string {
  const light = -(nx * 0.55 + ny * 0.85) + (noise - 0.5) * 0.35;
  if (light < -0.45) return tones[0];
  if (light < 0.05) return tones[1];
  if (light < 0.5) return tones[2];
  return tones[3];
}

// ---------------------------------------------------------------- Vegetação

export function tree(variant: number): PixelCanvas {
  const rng = new Rng(100 + variant);
  const p = new PixelCanvas(44, 62);
  const blossom = variant % 3 === 2;
  const leaf = blossom
    ? ['#d9739b', '#f29bbb', '#ffc1d6', '#ffe3ec']
    : variant % 3 === 1
      ? ['#4f9a5a', '#6bb86a', '#96d67a', '#c4ef96']
      : ['#4a8f4f', '#64ad5c', '#8acb6b', '#b9e68a'];

  // Tronco
  for (let y = 38; y < 60; y++) {
    const flare = y > 55 ? (y - 55) : 0;
    for (let x = 18 - flare; x <= 25 + flare; x++) {
      const c = x <= 19 - flare ? '#a8714a' : x >= 24 + flare ? '#6e4430' : '#8a5a3c';
      p.set(x, y, c);
    }
  }
  // Copa: vários círculos, de trás para frente
  const blobs: [number, number, number][] = [
    [22, 14, 11],
    [12, 24, 10],
    [32, 24, 10],
    [22, 28, 13],
    [15, 15, 8],
    [30, 14, 8],
  ];
  for (const [cx, cy, r] of blobs) {
    p.ellipse(cx, cy, r + rng.range(-0.5, 0.5), r * 0.95, (nx, ny, x, y) => shade(nx, ny, hash2(x, y, variant), leaf));
  }
  // Flores/frutinhas na copa
  for (let i = 0; i < 9; i++) {
    const x = rng.int(8, 36);
    const y = rng.int(8, 36);
    if (p.get(x, y)) p.set(x, y, blossom ? '#fff6e8' : rng.chance(0.5) ? '#ffe07a' : '#ff9ec7');
  }
  p.outline(OUTLINE);
  return p;
}

export function bush(variant: number): PixelCanvas {
  const p = new PixelCanvas(24, 16);
  const tones = ['#4a8f4f', '#64ad5c', '#8acb6b', '#b9e68a'];
  for (const [cx, cy, r] of [
    [7, 10, 6],
    [16, 10, 6],
    [12, 7, 6],
  ] as const) {
    p.ellipse(cx, cy, r, r * 0.85, (nx, ny, x, y) => shade(nx, ny, hash2(x, y, 7 + variant), tones));
  }
  if (variant % 2 === 1) for (const [x, y] of [[6, 7], [13, 5], [17, 9], [10, 11]]) p.set(x, y, '#ff9ec7');
  p.outline(OUTLINE);
  return p;
}

export const FLOWER_COLORS = ['#ff9ec7', '#ffe07a', '#fff6e8', '#c7a7ff', '#ffb38a'];

export function flower(colorIndex: number): PixelCanvas {
  const c = FLOWER_COLORS[colorIndex % FLOWER_COLORS.length];
  const dark = mix(c, '#7a4a6a', 0.35);
  const p = new PixelCanvas(5, 7);
  p.set(2, 3, '#5f9e4f');
  p.set(2, 4, '#5f9e4f');
  p.set(1, 5, '#6bb25a');
  p.set(2, 5, '#5f9e4f');
  p.set(2, 6, '#5f9e4f');
  p.set(3, 4, '#7cc46a');
  p.set(2, 0, c);
  p.set(1, 1, c);
  p.set(3, 1, dark);
  p.set(2, 2, dark);
  p.set(2, 1, colorIndex % 5 === 1 ? '#ffffff' : '#ffd25a');
  return p;
}

export function tuft(variant: number): PixelCanvas {
  const p = new PixelCanvas(7, 6);
  const tones = ['#6bb25a', '#8fcf6b', '#b4e384'];
  const blades: [number, number][] = variant % 2 ? [[1, 3], [3, 5], [5, 4]] : [[0, 2], [2, 4], [4, 5], [6, 3]];
  for (const [x, hgt] of blades) {
    for (let k = 0; k < hgt; k++) p.set(x, 5 - k, tones[Math.min(2, Math.floor(k / 2))]);
  }
  return p;
}

export function rock(variant: number): PixelCanvas {
  const p = new PixelCanvas(14, 10);
  const tones = ['#8c84a0', '#a69fb8', '#c4bed2', '#e2ddea'];
  p.ellipse(7, 6, 6, 4, (nx, ny, x, y) => shade(nx, ny, hash2(x, y, 3), tones));
  if (variant % 2 === 0) {
    p.set(4, 3, '#8acb6b');
    p.set(5, 3, '#8acb6b');
    p.set(6, 2, '#b4e384');
  }
  p.outline('#5a5270');
  return p;
}

export function mushroom(variant: number): PixelCanvas {
  const p = new PixelCanvas(9, 9);
  const cap = variant % 2 ? ['#c2507a', '#e06a8f', '#ff8fb0', '#ffc0d2'] : ['#c98a3c', '#e3a650', '#f6c46d', '#ffe0a0'];
  p.rect(3, 5, 3, 3, '#fff1dc');
  p.set(5, 6, '#e8d4bc');
  p.ellipse(4.5, 4, 4.4, 3.2, (nx, ny, x, y) => (ny > 0.55 ? null : shade(nx, ny, hash2(x, y, 9), cap)));
  p.set(2, 3, '#fff6e8');
  p.set(5, 2, '#fff6e8');
  p.set(6, 4, '#fff6e8');
  p.outline(OUTLINE);
  return p;
}

// ---------------------------------------------------------------- Monstros

export const SLIME_COLORS: string[][] = [
  ['#3f9c8c', '#5fc2ae', '#8de3cf', '#d5fff4'],
  ['#c9628a', '#ec88aa', '#ffb3c9', '#fff0f5'],
  ['#c49a3e', '#e8c05c', '#fbdd85', '#fff8dc'],
];

/** Slime fofo. O achatar/esticar do pulo é feito na hora de desenhar (entities.ts). */
export function slime(colorIndex: number): PixelCanvas {
  const tones = SLIME_COLORS[colorIndex % SLIME_COLORS.length];
  const p = new PixelCanvas(20, 16);
  p.ellipse(10, 9.5, 9, 7.5, (nx, ny, x, y) => (y > 14 ? null : shade(nx, ny, hash2(x, y, 5) * 0.4 + 0.3, tones)));
  // Brilho
  p.set(5, 5, '#ffffff');
  p.set(6, 4, '#ffffff');
  p.set(5, 6, tones[3]);
  // Olhos
  for (const ex of [7, 13]) {
    p.set(ex, 8, '#3b2f5c');
    p.set(ex, 9, '#3b2f5c');
    p.set(ex, 10, '#3b2f5c');
    p.set(ex + 1, 9, '#3b2f5c');
    p.set(ex + 1, 10, '#3b2f5c');
    p.set(ex + 1, 8, '#ffffff');
  }
  // Boquinha e bochechas
  p.set(10, 11, '#3b2f5c');
  p.set(5, 11, '#ff8fb0');
  p.set(15, 11, '#ff8fb0');
  p.outline(mix(tones[0], '#2a1f3c', 0.45));
  return p;
}

// ---------------------------------------------------------------- Personagem

export type { Look };

export const DEFAULT_LOOK: Look = {
  sex: 'F',
  hairStyle: 1,
  hairColor: '#f29bb6',
  eyeColor: '#7a5ad0',
  skin: '#ffd9bf',
  outfit: '#7fa8dc', // roupa de "aprendiz" (sem classe ainda)
};

/** 5 tons de um material: sombra fria (roxa) até brilho quente. */
function ramp(base: string): string[] {
  return [mix(base, '#2a1f3c', 0.55), mix(base, '#3b2f5c', 0.28), base, mix(base, '#fff4d6', 0.35), mix(base, '#ffffff', 0.7)];
}

/** Escolhe o tom com pontilhado (dithering), o que dá textura de pixel art. */
const BAYER = [
  [0, 0.5],
  [0.75, 0.25],
];
function tone(r: string[], t: number, x: number, y: number, dither = 0.9): string {
  const v = t + (BAYER[y & 1][x & 1] - 0.375) * dither;
  return r[Math.max(0, Math.min(r.length - 1, Math.round(v)))];
}

// Ponta inferior da franja para cada coluna x (5..27): forma as mechas pontudas
const BANGS = [19, 16, 13, 11, 12, 14, 15, 13, 11, 12, 14, 16, 14, 12, 11, 13, 15, 14, 12, 11, 13, 16, 19];

/**
 * Personagem chibi 32x46. frame: 0..3 da caminhada (0 e 2 = pés juntos,
 * 1 = perna esquerda levantada, 3 = perna direita levantada). Parado usa frame 0.
 * frame 4 = sentado.
 */
export function hero(look: Look, frame: number): PixelCanvas {
  const p = new PixelCanvas(32, 46);
  const hairR = ramp(look.hairColor);
  const skinR = ramp(look.skin);
  const clothR = ramp(look.outfit);
  const eyeR = ramp(look.eyeColor);
  const trimR = ramp('#f0c96a');
  const beltR = ramp('#9a6444');
  const bootR = ramp('#86563f');
  const legR = ramp('#5e5478');
  const F = look.sex === 'F';
  const swing = frame === 1 ? 1 : frame === 3 ? -1 : 0;

  // Mechas de cabelo: listras diagonais + "anel de brilho" de anime
  const hairTone = (nx: number, ny: number, x: number, y: number, base = 2) => {
    let t = base - (nx * 0.55 + ny * 0.8) * 1.4;
    if ((x + (y >> 1)) % 3 === 0) t -= 0.8;
    if (ny > -0.6 && ny < -0.36 && nx > -0.75 && nx < 0.35 && x % 3 !== 2) t = 4;
    return tone(hairR, t, x, y);
  };

  // 1. Cabelo de trás (só no longo)
  if (look.hairStyle === 1) {
    for (let y = 8; y <= 37; y++) {
      const half = y < 22 ? 11 : 11 - (y - 22) * 0.22;
      for (let x = Math.round(16 - half); x <= Math.round(15 + half); x++) {
        if (y > 33 && (x * 3) % 4 < y - 33) continue; // pontas desfiadas
        const nx = (x - 15.5) / half;
        p.set(x, y, hairTone(nx, 0.3, x, y, 1.3));
      }
    }
  }

  // 2. Pernas e botas (sentado: pernas escondidas, botas vão para a frente no fim)
  const sentado = frame === 4;
  for (const [lx, lifted] of sentado ? [] : [
    [12, frame === 1],
    [17, frame === 3],
  ] as [number, boolean][]) {
    const lift = lifted ? 1 : 0;
    for (let y = 37; y <= 40 - lift; y++) {
      p.set(lx, y, legR[3]);
      p.set(lx + 1, y, legR[2]);
      p.set(lx + 2, y, legR[1]);
    }
    const top = 41 - lift;
    const x0 = lx < 16 ? lx - 1 : lx;
    for (let y = top; y <= top + 3; y++) {
      for (let x = x0; x < x0 + 4; x++) {
        let c = bootR[2];
        if (y === top) c = bootR[3]; // dobra de cima
        else if (y === top + 3) c = bootR[0]; // sola
        else if (x === x0 + (lx < 16 ? 3 : 0)) c = bootR[1];
        p.set(x, y, c);
      }
    }
    p.set(x0 + 1, top + 1, bootR[4]);
  }

  // 3. Roupa (túnica ou vestido)
  const top = 25;
  const waist = 31;
  const bottom = F ? 38 : 36;
  for (let y = top; y <= bottom; y++) {
    const half = y <= waist ? 5.5 : 5.5 + (y - waist) * (F ? 0.8 : 0.35);
    for (let x = Math.round(16 - half - 0.5); x <= Math.round(15.5 + half); x++) {
      const nx = (x - 15.5) / half;
      let t = 2.4 - nx * 1.5;
      if (y > waist + 1 && (x === 13 || x === 18 || (F && (x === 10 || x === 21)))) t -= 1.1; // dobras
      if (y < waist && x === 15) t += 0.6; // costura do peito
      p.set(x, y, y === bottom ? tone(trimR, t - 0.3, x, y, 0.3) : tone(clothR, t, x, y, 0.35));
    }
  }
  // Gola
  p.set(14, 25, '#fff6e8');
  p.set(15, 26, '#f3e3c8');
  p.set(16, 26, '#f3e3c8');
  p.set(17, 25, '#e8d4b4');
  p.set(15, 25, skinR[1]);
  p.set(16, 25, skinR[1]);
  // Cinto, fivela e bolsinha
  for (let x = 10; x <= 21; x++) p.set(x, waist, x < 13 ? beltR[3] : x > 18 ? beltR[1] : beltR[2]);
  p.set(15, waist, trimR[4]);
  p.set(16, waist, trimR[2]);
  p.rect(19, waist + 1, 2, 2, beltR[2]);
  p.set(19, waist + 1, beltR[3]);
  p.set(20, waist + 2, beltR[0]);

  // 4. Braços (balançam ao andar)
  for (let y = 26; y <= 31; y++) {
    const cuff = y === 31;
    p.set(8, y + swing, cuff ? trimR[3] : clothR[3]);
    p.set(9, y + swing, cuff ? trimR[2] : clothR[2]);
    p.set(22, y - swing, cuff ? trimR[2] : clothR[1]);
    p.set(23, y - swing, cuff ? trimR[1] : clothR[0]);
  }
  p.set(8, 32 + swing, skinR[3]);
  p.set(9, 32 + swing, skinR[2]);
  p.set(8, 33 + swing, skinR[2]);
  p.set(22, 32 - swing, skinR[2]);
  p.set(23, 32 - swing, skinR[1]);
  p.set(23, 33 - swing, skinR[1]);

  // 5. Pescoço e rosto
  p.rect(14, 23, 4, 2, skinR[1]);
  p.ellipse(16, 14.5, 10.5, 10, (nx, ny, x, y) => tone(skinR, 2.6 - nx * 0.8 - Math.max(0, ny) * 0.6, x, y, 0.3));

  // 6. Cabelo da frente: topo + franja pontuda + mechas laterais
  const sideEnd = look.hairStyle === 0 ? 19 : 23;
  p.ellipse(16, 12.5, 11.5, 10.5, (nx, ny, x, y) => {
    const bx = x - 5;
    const limit = bx >= 0 && bx < BANGS.length ? BANGS[bx] : 0;
    const side = x <= 6 || x >= 25;
    if (y > (side ? sideEnd : limit)) return null;
    return hairTone(nx, ny, x, y);
  });
  // Mechas laterais descendo na frente das orelhas
  for (let y = 18; y <= sideEnd; y++) {
    const taper = y > sideEnd - 3 ? 1 : 0;
    p.set(5 + taper, y, hairR[1]);
    p.set(6, y, hairR[2]);
    p.set(25, y, hairR[1]);
    p.set(26 - taper, y, hairR[0]);
  }
  // Sombra do cabelo na testa
  for (let x = 7; x <= 24; x++) {
    const y = BANGS[x - 5] + 1;
    if (p.get(x, y) && p.get(x, y)!.toLowerCase() !== hairR[1]) p.set(x, y, mix(skinR[1], '#c07a8a', 0.25));
  }
  if (look.hairStyle === 2) {
    for (const [sx, sh] of [[8, 4], [13, 6], [19, 6], [24, 4]] as const) {
      for (let k = 0; k < sh; k++) for (let w = -1 + Math.floor(k / 2); w <= 1 - Math.floor(k / 2); w++) p.set(sx + w, 3 - k + 2, k === sh - 1 ? hairR[3] : hairR[2]);
    }
  }

  // 7. Olhos grandes com íris em degradê e dois brilhos
  for (const ex of [10, 19]) {
    const outer = ex < 16 ? ex - 1 : ex + 3;
    for (let x = ex; x < ex + 3; x++) p.set(x, 15, '#2a1f3c'); // cílios
    if (F) p.set(outer, 15, '#2a1f3c');
    p.set(outer, 16, '#2a1f3c');
    for (let x = ex; x < ex + 3; x++) {
      p.set(x, 16, eyeR[0]);
      p.set(x, 17, x === ex + 1 ? '#2a1f3c' : eyeR[1]);
      p.set(x, 18, eyeR[2]);
      p.set(x, 19, eyeR[3]);
    }
    p.set(ex, 16, '#ffffff');
    p.set(ex + 2, 18, eyeR[4]);
  }
  // Bochechas, nariz e boca
  const blush = mix(look.skin, '#ff6f93', 0.45);
  p.set(8, 20, blush);
  p.set(9, 20, blush);
  p.set(22, 20, blush);
  p.set(23, 20, blush);
  p.set(16, 19, skinR[1]);
  p.set(15, 21, '#b04a6a');
  p.set(16, 21, '#d06a84');

  if (sentado) {
    p.shiftDown(5);
    for (const x0 of [10, 18]) {
      p.rect(x0, 42, 4, 2, bootR[2]);
      p.rect(x0, 44, 4, 1, bootR[0]);
      p.set(x0 + 1, 42, bootR[4]);
      p.set(x0 + 3, 43, bootR[1]);
    }
  }
  p.outlineSelective('#2a1f3c', 0.6);
  return p;
}

// ---------------------------------------------------------------- Partículas

export function petal(variant: number): PixelCanvas {
  const p = new PixelCanvas(3, 2);
  const c = variant % 2 ? '#ffc0d6' : '#fff2f6';
  p.set(0, 0, c);
  p.set(1, 0, c);
  p.set(1, 1, mix(c, '#d9739b', 0.3));
  p.set(2, 1, c);
  return p;
}
