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
  update(dt: number): void;
}

/** NPC com arte própria: uma figura parada que "respira" de leve. */
class FiguraNpc implements CorpoNpc {
  private t = Math.random() * 6;
  readonly sombra = new Graphics();
  constructor(
    public i: number,
    public j: number,
    readonly sprite: Sprite,
  ) {
    const p = this.screenPos;
    this.sombra.ellipse(0, 0, 13, 4.5).fill({ color: 0x2a2040, alpha: 0.3 });
    this.sombra.position.set(p.x, p.y);
    sprite.position.set(p.x, p.y);
    sprite.zIndex = p.y;
  }
  get screenPos(): { x: number; y: number } {
    return toScreen(this.i, this.j);
  }
  update(dt: number): void {
    this.t += dt;
    const sx = Math.sign(this.sprite.scale.x) || 1;
    const base = Math.abs(this.sprite.scale.x);
    this.sprite.scale.set(sx * base, base * (1 + Math.sin(this.t * 2.6) * 0.012));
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
  private balao = new Text({ text: '💬', style: new TextStyle({ fontSize: 16 }) });
  private t = 0;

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
    telaLayer.addChild(this.balao);
  }

  /** Carrega as figuras dos NPCs (as que faltarem viram personagens comuns). */
  static async carregarArte(map: MapDef): Promise<void> {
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
      this.cenario?.bloquear(p.i, p.j);
      const sp = toScreen(p.i, p.j);
      if (def.casa && !arteReal) entities.addChild(this.casa(sp.x, sp.y - 30, def.casa.icone, parseInt(def.casa.cor.slice(1), 16)));
      const look: Look = { sex: def.look.sex, hairStyle: def.look.hairStyle, hairColor: def.look.hairColor, eyeColor: '#6a4a9a', skin: '#ffd9bf', outfit: '#7fa8dc' };
      const tex = def.imagem ? FIGURAS.get(def.imagem) : undefined;
      let hero: CorpoNpc;
      if (tex) {
        const fig = new Sprite(tex);
        fig.anchor.set(0.5, 1);
        fig.scale.set(ALTURA_NPC / tex.height);
        const f = new FiguraNpc(p.i, p.j, fig);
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

  /** perto: NPC ao alcance do jogador (mostra o balão de conversa). */
  update(dt: number, perto: Npc | null): void {
    this.t += dt;
    for (const n of this.npcs) {
      n.hero.update(dt);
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
