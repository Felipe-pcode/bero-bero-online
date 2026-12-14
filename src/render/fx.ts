/**
 * Efeitos rápidos: números de dano coloridos, faíscas, corte da arma,
 * coluna de luz ao subir de nível e a marca de clique.
 */
import { Container, Graphics, Point, Sprite, Text, TextStyle } from 'pixi.js';
import { radialGlow, smoothTexture } from './pixel';

/** Tipos de número. As cores ficam aqui num lugar só, fácil de ajustar. */
export const DAMAGE_STYLES = {
  normal: { fill: '#ffffff', size: 30, stroke: '#3b2f5c' },
  critico: { fill: '#ffd84a', size: 46, stroke: '#3b2f5c' },
  fogo: { fill: '#ff8a4a', size: 32, stroke: '#3b2f5c' },
  agua: { fill: '#6ac8ff', size: 32, stroke: '#3b2f5c' },
  cura: { fill: '#7dff9a', size: 32, stroke: '#24543a' },
  recebido: { fill: '#ff7b7b', size: 26, stroke: '#4a1f2c' },
  errou: { fill: '#d8d2e8', size: 20, stroke: '#3b2f5c' },
  xp: { fill: '#d9c2ff', size: 18, stroke: '#3b2f5c' },
  // Itens que caem (cor da raridade)
  item_comum: { fill: '#f4efe4', size: 16, stroke: '#3b2f5c' },
  item_incomum: { fill: '#8de08a', size: 17, stroke: '#1f4a2a' },
  item_raro: { fill: '#7cc4ff', size: 20, stroke: '#1d3560' },
  item_epico: { fill: '#d39bff', size: 24, stroke: '#3e1f60' },
  item_lendario: { fill: '#ffe066', size: 27, stroke: '#5a4410' },
  item_mitico: { fill: '#ff5a48', size: 28, stroke: '#5a1010' },
  item_divino: { fill: '#dff4ff', size: 32, stroke: '#3a5ab0' },
} as const;
export type DamageKind = keyof typeof DAMAGE_STYLES;

const FONT = '"Trebuchet MS", "Arial Rounded MT Bold", Verdana, sans-serif';

interface Floating {
  node: Container;
  anchor: Point; // posição no mundo
  t: number;
  vx: number;
  life: number;
  rise: number;
}

interface Spark {
  s: Sprite;
  x: number;
  y: number;
  vx: number;
  vy: number;
  t: number;
  life: number;
}

