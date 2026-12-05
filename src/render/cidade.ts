/**
 * CIDADE: com a arte da Vila, a pintura inteira é o mapa e os NPCs são as
 * figuras desenhadas, na frente de cada prédio. Sem a arte (reserva), desenha
 * por código uma praça com fonte e casinhas. O jogador anda com clique ou WASD.
 */
import { Container, Graphics, Sprite, Text, TextStyle, Texture } from 'pixi.js';
import { carregarImagem, tirarFundoERecortar } from './heroPack';
import type { Look } from '../core/types';
import { Rng } from '../core/rng';
import { Hero } from './hero';
import type { MapDef, NpcDef } from './ground';
import { pontoDaArea } from './area';
import type { Cenario } from './cenario';
import { toScreen } from './iso';

/** O que o resto do jogo precisa saber do corpo do NPC (o Hero também serve). */
export interface CorpoNpc {
  i: number;
  j: number;
  readonly screenPos: { x: number; y: number };
  update(dt: number, ctx?: ContextoNpc): void;
}

/** O que o NPC precisa saber a cada quadro. */
export interface ContextoNpc {
  /** Posição do jogador (quadradinhos). */
  heroi: { i: number; j: number };
  /** Pode andar até aqui? (cenário da cidade) */
  livre: (i: number, j: number) => boolean;
}

/**
 * NPC com arte própria. Uma figura só, mas com vida:
 * respira, muda o peso de um pé para o outro, olha em volta, vira para o
 * jogador quando ele chega perto, dá pulinhos de alegria ao ser chamado e,
 * se tiver "passeia", anda pelo lugar com passinhos saltitantes.
 */
/** Tiras de animação de um NPC (opcionais): 4 poses lado a lado. */
interface AnimNpc {
  /** <npc>_vida.png: parado, piscando, gesto 1, gesto 2. */
  vida?: Texture[];
  /** <npc>_andar.png: 4 passos (quem passeia). */
  andar?: Texture[];
  /** Escala para a altura do NPC (pelo primeiro quadro). */
  escala: number;
}

class FiguraNpc implements CorpoNpc {
  private t = Math.random() * 6;
  private piscaEm = 2 + Math.random() * 3;
  private readonly baseFigura: number;
  private readonly texFigura: Texture;
  readonly sombra = new Graphics();
  private base: number;
  /** Lado para onde olha (1 = esquerda, como no desenho; -1 = direita) e o lado mostrado agora (vira macio). */
  private lado = 1;
  private ladoMostrado = 1;
  /** Pulinho: tempo que falta e altura. */
  private pulo = 0;
  private puloAlt = 0;
  /** Achatado/esticado (aterrissagem, susto). */
  private amassa = 0;
  /** Próximo gesto sozinho (olhar em volta, pulinho, espreguiçar). */
  private proxGesto = 3 + Math.random() * 6;
  private olharAte = 0;
  private espreguica = 0;
  /** Passeio: para onde vai e quanto espera. */
  private alvo: { i: number; j: number } | null = null;
  private espera = 2 + Math.random() * 3;
  private readonly origem: { i: number; j: number };
  private jogadorPerto = false;

