/**
 * CENÁRIO DE VERDADE (cidade): a pintura vira um lugar onde se anda.
 *
 * Tudo é marcado no JSON do mapa em FRAÇÕES DA PINTURA (0 a 1, da esquerda
 * para a direita e de cima para baixo), o mesmo jeito de ler a imagem:
 *  - chao:        contorno do chão onde se anda (praça, ruas, ponte)
 *  - obstaculos:  o que ocupa o chão (fonte, postes, floreiras): não dá para passar
 *  - frentes:     pedaços da pintura que ficam NA FRENTE do personagem quando ele
 *                 está atrás deles (base = linha do chão do objeto)
 *  - saidas:      lugares que levam a outro mapa (ex.: o portão)
 *
 * O jogo monta uma grade do chão: o personagem não atravessa nada, o clique
 * acha um caminho que desvia, e ele passa atrás da fonte, dos postes e do portão.
 */
import { Container, Sprite, Texture } from 'pixi.js';
import { toScreen, toTile } from './iso';

type Ponto = [number, number];

export interface Obstaculo {
  /** Polígono (lista de pontos) ou elipse (centro + raios). */
  p?: Ponto[];
  c?: Ponto;
  r?: Ponto;
}

export interface Frente {
  p: Ponto[];
  /** Linha do chão do objeto (fração da altura da pintura). */
  base: number;
}

export interface Saida {
  p: Ponto[];
  mapa: string;
}

export interface CenarioDef {
  chao: Ponto[];
  obstaculos?: Obstaculo[];
  frentes?: Frente[];
  saidas?: Saida[];
}

/** Retângulo da pintura no mundo. */
export interface Moldura {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Tamanho de cada quadradinho da grade (em pixels do mundo). */
const CELULA = 5;
/** "Grossura" do personagem: fica essa distância longe das paredes. */
const FOLGA = 7;

export class Cenario {
  private cols: number;
  private rows: number;
  private livreGrade: Uint8Array;
  private saidas: { mascara: Uint8Array; mapa: string }[] = [];
  /** Pedaços da pintura que ficam na frente (para ficarem transparentes com o personagem atrás). */
  private frentes: { sp: Sprite; base: number }[] = [];

  constructor(
    private def: CenarioDef,
    private M: Moldura,
  ) {
    this.cols = Math.ceil(M.w / CELULA);
    this.rows = Math.ceil(M.h / CELULA);
    // Desenha o chão e os obstáculos numa tela do tamanho da grade
    const c = document.createElement('canvas');
    c.width = this.cols;
    c.height = this.rows;
    const g = c.getContext('2d', { willReadFrequently: true })!;
    const px = (u: number) => (u * M.w) / CELULA;
    const py = (v: number) => (v * M.h) / CELULA;
    const caminho = (pts: Ponto[]) => {
      g.beginPath();
      pts.forEach(([u, v], k) => (k ? g.lineTo(px(u), py(v)) : g.moveTo(px(u), py(v))));
      g.closePath();
    };
    g.fillStyle = '#fff';
    caminho(def.chao);
    g.fill();
    // Margem nas bordas do chão
    g.strokeStyle = '#000';
    g.lineWidth = (FOLGA * 2) / CELULA;
    caminho(def.chao);
    g.stroke();
    g.fillStyle = '#000';
    for (const o of def.obstaculos ?? []) {
      if (o.p) caminho(o.p);
      else if (o.c && o.r) {
        g.beginPath();
        g.ellipse(px(o.c[0]), py(o.c[1]), px(o.r[0]), py(o.r[1]), 0, 0, Math.PI * 2);
      } else continue;
      g.fill();
      g.stroke();
    }
    const dados = g.getImageData(0, 0, this.cols, this.rows).data;
    this.livreGrade = new Uint8Array(this.cols * this.rows);
    for (let k = 0; k < this.livreGrade.length; k++) this.livreGrade[k] = dados[k * 4] > 128 ? 1 : 0;
    // Saídas
    for (const s of def.saidas ?? []) {
      g.clearRect(0, 0, this.cols, this.rows);
      g.fillStyle = '#fff';
      caminho(s.p);
      g.fill();
      const d = g.getImageData(0, 0, this.cols, this.rows).data;
      const m = new Uint8Array(this.cols * this.rows);
      for (let k = 0; k < m.length; k++) m[k] = d[k * 4] > 128 ? 1 : 0;
      this.saidas.push({ mascara: m, mapa: s.mapa });
    }
  }

