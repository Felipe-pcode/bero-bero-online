/**
 * VIDA DO MAPA: coisas pequenas que fazem o mundo parecer de verdade.
 *
 *  - TUFOS (grama alta, flores, juncos): espalhados pelo chão livre. Balançam
 *    com o vento e DOBRAM quando alguém passa por eles (e voltam devagar).
 *    Como ficam na frente dos pés de quem está atrás, o personagem "entra" na grama.
 *  - BORBOLETAS (e outros bichinhos que voam): voam em volta da câmera batendo as asas.
 *
 * Tudo é opcional: só aparece se a arte existir.
 *   public/assets/cenario/<mapa>_tufo_1.png … _tufo_6.png   (um tufo por imagem, fundo branco)
 *   public/assets/cenario/<mapa>_voa_1.png … _voa_3.png     (2 poses lado a lado: asas abertas e fechadas)
 */
import { Container, Sprite, Texture } from 'pixi.js';
import { carregarImagem, tirarFundoERecortar } from './heroPack';
import type { Cenario } from './cenario';
import { Rng } from '../core/rng';

interface Tufo {
  sp: Sprite;
  x: number;
  y: number;
  fase: number;
  /** Quanto está dobrado agora (−1 para a esquerda, 1 para a direita) e a velocidade da mola. */
  dobra: number;
  vel: number;
  base: number;
}

interface Voador {
  sp: Sprite;
  quadros: Texture[];
  x: number;
  y: number;
  alt: number;
  vx: number;
  vy: number;
  t: number;
  mudaEm: number;
  escala: number;
}

/** Reduz pela metade várias vezes até a altura pedida (nítido). */
function reduzirAte(c: HTMLCanvasElement, h: number): HTMLCanvasElement {
  let atual = c;
  while (atual.height / 2 >= h) {
    const n = document.createElement('canvas');
    n.width = Math.max(1, Math.round(atual.width / 2));
    n.height = Math.max(1, Math.round(atual.height / 2));
    const g = n.getContext('2d')!;
    g.imageSmoothingQuality = 'high';
    g.drawImage(atual, 0, 0, n.width, n.height);
    atual = n;
  }
  return atual;
}

async function carregarLista(base: string, max: number): Promise<HTMLImageElement[]> {
  const imgs = await Promise.all(Array.from({ length: max }, (_, k) => carregarImagem(`${base}${k + 1}.png`)));
  return imgs.filter((i): i is HTMLImageElement => !!i);
}

export class VidaDoMapa {
  private tufos: Tufo[] = [];
  private voadores: Voador[] = [];
  private t = 0;

  private constructor(private entities: Container) {}

  /** Carrega a arte do mapa (se existir) e espalha os tufos pelo chão livre. */
  static async criar(mapaId: string, cenario: Cenario | null, entities: Container, semente: number): Promise<VidaDoMapa> {
    const v = new VidaDoMapa(entities);
    const [tufos, voa] = await Promise.all([
      carregarLista(`assets/cenario/${mapaId}_tufo_`, 6),
      carregarLista(`assets/cenario/${mapaId}_voa_`, 3),
    ]);
    const rng = new Rng(semente || 1);
    if (tufos.length && cenario) {
      const tex = tufos.map((i) => Texture.from(reduzirAte(tirarFundoERecortar(i, true), 64)));
      // Uns 320 tufos por mapa, em grupinhos (fica natural: moitas, não uma chuva uniforme)
      let tentativas = 0;
      while (v.tufos.length < 320 && tentativas++ < 8000) {
        const c = cenario.pontoMundo(rng.next(), rng.next());
        if (!cenario.livre(c.x, c.y)) continue;
        const n = 2 + Math.floor(rng.next() * 4);
        for (let k = 0; k < n; k++) {
          const x = c.x + (rng.next() - 0.5) * 34;
          const y = c.y + (rng.next() - 0.5) * 16;
          if (!cenario.livre(x, y)) continue;
          const t = tex[Math.floor(rng.next() * tex.length)];
          const sp = new Sprite(t);
          sp.anchor.set(0.5, 1);
          const altura = 9 + rng.next() * 7;
          const base = altura / t.height;
          sp.scale.set(base * (rng.next() < 0.5 ? -1 : 1), base);
          sp.position.set(x, y);
          sp.zIndex = y;
          entities.addChild(sp);
          v.tufos.push({ sp, x, y, fase: rng.next() * 6.28, dobra: 0, vel: 0, base });
        }
      }
    }
    if (voa.length) {
      const tipos = voa.map((img) => {
        const w = Math.floor(img.width / 2);
        return [0, 1].map((n) => {
          const c = document.createElement('canvas');
          c.width = w;
          c.height = img.height;
          c.getContext('2d')!.drawImage(img, n * w, 0, w, img.height, 0, 0, w, img.height);
          return Texture.from(reduzirAte(tirarFundoERecortar(c, true), 48));
        });
      });
      for (let k = 0; k < 7; k++) {
        const quadros = tipos[k % tipos.length];
        const sp = new Sprite(quadros[0]);
        sp.anchor.set(0.5);
        entities.addChild(sp);
        v.voadores.push({ sp, quadros, x: 0, y: 0, alt: 20 + rng.next() * 25, vx: 0, vy: 0, t: rng.next() * 9, mudaEm: 0, escala: (10 + rng.next() * 4) / quadros[0].height });
      }
    }
    return v;
  }