  constructor(
    public i: number,
    public j: number,
    readonly sprite: Sprite,
    private readonly passeia = 0,
    private readonly anim: AnimNpc | null = null,
  ) {
    this.origem = { i, j };
    this.base = Math.abs(sprite.scale.x);
    this.baseFigura = this.base;
    this.texFigura = sprite.texture;
    this.sombra.ellipse(0, 0, 13, 4.5).fill({ color: 0x2a2040, alpha: 0.3 });
    this.posicionar();
  }
  get screenPos(): { x: number; y: number } {
    return toScreen(this.i, this.j);
  }
  /** Pulinho de alegria (quando o jogador chega ou chama). */
  pular(alt = 5): void {
    if (this.pulo > 0) return;
    this.pulo = 0.32;
    this.puloAlt = alt;
    this.amassa = -0.6; // estica antes de subir
  }
  /** Vira para um ponto do mundo. */
  olharPara(x: number): void {
    this.lado = x < this.screenPos.x ? 1 : -1;
  }
  update(dt: number, ctx?: ContextoNpc): void {
    this.t += dt;
    const p = this.screenPos;
    // Jogador perto: vira para ele e cumprimenta com um pulinho quando chega
    if (ctx) {
      const d = Math.hypot(ctx.heroi.i - this.i, ctx.heroi.j - this.j);
      const perto = d < 4.5;
      if (perto && !this.jogadorPerto) this.pular(4);
      this.jogadorPerto = perto;
      if (perto && this.olharAte <= 0) this.olharPara(toScreen(ctx.heroi.i, ctx.heroi.j).x);
    }
    // Gestos sozinho
    this.olharAte = Math.max(0, this.olharAte - dt);
    this.proxGesto -= dt;
    if (this.proxGesto <= 0 && !this.alvo) {
      this.proxGesto = 4 + Math.random() * 7;
      const r = Math.random();
      if (r < 0.4 && !this.jogadorPerto) {
        this.lado = -this.lado; // olha para o outro lado um pouco
        this.olharAte = 1.2 + Math.random() * 1.5;
      } else if (r < 0.7) this.pular(3);
      else this.espreguica = 1;
    }
    if (this.olharAte <= 0 && !this.jogadorPerto && !this.alvo && this.lado !== 1 && !this.passeia) this.lado = 1;
    // Passeio (só quem tem "passeia")
    if (this.passeia && ctx) {
      if (this.alvo) {
        const dx = this.alvo.i - this.i;
        const dy = this.alvo.j - this.j;
        const d = Math.hypot(dx, dy);
        const v = 1.1 * dt;
        if (d <= v) {
          this.alvo = null;
          this.espera = 1.5 + Math.random() * 4;
        } else {
          const ni = this.i + (dx / d) * v;
          const nj = this.j + (dy / d) * v;
          if (ctx.livre(ni, nj)) {
            this.i = ni;
            this.j = nj;
          } else this.alvo = null;
        }
      } else if (!this.jogadorPerto) {
        this.espera -= dt;
        if (this.espera <= 0) {
          const a = Math.random() * Math.PI * 2;
          const r = this.passeia * (0.4 + Math.random() * 0.6);
          const alvo = { i: this.origem.i + Math.cos(a) * r, j: this.origem.j + Math.sin(a) * r };
          if (ctx.livre(alvo.i, alvo.j)) {
            this.alvo = alvo;
            this.olharPara(toScreen(alvo.i, alvo.j).x);
          } else this.espera = 0.5;
        }
      }
    }
    // Pulinho e passinhos (saltitante quando anda)
    let alt = 0;
    if (this.pulo > 0) {
      this.pulo -= dt;
      const k = 1 - Math.max(0, this.pulo) / 0.32;
      alt = Math.sin(k * Math.PI) * this.puloAlt;
      if (this.pulo <= 0) this.amassa = 0.8; // aterrissa amassando
    } else if (this.alvo) alt = Math.abs(Math.sin(this.t * 11)) * 2.2;
    this.amassa *= Math.pow(0.0008, dt);
    // Quadros desenhados (se houver): anda, faz o gesto ou pisca de vez em quando
    const a = this.anim;
    if (a?.andar && this.alvo) {
      this.sprite.texture = a.andar[Math.floor(this.t * 8) % a.andar.length];
      this.base = a.escala;
      alt *= 0.4; // os passos já estão no desenho
    } else if (a?.vida) {
      let q = 0;
      if (this.espreguica > 0 && a.vida.length >= 4) q = 2 + (Math.floor(this.t * 4) % 2);
      else {
        this.piscaEm -= dt;
        if (this.piscaEm < 0) q = 1;
        if (this.piscaEm < -0.16) this.piscaEm = 2.5 + Math.random() * 3.5;
      }
      this.sprite.texture = a.vida[Math.min(q, a.vida.length - 1)];
      this.base = a.escala;
    } else {
      this.sprite.texture = this.texFigura;
      this.base = this.baseFigura;
    }
    // Vira macio (a figura "gira" achatando no meio, em vez de espelhar de uma vez)
    this.ladoMostrado += (this.lado - this.ladoMostrado) * Math.min(1, dt * 14);
    const vira = Math.sign(this.ladoMostrado) * Math.max(0.12, Math.abs(this.ladoMostrado));
    // Respira, muda o peso de pé, espreguiça
    this.espreguica = Math.max(0, this.espreguica - dt * 0.7);
    const esp = Math.sin(this.espreguica * Math.PI) * 0.05;
    const resp = Math.sin(this.t * 2.6) * 0.014;
    const am = this.amassa;
    this.sprite.scale.set(vira * this.base * (1 + am * 0.12 - esp * 0.3), this.base * (1 + resp - am * 0.1 + esp));
    this.sprite.rotation = Math.sin(this.t * 0.9) * 0.018 + (this.alvo ? Math.sin(this.t * 11) * 0.04 : 0);
    this.sprite.position.set(p.x, p.y - alt);
    this.sprite.zIndex = p.y;
    this.sombra.position.set(p.x, p.y);
    this.sombra.scale.set(1 - alt * 0.04);
    this.sombra.alpha = 1 - alt * 0.05;
  }
  private posicionar(): void {
    const p = this.screenPos;
    this.sombra.position.set(p.x, p.y);
    this.sprite.position.set(p.x, p.y);
    this.sprite.zIndex = p.y;
  }
}

