/**
 * PERSONAGEM ILUSTRADO (estilo anime chibi), desenhado por código com curvas.
 *
 * Diferente do mapa, o personagem não é pixel art: é uma ilustração com
 * contorno suave e sombreamento em dois tons (cel shading), em alta resolução.
 *
 * Coordenadas: o desenho é feito numa "prancheta" de 80 × 126 unidades,
 * com os pés em y = 124. Depois é ampliado (escala S) para virar imagem.
 *
 * Ordem de desenho (de trás para a frente):
 *   cabelo de trás → pernas → saia / tronco → braços → cabeça → rosto → cabelo da frente
 */
import { mix } from './pixel';
import type { Look } from '../core/types';

export const HAIR_F = ['Longo liso', 'Rabo de cavalo', 'Chanel', 'Maria-chiquinha', 'Coque', 'Ondulado'];
export const HAIR_M = ['Curto', 'Espetado', 'Franja lateral', 'Médio', 'Rabo no ombro', 'Topete'];

export const ART_W = 80;
export const ART_H = 128;
export const FEET_Y = 125;
/** Proporção chibi: a cabeça é ampliada em volta do pescoço e as pernas encurtadas. */
const HEAD_SCALE = 1.22;
const LEG_SCALE = 0.82;
const DROP = 8; // o tronco desce para compensar as pernas mais curtas

/** Pose de um quadro de animação. Ângulos em radianos. */
export interface Pose {
  legL: number;
  legR: number;
  liftL: number;
  liftR: number;
  armL: number;
  armR: number;
  bob: number;
  sit: boolean;
}

const STAND: Pose = { legL: 0, legR: 0, liftL: 0, liftR: 0, armL: 0, armR: 0, bob: 0, sit: false };
/** 0..3 caminhada, 4 sentado */
export const POSES: Pose[] = [
  STAND,
  { legL: 0.1, legR: -0.04, liftL: 2.2, liftR: 0, armL: -0.18, armR: -0.14, bob: -1.2, sit: false },
  STAND,
  { legL: 0.04, legR: -0.1, liftL: 0, liftR: 2.2, armL: 0.14, armR: 0.18, bob: -1.2, sit: false },
  { ...STAND, sit: true },
];

// ---------------------------------------------------------------- cores

interface Tones {
  base: string;
  shade: string;
  deep: string;
  hi: string;
  line: string;
}
function tones(base: string): Tones {
  return {
    base,
    shade: mix(base, '#5a3a7a', 0.26),
    deep: mix(base, '#2a1f3c', 0.5),
    hi: mix(base, '#ffffff', 0.5),
    line: mix(base, '#2a1f3c', 0.66),
  };
}

const CREAM = '#f7f0e4';
const BOOT = '#8a5a3f';
const BELT = '#7a4b33';
const GOLD = '#e8b84a';
const STOCKING = '#4b3f63';
const TROUSERS = '#5b4a63';
const RIBBON = '#ff7fa8';

// ---------------------------------------------------------------- utilidades

type Ctx = CanvasRenderingContext2D;

function P(build: (p: Path2D) => void): Path2D {
  const p = new Path2D();
  build(p);
  return p;
}

/** Polígono suave por pontos (usa os pontos como "cantos arredondados"). */
function poly(points: number[][], close = true): Path2D {
  const p = new Path2D();
  p.moveTo(points[0][0], points[0][1]);
  for (let k = 1; k < points.length; k++) p.lineTo(points[k][0], points[k][1]);
  if (close) p.closePath();
  return p;
}

/** Espelha um caminho em torno do meio da prancheta (x = 40). */
function mirror(path: Path2D): Path2D {
  const p = new Path2D();
  p.addPath(path, new DOMMatrix([-1, 0, 0, 1, ART_W, 0]));
  return p;
}

function shifted(path: Path2D, dx: number, dy: number): Path2D {
  const p = new Path2D();
  p.addPath(path, new DOMMatrix().translate(dx, dy));
  return p;
}

/**
 * Pinta uma forma com cel shading: cor de sombra embaixo/à direita, cor base
 * por cima (deslocada para cima/esquerda) e contorno na cor escura do material.
 */
function paint(ctx: Ctx, path: Path2D, t: Tones, opt: { sx?: number; sy?: number; hi?: Path2D; lw?: number; line?: boolean } = {}): void {
  const sx = opt.sx ?? 2;
  const sy = opt.sy ?? 2;
  ctx.save();
  ctx.clip(path);
  ctx.fillStyle = t.shade;
  ctx.fill(path);
  ctx.fillStyle = t.base;
  ctx.fill(shifted(path, -sx, -sy));
  if (opt.hi) {
    ctx.fillStyle = t.hi;
    ctx.fill(opt.hi);
  }
  ctx.restore();
  if (opt.line !== false) {
    ctx.lineWidth = opt.lw ?? 1.2;
    ctx.strokeStyle = t.line;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.stroke(path);
  }
}

function strokeLine(ctx: Ctx, path: Path2D, color: string, w: number, alpha = 1): void {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.lineWidth = w;
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke(path);
  ctx.restore();
}

function ellipse(cx: number, cy: number, rx: number, ry: number): Path2D {
  return P((p) => p.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2));
}

function withTransform(ctx: Ctx, x: number, y: number, angle: number, fn: () => void, flip = false): void {
  ctx.save();
  ctx.translate(x, y);
  if (flip) ctx.scale(-1, 1);
  ctx.rotate(angle);
  fn();
  ctx.restore();
}

// ---------------------------------------------------------------- pernas