  /**
   * corpos: quem anda pelo chão (pés no mundo). cam: centro da câmera (as
   * borboletas ficam por perto do que o jogador está vendo).
   */
  update(dt: number, corpos: { x: number; y: number }[], cam: { x: number; y: number }): void {
    this.t += dt;
    const vento = Math.sin(this.t * 0.35) * 0.5 + 0.5; // rajadas lentas
    for (const f of this.tufos) {
      // Alguém passando por cima: dobra para o lado contrário de quem empurra
      let empurra = 0;
      for (const c of corpos) {
        const dx = f.x - c.x;
        const dy = f.y - c.y;
        if (Math.abs(dx) < 13 && Math.abs(dy) < 7) empurra += Math.sign(dx || 1) * (1 - Math.abs(dx) / 13);
      }
      const alvo = Math.max(-1, Math.min(1, empurra));
      // Mola: vai rápido para o alvo e volta balançando
      f.vel += ((alvo - f.dobra) * 90 - f.vel * 9) * dt;
      f.dobra += f.vel * dt;
      const balanco = Math.sin(this.t * 1.7 + f.fase + f.x * 0.02) * (0.05 + vento * 0.06);
      f.sp.skew.x = -(f.dobra * 0.55 + balanco);
      f.sp.scale.y = f.base * (1 - Math.abs(f.dobra) * 0.18);
    }
    for (const b of this.voadores) {
      b.t += dt;
      // Longe demais da câmera (ou recém-criada): reaparece perto, na beirada da vista
      if (Math.abs(b.x - cam.x) > 420 || Math.abs(b.y - cam.y) > 260) {
        const a = Math.random() * Math.PI * 2;
        b.x = cam.x + Math.cos(a) * 300;
        b.y = cam.y + Math.sin(a) * 170;
        b.mudaEm = 0;
      }
      b.mudaEm -= dt;
      if (b.mudaEm <= 0) {
        b.mudaEm = 1 + Math.random() * 2.5;
        const a = Math.random() * Math.PI * 2;
        const v = 14 + Math.random() * 18;
        b.vx = Math.cos(a) * v;
        b.vy = Math.sin(a) * v * 0.55;
      }
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      const sobe = Math.sin(b.t * 3.1) * 4; // voo ondulado
      const asa = Math.floor(b.t * 14) % 2;
      b.sp.texture = b.quadros[asa];
      b.sp.position.set(b.x, b.y - b.alt - sobe);
      b.sp.scale.set(b.escala * (b.vx < 0 ? 1 : -1), b.escala);
      b.sp.zIndex = b.y + 60; // voa por cima de quem está no chão
    }
  }
}