/** Altura das figuras de NPC no mundo (o herói tem ~62). */
const ALTURA_NPC = 60;
/** Reduz pela metade várias vezes até a altura pedida (fica nítido, sem serrilhar). */
function reduzirSuave(c: HTMLCanvasElement, alturaMax: number): HTMLCanvasElement {
  let atual = c;
  while (atual.height > alturaMax) {
    const k = Math.max(alturaMax / atual.height, 0.5);
    const n = document.createElement('canvas');
    n.width = Math.max(1, Math.round(atual.width * k));
    n.height = Math.max(1, Math.round(atual.height * k));
    const g = n.getContext('2d')!;
    g.imageSmoothingQuality = 'high';
    g.drawImage(atual, 0, 0, n.width, n.height);
    atual = n;
  }
  return atual;
}

/** Figuras dos NPCs já sem fundo (por arquivo). */
const FIGURAS = new Map<string, Texture>();
const ANIMS = new Map<string, AnimNpc>();

/**
 * Tira de 4 poses lado a lado → 4 texturas na MESMA escala (os pés na mesma
 * linha), para a figura não "pular" de tamanho entre um quadro e outro.
 */
async function carregarTira(url: string): Promise<{ tex: Texture[]; alturaPrimeiro: number } | null> {
  const img = await carregarImagem(url);
  if (!img) return null;
  const w = Math.floor(img.width / 4);
  const partes = [0, 1, 2, 3].map((n) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = img.height;
    c.getContext('2d')!.drawImage(img, n * w, 0, w, img.height, 0, 0, w, img.height);
    return tirarFundoERecortar(c);
  });
  const hMax = Math.max(...partes.map((p) => p.height));
  const k = Math.min(1, 256 / hMax);
  const tex = partes.map((p) => {
    // Reduz pela metade várias vezes até o fator (nítido), mantendo a proporção entre os quadros
    let atual: HTMLCanvasElement = p;
    const alvoW = Math.max(1, Math.round(p.width * k));
    const alvoH = Math.max(1, Math.round(p.height * k));
    while (atual.height / 2 > alvoH) {
      const n = document.createElement('canvas');
      n.width = Math.round(atual.width / 2);
      n.height = Math.round(atual.height / 2);
      const g = n.getContext('2d')!;
      g.imageSmoothingQuality = 'high';
      g.drawImage(atual, 0, 0, n.width, n.height);
      atual = n;
    }
    const o = document.createElement('canvas');
    o.width = alvoW;
    o.height = alvoH;
    const g = o.getContext('2d')!;
    g.imageSmoothingQuality = 'high';
    g.drawImage(atual, 0, 0, alvoW, alvoH);
    return Texture.from(o);
  });
  return { tex, alturaPrimeiro: tex[0].height };
}
/** Balão "dá para conversar" desenhado (assets/ui/balao_npc.png), se existir. */
let BALAO_ARTE: Texture | null = null;

export interface Npc {
  def: NpcDef;
  hero: CorpoNpc;
  nome: Text;
  look: Look;
}

