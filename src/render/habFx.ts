/**
 * ANIMAÇÕES DAS HABILIDADES: cada habilidade ativa tem o seu golpe.
 *
 * Se existir a arte do efeito (public/assets/fx/fx_<nome>.png, Parte 11), o
 * jogo usa a imagem e só a move, gira, aumenta e apaga. Sem a arte, desenha o
 * efeito por código (o mesmo movimento, com formas simples).
 *
 * Quem chama passa: de onde sai (o herói), onde acerta (o alvo) e "acerto",
 * chamado no momento em que o efeito chega (aí aparecem o número e o tremor).
 */
import { Assets, Container, Graphics, Sprite, Texture } from 'pixi.js';
import type { Effects } from './fx';
import { HABILIDADE } from '../core/talentos';
import type { Hero } from './hero';

const NOMES = [
  'fx_corte_giratorio',
  'fx_investida_brutal',
  'fx_bola_de_fogo',
  'fx_explosao_fogo',
  'fx_lanca_de_gelo',
  'fx_luz_restauradora',
  'fx_julgamento',
  'fx_golpe_de_escudo',
  'fx_muralha',
  'fx_flecha',
  'fx_golpe_sombrio',
  'fx_laminas_rapidas',
];
const TEX = new Map<string, Texture>();
let carregando: Promise<void> | null = null;

/** Carrega as artes dos efeitos que existirem (as que faltam ficam no desenho por código). */
export function carregarFxHabilidades(): Promise<void> {
  carregando ??= Promise.all(
    NOMES.map(async (n) => {
      try {
        const t = await Assets.load<Texture>(`assets/fx/${n}.png`);
        if (t && t.width > 1) TEX.set(n, t);
      } catch {
        /* sem a arte: desenho por código */
      }
    }),
  ).then(() => undefined);
  return carregando;
}

type P = { x: number; y: number };

/** Imagem do efeito (se houver), já centrada e no tamanho "largura" em pixels do mundo. */
/** Tamanho da área da habilidade da vez (1 = 2x2; cresce com o Tamanho da área). */
let escala = 1;

function imagem(nome: string, largura: number): Sprite | null {
  const t = TEX.get(nome);
  if (!t) return null;
  const s = new Sprite(t);
  s.anchor.set(0.5);
  s.scale.set((largura * escala) / t.width);
  return s;
}

const ease = (p: number) => 1 - (1 - p) * (1 - p);

/** Projétil que voa de "de" até "para" e chama "chega". */
function projetil(fx: Effects, node: Container, de: P, para: () => P, vel: number, chega: () => void, arco = 0, girar = true): void {
  const fim = para();
  const dist = Math.hypot(fim.x - de.x, fim.y - de.y);
  const life = Math.max(0.15, dist / vel);
  let chegou = false;
  fx.animar(node, life, (p, n) => {
    const b = para();
    const x = de.x + (b.x - de.x) * p;
    const y = de.y + (b.y - de.y) * p - Math.sin(p * Math.PI) * arco;
    if (girar) {
      const q = Math.min(1, p + 0.02);
      const x2 = de.x + (b.x - de.x) * q;
      const y2 = de.y + (b.y - de.y) * q - Math.sin(q * Math.PI) * arco;
      n.rotation = Math.atan2(y2 - y, x2 - x);
    }
    n.position.set(x, y);
    if (p >= 1 && !chegou) {
      chegou = true;
      chega();
    }
  });
}

/** Anel que cresce e some (choque, cura, explosão desenhada). */
function anel(fx: Effects, c: P, cor: number, raio: number, life: number, noChao = true, grossura = 3): void {
  raio *= escala;
  const g = new Graphics();
  g.position.set(c.x, c.y);
  fx.animar(
    g,
    life,
    (p) => {
      g.clear();
      g.ellipse(0, 0, raio * ease(p), raio * ease(p) * 0.5).stroke({ color: cor, width: grossura * (1 - p) + 0.5, alpha: 1 - p });
    },
    noChao,
  );
}

/** Imagem que aparece no lugar, cresce e some. */
function estouro(fx: Effects, nome: string, c: P, largura: number, life: number, cresce = 0.6, giro = 0): boolean {
  const s = imagem(nome, largura);
  if (!s) return false;
  const k0 = s.scale.x;
  fx.animar(s, life, (p, n) => {
    n.position.set(c.x, c.y);
    n.scale.set(k0 * (1 - cresce * 0.5 + cresce * ease(p)));
    n.rotation = giro * p;
    n.alpha = p < 0.7 ? 1 : 1 - (p - 0.7) / 0.3;
  });
  return true;
}