function pillarTexture() {
  const cv = document.createElement('canvas');
  cv.width = 32;
  cv.height = 128;
  const ctx = cv.getContext('2d')!;
  const h = ctx.createLinearGradient(0, 0, 32, 0);
  h.addColorStop(0, 'rgba(255,230,150,0)');
  h.addColorStop(0.5, 'rgba(255,240,190,1)');
  h.addColorStop(1, 'rgba(255,230,150,0)');
  ctx.fillStyle = h;
  ctx.fillRect(0, 0, 32, 128);
  ctx.globalCompositeOperation = 'destination-in';
  const v = ctx.createLinearGradient(0, 0, 0, 128);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(0.7, 'rgba(0,0,0,1)');
  v.addColorStop(1, 'rgba(0,0,0,0.6)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, 32, 128);
  return smoothTexture(cv);
}

export class Effects {
  private floats: Floating[] = [];
  private sparks: Spark[] = [];
  private timed: { node: Container; t: number; life: number; tick: (p: number, node: Container) => void }[] = [];
  private sparkTex = radialGlow(32, 'rgba(255,250,220,1)', 'rgba(255,250,220,0)', 0.2);
  private pillarTex = pillarTexture();
  private fumacaTex = radialGlow(32, 'rgba(255,255,255,0.95)', 'rgba(255,255,255,0)', 0.35);
  /** Cor da poeira do chão deste mapa (terra, pedra, areia…). */
  corPoeira = 0xe0d2b0;

  /**
   * Poeira do chão: nuvenzinhas que saem dos pés ao andar, ao pousar de um
   * pulo ou ao cair. Ficam no chão (atrás dos corpos) e somem rápido.
   * forca: 1 = um passo; 2–3 = pouso/queda.
   */
  poeira(worldX: number, worldY: number, forca = 1, lado = 0): void {
    const n = forca >= 2 ? 6 : 2;
    for (let k = 0; k < n; k++) {
      const s = new Sprite(this.fumacaTex);
      s.anchor.set(0.5);
      s.tint = this.corPoeira;
      const ang = forca >= 2 ? (k / n) * Math.PI * 2 + Math.random() * 0.5 : Math.PI + (Math.random() - 0.5) * 1.2;
      const v = (forca >= 2 ? 16 : 7) * (0.7 + Math.random() * 0.6);
      const vx = Math.cos(ang) * v - lado * 4;
      const vy = Math.sin(ang) * v * 0.45;
      const tam = (forca >= 2 ? 0.32 : 0.22) * (0.8 + Math.random() * 0.4);
      s.position.set(worldX + (Math.random() - 0.5) * 6, worldY);
      this.groundLayer.addChild(s);
      const x0 = s.x;
      const y0 = s.y;
      const life = 0.45 + Math.random() * 0.25;
      this.timed.push({
        node: s,
        t: 0,
        life,
        tick: (p, node) => {
          const e = 1 - (1 - p) * (1 - p);
          node.position.set(x0 + vx * e * life, y0 + vy * e * life - 5 * p);
          node.scale.set(tam * (1 + p * 1.4), tam * 0.6 * (1 + p * 1.4));
          node.alpha = 0.55 * (1 - p);
        },
      });
    }
  }

  constructor(
    private screenLayer: Container,
    private worldFxLayer: Container,
    private groundLayer: Container,
    private world: Container,
  ) {}

  /** Número flutuante saindo de um ponto do mundo. */
  damage(worldX: number, worldY: number, amount: number | string, kind: DamageKind): void {
    const st = DAMAGE_STYLES[kind];
    const node = new Container();
    const label =
      typeof amount === 'string'
        ? amount
        : kind === 'cura'
          ? `+${amount}`
          : kind === 'xp'
            ? `+${amount} XP`
            : kind === 'critico'
              ? `${amount}!`
              : `${amount}`;
    const text = new Text({
      text: label,
      style: new TextStyle({
        fontFamily: FONT,
        fontWeight: '900',
        fontSize: st.size,
        fill: st.fill,
        stroke: { color: st.stroke, width: kind === 'critico' ? 7 : 5, join: 'round' },
        dropShadow: { color: '#2a1840', alpha: 0.45, distance: 3, blur: 2, angle: Math.PI / 2 },
      }),
    });
    text.anchor.set(0.5);
    node.addChild(text);
    if (kind === 'critico') {
      const tag = new Text({
        text: 'CRÍTICO',
        style: new TextStyle({
          fontFamily: FONT,
          fontWeight: '900',
          fontSize: 13,
          fill: '#fff6d0',
          stroke: { color: '#b0462a', width: 4, join: 'round' },
          letterSpacing: 2,
        }),
      });
      tag.anchor.set(0.5);
      tag.y = -28;
      node.addChild(tag);
    }
    this.screenLayer.addChild(node);
    const slow = kind === 'xp';
    this.floats.push({
      node,
      anchor: new Point(worldX, worldY),
      t: 0,
      vx: slow ? 0 : (Math.random() - 0.5) * 60,
      life: kind === 'critico' ? 1.3 : slow ? 1.4 : 1.0,
      rise: slow ? 45 : 70,
    });
  }

  /** Estrelinhas de luz saindo do ponto de impacto (coordenadas do mundo). */
  burst(worldX: number, worldY: number, color = 0xfff1a0, n = 10, speed = 1): void {
    for (let k = 0; k < n; k++) {
      const s = new Sprite(this.sparkTex);
      s.anchor.set(0.5);
      s.blendMode = 'add';
      s.tint = color;
      const a = Math.random() * Math.PI * 2;
      const sp = (25 + Math.random() * 45) * speed;
      this.worldFxLayer.addChild(s);
      this.sparks.push({ s, x: worldX, y: worldY, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.6 - 20, t: 0, life: 0.35 + Math.random() * 0.3 });
    }
  }

  /** Arco branco do golpe da arma. dir = 1 (para a direita) ou -1. */
  slash(worldX: number, worldY: number, dir: number, crit: boolean): void {
    const g = new Graphics();
    g.position.set(worldX, worldY);
    g.blendMode = 'add';
    this.worldFxLayer.addChild(g);
    const r = crit ? 13 : 10;
    const start = Math.random() * 0.6 - 0.3;
    this.timed.push({
      node: g,
      t: 0,
      life: 0.18,
      tick: (p) => {
        g.clear();
        const a0 = -2.2 + start;
        const a1 = a0 + 2.6 * Math.min(1, p * 1.6);
        g.arc(0, 0, r, a0, a1).stroke({ color: crit ? 0xffe27a : 0xffffff, width: crit ? 3 : 2, alpha: 1 - p });
        g.scale.set(dir, 0.75);
      },
    });
  }

  /** Coluna de luz dourada + texto grande, ao subir de nível. */
  levelUp(worldX: number, worldY: number, title: string, color: string, glow = 0xfff0b0): void {
    const pillar = new Sprite(this.pillarTex);
    pillar.anchor.set(0.5, 1);
    pillar.position.set(worldX, worldY + 2);
    pillar.blendMode = 'add';
    pillar.tint = glow;
    this.worldFxLayer.addChild(pillar);
    this.timed.push({
      node: pillar,
      t: 0,
      life: 1.4,
      tick: (p) => {
        pillar.scale.set(0.9 * (1 - p * 0.5), 0.6 + p * 0.3);
        pillar.alpha = p < 0.15 ? p / 0.15 : 1 - (p - 0.15) / 0.85;
      },
    });
    this.burst(worldX, worldY - 16, glow, 22, 1.4);

    const text = new Text({
      text: title,
      style: new TextStyle({
        fontFamily: FONT,
        fontWeight: '900',
        fontSize: 34,
        fill: color,
        stroke: { color: '#3b2f5c', width: 7, join: 'round' },
        dropShadow: { color: '#2a1840', alpha: 0.5, distance: 3, blur: 3, angle: Math.PI / 2 },
        letterSpacing: 1,
      }),
    });
    text.anchor.set(0.5);
    this.screenLayer.addChild(text);
    this.floats.push({ node: text, anchor: new Point(worldX, worldY - 40), t: 0, vx: 0, life: 2.0, rise: 30 });
  }

  /** Anel que se expande no chão. */
  ring(worldX: number, worldY: number, color = 0xfff6d0): void {
    const g = new Graphics();
    g.position.set(worldX, worldY);
    this.groundLayer.addChild(g);
    this.timed.push({
      node: g,
      t: 0,
      life: 0.45,
      tick: (p) => {
        g.clear();
        g.ellipse(0, 0, 4 + 14 * p, (4 + 14 * p) / 2).stroke({ color, width: 1.5, alpha: 1 - p });
      },
    });
  }

  /** Camada dos efeitos no mundo (para as animações das habilidades). */
  get camada(): Container {
    return this.worldFxLayer;
  }

  /** Anima um nó por "life" segundos (p vai de 0 a 1); some no fim. */
  animar(node: Container, life: number, tick: (p: number, node: Container) => void, noChao = false): void {
    (noChao ? this.groundLayer : this.worldFxLayer).addChild(node);
    tick(0, node);
    this.timed.push({ node, t: 0, life, tick });
  }

  update(dt: number): void {
    for (let k = this.floats.length - 1; k >= 0; k--) {
      const f = this.floats[k];
      f.t += dt;
      const p = f.t / f.life;
      const g = this.world.toGlobal(f.anchor);
      // Sobe rápido e desacelera, com um leve desvio para o lado
      const rise = f.rise * (1 - Math.pow(1 - Math.min(1, p * 1.4), 3));
      f.node.position.set(g.x + f.vx * p, g.y - 30 - rise);
      const pop = f.t < 0.12 ? 0.4 + (f.t / 0.12) * 1.0 : f.t < 0.22 ? 1.4 - ((f.t - 0.12) / 0.1) * 0.4 : 1;
      f.node.scale.set(pop);
      f.node.alpha = p < 0.65 ? 1 : 1 - (p - 0.65) / 0.35;
      if (p >= 1) {
        f.node.destroy({ children: true });
        this.floats.splice(k, 1);
      }
    }
    for (let k = this.sparks.length - 1; k >= 0; k--) {
      const s = this.sparks[k];
      s.t += dt;
      s.vy += 90 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.s.position.set(s.x, s.y);
      const p = s.t / s.life;
      s.s.scale.set(0.35 * (1 - p) + 0.05);
      s.s.alpha = 1 - p;
      if (p >= 1) {
        s.s.destroy();
        this.sparks.splice(k, 1);
      }
    }
    for (let k = this.timed.length - 1; k >= 0; k--) {
      const t = this.timed[k];
      t.t += dt;
      const p = Math.min(1, t.t / t.life);
      t.tick(p, t.node);
      if (p >= 1) {
        t.node.destroy();
        this.timed.splice(k, 1);
      }
    }
  }
}