function legFemale(ctx: Ctx, skin: Tones, lift: number): void {
  const leg = P((p) => {
    p.moveTo(-5, 0);
    p.bezierCurveTo(-6.2, 8, -5.2, 16, -3.6, 23);
    p.bezierCurveTo(-4.3, 29, -3.1, 35, -2.5, 40);
    p.lineTo(2.5, 40);
    p.bezierCurveTo(3.1, 35, 4.2, 29, 3.6, 23);
    p.bezierCurveTo(4.6, 15, 5.2, 7, 4.6, 0);
    p.closePath();
  });
  ctx.translate(0, -lift);
  paint(ctx, leg, skin, { sx: 1.6, sy: 0 });
  // Meia até a coxa
  const st = tones(STOCKING);
  ctx.save();
  ctx.clip(leg);
  ctx.fillStyle = st.shade;
  ctx.fillRect(-8, 17, 16, 30);
  ctx.fillStyle = st.base;
  ctx.fillRect(-8.5, 17, 14.8, 30);
  ctx.fillStyle = st.hi;
  ctx.fillRect(-8, 17, 16, 1.6); // barra da meia
  ctx.restore();
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = skin.line;
  ctx.stroke(leg);
  // Bota curta
  const b = tones(BOOT);
  const boot = P((p) => {
    p.moveTo(-3.8, 31);
    p.lineTo(3.8, 31);
    p.bezierCurveTo(4.2, 35, 4.6, 39, 5, 41.5);
    p.quadraticCurveTo(5.2, 45, 0, 45.2);
    p.quadraticCurveTo(-5.2, 45, -5, 41.5);
    p.bezierCurveTo(-4.6, 39, -4.2, 35, -3.8, 31);
    p.closePath();
  });
  paint(ctx, boot, b, { sx: 1.4, sy: 1, hi: ellipse(-1.8, 36, 0.9, 2.4) });
  paint(ctx, P((p) => p.roundRect(-4.4, 30.2, 8.8, 2.6, 1)), tones(mix(BOOT, '#ffffff', 0.15)), { sx: 0, sy: 1, lw: 1 });
}

function legMale(ctx: Ctx, lift: number): void {
  ctx.translate(0, -lift);
  const tr = tones(TROUSERS);
  const leg = P((p) => {
    p.moveTo(-5.8, 0);
    p.bezierCurveTo(-6, 10, -5.6, 20, -5, 32);
    p.lineTo(5, 32);
    p.bezierCurveTo(5.6, 20, 6, 10, 5.8, 0);
    p.closePath();
  });
  paint(ctx, leg, tr, { sx: 1.8, sy: 0 });
  strokeLine(ctx, P((p) => (p.moveTo(-1, 6), p.quadraticCurveTo(-1.6, 16, -0.8, 26))), tr.shade, 0.9, 0.9);
  const b = tones(BOOT);
  const boot = P((p) => {
    p.moveTo(-5.2, 27);
    p.lineTo(5.2, 27);
    p.bezierCurveTo(5.4, 33, 5.6, 38, 6, 41.5);
    p.quadraticCurveTo(6.2, 45.4, 0, 45.6);
    p.quadraticCurveTo(-6.2, 45.4, -6, 41.5);
    p.bezierCurveTo(-5.6, 38, -5.4, 33, -5.2, 27);
    p.closePath();
  });
  paint(ctx, boot, b, { sx: 1.6, sy: 1, hi: ellipse(-2.3, 34, 1, 3.2) });
  paint(ctx, P((p) => p.roundRect(-6, 26, 12, 3.6, 1.2)), tones(mix(BOOT, '#ffffff', 0.18)), { sx: 0, sy: 1.2, lw: 1 });
}

function sittingLegs(ctx: Ctx, female: boolean, skin: Tones): void {
  // Sentado de frente: joelhos dobrados, só aparecem as coxas encurtadas e as botas
  const b = tones(BOOT);
  for (const side of [-1, 1]) {
    const x = 40 + side * (female ? 7 : 8);
    const thigh = ellipse(x, 107, female ? 5 : 6, 7);
    paint(ctx, thigh, female ? tones(STOCKING) : tones(TROUSERS), { sx: side > 0 ? 1.6 : 0, sy: 1 });
    if (female) strokeLine(ctx, P((p) => (p.moveTo(x - 4.5, 103), p.lineTo(x + 4.5, 103))), skin.base, 1.4);
    const boot = P((p) => p.roundRect(x - 5.2 + side * 2, 112, 10.4, 9, 4.5));
    paint(ctx, boot, b, { sx: 1.4, sy: 1.2, hi: ellipse(x - 2 + side * 2, 115, 1.4, 1) });
  }
}

// ---------------------------------------------------------------- tronco e roupas