const ESTILO_NOME = new TextStyle({
  fontFamily: '"Trebuchet MS", Verdana, sans-serif',
  fontWeight: '900',
  fontSize: 13,
  fill: '#fff3c8',
  stroke: { color: '#3b2f5c', width: 4, join: 'round' },
});

export class Cidade {
  readonly npcs: Npc[] = [];
  private balao: Sprite | Text = BALAO_ARTE ? new Sprite(BALAO_ARTE) : new Text({ text: '💬', style: new TextStyle({ fontSize: 16 }) });
  private t = 0;
  /** Balãozinho de fala solta (um NPC por vez). */
  private fala = new Container();
  private falaTexto = new Text({ text: '', style: new TextStyle({ fontFamily: '"Trebuchet MS", Verdana, sans-serif', fontSize: 12, fontWeight: '700', fill: '#3b2f5c', wordWrap: true, wordWrapWidth: 170, align: 'center' }) });
  private falaFundo = new Graphics();
  private falaDe: Npc | null = null;
  private falaT = 0;
  private proxFala = 3;

  constructor(
    private map: MapDef,
    chao: Container,
    shadows: Container,
    entities: Container,
    private telaLayer: Container,
    private world: Container,
    arteReal = false,
    /** Cidade de verdade: NPCs em frações da pintura e viram obstáculos. */
    private cenario: Cenario | null = null,
  ) {
    this.montar(map, chao, shadows, entities, telaLayer, arteReal);
    this.balao.anchor.set(0.5, 1);
    if (this.balao instanceof Sprite) this.balao.scale.set(22 / this.balao.texture.height);
    telaLayer.addChild(this.balao);
    this.falaTexto.anchor.set(0.5, 1);
    this.fala.addChild(this.falaFundo, this.falaTexto);
    this.fala.visible = false;
    telaLayer.addChild(this.fala);
  }

  /** Carrega as figuras dos NPCs (as que faltarem viram personagens comuns). */
  static async carregarArte(map: MapDef): Promise<void> {
    if (!BALAO_ARTE) {
      const b = await carregarImagem('assets/ui/balao_npc.png');
      if (b) BALAO_ARTE = Texture.from(reduzirSuave(tirarFundoERecortar(b), 64));
    }
    // Tiras de animação (opcionais): <npc>_vida.png e <npc>_andar.png
    await Promise.all(
      (map.npcs ?? [])
        .filter((n) => n.imagem && !ANIMS.has(n.imagem))
        .map(async (n) => {
          const [vida, andar] = await Promise.all([carregarTira(n.imagem!.replace(/.png$/, '_vida.png')), carregarTira(n.imagem!.replace(/.png$/, '_andar.png'))]);
          const ref = vida ?? andar;
          if (ref) ANIMS.set(n.imagem!, { vida: vida?.tex, andar: andar?.tex, escala: ALTURA_NPC / ref.alturaPrimeiro });
        }),
    );
    await Promise.all(
      (map.npcs ?? [])
        .filter((n) => n.imagem && !FIGURAS.has(n.imagem))
        .map(async (n) => {
          const img = await carregarImagem(n.imagem!);
          // Tira o fundo branco e recorta só a figura
          if (img) FIGURAS.set(n.imagem!, Texture.from(reduzirSuave(tirarFundoERecortar(img), 256)));
        }),
    );
  }