  /** Marca um corpo parado (ex.: um NPC) como obstáculo: ninguém passa por cima dele. */
  bloquear(i: number, j: number, rx = 11, ry = 6): void {
    const p = toScreen(i, j);
    const ex = rx + FOLGA;
    const ey = ry + FOLGA * 0.6;
    for (let y = p.y - ey; y <= p.y + ey; y += CELULA / 2)
      for (let x = p.x - ex; x <= p.x + ex; x += CELULA / 2) {
        if (((x - p.x) / ex) ** 2 + ((y - p.y) / ey) ** 2 > 1) continue;
        const [cx, cy] = this.celula(x, y);
        if (cx >= 0 && cy >= 0 && cx < this.cols && cy < this.rows) this.livreGrade[cy * this.cols + cx] = 0;
      }
  }

  /** Só para testes: pinta de verde onde se anda e de vermelho o resto. */
  desenhoDaGrade(): Sprite {
    const c = document.createElement('canvas');
    c.width = this.cols;
    c.height = this.rows;
    const g = c.getContext('2d')!;
    const im = g.createImageData(this.cols, this.rows);
    for (let k = 0; k < this.livreGrade.length; k++) {
      const l = this.livreGrade[k];
      im.data.set(l ? [40, 220, 90, 90] : [230, 40, 40, 70], k * 4);
    }
    g.putImageData(im, 0, 0);
    const sp = new Sprite(Texture.from(c));
    sp.position.set(this.M.x, this.M.y);
    sp.scale.set(CELULA);
    return sp;
  }

  /** Ponto da pintura (frações) → ponto do mundo. */
  pontoMundo(u: number, v: number): { x: number; y: number } {
    return { x: this.M.x + u * this.M.w, y: this.M.y + v * this.M.h };
  }

  /** Ponto da pintura (frações) → tile. */
  tileDe(u: number, v: number): { i: number; j: number } {
    return toTile(this.M.x + u * this.M.w, this.M.y + v * this.M.h);
  }

  private celula(x: number, y: number): [number, number] {
    return [Math.floor((x - this.M.x) / CELULA), Math.floor((y - this.M.y) / CELULA)];
  }

  private livreCel(cx: number, cy: number): boolean {
    return cx >= 0 && cy >= 0 && cx < this.cols && cy < this.rows && this.livreGrade[cy * this.cols + cx] === 1;
  }

  /** Dá para ficar neste ponto do mundo? */
  livre(x: number, y: number): boolean {
    const [cx, cy] = this.celula(x, y);
    return this.livreCel(cx, cy);
  }

  /** Dá para ficar neste tile? */
  livreTile(i: number, j: number): boolean {
    const p = toScreen(i, j);
    return this.livre(p.x, p.y);
  }

  /** Mapa da saída em que o ponto está (ou null). */
  saidaEm(i: number, j: number): string | null {
    const p = toScreen(i, j);
    const [cx, cy] = this.celula(p.x, p.y);
    if (cx < 0 || cy < 0 || cx >= this.cols || cy >= this.rows) return null;
    for (const s of this.saidas) if (s.mascara[cy * this.cols + cx]) return s.mapa;
    return null;
  }

  /** Ponto livre mais perto (procura em anéis). */
  private maisPerto(cx: number, cy: number): [number, number] | null {
    if (this.livreCel(cx, cy)) return [cx, cy];
    for (let r = 1; r < 60; r++)
      for (let dy = -r; dy <= r; dy++)
        for (let dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
          if (this.livreCel(cx + dx, cy + dy)) return [cx + dx, cy + dy];
        }
    return null;
  }