function torsoFemale(ctx: Ctx, skin: Tones, outfit: Tones): void {
  const blouse = tones(CREAM);
  // Pescoço
  paint(ctx, poly([[36.6, 37], [36.2, 47], [43.8, 47], [43.4, 37]]), skin, { sx: 1.4, sy: 0 });
  // Saiote (anágua) aparecendo embaixo da saia
  const hemPts = (y: number, x0: number, x1: number, n: number, amp: number) => {
    const pts: number[][] = [];
    for (let k = 0; k <= n; k++) pts.push([x1 - ((x1 - x0) * k) / n, y + (k % 2 ? amp : 0)]);
    return pts;
  };
  const petti = P((p) => {
    p.moveTo(33, 68);
    p.lineTo(47, 68);
    p.bezierCurveTo(51, 74, 56, 82, 59.5, 89);
    for (const [x, y] of hemPts(89, 20.5, 59.5, 10, 1.6)) p.lineTo(x, y);
    p.bezierCurveTo(24, 82, 29, 74, 33, 68);
    p.closePath();
  });
  paint(ctx, petti, blouse, { sx: 1, sy: 1, lw: 1 });
  // Saia rodada com babados na barra
  const skirt = P((p) => {
    p.moveTo(33.2, 66);
    p.lineTo(46.8, 66);
    p.bezierCurveTo(50.5, 72, 55, 79.5, 58, 86);
    const xs = [58, 52.2, 46.4, 40.6, 34.8, 29, 22];
    for (let k = 1; k < xs.length; k++) p.quadraticCurveTo((xs[k - 1] + xs[k]) / 2, 89.2, xs[k], 86);
    p.bezierCurveTo(25, 79.5, 29.5, 72, 33.2, 66);
    p.closePath();
  });
  paint(ctx, skirt, outfit, { sx: 2.4, sy: 0, hi: P((p) => p.ellipse(33, 72, 2, 6, 0.35, 0, Math.PI * 2)) });
  for (const [x0, x1] of [
    [37, 33.2],
    [40.2, 40.4],
    [43.4, 47],
  ])
    strokeLine(ctx, P((p) => (p.moveTo(x0, 69), p.quadraticCurveTo((x0 + x1) / 2, 78, x1, 86.5))), outfit.shade, 1.1);
  // Barra decorada da saia
  strokeLine(ctx, P((p) => {
    p.moveTo(23.5, 84.3);
    const xs = [29, 34.8, 40.6, 46.4, 52.2, 56.6];
    for (const x of xs) p.quadraticCurveTo(x - 2.9, 87, x, 84.3);
  }), GOLD, 0.9, 0.9);

  // Blusa: ombros estreitos, busto, cintura fina
  const top = P((p) => {
    p.moveTo(35.4, 45.2);
    p.quadraticCurveTo(31.2, 46.2, 29.6, 49.6);
    p.bezierCurveTo(29.6, 52.5, 30.2, 54.5, 30.6, 56);
    p.bezierCurveTo(30.4, 59, 31.6, 61.6, 33.6, 62.6);
    p.lineTo(46.4, 62.6);
    p.bezierCurveTo(48.4, 61.6, 49.6, 59, 49.4, 56);
    p.bezierCurveTo(49.8, 54.5, 50.4, 52.5, 50.4, 49.6);
    p.quadraticCurveTo(48.8, 46.2, 44.6, 45.2);
    p.quadraticCurveTo(40, 51, 35.4, 45.2);
    p.closePath();
  });
  paint(ctx, top, blouse, { sx: 1.6, sy: 1.2 });
  // Volume do busto (sombras suaves embaixo)
  for (const cx of [35.4, 44.6]) {
    ctx.save();
    ctx.clip(top);
    ctx.fillStyle = blouse.shade;
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.ellipse(cx, 59.6, 5.2, 3.2, 0, 0, Math.PI);
    ctx.fill();
    ctx.restore();
    strokeLine(ctx, P((p) => p.ellipse(cx, 56.4, 5, 4.6, 0, 0.15 * Math.PI, 0.85 * Math.PI)), blouse.line, 0.9, 0.75);
  }
  // Laço na gola
  paint(ctx, P((p) => (p.moveTo(40, 49.6), p.lineTo(36.6, 47.6), p.lineTo(36.8, 51.6), p.closePath())), tones(RIBBON), { sx: 0.6, sy: 0.6, lw: 0.9 });
  paint(ctx, P((p) => (p.moveTo(40, 49.6), p.lineTo(43.4, 47.6), p.lineTo(43.2, 51.6), p.closePath())), tones(RIBBON), { sx: 0.6, sy: 0.6, lw: 0.9 });
  paint(ctx, ellipse(40, 49.6, 1.2, 1.1), tones(RIBBON), { sx: 0.3, sy: 0.3, lw: 0.8 });

  // Corpete: acompanha a curva embaixo do busto e afina na cintura
  const corset = P((p) => {
    p.moveTo(31.6, 59.4);
    p.quadraticCurveTo(35.4, 63.6, 40, 60);
    p.quadraticCurveTo(44.6, 63.6, 48.4, 59.4);
    p.bezierCurveTo(48.2, 62.4, 46.8, 64.4, 46.8, 66.6);
    p.lineTo(47.4, 69);
    p.quadraticCurveTo(40, 72.4, 32.6, 69);
    p.lineTo(33.2, 66.6);
    p.bezierCurveTo(33.2, 64.4, 31.8, 62.4, 31.6, 59.4);
    p.closePath();
  });
  paint(ctx, corset, outfit, { sx: 1.8, sy: 0.6, hi: ellipse(34.4, 64, 0.9, 2.4) });
  // Cordão cruzado
  const lace = new Path2D();
  for (let y = 62.2; y < 69; y += 2.2) {
    lace.moveTo(38.8, y);
    lace.lineTo(41.2, y + 1.8);
    lace.moveTo(41.2, y);
    lace.lineTo(38.8, y + 1.8);
  }
  strokeLine(ctx, lace, CREAM, 0.7);
  // Bolsinha no quadril
  paint(ctx, P((p) => p.roundRect(47.6, 69.6, 5.2, 5.4, 1.4)), tones(BELT), { sx: 1, sy: 1, lw: 1, hi: ellipse(48.8, 71, 0.6, 0.5) });
  paint(ctx, ellipse(50.2, 70.8, 0.9, 0.9), tones(GOLD), { sx: 0.3, sy: 0.3, lw: 0.6 });
}

function torsoMale(ctx: Ctx, skin: Tones, outfit: Tones): void {
  const shirt = tones(CREAM);
  // Pescoço mais largo
  paint(ctx, poly([[35.6, 37], [35, 47], [45, 47], [44.4, 37]]), skin, { sx: 1.6, sy: 0 });
  // Camisa: ombros largos e laterais retas
  const body = P((p) => {
    p.moveTo(35, 44.4);
    p.quadraticCurveTo(27.6, 45.2, 25.4, 49.6);
    p.bezierCurveTo(25.6, 54.5, 27.4, 60, 28.6, 66);
    p.lineTo(29, 77);
    p.lineTo(51, 77);
    p.lineTo(51.4, 66);
    p.bezierCurveTo(52.6, 60, 54.4, 54.5, 54.6, 49.6);
    p.quadraticCurveTo(52.4, 45.2, 45, 44.4);
    p.quadraticCurveTo(40, 50, 35, 44.4);
    p.closePath();
  });
  paint(ctx, body, shirt, { sx: 1.6, sy: 1 });
  // Colete de couro (dois lados)
  const vestL = P((p) => {
    p.moveTo(31.6, 46.4);
    p.lineTo(26.6, 50);
    p.bezierCurveTo(27, 55.5, 28.6, 60.5, 29.4, 66);
    p.lineTo(29.6, 77);
    p.lineTo(38.8, 77);
    p.lineTo(38.8, 56.5);
    p.lineTo(35.6, 47.4);
    p.closePath();
  });
  paint(ctx, vestL, outfit, { sx: 1, sy: 1, hi: ellipse(30.6, 57, 1, 4.2) });
  paint(ctx, mirror(vestL), outfit, { sx: 2.2, sy: 1 });
  // Lapelas da gola
  const lapel = poly([[35.6, 47.4], [38.8, 56.5], [33.2, 49.6]]);
  paint(ctx, lapel, tones(mix(outfit.base, '#ffffff', 0.18)), { sx: 0.4, sy: 0.6, lw: 0.9 });
  paint(ctx, mirror(lapel), tones(mix(outfit.base, '#ffffff', 0.08)), { sx: 0.4, sy: 0.6, lw: 0.9 });
  // Peitoral sugerido (linhas retas)
  strokeLine(ctx, P((p) => (p.moveTo(29.6, 59.6), p.quadraticCurveTo(33.4, 61.2, 37.6, 60.2))), outfit.shade, 0.9);
  strokeLine(ctx, P((p) => (p.moveTo(50.4, 59.6), p.quadraticCurveTo(46.6, 61.2, 42.4, 60.2))), outfit.shade, 0.9);
  // Botões
  for (const y of [61, 66.4]) paint(ctx, ellipse(37.4, y, 0.9, 0.9), tones(GOLD), { sx: 0.3, sy: 0.3, lw: 0.6 });
  // Lenço no pescoço
  paint(ctx, P((p) => (p.moveTo(36.2, 45.6), p.lineTo(43.8, 45.6), p.quadraticCurveTo(41.6, 49, 40, 52.4), p.quadraticCurveTo(38.4, 49, 36.2, 45.6))), tones('#d9655a'), {
    sx: 0.8,
    sy: 0.8,
    lw: 0.9,
  });
  // Cinto largo com fivela
  paint(ctx, P((p) => p.roundRect(28.6, 71, 22.8, 4.4, 1)), tones(BELT), { sx: 0, sy: 1, lw: 1 });
  paint(ctx, P((p) => p.roundRect(38, 70.4, 4, 5.6, 0.8)), tones(GOLD), { sx: 0.6, sy: 0.6, lw: 0.8 });
  paint(ctx, P((p) => p.roundRect(45, 74.4, 4.8, 5, 1.2)), tones(BELT), { sx: 0.8, sy: 0.8, lw: 0.9 });
}

