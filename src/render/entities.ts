/**
 * Coisas que ficam em pé no mapa: decoração, o personagem e os slimes.
 * Por enquanto o movimento é só visual (passeio aleatório). Na Etapa 1 o
 * "core" passa a decidir quem luta com quem, e esta parte só mostra.
 */
import { Container, Sprite, Texture } from 'pixi.js';
import { Rng } from '../core/rng';
import { arteDoMonstro, tex, posesDoMonstro, monstroPronto, garantirMonstros } from './assets';
import { MONSTROS } from '../core/farm';
import { toScreen } from './iso';
import { isOnPath, type MapDef } from './ground';
import { radialGlow } from './pixel';
import { limitar } from './area';

const shadowTex = radialGlow(64, 'rgba(59,47,92,1)', 'rgba(59,47,92,0)', 0.45);

export function makeShadow(layer: Container, w: number): Sprite {
  const s = new Sprite(shadowTex);
  s.anchor.set(0.5);
  s.width = w;
  s.height = w * 0.45;
  s.alpha = 0.38;
  layer.addChild(s);
  return s;
}

function place(sprite: Sprite, i: number, j: number): void {
  const p = toScreen(i, j);
  sprite.position.set(Math.round(p.x), Math.round(p.y));
  sprite.zIndex = p.y;
}

// ---------------------------------------------------------------- Decoração

export interface Swaying {
  sprite: Sprite;
  phase: number;
  amount: number;
}

/** Espalha árvores, flores etc. pelo mapa, usando a semente do mapa. */
export function scatterDecor(map: MapDef, entities: Container, shadows: Container): Swaying[] {
  const rng = new Rng(map.semente * 31 + 5);
  const W = map.largura;
  const H = map.altura;
  const cx = W / 2;
  const cy = H / 2;
  const d = map.decoracao;
  const sway: Swaying[] = [];
  const trees: { i: number; j: number }[] = [];

  const free = (i: number, j: number, pathMargin: number, centerRadius: number) =>
    !isOnPath(map, i, j, pathMargin) && Math.hypot(i - cx, j - cy) > centerRadius;

  // Árvores: de preferência perto das bordas, sem encostar umas nas outras
  for (let tries = 0; trees.length < d.arvores && tries < 600; tries++) {
    const i = rng.range(0.6, W - 0.6);
    const j = rng.range(0.6, H - 0.6);
    const edge = Math.min(i, j, W - i, H - j);
    if (edge > 3.5 && !rng.chance(0.25)) continue;
    if (!free(i, j, 0.9, 3.2)) continue;
    if (trees.some((t) => Math.hypot(t.i - i, t.j - j) < 1.9)) continue;
    trees.push({ i, j });
  }
  for (const t of trees) {
    const s = new Sprite(tex('deco.tree', rng.int(0, 99)));
    s.anchor.set(0.5, 0.97);
    place(s, t.i, t.j);
    entities.addChild(s);
    const sh = makeShadow(shadows, 46);
    sh.position.set(s.x + 6, s.y + 1);
    sway.push({ sprite: s, phase: rng.range(0, 9), amount: 0.025 });
  }

  const simple = (key: string, count: number, pathMargin: number, shadowW: number, swayAmt: number) => {
    for (let k = 0, tries = 0; k < count && tries < count * 20; tries++) {
      const i = rng.range(0.3, W - 0.3);
      const j = rng.range(0.3, H - 0.3);
      if (!free(i, j, pathMargin, 1.2)) continue;
      const s = new Sprite(tex(key, rng.int(0, 99)));
      s.anchor.set(0.5, 1);
      if (rng.chance(0.5)) s.scale.x = -1;
      place(s, i, j);
      entities.addChild(s);
      if (shadowW > 0) {
        const sh = makeShadow(shadows, shadowW);
        sh.position.set(s.x + 2, s.y);
      }
      if (swayAmt > 0) sway.push({ sprite: s, phase: rng.range(0, 9), amount: swayAmt });
      k++;
    }
  };
  simple('deco.bush', d.arbustos, 0.5, 24, 0.03);
  simple('deco.rock', d.pedras, 0.2, 14, 0);
  simple('deco.mushroom', d.cogumelos, 0.3, 9, 0);
  simple('deco.tuft', d.tufos, 0.15, 0, 0.12);

  // Flores em grupinhos da mesma cor
  for (let g = 0; g < d.gruposDeFlores; g++) {
    const ci = rng.range(0.5, W - 0.5);
    const cj = rng.range(0.5, H - 0.5);
    const color = rng.int(0, 99);
    const n = rng.int(4, 9);
    for (let k = 0; k < n; k++) {
      const i = ci + rng.range(-0.9, 0.9);
      const j = cj + rng.range(-0.9, 0.9);
      if (i < 0.2 || j < 0.2 || i > W - 0.2 || j > H - 0.2 || !free(i, j, 0.1, 0.8)) continue;
      const s = new Sprite(tex('deco.flower', color));
      s.anchor.set(0.5, 1);
      place(s, i, j);
      entities.addChild(s);
      sway.push({ sprite: s, phase: rng.range(0, 9), amount: 0.15 });
    }
  }
  return sway;
}

