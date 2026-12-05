/**
 * Atmosfera: céu, nuvens, raios de luz, brilho (bloom), desfoque nas bordas,
 * manchas de sol no chão, vaga-lumes, pétalas e vinheta.
 * Tudo aqui é só visual: não afeta nenhuma regra do jogo.
 */
import { Container, Sprite, Texture, Ticker } from 'pixi.js';
import { AdvancedBloomFilter, GodrayFilter, TiltShiftFilter } from 'pixi-filters';
import { Rng } from '../core/rng';
import { radialGlow, smoothTexture } from './pixel';
import { tex } from './assets';

export interface FxToggles {
  bloom: boolean;
  raios: boolean;
  desfoque: boolean;
  particulas: boolean;
}

function verticalGradient(stops: [number, string][]): Texture {
  const cv = document.createElement('canvas');
  cv.width = 4;
  cv.height = 256;
  const ctx = cv.getContext('2d')!;
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  for (const [o, c] of stops) g.addColorStop(o, c);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 4, 256);
  return smoothTexture(cv);
}

interface Particle {
  s: Sprite;
  x: number;
  y: number;
  vx: number;
  vy: number;
  phase: number;
  life: number;
}

export class Atmosphere {
  readonly toggles: FxToggles = { bloom: true, raios: true, desfoque: false, particulas: true };

  private rng = new Rng(1234);
  private sky: Sprite;
  private clouds: { s: Sprite; rx: number; ry: number; speed: number }[] = [];
  private haze: Sprite;
  private vignette: Sprite;
  private sunSpots: Sprite[] = [];
  private fireflies: Particle[] = [];
  private petals: Particle[] = [];
  private petalLayer = new Container();

  // Intensidade dos efeitos (ajuste aqui se ficar forte ou fraco demais)
  private bloom = new AdvancedBloomFilter({ threshold: 0.92, bloomScale: 0.22, brightness: 1.0, blur: 4, quality: 5 });
  private godray = new GodrayFilter({ angle: 28, parallel: true, gain: 0.3, lacunarity: 2.6, alpha: 0.1 });
  private tilt = new TiltShiftFilter({ blur: 3, gradientBlur: 600 });

  private time = 0;
  private w = 1;
  private h = 1;

  constructor(
    private scene: Container,
    private backLayer: Container,
    private lightLayer: Container,
    private airLayer: Container,
    private overlay: Container,
    private mapSize: { w: number; h: number },
    private toWorld: (i: number, j: number) => { x: number; y: number },
  ) {
    // Céu pastel atrás da ilha
    this.sky = new Sprite(
      verticalGradient([
        [0, '#9fd3f0'],
        [0.45, '#c9c3f2'],
        [0.8, '#f6c8d8'],
        [1, '#ffe0bf'],
      ]),
    );
    backLayer.addChild(this.sky);

    // Nuvens suaves (com parallax)
    const cloudTex = radialGlow(128, 'rgba(255,255,255,0.9)', 'rgba(255,255,255,0)', 0.45);
    for (let k = 0; k < 9; k++) {
      const c = new Sprite(cloudTex);
      c.anchor.set(0.5);
      c.alpha = this.rng.range(0.35, 0.7);
      c.scale.set(this.rng.range(2.5, 5), this.rng.range(0.9, 1.5));
      this.clouds.push({ s: c, rx: this.rng.range(0, 1), ry: this.rng.range(0, 1), speed: this.rng.range(5, 14) });
      backLayer.addChild(c);
    }

    // Manchas de sol no chão (luz passando entre as folhas)
    const spotTex = radialGlow(64, 'rgba(255,241,201,1)', 'rgba(255,241,201,0)', 0.3);
    for (let k = 0; k < 14; k++) {
      const s = new Sprite(spotTex);
      s.anchor.set(0.5);
      s.blendMode = 'add';
      const p = toWorld(this.rng.range(1, mapSize.w - 1), this.rng.range(1, mapSize.h - 1));
      s.position.set(p.x, p.y);
      s.scale.set(this.rng.range(0.6, 1.3), this.rng.range(0.3, 0.6));
      s.alpha = 0.15;
      (s as Sprite & { phase: number }).phase = this.rng.range(0, Math.PI * 2);
      this.sunSpots.push(s);
      lightLayer.addChild(s);
    }

    // Vaga-lumes / poeira de luz no ar
    const glowTex = radialGlow(32, 'rgba(255,245,180,1)', 'rgba(255,245,180,0)', 0.15);
    for (let k = 0; k < 34; k++) {
      const s = new Sprite(glowTex);
      s.anchor.set(0.5);
      s.blendMode = 'add';
      s.tint = this.rng.chance(0.3) ? 0xffc8e8 : 0xfff1a0;
      const p = toWorld(this.rng.range(0, mapSize.w), this.rng.range(0, mapSize.h));
      this.fireflies.push({ s, x: p.x, y: p.y - this.rng.range(8, 40), vx: 0, vy: 0, phase: this.rng.range(0, 99), life: 0 });
      airLayer.addChild(s);
    }

    // Pétalas caindo (camada da tela)
    scene.addChild(this.petalLayer);
    for (let k = 0; k < 28; k++) {
      const s = new Sprite(tex('fx.petal', k));
      s.anchor.set(0.5);
      this.petals.push({ s, x: this.rng.range(0, 1), y: this.rng.range(0, 1), vx: 0, vy: 0, phase: this.rng.range(0, 99), life: 0 });
      this.petalLayer.addChild(s);
    }

    // Névoa quente vindo do canto do sol
    const hazeCv = document.createElement('canvas');
    hazeCv.width = hazeCv.height = 256;
    const hctx = hazeCv.getContext('2d')!;
    const hg = hctx.createRadialGradient(0, 0, 0, 0, 0, 300);
    hg.addColorStop(0, 'rgba(255,236,190,0.75)');
    hg.addColorStop(0.5, 'rgba(255,220,180,0.25)');
    hg.addColorStop(1, 'rgba(255,220,180,0)');
    hctx.fillStyle = hg;
    hctx.fillRect(0, 0, 256, 256);
    this.haze = new Sprite(smoothTexture(hazeCv));
    this.haze.blendMode = 'add';
    this.haze.alpha = 0.14;
    overlay.addChild(this.haze);

    // Vinheta (bordas levemente escuras e arroxeadas)
    const vCv = document.createElement('canvas');
    vCv.width = vCv.height = 256;
    const vctx = vCv.getContext('2d')!;
    const vg = vctx.createRadialGradient(128, 128, 60, 128, 128, 182);
    vg.addColorStop(0, 'rgba(42,24,64,0)');
    vg.addColorStop(1, 'rgba(42,24,64,0.55)');
    vctx.fillStyle = vg;
    vctx.fillRect(0, 0, 256, 256);
    this.vignette = new Sprite(smoothTexture(vCv));
    overlay.addChild(this.vignette);

    this.applyFilters();
  }