  /** Dá para ir em linha reta de a até b sem bater em nada? */
  private linhaLivre(ax: number, ay: number, bx: number, by: number): boolean {
    const n = Math.ceil(Math.hypot(bx - ax, by - ay) * 2);
    for (let k = 1; k <= n; k++) {
      const t = k / n;
      if (!this.livreCel(Math.round(ax + (bx - ax) * t), Math.round(ay + (by - ay) * t))) return false;
    }
    return true;
  }

  /**
   * Caminho (lista de tiles) do ponto (i0, j0) até perto de (i1, j1), desviando
   * do que houver no meio. Vazio se não houver jeito.
   */
  caminho(i0: number, j0: number, i1: number, j1: number): { i: number; j: number }[] {
    const a = toScreen(i0, j0);
    const b = toScreen(i1, j1);
    const ini = this.maisPerto(...this.celula(a.x, a.y));
    const fim = this.maisPerto(...this.celula(b.x, b.y));
    if (!ini || !fim) return [];
    const W = this.cols;
    const alvo = fim[1] * W + fim[0];
    const comeco = ini[1] * W + ini[0];
    // A* em 8 direções
    const custo = new Float32Array(W * this.rows).fill(Infinity);
    const veio = new Int32Array(W * this.rows).fill(-1);
    const fechado = new Uint8Array(W * this.rows);
    const h = (k: number) => Math.hypot((k % W) - fim[0], Math.floor(k / W) - fim[1]);
    const fila: [number, number][] = []; // [prioridade, célula]
    const por = (item: [number, number]) => {
      fila.push(item);
      let k = fila.length - 1;
      while (k > 0) {
        const pai = (k - 1) >> 1;
        if (fila[pai][0] <= fila[k][0]) break;
        [fila[pai], fila[k]] = [fila[k], fila[pai]];
        k = pai;
      }
    };
    const tirar = (): [number, number] => {
      const topo = fila[0];
      const ult = fila.pop()!;
      if (fila.length) {
        fila[0] = ult;
        let k = 0;
        for (;;) {
          const l = k * 2 + 1;
          const r = l + 1;
          let m = k;
          if (l < fila.length && fila[l][0] < fila[m][0]) m = l;
          if (r < fila.length && fila[r][0] < fila[m][0]) m = r;
          if (m === k) break;
          [fila[m], fila[k]] = [fila[k], fila[m]];
          k = m;
        }
      }
      return topo;
    };
    custo[comeco] = 0;
    por([h(comeco), comeco]);
    const viz: [number, number, number][] = [
      [1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1],
      [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2],
    ];
    let achou = false;
    while (fila.length) {
      const [, k] = tirar();
      if (fechado[k]) continue;
      fechado[k] = 1;
      if (k === alvo) {
        achou = true;
        break;
      }
      const x = k % W;
      const y = Math.floor(k / W);
      for (const [dx, dy, c] of viz) {
        const nx = x + dx;
        const ny = y + dy;
        if (!this.livreCel(nx, ny)) continue;
        // Não corta quina na diagonal
        if (dx && dy && (!this.livreCel(x + dx, y) || !this.livreCel(x, y + dy))) continue;
        const n = ny * W + nx;
        const novo = custo[k] + c;
        if (novo < custo[n]) {
          custo[n] = novo;
          veio[n] = k;
          por([novo + h(n), n]);
        }
      }
    }
    if (!achou) return [];
    // Volta do fim ao começo e tira os pontos desnecessários (linha reta quando dá)
    const cel: [number, number][] = [];
    for (let k = alvo; k !== -1; k = veio[k]) cel.push([k % W, Math.floor(k / W)]);
    cel.reverse();
    const enxuto: [number, number][] = [cel[0]];
    let base = 0;
    for (let k = 2; k < cel.length; k++) {
      if (!this.linhaLivre(cel[base][0], cel[base][1], cel[k][0], cel[k][1])) {
        enxuto.push(cel[k - 1]);
        base = k - 1;
      }
    }
    if (cel.length > 1) enxuto.push(cel[cel.length - 1]);
    return enxuto.slice(1).map(([x, y]) => toTile(this.M.x + (x + 0.5) * CELULA, this.M.y + (y + 0.5) * CELULA));
  }