/** Faz árvores, flores e tufos balançarem com o vento. */
export function updateSway(list: Swaying[], time: number): void {
  for (const s of list) s.sprite.skew.x = Math.sin(time * 1.3 + s.phase) * s.amount;
}

// ---------------------------------------------------------------- Movimento

export abstract class Walker {
  i: number;
  j: number;
  targetI: number;
  targetJ: number;
  readonly sprite: Sprite;
  readonly shadow: Sprite;

  constructor(i: number, j: number, texture: Texture, shadows: Container, entities: Container, shadowW: number) {
    this.i = this.targetI = i;
    this.j = this.targetJ = j;
    this.sprite = new Sprite(texture);
    this.sprite.anchor.set(0.5, 1);
    entities.addChild(this.sprite);
    this.shadow = makeShadow(shadows, shadowW);
  }

  get moving(): boolean {
    return Math.hypot(this.targetI - this.i, this.targetJ - this.j) > 0.05;
  }

  /** Anda em direção ao alvo. Devolve true se andou neste quadro. */
  protected step(dt: number, speed: number): boolean {
    const di = this.targetI - this.i;
    const dj = this.targetJ - this.j;
    const dist = Math.hypot(di, dj);
    if (dist < 0.05) return false;
    const move = Math.min(dist, speed * dt);
    this.i += (di / dist) * move;
    this.j += (dj / dist) * move;
    // Virar para o lado em que está andando (na tela, x cresce com i - j)
    const sx = di - dj;
    if (Math.abs(sx) > 0.01) this.sprite.scale.x = Math.sign(sx) * Math.abs(this.sprite.scale.x);
    return true;
  }

  /** Empurrãozinho na direção de (toI, toJ): usado para atacar. */
  protected lungeT = 0;
  protected lungeDir = { x: 0, y: 0 };
  lunge(toI: number, toJ: number): void {
    const a = toScreen(this.i, this.j);
    const b = toScreen(toI, toJ);
    const d = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    this.lungeDir = { x: (b.x - a.x) / d, y: (b.y - a.y) / d };
    this.lungeT = 0.18;
    if (Math.abs(b.x - a.x) > 0.5) this.sprite.scale.x = Math.sign(b.x - a.x) * Math.abs(this.sprite.scale.x);
  }

  protected sync(lift = 0, dt = 0): void {
    const p = toScreen(this.i, this.j);
    let ox = 0;
    let oy = 0;
    if (this.lungeT > 0) {
      this.lungeT = Math.max(0, this.lungeT - dt);
      const k = Math.sin((1 - this.lungeT / 0.18) * Math.PI) * 6;
      ox = this.lungeDir.x * k;
      oy = this.lungeDir.y * k;
    }
    p.x += ox;
    p.y += oy;
    this.sprite.position.set(Math.round(p.x), Math.round(p.y - lift));
    this.sprite.zIndex = p.y;
    this.shadow.position.set(Math.round(p.x), Math.round(p.y));
  }

  get screenPos(): { x: number; y: number } {
    return toScreen(this.i, this.j);
  }
}

// ---------------------------------------------------------------- Slime

/** Imagem do monstro: a arte própria dele ou, se não houver, o slime pintado. */
function imagemDoMonstro(id: string, variant: number): Texture {
  return arteDoMonstro(id) ?? tex('mob.slime', variant);
}

/** Tamanho do slime provisório (o Mini Boss é bem maior). Arte própria já vem no tamanho certo. */
function tamanhoDe(id: string): number {
  if (arteDoMonstro(id)) return 1;
  return MONSTROS[id]?.escala ?? 1;
}

function tintaDe(id: string): number {
  if (arteDoMonstro(id) || posesDoMonstro(id)) return 0xffffff; // arte própria já vem com as cores certas
  const t = MONSTROS[id]?.tinta;
  return t ? parseInt(t.slice(1), 16) : 0xffffff;
}