export interface CtxHabilidade {
  fx: Effects;
  heroi: Hero;
  /** Posição do alvo agora (o alvo pode se mexer), no meio do corpo. */
  alvo: () => P;
  /** Chamado quando o efeito chega no alvo (número, tremor, faíscas). */
  acerto: () => void;
  /** Golpe número n de uma habilidade de vários golpes (Lâminas Rápidas). */
  golpeN?: number;
  /** Tamanho da área (1 = 2x2). */
  escala?: number;
}

/**
 * Anima a habilidade "id". Devolve false se não é uma habilidade conhecida
 * (aí quem chama usa o golpe normal).
 */
export function animarHabilidade(id: string, c: CtxHabilidade): boolean {
  const { fx, heroi } = c;
  escala = c.escala ?? 1;
  // Habilidade nova sem animação própria: usa a de outra
  id = HABILIDADE[id]?.fx ?? id;
  const h = heroi.screenPos;
  const meio = { x: h.x, y: h.y - 22 };
  const mao = () => heroi.pontaDaArma();
  switch (id) {
    case 'corte_giratorio': {
      heroi.especial('giro');
      const s = imagem('fx_corte_giratorio', 90);
      if (s) {
        const k0 = s.scale.x;
        fx.animar(s, 0.5, (p, n) => {
          const q = heroi.screenPos;
          n.position.set(q.x, q.y - 10);
          n.rotation = p * Math.PI * 4;
          n.scale.set(k0 * (0.6 + 0.5 * ease(p)), k0 * 0.55 * (0.6 + 0.5 * ease(p)));
          n.alpha = 1 - p * p;
        });
      } else {
        const g = new Graphics();
        fx.animar(g, 0.5, (p, n) => {
          const q = heroi.screenPos;
          n.position.set(q.x, q.y - 10);
          g.clear();
          const a0 = p * Math.PI * 4;
          g.arc(0, 0, 30 + 10 * p, a0, a0 + 2.4).stroke({ color: 0xffffff, width: 3, alpha: 1 - p });
          g.arc(0, 0, 26 + 10 * p, a0 + Math.PI, a0 + Math.PI + 2).stroke({ color: 0xff8a6a, width: 2, alpha: 1 - p });
          n.scale.set(1, 0.55);
        });
      }
      window.setTimeout(c.acerto, 260);
      return true;
    }
    case 'circulo_sagrado': {
      // Luz que explode em volta do personagem (acerta o bando todo)
      heroi.especial('conjurar');
      window.setTimeout(() => {
        const q = heroi.screenPos;
        anel(fx, q, 0xfff0a0, 70, 0.6, true, 6);
        anel(fx, q, 0xffffff, 46, 0.45, true, 3);
        for (let k = 0; k < 10; k++) {
          const a = (k / 10) * Math.PI * 2;
          fx.burst(q.x + Math.cos(a) * 40, q.y + Math.sin(a) * 20, 0xfff0a0, 3, 0.8);
        }
        c.acerto();
      }, 200);
      return true;
    }
    case 'salto_brutal':
    case 'investida_de_escudo': {
      // Chegou no bando com tudo: onda de impacto em volta (sem pulo a mais: ele já veio pulando)
      const q = heroi.screenPos;
      const cor = id === 'salto_brutal' ? 0xc89a5a : 0x9fc6ff;
      anel(fx, q, cor, 84, 0.5, true, 7);
      anel(fx, q, 0xffffff, 50, 0.35, true, 3);
      for (let k = 0; k < 14; k++) {
        const a = (k / 14) * Math.PI * 2;
        fx.burst(q.x + Math.cos(a) * 38, q.y + Math.sin(a) * 19, cor, 3, 1.1);
      }
      window.setTimeout(c.acerto, 60);
      return true;
    }
    case 'pisao_sismico': {
      // Pulo e pisão: onda de terra em volta
      heroi.especial('salto');
      window.setTimeout(() => {
        const q = heroi.screenPos;
        anel(fx, q, 0xc89a5a, 72, 0.55, true, 7);
        anel(fx, q, 0xe8d0a0, 50, 0.4, true, 3);
        for (let k = 0; k < 12; k++) {
          const a = (k / 12) * Math.PI * 2;
          fx.burst(q.x + Math.cos(a) * 34, q.y + Math.sin(a) * 17, 0xb89060, 3, 1);
        }
        c.acerto();
      }, 300);
      return true;
    }
    case 'leque_de_adagas': {
      // Cinco adagas em leque na direção do bando
      let chegou = false;
      for (let k = 0; k < 5; k++) {
        const desvio = (k - 2) * 16;
        const s2 = imagem('fx_laminas_rapidas', 18);
        const node: Container = s2 ?? new Graphics().moveTo(-6, 0).lineTo(5, 0).stroke({ color: 0xdfe6f0, width: 2 }).poly([5, -2, 9, 0, 5, 2]).fill(0xffffff);
        projetil(fx, node, mao(), () => {
          const b = c.alvo();
          return { x: b.x + desvio, y: b.y + desvio * 0.4 };
        }, 480, () => {
          const b = c.alvo();
          fx.burst(b.x + desvio, b.y + desvio * 0.4, 0xdfe6f0, 4, 0.7);
          if (!chegou) {
            chegou = true;
            c.acerto();
          }
        });
      }
      return true;
    }
    case 'investida_brutal': {
      const a = c.alvo();
      heroi.especial('investida', a);
      window.setTimeout(() => {
        const b = c.alvo();
        const dir = b.x >= h.x ? 1 : -1;
        if (!estouro(fx, 'fx_investida_brutal', b, 70, 0.35, 0.5)) {
          const g = new Graphics();
          fx.animar(g, 0.3, (p, n) => {
            n.position.set(b.x, b.y);
            g.clear();
            g.arc(0, 0, 20, -1.2, 1.2).stroke({ color: 0xff7a3a, width: 6 * (1 - p) + 1, alpha: 1 - p });
            n.scale.set(dir * (0.8 + p * 0.6), 1);
          });
        } else if (dir < 0) {
          /* a imagem aponta para a direita: o efeito já fica no alvo */
        }
        fx.burst(b.x, b.y, 0xffa060, 18, 1.6);
        c.acerto();
      }, 150);
      return true;
    }
    case 'bola_de_fogo': {
      heroi.especial('conjurar');
      const s = imagem('fx_bola_de_fogo', 34);
      const node: Container = s ?? new Graphics().circle(0, 0, 7).fill({ color: 0xff7a2a, alpha: 0.5 }).circle(0, 0, 4).fill(0xffe08a);
      window.setTimeout(() => {
        projetil(fx, node, mao(), c.alvo, 240, () => {
          const b = c.alvo();
          if (!estouro(fx, 'fx_explosao_fogo', b, 80, 0.45, 0.8)) anel(fx, b, 0xff8a3a, 34, 0.45, false, 6);
          fx.burst(b.x, b.y, 0xff9a4a, 22, 1.6);
          c.acerto();
        }, 26);
      }, 220);
      return true;
    }
    case 'lanca_de_gelo': {
      heroi.especial('conjurar');
      const s = imagem('fx_lanca_de_gelo', 46);
      const node: Container = s ?? new Graphics().poly([-14, -2, 10, -1.5, 16, 0, 10, 1.5, -14, 2]).fill(0xbfeaff).stroke({ color: 0x6ac8ff, width: 1 });
      window.setTimeout(() => {
        projetil(fx, node, mao(), c.alvo, 420, () => {
          const b = c.alvo();
          fx.burst(b.x, b.y, 0x9fe0ff, 20, 1.4);
          anel(fx, b, 0xbfeaff, 22, 0.35, false, 3);
          c.acerto();
        });
      }, 200);
      return true;
    }
    case 'luz_restauradora': {
      heroi.especial('conjurar');
      if (!estouro(fx, 'fx_luz_restauradora', { x: h.x, y: h.y - 4 }, 90, 0.9, 0.4)) anel(fx, h, 0x9dffb0, 40, 0.9, true, 4);
      for (let k = 0; k < 3; k++) window.setTimeout(() => fx.burst(h.x + (Math.random() - 0.5) * 30, h.y - 10, 0xfff0a0, 8, 0.8), k * 180);
      window.setTimeout(c.acerto, 300);
      return true;
    }
    case 'julgamento': {
      heroi.especial('conjurar');
      const b = c.alvo();
      const s = imagem('fx_julgamento', 50);
      if (s) {
        const k0 = s.scale.x;
        s.anchor.set(0.5, 1);
        fx.animar(s, 0.7, (p, n) => {
          const q = c.alvo();
          n.position.set(q.x, q.y + 14);
          n.scale.set(k0 * (p < 0.2 ? p / 0.2 : 1 - (p - 0.2) * 0.3), k0 * Math.min(1, p / 0.2) * 1.2);
          n.alpha = p < 0.75 ? 1 : 1 - (p - 0.75) / 0.25;
        });
      } else {
        const g = new Graphics();
        fx.animar(g, 0.6, (p, n) => {
          const q = c.alvo();
          n.position.set(q.x, q.y + 12);
          g.clear();
          const w = 14 * (p < 0.2 ? p / 0.2 : 1 - (p - 0.2));
          g.rect(-w / 2, -140, w, 140).fill({ color: 0xfff0a0, alpha: 0.75 * (1 - p * 0.6) });
        });
      }
      window.setTimeout(() => {
        fx.burst(b.x, b.y, 0xfff0a0, 20, 1.4);
        c.acerto();
      }, 160);
      return true;
    }
    case 'golpe_de_escudo': {
      const a = c.alvo();
      heroi.especial('investida', a);
      window.setTimeout(() => {
        const b = c.alvo();
        if (!estouro(fx, 'fx_golpe_de_escudo', b, 56, 0.4, 0.7)) anel(fx, b, 0xe8b860, 26, 0.4, false, 4);
        // Estrelinhas do atordoado girando
        const g = new Graphics();
        fx.animar(g, 1.5, (p, n) => {
          const q = c.alvo();
          n.position.set(q.x, q.y - 26);
          g.clear();
          for (let k = 0; k < 3; k++) {
            const ang = p * Math.PI * 6 + (k * Math.PI * 2) / 3;
            g.star(Math.cos(ang) * 10, Math.sin(ang) * 4, 5, 2.6, 1.2).fill({ color: 0xffe27a, alpha: 1 - p * 0.6 });
          }
        });
        c.acerto();
      }, 140);
      return true;
    }
    case 'muralha': {
      heroi.especial('salto');
      const s = imagem('fx_muralha', 70);
      if (s) {
        const k0 = s.scale.x;
        s.anchor.set(0.5, 0.8);
        fx.animar(s, 1.4, (p, n) => {
          const q = heroi.screenPos;
          n.position.set(q.x, q.y);
          n.scale.set(k0 * (p < 0.15 ? p / 0.15 : 1));
          n.alpha = p < 0.7 ? 0.8 : 0.8 * (1 - (p - 0.7) / 0.3);
        });
      } else {
        const g = new Graphics();
        fx.animar(g, 1.4, (p, n) => {
          const q = heroi.screenPos;
          n.position.set(q.x, q.y);
          g.clear();
          const r = 26 * Math.min(1, p / 0.15);
          g.ellipse(0, -18, r, r * 1.1).fill({ color: 0xbff0b0, alpha: 0.25 * (1 - p) }).stroke({ color: 0xffe27a, width: 2, alpha: 1 - p });
        });
      }
      window.setTimeout(c.acerto, 200);
      return true;
    }
    case 'tiro_certeiro': {
      const s = imagem('fx_flecha', 34);
      const node: Container = s ?? new Graphics().moveTo(-9, 0).lineTo(8, 0).stroke({ color: 0x7af0d8, width: 2 }).poly([8, -2.5, 12, 0, 8, 2.5]).fill(0xe8fff8);
      // Rastro de luz atrás da flecha
      const de = mao();
      projetil(fx, node, de, c.alvo, 620, () => {
        const b = c.alvo();
        fx.burst(b.x, b.y, 0x7af0d8, 16, 1.4);
        anel(fx, b, 0x7af0d8, 18, 0.3, false, 2);
        c.acerto();
      });
      const trilha = new Graphics();
      fx.animar(trilha, 0.35, (p) => {
        const b = c.alvo();
        trilha.clear();
        trilha.moveTo(de.x, de.y).lineTo(de.x + (b.x - de.x) * Math.min(1, p * 2.2), de.y + (b.y - de.y) * Math.min(1, p * 2.2)).stroke({ color: 0x7af0d8, width: 2, alpha: 0.6 * (1 - p) });
      });
      return true;
    }
    case 'chuva_de_flechas': {
      heroi.especial('salto');
      const n = 7;
      let feitas = 0;
      for (let k = 0; k < n; k++) {
        window.setTimeout(() => {
          const b = c.alvo();
          const alvo = { x: b.x + (Math.random() - 0.5) * 40, y: b.y + (Math.random() - 0.5) * 14 };
          const s = imagem('fx_flecha', 26);
          const node: Container = s ?? new Graphics().moveTo(-7, 0).lineTo(6, 0).stroke({ color: 0x7af0d8, width: 1.6 }).poly([6, -2, 9, 0, 6, 2]).fill(0xe8fff8);
          projetil(fx, node, { x: alvo.x - 20, y: alvo.y - 130 }, () => alvo, 520, () => {
            fx.burst(alvo.x, alvo.y, 0xbff0e0, 4, 0.7);
            if (++feitas === 3) c.acerto();
          });
        }, 120 + k * 70);
      }
      return true;
    }
    case 'passo_sombrio':
    case 'golpe_sombrio': {
      const a = c.alvo();
      heroi.especial('investida', a);
      window.setTimeout(() => {
        const b = c.alvo();
        if (!estouro(fx, 'fx_golpe_sombrio', b, 60, 0.45, 0.4, 0.3)) {
          const g = new Graphics();
          fx.animar(g, 0.4, (p, n) => {
            n.position.set(b.x, b.y);
            g.clear();
            const r = 18 * Math.min(1, p * 3);
            g.moveTo(-r, -r).lineTo(r, r).moveTo(r, -r).lineTo(-r, r).stroke({ color: 0xb070ff, width: 4 * (1 - p) + 1, alpha: 1 - p });
          });
        }
        for (let k = 0; k < 6; k++) fx.burst(b.x + (Math.random() - 0.5) * 20, b.y, 0x6a3a9a, 3, 0.6);
        c.acerto();
      }, 140);
      return true;
    }
    case 'laminas_rapidas': {
      const n = c.golpeN ?? 0;
      window.setTimeout(() => {
        const a = c.alvo();
        if (n === 0) heroi.especial('investida', a);
        const b = c.alvo();
        const dir = b.x >= h.x ? 1 : -1;
        const s = imagem('fx_laminas_rapidas', 48);
        if (s) {
          const k0 = s.scale.x;
          fx.animar(s, 0.22, (p, nd) => {
            nd.position.set(b.x, b.y + (n - 1) * 6);
            nd.scale.set(dir * k0 * (0.7 + 0.4 * p), k0 * (0.7 + 0.4 * p));
            nd.alpha = 1 - p;
          });
        } else fx.slash(b.x, b.y + (n - 1) * 6, dir, true);
        c.acerto();
      }, n * 110);
      return true;
    }
  }
  return false;
}