  applyFilters(): void {
    const f = [];
    if (this.toggles.raios) f.push(this.godray);
    if (this.toggles.bloom) f.push(this.bloom);
    if (this.toggles.desfoque) f.push(this.tilt);
    this.scene.filters = f;
    const on = this.toggles.particulas;
    this.airLayer.visible = on;
    this.petalLayer.visible = on;
  }

  resize(w: number, h: number): void {
    this.w = w;
    this.h = h;
    this.sky.width = w;
    this.sky.height = h;
    this.haze.width = w * 0.9;
    this.haze.height = h * 0.9;
    this.vignette.width = w;
    this.vignette.height = h;
    // Faixa nítida no meio da tela; topo e base ficam levemente desfocados
    this.tilt.start = { x: 0, y: h * 0.52 };
    this.tilt.end = { x: w, y: h * 0.52 };
    this.tilt.gradientBlur = h * 0.9; // bem suave: só um toque de profundidade
  }

  /** camX/camY: deslocamento da câmera (para o parallax das nuvens). zoom: escala da arte. */
  update(ticker: Ticker, camX: number, camY: number, zoom: number): void {
    const dt = ticker.deltaMS / 1000;
    this.time += dt;
    this.godray.time = this.time * 0.18;

    // Nuvens andam devagar e se mexem menos que o mapa (parallax)
    const span = this.w * 1.6;
    for (const c of this.clouds) {
      let px = (c.rx * span + this.time * c.speed - camX * 0.08) % span;
      if (px < 0) px += span;
      c.s.position.set(px - this.w * 0.3, this.h * (0.1 + c.ry * 0.9) - camY * 0.05);
    }

    for (const s of this.sunSpots) {
      const ph = (s as Sprite & { phase: number }).phase;
      s.alpha = 0.06 + 0.04 * Math.sin(this.time * 0.7 + ph);
    }

    if (!this.toggles.particulas) return;

    for (const p of this.fireflies) {
      p.phase += dt;
      p.x += Math.sin(p.phase * 0.7) * dt * 6;
      p.y += Math.cos(p.phase * 0.53) * dt * 4;
      p.s.position.set(p.x, p.y);
      const blink = 0.5 + 0.5 * Math.sin(p.phase * 2.3);
      p.s.alpha = 0.15 + 0.5 * blink;
      p.s.scale.set((0.18 + 0.12 * blink) * 1);
    }

    for (const p of this.petals) {
      p.phase += dt;
      p.x += dt * (0.025 + 0.01 * Math.sin(p.phase));
      p.y += dt * (0.045 + 0.015 * Math.cos(p.phase * 1.3));
      if (p.y > 1.05) {
        p.y = -0.05;
        p.x = this.rng.range(-0.2, 0.9);
      }
      if (p.x > 1.05) p.x = -0.05;
      p.s.position.set(p.x * this.w, p.y * this.h);
      p.s.scale.set(zoom * Math.cos(p.phase * 2.1), zoom);
      p.s.rotation = Math.sin(p.phase * 1.5) * 0.8;
    }
  }
}