// ---------------------------------------------------------------- braços

function armFemale(ctx: Ctx, skin: Tones): void {
  const blouse = tones(CREAM);
  const arm = P((p) => {
    p.moveTo(-2.3, 4);
    p.bezierCurveTo(-2.8, 12, -2.6, 20, -2.1, 26);
    p.lineTo(2, 26);
    p.bezierCurveTo(2.5, 20, 2.7, 12, 2.6, 4);
    p.closePath();
  });
  paint(ctx, arm, skin, { sx: 1.2, sy: 0 });
  paint(ctx, ellipse(0.2, 28.3, 2.7, 3.1), skin, { sx: 0.8, sy: 0.8 });
  // Manga bufante
  paint(ctx, ellipse(0, 3.6, 4.8, 5.4), blouse, { sx: 1.2, sy: 1.4, hi: ellipse(-1.6, 1.6, 1.2, 1.6) });
  strokeLine(ctx, P((p) => (p.moveTo(-3.6, 7.2), p.quadraticCurveTo(0, 9.4, 3.6, 7.2))), RIBBON, 1.1);
}

function armMale(ctx: Ctx, skin: Tones, outfit: Tones): void {
  const shirt = tones(CREAM);
  const sleeve = P((p) => {
    p.moveTo(-4.2, 0);
    p.bezierCurveTo(-4.6, 10, -4.2, 18, -3.8, 25);
    p.lineTo(3.8, 25);
    p.bezierCurveTo(4.2, 18, 4.6, 10, 4.2, 0);
    p.closePath();
  });
  paint(ctx, sleeve, shirt, { sx: 1.6, sy: 0 });
  strokeLine(ctx, P((p) => (p.moveTo(-1, 9), p.quadraticCurveTo(0.6, 12, -0.2, 16))), shirt.shade, 0.8);
  paint(ctx, ellipse(0.2, 28.6, 3.3, 3.6), skin, { sx: 1, sy: 1 });
  paint(ctx, P((p) => p.roundRect(-4.2, 22.6, 8.4, 3.4, 1)), outfit, { sx: 0, sy: 1, lw: 1 });
  // Ombreira do colete
  paint(ctx, P((p) => p.ellipse(0, 1.4, 4.8, 3.2, 0, Math.PI, 0)), outfit, { sx: 1, sy: 0.6, lw: 1 });
}

// ---------------------------------------------------------------- cabeça e rosto

function faceShape(female: boolean): Path2D {
  return P((p) => {
    if (female) {
      p.moveTo(23.6, 24);
      p.bezierCurveTo(23.6, 32, 27, 38.4, 33, 40.8);
      p.quadraticCurveTo(37, 42.6, 40, 42.8);
      p.quadraticCurveTo(43, 42.6, 47, 40.8);
      p.bezierCurveTo(53, 38.4, 56.4, 32, 56.4, 24);
    } else {
      // Queixo mais marcado e maxilar mais reto
      p.moveTo(23, 24);
      p.bezierCurveTo(23, 31, 24.4, 35.6, 28.2, 38.8);
      p.lineTo(35, 41.8);
      p.quadraticCurveTo(40, 43.2, 45, 41.8);
      p.lineTo(51.8, 38.8);
      p.bezierCurveTo(55.6, 35.6, 57, 31, 57, 24);
    }
    p.bezierCurveTo(57, 13, 49, 7, 40, 7);
    p.bezierCurveTo(31, 7, 23, 13, 23, 24);
    p.closePath();
  });
}