/** Tremidinha na hora do acerto forte (o mundo balança um instante). */
export function tremer(mundo: Container, forca = 3): void {
  const x0 = mundo.pivot.x;
  const y0 = mundo.pivot.y;
  let t = 0;
  const id = window.setInterval(() => {
    t++;
    mundo.pivot.set(x0 + (Math.random() - 0.5) * forca, y0 + (Math.random() - 0.5) * forca);
    if (t > 6) {
      window.clearInterval(id);
      mundo.pivot.set(x0, y0);
    }
  }, 16);
}

/** Flecha ou bolinha de magia do ataque normal à distância. */
export function tiroSimples(fx: Effects, de: P, para: () => P, tipo: 'flecha' | 'magia', chega: () => void): void {
  const g = new Graphics();
  if (tipo === 'flecha') {
    g.moveTo(-6, 0).lineTo(5, 0).stroke({ color: 0x6a4a2a, width: 1.2 });
    g.poly([5, -1.6, 8, 0, 5, 1.6]).fill(0xd8d8e8);
    g.poly([-6, 0, -8, -1.8, -5, 0, -8, 1.8]).fill(0xff8fb8);
  } else {
    g.circle(0, 0, 4.5).fill({ color: 0xb48be8, alpha: 0.35 });
    g.circle(0, 0, 2.6).fill(0xe9dcff);
  }
  projetil(fx, g, de, para, tipo === 'flecha' ? 420 : 260, chega, tipo === 'flecha' ? 6 : 0, tipo === 'flecha');
}