  private montar(map: MapDef, chao: Container, shadows: Container, entities: Container, telaLayer: Container, arteReal: boolean): void {
    const a = map.area!;
    const cx = (a.x0 + a.x1) / 2;
    const cy = (a.y0 + a.y1) / 2;
    // Praça: chão de pedrinhas, caminho até o portão (direita) e uma fonte no meio
    const praca = new Graphics();
    const rng = new Rng(map.semente);
    const rx = (a.x1 - a.x0) * 0.42;
    const ry = (a.y1 - a.y0) * 0.36;
    praca.ellipse(cx, cy, rx + 10, ry + 8).fill({ color: 0x8a7a68, alpha: 0.55 });
    praca.ellipse(cx, cy, rx, ry).fill(0xd9c8a8);
    praca.rect(cx + rx * 0.6, cy - 34, a.x1 - cx - rx * 0.6 + 60, 68).fill(0xd9c8a8);
    for (let k = 0; k < 900; k++) {
      const ang = rng.range(0, Math.PI * 2);
      const r = Math.sqrt(rng.next());
      const x = cx + Math.cos(ang) * rx * r;
      const y = cy + Math.sin(ang) * ry * r;
      const w = rng.range(10, 18);
      praca.roundRect(x - w / 2, y - w / 4, w, w / 2, 3).fill({ color: rng.pick([0xc9b494, 0xe6d6b8, 0xbfa888, 0xd2bf9c]), alpha: 0.9 });
    }
    if (!arteReal) chao.addChild(praca);
    // Fonte
    const fonte = new Graphics();
    fonte.ellipse(0, 0, 70, 34).fill(0x9a8c80).ellipse(0, -4, 62, 29).fill(0x8fd0f0).ellipse(0, -6, 40, 18).fill({ color: 0xc8f0ff, alpha: 0.6 });
    fonte.ellipse(0, -30, 16, 8).fill(0xb8aca0).rect(-6, -60, 12, 30).fill(0xb8aca0).ellipse(0, -62, 22, 10).fill(0x9ad8f0);
    fonte.position.set(cx, cy);
    fonte.zIndex = cy;
    if (!arteReal) entities.addChild(fonte);

    // Casinhas e NPCs
    for (const def of map.npcs ?? []) {
      const p = this.cenario ? this.cenario.tileDe(def.pos[0], def.pos[1]) : pontoDaArea(map, def.pos[0], def.pos[1]);
      if (!def.passeia) this.cenario?.bloquear(p.i, p.j); // quem passeia não vira parede
      const sp = toScreen(p.i, p.j);
      if (def.casa && !arteReal) entities.addChild(this.casa(sp.x, sp.y - 30, def.casa.icone, parseInt(def.casa.cor.slice(1), 16)));
      const look: Look = { sex: def.look.sex, hairStyle: def.look.hairStyle, hairColor: def.look.hairColor, eyeColor: '#6a4a9a', skin: '#ffd9bf', outfit: '#7fa8dc' };
      const tex = def.imagem ? FIGURAS.get(def.imagem) : undefined;
      let hero: CorpoNpc;
      if (tex) {
        const fig = new Sprite(tex);
        fig.anchor.set(0.5, 1);
        fig.scale.set(ALTURA_NPC / tex.height);
        const f = new FiguraNpc(p.i, p.j, fig, def.passeia ?? 0, ANIMS.get(def.imagem!) ?? null);
        shadows.addChild(f.sombra);
        entities.addChild(fig);
        hero = f;
      } else {
        const h = new Hero(p.i, p.j, look, shadows, entities);
        // Olha para o meio da praça
        if (sp.x > cx) h.sprite.scale.x = -Math.abs(h.sprite.scale.x);
        hero = h;
      }
      const nome = new Text({ text: def.nome, style: ESTILO_NOME });
      nome.anchor.set(0.5, 0);
      telaLayer.addChild(nome);
      this.npcs.push({ def, hero, nome, look });
    }
  }

  /** Casinha provisória: paredes, telhado, porta e a placa com o desenho da loja. */
  private casa(x: number, y: number, icone: string, cor: number): Container {
    const c = new Container();
    const g = new Graphics();
    const w = 150;
    const h = 92;
    g.rect(-w / 2, -h, w, h).fill(0xf6ead2).stroke({ color: 0x6a4a3a, width: 3 });
    g.rect(-w / 2, -h, w, 12).fill(0xe0cfa8);
    g.poly([-w / 2 - 14, -h, 0, -h - 62, w / 2 + 14, -h]).fill(cor).stroke({ color: 0x5a3a3a, width: 3 });
    g.rect(-16, -46, 32, 46).fill(0x8a5a3a).stroke({ color: 0x5a3a2a, width: 2 });
    g.rect(-w / 2 + 14, -70, 26, 22).fill(0xbfe4f4).stroke({ color: 0x6a4a3a, width: 2 });
    g.rect(w / 2 - 40, -70, 26, 22).fill(0xbfe4f4).stroke({ color: 0x6a4a3a, width: 2 });
    g.circle(0, -h - 18, 20).fill(0xfff3c8).stroke({ color: 0x8a5a3a, width: 3 });
    c.addChild(g);
    const t = new Text({ text: icone, style: new TextStyle({ fontSize: 22 }), resolution: 4 });
    t.anchor.set(0.5);
    t.position.set(0, -h - 18);
    c.addChild(t);
    c.position.set(x, y);
    c.zIndex = y;
    return c;
  }