function eyes(ctx: Ctx, female: boolean, eyeColor: string, hair: Tones): void {
  const ec = tones(eyeColor);
  for (const side of [-1, 1]) {
    const cx = 40 + side * 6.8;
    const cy = female ? 31 : 31.6;
    const outer = cx + side * 4.6;
    // Sobrancelha (a franja pode cobrir)
    if (female) strokeLine(ctx, P((p) => (p.moveTo(cx - side * 3.2, cy - 7.6), p.quadraticCurveTo(cx, cy - 9, cx + side * 3.6, cy - 7.2))), hair.deep, 0.9);
    else strokeLine(ctx, P((p) => (p.moveTo(cx - side * 3.8, cy - 6.6), p.lineTo(cx + side * 3.8, cy - 7.6))), hair.deep, 1.7);
    // Branco do olho
    const white = female ? ellipse(cx, cy, 4.1, 4.6) : ellipse(cx, cy + 0.2, 4.1, 3.3);
    ctx.fillStyle = '#fffaf6';
    ctx.fill(white);
    ctx.save();
    ctx.clip(white);
    // Íris em degradê
    const g = ctx.createLinearGradient(0, cy - 4, 0, cy + 4);
    g.addColorStop(0, ec.deep);
    g.addColorStop(0.55, ec.base);
    g.addColorStop(1, ec.hi);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(cx + side * 0.2, cy + 0.5, female ? 3.2 : 2.8, female ? 4.2 : 3.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = ec.deep;
    ctx.beginPath();
    ctx.ellipse(cx + side * 0.2, cy + 0.4, female ? 1.5 : 1.3, female ? 2.2 : 1.8, 0, 0, Math.PI * 2);
    ctx.fill();
    // Brilhos
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(cx - 1.2, cy - 1.4, female ? 1.25 : 1, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 0.8;
    ctx.beginPath();
    ctx.arc(cx + 1.1, cy + 2, 0.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // Cílios de cima
    if (female) {
      strokeLine(ctx, P((p) => (p.moveTo(cx - side * 4.6, cy - 2), p.quadraticCurveTo(cx, cy - 6.6, outer, cy - 2.6), p.lineTo(outer + side * 1.6, cy - 4.2))), '#2a1f3c', 1.6);
      strokeLine(ctx, P((p) => (p.moveTo(outer - side * 0.6, cy + 2.6), p.quadraticCurveTo(cx + side * 2, cy + 4.6, cx, cy + 4.6))), '#2a1f3c', 0.6, 0.7);
    } else {
      strokeLine(ctx, P((p) => (p.moveTo(cx - side * 4.4, cy - 1.6), p.quadraticCurveTo(cx, cy - 4.4, outer, cy - 1.6))), '#2a1f3c', 1.5);
      strokeLine(ctx, P((p) => (p.moveTo(outer - side * 1, cy + 3), p.lineTo(cx - side * 1.6, cy + 3.4))), '#2a1f3c', 0.5, 0.6);
    }
  }
}

function faceDetails(ctx: Ctx, female: boolean, skin: Tones): void {
  // Nariz
  strokeLine(ctx, P((p) => (p.moveTo(40.6, 35), p.lineTo(41.2, 36.2))), skin.line, 0.8, 0.6);
  // Boca
  if (female) strokeLine(ctx, P((p) => (p.moveTo(38.3, 38.4), p.quadraticCurveTo(40, 39.6, 41.7, 38.4))), '#b05a6a', 0.9);
  else strokeLine(ctx, P((p) => (p.moveTo(38.2, 38.8), p.quadraticCurveTo(40, 39.3, 41.8, 38.8))), '#9a5a54', 0.9);
  // Bochechas coradas
  ctx.save();
  ctx.globalAlpha = female ? 0.35 : 0.12;
  ctx.fillStyle = '#ff8fa8';
  ctx.beginPath();
  ctx.ellipse(29.6, 35.6, 2.8, 1.4, 0, 0, Math.PI * 2);
  ctx.ellipse(50.4, 35.6, 2.8, 1.4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// ---------------------------------------------------------------- cabelo

/** Topo da cabeça + franja definida por pontas (da direita para a esquerda). */
function capWithBangs(tips: number[][], left = 21.2, right = 58.8, sideY = 27): Path2D {
  return P((p) => {
    p.moveTo(left, sideY);
    p.bezierCurveTo(left - 1.2, 12, 30, 4.6, 40, 4.6);
    p.bezierCurveTo(50, 4.6, right + 1.2, 12, right, sideY);
    let prev = [right, sideY];
    for (const t of tips) {
      // Pontas levemente curvas (mechas)
      p.quadraticCurveTo((prev[0] + t[0]) / 2 + 0.6, (prev[1] + t[1]) / 2 + 0.8, t[0], t[1]);
      prev = t;
    }
    p.lineTo(left, sideY);
    p.closePath();
  });
}

/** Faixa de brilho (reflexo de anime) no topo do cabelo. */
function shine(cy = 20, r = 13.4): Path2D {
  return P((p) => {
    for (const [a0, a1] of [
      [1.12, 1.3],
      [1.36, 1.6],
      [1.66, 1.86],
    ]) {
      p.moveTo(40 + Math.cos(a0 * Math.PI) * r, cy + Math.sin(a0 * Math.PI) * r);
      p.arc(40, cy, r, a0 * Math.PI, a1 * Math.PI);
      p.arc(40, cy, r - 2.2, a1 * Math.PI, a0 * Math.PI, true);
      p.closePath();
    }
  });
}

function strands(ctx: Ctx, hair: Tones, tips: number[][]): void {
  const s = new Path2D();
  for (let k = 1; k < tips.length - 1; k += 2) {
    const t = tips[k];
    s.moveTo(40 + (t[0] - 40) * 0.3, 8);
    s.quadraticCurveTo(40 + (t[0] - 40) * 0.8, 14, t[0], t[1] - 2.4);
  }
  strokeLine(ctx, s, hair.line, 0.7, 0.45);
}

const BANGS_STRAIGHT = [
  [56, 30.2],
  [53.4, 25],
  [50.4, 30.8],
  [47.4, 24.6],
  [44, 29.8],
  [41, 24.4],
  [37.6, 30],
  [34.2, 24.6],
  [31, 30.6],
  [28, 25.2],
  [24.4, 30.2],
];
const BANGS_SIDE = [
  [55.4, 28.4],
  [52.4, 23.4],
  [48.6, 28],
  [44.6, 22.8],
  [40.4, 27],
  [36, 22.4],
  [31.4, 27.6],
  [27, 23.4],
  [23.2, 29.6],
];

interface HairParts {
  back?: Path2D[]; // atrás do corpo
  overBody?: Path2D[]; // na frente do corpo (ex.: rabo caindo no ombro)
  front: Path2D; // franja e topo
  sides?: Path2D[]; // mechas laterais (na frente do rosto)
  ties?: [number, number][]; // laços/prendedores
  tips: number[][];
}

function femaleHair(style: number): HairParts {
  const sideLock = (endY: number, wave = false) =>
    P((p) => {
      p.moveTo(22.4, 20);
      if (wave) {
        p.bezierCurveTo(18.6, 28, 23.4, 33, 20.6, 40);
        p.bezierCurveTo(19, 44, 22, 47, 23.2, endY);
      } else p.bezierCurveTo(19.4, 30, 20.6, 40, 23.4, endY);
      p.lineTo(25.4, endY - 3);
      p.bezierCurveTo(25, endY - 10, 25.8, 30, 27.6, 24);
      p.closePath();
    });
  const shortBack = P((p) => {
    p.moveTo(21, 18);
    p.bezierCurveTo(17, 28, 18, 38, 21.4, 42);
    p.lineTo(58.6, 42);
    p.bezierCurveTo(62, 38, 63, 28, 59, 18);
    p.bezierCurveTo(54, 4, 26, 4, 21, 18);
    p.closePath();
  });
  switch (style) {
    case 1: // Rabo de cavalo
      return {
        back: [
          shortBack,
          P((p) => {
            p.moveTo(51, 9);
            p.bezierCurveTo(64, 5, 71, 22, 66.6, 38);
            p.bezierCurveTo(64.4, 50, 66.4, 60, 62.4, 71);
            p.lineTo(60.2, 65);
            p.lineTo(57.2, 69);
            p.bezierCurveTo(60, 53, 58, 41, 56.2, 31);
            p.bezierCurveTo(55, 22, 52, 16, 47.6, 12.4);
            p.closePath();
          }),
        ],
        front: capWithBangs(BANGS_SIDE),
        sides: [sideLock(38), mirror(sideLock(36))],
        ties: [[51.6, 10.6]],
        tips: BANGS_SIDE,
      };
    case 2: {
      // Chanel
      const blunt = [
        [55.4, 28.6],
        [50, 29],
        [45, 28.6],
        [40, 29.2],
        [35, 28.6],
        [30, 29],
        [24.6, 28.6],
      ];
      const bobSide = P((p) => {
        p.moveTo(22, 20);
        p.bezierCurveTo(17.6, 30, 18.6, 40, 23.6, 45.6);
        p.quadraticCurveTo(27, 46.6, 28.2, 43.2);
        p.bezierCurveTo(26.2, 36, 26, 28, 28, 22);
        p.closePath();
      });
      return {
        back: [
          P((p) => {
            p.moveTo(21, 18);
            p.bezierCurveTo(15.6, 26, 15, 38, 19, 44.4);
            p.quadraticCurveTo(22.4, 47.4, 26, 45);
            p.lineTo(54, 45);
            p.quadraticCurveTo(57.6, 47.4, 61, 44.4);
            p.bezierCurveTo(65, 38, 64.4, 26, 59, 18);
            p.bezierCurveTo(54, 4, 26, 4, 21, 18);
            p.closePath();
          }),
        ],
        front: capWithBangs(blunt),
        sides: [bobSide, mirror(bobSide)],
        tips: blunt,
      };
    }
    case 3: {
      // Maria-chiquinha
      const tail = P((p) => {
        p.moveTo(23.6, 13.6);
        p.bezierCurveTo(12, 13, 7.6, 30, 11.6, 46);
        p.bezierCurveTo(13.8, 58, 9.6, 66, 12.8, 75);
        p.lineTo(15.6, 69.4);
        p.lineTo(18.2, 73.6);
        p.bezierCurveTo(19.4, 62, 22.4, 52, 20.2, 42);
        p.bezierCurveTo(19, 32, 22, 24, 26.4, 18);
        p.closePath();
      });
      return {
        back: [shortBack, tail, mirror(tail)],
        front: capWithBangs(BANGS_STRAIGHT),
        sides: [sideLock(36), mirror(sideLock(36))],
        ties: [
          [23.8, 15],
          [56.2, 15],
        ],
        tips: BANGS_STRAIGHT,
      };
    }
    case 4: {
      // Coque
      const strand = P((p) => {
        p.moveTo(22.8, 22);
        p.bezierCurveTo(20.8, 30, 21.8, 38, 23.8, 45);
        p.lineTo(25.4, 43.4);
        p.bezierCurveTo(24.6, 36, 24.8, 29, 26.2, 23);
        p.closePath();
      });
      return {
        back: [shortBack, ellipse(40, 4.4, 8.4, 7.4)],
        front: capWithBangs(BANGS_SIDE),
        sides: [strand, mirror(strand)],
        ties: [[40, 10.6]],
        tips: BANGS_SIDE,
      };
    }
    case 5: // Ondulado
      return {
        back: [
          P((p) => {
            p.moveTo(21, 18);
            p.bezierCurveTo(12, 28, 20, 36, 14.6, 46);
            p.bezierCurveTo(10.4, 56, 19, 63, 14.6, 72);
            p.quadraticCurveTo(15, 79, 21.6, 78);
            p.lineTo(26, 73.6);
            p.lineTo(31, 79);
            p.lineTo(40, 75);
            p.lineTo(49, 79);
            p.lineTo(54, 73.6);
            p.lineTo(58.4, 78);
            p.quadraticCurveTo(65, 79, 65.4, 72);
            p.bezierCurveTo(61, 63, 69.6, 56, 65.4, 46);
            p.bezierCurveTo(60, 36, 68, 28, 59, 18);
            p.bezierCurveTo(54, 4, 26, 4, 21, 18);
            p.closePath();
          }),
        ],
        front: capWithBangs(BANGS_SIDE),
        sides: [sideLock(50, true), mirror(sideLock(50, true))],
        tips: BANGS_SIDE,
      };
    default: // Longo liso
      return {
        back: [
          P((p) => {
            p.moveTo(21, 18);
            p.bezierCurveTo(14, 30, 15, 55, 17, 76);
            p.lineTo(23.6, 72.6);
            p.lineTo(30, 77.4);
            p.lineTo(40, 74);
            p.lineTo(50, 77.4);
            p.lineTo(56.4, 72.6);
            p.lineTo(63, 76);
            p.bezierCurveTo(65, 55, 66, 30, 59, 18);
            p.bezierCurveTo(54, 4, 26, 4, 21, 18);
            p.closePath();
          }),
        ],
        front: capWithBangs(BANGS_STRAIGHT),
        sides: [sideLock(48), mirror(sideLock(48))],
        tips: BANGS_STRAIGHT,
      };
  }
}

function maleHair(style: number): HairParts {
  const shortBack = P((p) => {
    p.moveTo(21.6, 20);
    p.bezierCurveTo(19.6, 28, 21, 34, 23, 36);
    p.lineTo(57, 36);
    p.bezierCurveTo(59, 34, 60.4, 28, 58.4, 20);
    p.bezierCurveTo(54, 5, 26, 5, 21.6, 20);
    p.closePath();
  });
  const sideburn = P((p) => {
    p.moveTo(22.4, 22);
    p.lineTo(22.8, 32.4);
    p.lineTo(25, 31);
    p.lineTo(25.6, 24);
    p.closePath();
  });
  const sideburns = [sideburn, mirror(sideburn)];
  const short = [
    [55.4, 27.6],
    [52, 23.2],
    [48.6, 26.6],
    [45, 22.4],
    [41, 26],
    [37, 22.4],
    [33, 26.6],
    [29, 23],
    [25.2, 27],
  ];
  switch (style) {
    case 1: {
      // Espetado
      const spiky = [
        [56, 31.4],
        [52, 24],
        [48, 31.8],
        [44.4, 24],
        [40, 30.4],
        [36, 24],
        [32, 31.8],
        [28, 24],
        [24, 31],
      ];
      return {
        back: [
          shortBack,
          poly([
            [21, 22],
            [13.4, 15],
            [21.6, 13],
            [17.4, 2.6],
            [27.6, 7.6],
            [29.6, -3.2],
            [36.8, 4.6],
            [43, -5],
            [47, 4.6],
            [55, -1.4],
            [55, 9],
            [65, 6],
            [60, 15],
            [67, 19.6],
            [59, 23],
          ]),
        ],
        front: capWithBangs(spiky),
        sides: sideburns,
        tips: spiky,
      };
    }
    case 2: {
      // Franja lateral
      const sweep = [
        [57, 33],
        [54, 28.4],
        [51, 34],
        [48, 27.6],
        [44, 30],
        [40, 25.2],
        [35, 27],
        [30, 23.6],
        [25, 25.6],
      ];
      return { back: [shortBack], front: capWithBangs(sweep), sides: sideburns, tips: sweep };
    }
    case 3: {
      // Médio bagunçado
      const messy = [
        [55.6, 31.2],
        [52.6, 25],
        [49, 30.6],
        [46, 24],
        [42, 29.6],
        [38.6, 23.6],
        [34.6, 29.6],
        [31, 24.6],
        [27, 30.6],
        [24, 26],
      ];
      const lock = poly([
        [22, 20],
        [19.4, 30],
        [21, 41],
        [23.2, 37],
        [24.4, 41.6],
        [26.4, 30],
        [27.6, 24],
      ]);
      return {
        back: [
          P((p) => {
            p.moveTo(21, 18);
            p.bezierCurveTo(16, 28, 17, 40, 20, 47);
            p.lineTo(24, 44);
            p.lineTo(27, 48);
            p.lineTo(53, 48);
            p.lineTo(56, 44);
            p.lineTo(60, 47);
            p.bezierCurveTo(63, 40, 64, 28, 59, 18);
            p.bezierCurveTo(54, 4, 26, 4, 21, 18);
            p.closePath();
          }),
        ],
        front: capWithBangs(messy),
        sides: [lock, mirror(lock)],
        tips: messy,
      };
    }
    case 4: {
      // Rabo caindo no ombro
      const parted = [
        [55.6, 28.6],
        [51.6, 23.4],
        [47, 27.6],
        [43, 21.6],
        [40, 18.4],
        [37, 21.6],
        [33, 27.6],
        [28.4, 23.4],
        [24.4, 28.6],
      ];
      return {
        back: [
          P((p) => {
            p.moveTo(21, 18);
            p.bezierCurveTo(17, 28, 18, 38, 21.4, 42);
            p.lineTo(58.6, 42);
            p.bezierCurveTo(62, 38, 63, 28, 59, 18);
            p.bezierCurveTo(54, 4, 26, 4, 21, 18);
            p.closePath();
          }),
        ],
        overBody: [
          P((p) => {
            p.moveTo(24, 36);
            p.bezierCurveTo(21, 44, 27, 50, 26.4, 58);
            p.bezierCurveTo(26, 63, 28.6, 66, 30.4, 68);
            p.lineTo(31, 63);
            p.lineTo(33.4, 66);
            p.bezierCurveTo(32.6, 58, 31.4, 52, 31.6, 46);
            p.bezierCurveTo(31.6, 42, 29.6, 38, 27, 34);
            p.closePath();
          }),
        ],
        front: capWithBangs(parted),
        sides: sideburns,
        ties: [[27.6, 41.6]],
        tips: parted,
      };
    }
    case 5: // Topete
      return {
        back: [shortBack],
        front: P((p) => {
          p.moveTo(22, 26);
          p.bezierCurveTo(20, 14, 25, 3, 35, 0.6);
          p.bezierCurveTo(44, -1.8, 56, 1.6, 58.6, 10);
          p.bezierCurveTo(55, 8.4, 51, 8.6, 48.4, 10.4);
          p.bezierCurveTo(55, 12.4, 58.6, 18, 58, 26);
          p.lineTo(55.4, 22.4);
          p.quadraticCurveTo(40, 13.6, 24.6, 22.4);
          p.closePath();
        }),
        sides: sideburns,
        tips: [
          [48, 18],
          [40, 16],
          [32, 18],
        ],
      };
    default: // Curto
      return { back: [shortBack], front: capWithBangs(short, 22, 58, 26), sides: sideburns, tips: short };
  }
}

// ---------------------------------------------------------------- desenho completo

/** Desenha o personagem numa prancheta 80×126 ampliada S vezes. */
export function drawHero(look: Look, pose: Pose, S: number): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = Math.round(ART_W * S);
  cv.height = Math.round(ART_H * S);
  const ctx = cv.getContext('2d')!;
  ctx.scale(S, S);
  ctx.translate(0, 8);

  const female = look.sex === 'F';
  const skin = tones(look.skin);
  const hair = tones(look.hairColor);
  const outfit = tones(look.outfit);
  const hp = female ? femaleHair(look.hairStyle) : maleHair(look.hairStyle);
  const up = (pose.sit ? 14 : pose.bob) + DROP;
  const headZoom = () => {
    ctx.translate(40, 44);
    ctx.scale(HEAD_SCALE, HEAD_SCALE);
    ctx.translate(-40, -44);
  };
  const shinePath = shine();

  const paintHair = (path: Path2D, front = false) =>
    paint(ctx, path, hair, { sx: 1.8, sy: 2.4, hi: front ? shinePath : undefined, lw: 1.3 });

  // 1. Cabelo de trás
  ctx.save();
  ctx.translate(0, up);
  headZoom();
  for (const b of hp.back ?? []) paintHair(b);
  ctx.restore();

  // 2. Pernas
  if (pose.sit) sittingLegs(ctx, female, skin);
  else {
    const hipY = female ? 72 : 74;
    const hipX = female ? 4.6 : 5.2;
    withTransform(ctx, 40 - hipX, hipY + DROP + pose.bob * 0.4, pose.legL, () => (ctx.scale(1, LEG_SCALE), female ? legFemale(ctx, skin, pose.liftL) : legMale(ctx, pose.liftL)));
    withTransform(ctx, 40 + hipX, hipY + DROP + pose.bob * 0.4, -pose.legR, () => (ctx.scale(1, LEG_SCALE), female ? legFemale(ctx, skin, pose.liftR) : legMale(ctx, pose.liftR)), true);
  }

  ctx.save();
  ctx.translate(0, up);
  // 3. Tronco e roupa
  if (female) torsoFemale(ctx, skin, outfit);
  else torsoMale(ctx, skin, outfit);
  ctx.save();
  headZoom();
  for (const o of hp.overBody ?? []) paintHair(o);
  ctx.restore();

  // 4. Braços (balançam ao andar)
  const shX = female ? 10 : 12.6;
  const shY = female ? 50 : 50.4;
  const baseAngle = female ? 0.1 : 0.12;
  withTransform(ctx, 40 - shX, shY, baseAngle + pose.armL, () => (female ? armFemale(ctx, skin) : armMale(ctx, skin, outfit)));
  withTransform(ctx, 40 + shX, shY, baseAngle - pose.armR, () => (female ? armFemale(ctx, skin) : armMale(ctx, skin, outfit)), true);

  // 5. Cabeça e rosto (ampliados: proporção chibi)
  headZoom();
  const face = faceShape(female);
  paint(ctx, face, skin, { sx: 2.2, sy: 1.2 });
  eyes(ctx, female, look.eyeColor, hair);
  faceDetails(ctx, female, skin);

  // 6. Sombra da franja na testa
  ctx.save();
  ctx.clip(face);
  ctx.globalAlpha = 0.45;
  ctx.fillStyle = skin.shade;
  ctx.fill(shifted(hp.front, 0.6, 2.2));
  ctx.restore();

  // 7. Cabelo da frente, mechas e laços
  for (const s of hp.sides ?? []) paintHair(s);
  paintHair(hp.front, true);
  strands(ctx, hair, hp.tips);
  for (const [x, y] of hp.ties ?? []) {
    const rib = tones(RIBBON);
    paint(ctx, P((p) => (p.moveTo(x, y), p.lineTo(x - 3.6, y - 2.4), p.lineTo(x - 3.4, y + 2.4), p.closePath())), rib, { sx: 0.5, sy: 0.5, lw: 0.9 });
    paint(ctx, P((p) => (p.moveTo(x, y), p.lineTo(x + 3.6, y - 2.4), p.lineTo(x + 3.4, y + 2.4), p.closePath())), rib, { sx: 0.5, sy: 0.5, lw: 0.9 });
    paint(ctx, ellipse(x, y, 1.3, 1.2), rib, { sx: 0.3, sy: 0.3, lw: 0.8 });
  }
  ctx.restore();
  return cv;
}

/**
 * Versão PIXEL ART "HD" do personagem (o estilo da referência de arte):
 * desenha em alta resolução, reduz para uma grade de pixels de verdade
 * (1 pixel = 1 unidade da prancheta, ~120 px de altura), deixa cada pixel
 * totalmente opaco ou transparente, agrupa as cores em faixas e escurece a
 * borda da silhueta para formar o contorno.
 */
export function drawHeroPixel(look: Look, pose: Pose): HTMLCanvasElement {
  const big = drawHero(look, pose, 4);
  const cv = document.createElement('canvas');
  cv.width = ART_W;
  cv.height = ART_H;
  const ctx = cv.getContext('2d', { willReadFrequently: true })!;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(big, 0, 0, ART_W, ART_H);
  const img = ctx.getImageData(0, 0, ART_W, ART_H);
  const d = img.data;
  const W = ART_W;
  const H = ART_H;
  const solid = new Uint8Array(W * H);
  for (let k = 0; k < W * H; k++) {
    const a = d[k * 4 + 3];
    solid[k] = a >= 110 ? 1 : 0;
    if (!solid[k]) {
      d[k * 4 + 3] = 0;
      continue;
    }
    d[k * 4 + 3] = 255;
    // Agrupa as cores em degraus (visual de paleta, sem degradê liso)
    for (let c = 0; c < 3; c++) d[k * 4 + c] = Math.min(255, Math.round(d[k * 4 + c] / 12) * 12);
  }
  // Contorno: pixel da borda da silhueta fica bem mais escuro (tom do próprio material)
  const LINE = [42, 31, 60];
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const k = y * W + x;
      if (!solid[k]) continue;
      const edge = x === 0 || y === 0 || x === W - 1 || y === H - 1 || !solid[k - 1] || !solid[k + 1] || !solid[k - W] || !solid[k + W];
      if (!edge) continue;
      for (let c = 0; c < 3; c++) d[k * 4 + c] = Math.round(d[k * 4 + c] * 0.38 + LINE[c] * 0.62);
    }
  ctx.putImageData(img, 0, 0);
  return cv;
}

/** Amplia uma imagem de pixel art sem borrar (cada pixel vira um bloco n×n). */
export function upscale(src: HTMLCanvasElement, n: number): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = src.width * n;
  cv.height = src.height * n;
  const ctx = cv.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(src, 0, 0, cv.width, cv.height);
  return cv;
}