export class Slime extends Walker {
  /** Avisa quando o monstro pousa de um pulo (para a poeira do chão). */
  static aoPousar: ((x: number, y: number, forca: number) => void) | null = null;
  private sombra = 18;
  /** Cor provisória do monstro (até ele ter arte própria). */
  private tinta = 0xffffff;
  /** Multiplicador de tamanho (slime provisório do Mini Boss). */
  private tamanho = 1;
  monsterId: string;
  alive = true;
  /** Parado esperando a luta (não fica pulando por aí). */
  frozen = false;
  /** Bando do mapa a que ele pertence (-1 = sozinho). */
  grupo = -1;
  /** Onde o bando dele mora: passeia por perto (o bando não se espalha). */
  casa: { i: number; j: number } | null = null;
  private wait: number;
  private hopT = -1;
  private squash = 0;
  private hitFlash = 0;
  private dieT = -1;
  private appearT = 1;
  private rng: Rng;

  constructor(
    i: number,
    j: number,
    monsterId: string,
    variant: number,
    seed: number,
    shadows: Container,
    entities: Container,
    private map: MapDef,
  ) {
    super(i, j, imagemDoMonstro(monsterId, variant), shadows, entities, 18);
    // Sombra acompanha o tamanho da imagem (slimes de IA são maiores)
    this.monsterId = monsterId;
    this.tinta = tintaDe(monsterId);
    this.tamanho = tamanhoDe(monsterId);
    this.sombra = Math.max(18, this.sprite.texture.width * 0.85 * this.tamanho);
    this.rng = new Rng(seed);
    this.wait = this.rng.range(0.3, 2.5);
    this.sync();
    // Arte ainda não carregada (monstro de outro mapa, ex.: masmorra): usa o
    // slime até ela chegar e então troca, mantendo o aumento de chefe
    if (!monstroPronto(monsterId)) {
      const base = this.tamanho;
      void garantirMonstros([monsterId]).then(() => {
        if (this.sprite.destroyed || this.monsterId !== monsterId) return;
        const k = this.tamanho / base;
        this.setMonster(monsterId, variant);
        this.tamanho *= k;
        this.sombra *= k;
      });
    }
  }

  /** Deixa o monstro maior (chefe da masmorra). */
  aumentar(k: number): void {
    this.tamanho *= k;
    this.sombra *= k;
  }

  setMonster(id: string, variant: number): void {
    this.monsterId = id;
    this.tinta = tintaDe(id);
    this.sprite.texture = imagemDoMonstro(id, variant);
    this.tamanho = tamanhoDe(id);
    this.sombra = Math.max(18, this.sprite.texture.width * 0.85 * this.tamanho);
  }

  /**
   * Raio do "corpo" no chão, em tiles: ninguém pode ficar dentro do raio de
   * outro (ver separarCorpos). 1 tile de largura ≈ 22,6 px de arte.
   */
  get raio(): number {
    return Math.min(1.2, Math.max(0.3, ((this.sprite.texture.width * this.tamanho) / 2 / 22.6) * 0.75));
  }

  /** Altura do monstro na tela (para a barra de vida e o balão de fala). */
  get altura(): number {
    return this.sprite.texture.height * this.tamanho;
  }

  /** Reação visual ao levar um golpe: pisca, amassa e recua um pouquinho. */
  hit(fromI: number, fromJ: number): void {
    this.hitFlash = 0.18;
    this.squash = 1;
    const di = this.i - fromI;
    const dj = this.j - fromJ;
    const d = Math.hypot(di, dj) || 1;
    const lim = limitar(this.map, this.i + (di / d) * 0.08, this.j + (dj / d) * 0.08);
    this.i = lim.i;
    this.j = lim.j;
    this.targetI = this.i;
    this.targetJ = this.j;
  }

  /** Derrotado: achata e some. */
  die(): void {
    this.alive = false;
    this.frozen = false;
    this.dieT = 0;
  }

  /** Volta a aparecer em outro lugar. */
  respawn(i: number, j: number, id: string, variant: number): void {
    this.i = this.targetI = i;
    this.j = this.targetJ = j;
    this.setMonster(id, variant);
    this.alive = true;
    this.frozen = false;
    this.appearT = 0;
    this.sprite.visible = true;
    this.shadow.visible = true;
    this.hopT = -1;
    this.wait = this.rng.range(0.5, 2);
  }