  /** NPC clicado (ponto no mundo), se houver. */
  npcEm(x: number, y: number): Npc | null {
    let melhor: Npc | null = null;
    let md = 46;
    for (const n of this.npcs) {
      const p = n.hero.screenPos;
      const d = Math.hypot(x - p.x, (y - (p.y - 28)) * 0.7);
      if (d < md) {
        md = d;
        melhor = n;
      }
    }
    return melhor;
  }

  /** O jogador chamou este NPC: ele vira para o jogador e dá um pulinho. */
  cumprimentar(n: Npc, x: number): void {
    if (n.hero instanceof FiguraNpc) {
      n.hero.olharPara(x);
      n.hero.pular(6);
    }
    if (this.falaDe === n) this.falaT = 0;
  }

  /** Mostra uma frase solta de um NPC na tela (perto do jogador). */
  private falarSozinho(dt: number, heroi: { i: number; j: number }, perto: Npc | null): void {
    this.proxFala -= dt;
    if (this.falaDe) {
      this.falaT -= dt;
      if (this.falaT <= 0 || this.falaDe === perto) {
        this.falaDe = null;
        this.fala.visible = false;
      }
    } else if (this.proxFala <= 0) {
      this.proxFala = 5 + Math.random() * 7;
      const candidatos = this.npcs.filter((n) => n.def.conversa?.length && n !== perto && Math.hypot(n.hero.i - heroi.i, n.hero.j - heroi.j) < 22);
      const n = candidatos[Math.floor(Math.random() * candidatos.length)];
      if (n) {
        const frases = n.def.conversa!;
        this.falaTexto.text = frases[Math.floor(Math.random() * frases.length)];
        const w = this.falaTexto.width + 16;
        const h = this.falaTexto.height + 10;
        this.falaFundo.clear();
        this.falaFundo.roundRect(-w / 2, -h - 2, w, h, 8).fill({ color: 0xfffaf0, alpha: 0.95 }).stroke({ color: 0x8a5a3a, width: 1.5 });
        this.falaFundo.poly([-5, -3, 5, -3, 0, 5]).fill(0xfffaf0);
        this.falaTexto.position.set(0, -7);
        this.falaDe = n;
        this.falaT = 3.6;
        this.fala.visible = true;
        this.fala.alpha = 0;
      }
    }
    if (this.falaDe) {
      const p = this.falaDe.hero.screenPos;
      const g = this.world.toGlobal({ x: p.x, y: p.y - 66 });
      this.fala.position.set(Math.round(g.x), Math.round(g.y));
      // Aparece e some suave
      this.fala.alpha = Math.min(1, this.falaT * 3, (3.6 - this.falaT) * 5);
    }
  }

  /** perto: NPC ao alcance do jogador (mostra o balão de conversa). */
  update(dt: number, perto: Npc | null, heroi?: { i: number; j: number }): void {
    this.t += dt;
    const ctx: ContextoNpc | undefined = heroi
      ? { heroi, livre: (i, j) => (this.cenario ? this.cenario.livreTile(i, j) : true) }
      : undefined;
    if (heroi) this.falarSozinho(dt, heroi, perto);
    for (const n of this.npcs) {
      n.hero.update(dt, ctx);
      const p = n.hero.screenPos;
      const g = this.world.toGlobal({ x: p.x, y: p.y + 2 });
      n.nome.position.set(Math.round(g.x), Math.round(g.y));
    }
    this.balao.visible = !!perto;
    if (perto) {
      const p = perto.hero.screenPos;
      const g = this.world.toGlobal({ x: p.x, y: p.y - 70 });
      this.balao.position.set(Math.round(g.x), Math.round(g.y - Math.abs(Math.sin(this.t * 4)) * 4));
    }
  }
}