  /**
   * Recorta da pintura as "frentes" (fonte, postes, portão…) e põe junto dos
   * personagens: quem está atrás da linha do chão do objeto fica escondido por ele.
   */
  montarFrentes(pintura: Texture, entities: Container): void {
    const img = pintura.source.resource as CanvasImageSource;
    const PW = pintura.width;
    const PH = pintura.height;
    for (const f of this.def.frentes ?? []) {
      const us = f.p.map((p) => p[0]);
      const vs = f.p.map((p) => p[1]);
      const u0 = Math.min(...us);
      const v0 = Math.min(...vs);
      const u1 = Math.max(...us);
      const v1 = Math.max(...vs);
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round((u1 - u0) * PW));
      c.height = Math.max(1, Math.round((v1 - v0) * PH));
      const g = c.getContext('2d')!;
      g.beginPath();
      f.p.forEach(([u, v], k) => {
        const x = (u - u0) * PW;
        const y = (v - v0) * PH;
        if (k) g.lineTo(x, y);
        else g.moveTo(x, y);
      });
      g.closePath();
      g.clip();
      g.drawImage(img, u0 * PW, v0 * PH, c.width, c.height, 0, 0, c.width, c.height);
      const sp = new Sprite(Texture.from(c));
      sp.position.set(this.M.x + u0 * this.M.w, this.M.y + v0 * this.M.h);
      sp.scale.set(this.M.w / PW);
      sp.zIndex = this.M.y + f.base * this.M.h;
      entities.addChild(sp);
      this.frentes.push({ sp, base: sp.zIndex });
    }
  }

  /**
   * Personagem atrás de um objeto: o objeto fica meio transparente (aos poucos),
   * e o personagem aparece através dele. Embaixo da frente está a mesma pintura,
   * então só o objeto "some" um pouco, sem emenda nenhuma.
   */
  atualizarFrentes(corpos: { x: number; y: number }[], dt: number): void {
    const k = 1 - Math.pow(0.0001, dt);
    for (const f of this.frentes) {
      const sp = f.sp;
      const x0 = sp.x;
      const y0 = sp.y;
      const x1 = sp.x + sp.width;
      const y1 = sp.y + sp.height;
      // Corpo do personagem: ~24 px de largura e ~60 px de altura acima dos pés
      const atras = corpos.some((c) => c.y < f.base && c.x + 12 > x0 && c.x - 12 < x1 && c.y > y0 && c.y - 58 < y1);
      const alvo = atras ? 0.5 : 1;
      sp.alpha += (alvo - sp.alpha) * k;
    }
  }

  /** Ponto livre mais perto de (i, j) (o próprio ponto, se já for livre). */
  livreMaisPerto(i: number, j: number): { i: number; j: number } {
    const p = toScreen(i, j);
    if (this.livre(p.x, p.y)) return { i, j };
    const c = this.maisPerto(...this.celula(p.x, p.y));
    if (!c) return { i, j };
    return toTile(this.M.x + (c[0] + 0.5) * CELULA, this.M.y + (c[1] + 0.5) * CELULA);
  }

  /** Dá para ir em linha reta entre dois tiles? */
  retaLivre(i0: number, j0: number, i1: number, j1: number): boolean {
    const a = toScreen(i0, j0);
    const b = toScreen(i1, j1);
    const [ax, ay] = this.celula(a.x, a.y);
    const [bx, by] = this.celula(b.x, b.y);
    return this.livreCel(bx, by) && this.linhaLivre(ax, ay, bx, by);
  }
}