  update(dt: number): void {
    const sign = Math.sign(this.sprite.scale.x) || 1;

    if (!this.alive) {
      if (this.dieT >= 0) {
        this.dieT += dt;
        const p = Math.min(1, this.dieT / 0.4);
        const poses = posesDoMonstro(this.monsterId);
        if (poses) this.sprite.texture = poses[3];
        this.sprite.scale.set(sign * (1 + p * 0.7) * this.tamanho, (1 - p * 0.85) * this.tamanho);
        this.sprite.alpha = 1 - p;
        this.shadow.alpha = 0.38 * (1 - p);
        if (p >= 1) {
          this.dieT = -1;
          this.sprite.visible = false;
          this.shadow.visible = false;
        }
      }
      return;
    }

    let lift = 0;
    if (this.frozen) {
      this.hopT = -1;
      // Na luta: anda (aos pulinhos) até o personagem para bater de perto
      if (this.step(dt, 3)) lift = Math.abs(Math.sin(performance.now() / 85)) * 4;
    } else if (this.hopT >= 0) {
      this.hopT += dt;
      const p = Math.min(1, this.hopT / 0.5);
      this.step(dt, 1.4);
      lift = Math.sin(p * Math.PI) * 7;
      if (p >= 1) {
        this.hopT = -1;
        this.squash = 1;
        const q = this.screenPos;
        Slime.aoPousar?.(q.x, q.y, 1.5 * this.tamanho);
        this.wait = this.rng.range(0.6, 2.8);
      }
    } else {
      this.wait -= dt;
      if (this.wait <= 0) {
        const c = this.casa && Math.hypot(this.i - this.casa.i, this.j - this.casa.j) > 1.3 ? this.casa : this;
        const alvo = limitar(this.map, c.i + this.rng.range(-1, 1), c.j + this.rng.range(-1, 1), 0.8);
        this.targetI = alvo.i;
        this.targetJ = alvo.j;
        this.hopT = 0;
        this.squash = -0.6; // estica antes de pular
      }
    }

    // Aparecer (cresce do chão)
    let grow = 1;
    if (this.appearT < 0.4) {
      this.appearT += dt;
      grow = Math.min(1, this.appearT / 0.4);
    }
    // Achatar/esticar (squash & stretch) + respiração quando parado
    this.squash *= Math.pow(0.0005, dt);
    const breath = this.frozen ? Math.sin(performance.now() / 180) * 0.05 : 0;
    const k = grow * this.tamanho;
    // Poses desenhadas (se houver): agacha antes e depois do pulo, estica no ar, faz careta ao apanhar
    const poses = posesDoMonstro(this.monsterId);
    let amassa = this.squash;
    if (poses) {
      let q = 0;
      if (this.hitFlash > 0) q = 3;
      else if (this.hopT >= 0) q = this.hopT < 0.1 ? 1 : 2;
      else if (this.squash > 0.45) q = 1;
      this.sprite.texture = poses[q];
      amassa *= 0.35; // o desenho já amassa; o código só dá o toque final
    }
    this.sprite.scale.set(sign * (1 + amassa * 0.22) * k, (1 - amassa * 0.2 + breath) * k);
    this.sprite.alpha = grow;
    this.shadow.alpha = 0.38 * grow;
    this.hitFlash = Math.max(0, this.hitFlash - dt);
    this.sprite.tint = this.hitFlash > 0 ? 0xffb0c0 : this.tinta;
    this.shadow.scale.set((this.sombra / 64) * (1 - lift / 20), (this.sombra / 64) * 0.45 * (1 - lift / 20));
    this.sync(lift, dt);
  }
}

// ---------------------------------------------------------------- Espaço de cada um

/** Um corpo no chão: posição, raio e quanto ele "cede" quando esbarra (0 = não se mexe). */
export interface Corpo {
  w: Walker;
  raio: number;
  cede: number;
}

/**
 * NINGUÉM OCUPA O MESMO ESPAÇO: se dois corpos se sobrepõem, empurra um para
 * longe do outro (quem "cede" mais se mexe mais). Roda a cada quadro.
 */
export function separarCorpos(corpos: Corpo[], map: MapDef): void {
  for (let a = 0; a < corpos.length; a++) {
    for (let b = a + 1; b < corpos.length; b++) {
      const A = corpos[a];
      const Bc = corpos[b];
      let di = Bc.w.i - A.w.i;
      let dj = Bc.w.j - A.w.j;
      let d = Math.hypot(di, dj);
      const min = A.raio + Bc.raio;
      if (d >= min) continue;
      if (d < 1e-4) {
        // Exatamente no mesmo lugar: separa para os lados
        di = 1;
        dj = -1;
        d = Math.SQRT2;
      }
      const total = A.cede + Bc.cede;
      if (total <= 0) continue;
      const falta = min - d;
      const ui = di / d;
      const uj = dj / d;
      mover(A.w, -ui * falta * (A.cede / total), -uj * falta * (A.cede / total), map);
      mover(Bc.w, ui * falta * (Bc.cede / total), uj * falta * (Bc.cede / total), map);
    }
  }
}

function mover(w: Walker, di: number, dj: number, map: MapDef): void {
  if (!di && !dj) return;
  const { i: ni, j: nj } = limitar(map, w.i + di, w.j + dj);
  // O destino anda junto, para ninguém tentar voltar para dentro do outro
  w.targetI += ni - w.i;
  w.targetJ += nj - w.j;
  w.i = ni;
  w.j = nj;
}
