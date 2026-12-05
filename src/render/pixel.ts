/**
 * Ferramentas para desenhar pixel art por código.
 * Tudo que é gerado aqui é PROVISÓRIO: depois pode ser trocado por PNGs
 * (ver src/data/assets.json e o README).
 */
import { Texture } from 'pixi.js';

type RGB = [number, number, number];

export function hex(c: string): RGB {
  const n = parseInt(c.replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Mistura duas cores. t=0 -> a, t=1 -> b */
export function mix(a: string, b: string, t: number): string {
  const ca = hex(a);
  const cb = hex(b);
  const r = ca.map((v, i) => Math.round(v + (cb[i] - v) * t));
  return '#' + r.map((v) => v.toString(16).padStart(2, '0')).join('');
}

/** Uma "tela" pequena onde cada posição é um pixel colorido ou vazio. */
export class PixelCanvas {
  readonly w: number;
  readonly h: number;
  private px: (string | null)[];

  constructor(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.px = new Array(w * h).fill(null);
  }

  set(x: number, y: number, c: string | null): void {
    x = Math.round(x);
    y = Math.round(y);
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    this.px[y * this.w + x] = c;
  }

  get(x: number, y: number): string | null {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return null;
    return this.px[y * this.w + x];
  }

  rect(x: number, y: number, w: number, h: number, c: string): void {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c);
  }

  /**
   * Preenche uma elipse. A função de cor recebe a "normal" do ponto
   * (nx, ny de -1 a 1) para fazer sombreamento.
   */
  ellipse(
    cx: number,
    cy: number,
    rx: number,
    ry: number,
    color: string | ((nx: number, ny: number, x: number, y: number) => string | null),
  ): void {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const nx = (x + 0.5 - cx) / rx;
        const ny = (y + 0.5 - cy) / ry;
        if (nx * nx + ny * ny <= 1) {
          const c = typeof color === 'string' ? color : color(nx, ny, x, y);
          if (c) this.set(x, y, c);
        }
      }
    }
  }

  /** Contorno de 1 pixel ao redor de tudo que já foi desenhado. */
  outline(c: string, diagonals = false): void {
    const add: [number, number][] = [];
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        if (this.get(x, y)) continue;
        const n =
          this.get(x - 1, y) || this.get(x + 1, y) || this.get(x, y - 1) || this.get(x, y + 1) ||
          (diagonals &&
            (this.get(x - 1, y - 1) || this.get(x + 1, y - 1) || this.get(x - 1, y + 1) || this.get(x + 1, y + 1)));
        if (n) add.push([x, y]);
      }
    }
    for (const [x, y] of add) this.set(x, y, c);
  }

  /** Move tudo que foi desenhado para baixo (o que sair da tela some). */
  shiftDown(dy: number): void {
    for (let y = this.h - 1; y >= 0; y--) {
      for (let x = 0; x < this.w; x++) this.px[y * this.w + x] = y - dy >= 0 ? this.px[(y - dy) * this.w + x] : null;
    }
  }

  /**
   * Contorno "seletivo": cada pixel do contorno é uma versão escura da cor
   * vizinha (cabelo rosa ganha contorno vinho, pele ganha marrom...).
   * Fica mais suave e caprichado que um contorno de cor única.
   */
  outlineSelective(dark: string, amount = 0.6): void {
    const add: [number, number, string][] = [];
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        if (this.get(x, y)) continue;
        const n = this.get(x, y - 1) || this.get(x - 1, y) || this.get(x + 1, y) || this.get(x, y + 1);
        if (n) add.push([x, y, mix(n, dark, amount)]);
      }
    }
    for (const [x, y, c] of add) this.set(x, y, c);
  }

  toCanvas(): HTMLCanvasElement {
    const cv = document.createElement('canvas');
    cv.width = this.w;
    cv.height = this.h;
    const ctx = cv.getContext('2d')!;
    const img = ctx.createImageData(this.w, this.h);
    for (let i = 0; i < this.px.length; i++) {
      const c = this.px[i];
      if (!c) continue;
      const [r, g, b] = hex(c);
      img.data[i * 4] = r;
      img.data[i * 4 + 1] = g;
      img.data[i * 4 + 2] = b;
      img.data[i * 4 + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    return cv;
  }

  toTexture(): Texture {
    return pixelTexture(this.toCanvas());
  }
}

/** Textura com pixels "duros" (sem borrar ao aumentar). */
export function pixelTexture(cv: HTMLCanvasElement): Texture {
  const t = Texture.from(cv);
  t.source.scaleMode = 'nearest';
  return t;
}

/** Textura suave (para luz, brilho e sombras). */
export function smoothTexture(cv: HTMLCanvasElement): Texture {
  const t = Texture.from(cv);
  t.source.scaleMode = 'linear';
  return t;
}

/** Círculo com degradê do centro (cor) para a borda (transparente). */
export function radialGlow(size: number, inner = 'rgba(255,255,255,1)', outer = 'rgba(255,255,255,0)', mid = 0.25): Texture {
  const cv = document.createElement('canvas');
  cv.width = cv.height = size;
  const ctx = cv.getContext('2d')!;
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, inner);
  g.addColorStop(mid, inner.replace(/[\d.]+\)$/, '0.55)'));
  g.addColorStop(1, outer);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return smoothTexture(cv);
}
