/**
 * CENA DA AVENTURA (masmorra, Mítica+ e Torre) num mapa de verdade.
 *
 * Masmorra e Mítica+: o grupo entra pelo canto do mapa e anda pelo caminho;
 * cada grupo de monstros aparece quando o grupo chega perto; no fim do
 * caminho, a clareira do chefe.
 * Torre: uma sala quadrada (um andar). Ao entrar, todos os monstros do andar
 * aparecem de uma vez.
 *
 * As regras continuam em src/core/arena.ts: aqui só se desenha o que o motor
 * conta (EventoArena) e se avisa o motor quando o grupo está andando
 * (a.andando), para a próxima onda esperar o grupo chegar.
 */
import { Application, ColorMatrixFilter, Container, Graphics, Sprite } from 'pixi.js';
import type { EstadoArena, EventoArena, Lutador } from '../core/arena';
import { MONSTROS } from '../core/farm';
import { HABILIDADE } from '../core/talentos';
import { carregarPintura } from './assets';
import { Slime } from './entities';
import { Effects } from './fx';
import { Hero } from './hero';
import { toScreen, toTile } from './iso';
import type { MapDef } from './ground';
import { animarHabilidade, carregarFxHabilidades, tiroSimples, tremer } from './habFx';

type Ponto = { x: number; y: number };

/**
 * Caminho em frações da imagem (0..1). Masmorra: do canto de baixo à esquerda
 * (entrada) até a clareira em cima à direita; as paradas são onde os grupos de
 * monstros esperam. Torre: da escada de baixo até o meio da sala.
 */
const CAMINHO_MASMORRA: Ponto[] = [
  { x: 0.03, y: 0.95 },
  { x: 0.1, y: 0.83 },
  { x: 0.15, y: 0.745 },
  { x: 0.24, y: 0.68 },
  { x: 0.28, y: 0.6 },
  { x: 0.33, y: 0.535 },
  { x: 0.43, y: 0.51 },
  { x: 0.48, y: 0.42 },
  { x: 0.56, y: 0.36 },
  { x: 0.64, y: 0.39 },
  { x: 0.7, y: 0.3 },
  { x: 0.73, y: 0.22 },
  { x: 0.77, y: 0.17 },
  { x: 0.84, y: 0.22 },
];
/** Índices do caminho onde ficam as ondas (a última é a clareira do chefe). */
const PARADAS_MASMORRA = [3, 6, 9, 13];
/** Torre: entra pela escada de baixo à esquerda; os monstros ficam no círculo do meio. */
const CAMINHO_TORRE: Ponto[] = [
  { x: 0.16, y: 0.84 },
  { x: 0.3, y: 0.7 },
  { x: 0.51, y: 0.5 },
];

export interface OpcoesCena {
  tipo: 'masmorra' | 'torre' | 'mitica';
}

export class CenaAventura {
  readonly raiz = new Container();
  private world = new Container();
  private ground = new Container();
  private shadows = new Container();
  private entities = new Container();
  private air = new Container();
  private numbers = new Container();
  private fx: Effects;
  private herois = new Map<string, Hero>();
  private monstros = new Map<string, Slime>();
  private mapa!: MapDef;
  private larg = 1;
  private alt = 1;
  private caminho: Ponto[] = [];
  private paradas: number[] = [];
  /** Até que ponto do caminho o grupo já chegou. */
  private noCaminho = 0;
  /** Onda que o grupo está indo enfrentar (0 = primeira). */
  private indoPara = 0;
  private rotas = new Map<Hero, { i: number; j: number }[]>();
  private camX = 0;
  private camY = 0;
  private zoom = 3;
  private pronto = false;
  private cenarioAntes = Hero.cenario;
  private mitica: boolean;

  constructor(
    private app: Application,
    private a: EstadoArena,
    private op: OpcoesCena,
  ) {
    this.mitica = op.tipo === 'mitica';
    this.entities.sortableChildren = true;
    this.world.addChild(this.ground, this.shadows, this.entities, this.air);
    this.raiz.addChild(this.world, this.numbers);
    this.fx = new Effects(this.numbers, this.air, this.shadows, this.world);
    if (import.meta.env.DEV) (window as unknown as { __cena: unknown }).__cena = this; // só para testes
    Hero.cenario = null; // a cena não tem obstáculos: anda reto pelo caminho
    void carregarFxHabilidades();
  }

  /** Carrega a pintura e monta o grupo na entrada. */
  async montar(): Promise<void> {
    const torre = this.op.tipo === 'torre';
    let pintura = await carregarPintura(torre ? 'assets/mapas/torre_andar.jpg' : 'assets/mapas/toca_do_berossauro.jpg');
    let provisoria = false;
    if (!pintura) {
      // Até a arte própria chegar: outro mapa, com outras cores
      pintura = await carregarPintura(torre ? 'assets/mapas/colinas_de_algodao.jpg' : 'assets/mapas/bosque_sussurrante.jpg');
      provisoria = true;
    }
    const esc = 0.8;
    if (pintura) {
      const sp = new Sprite(pintura);
      if (torre && provisoria) {
        // Sala quadrada provisória: só o meio da pintura
        sp.scale.set(esc);
        this.larg = this.alt = Math.min(sp.width, sp.height) * 0.75;
        sp.position.set(-(sp.width - this.larg) / 2, -(sp.height - this.alt) / 2);
        const m = new Graphics().rect(0, 0, this.larg, this.alt).fill(0xffffff);
        this.ground.addChild(m);
        sp.mask = m;
      } else {
        sp.scale.set(esc);
        this.larg = sp.width;
        this.alt = sp.height;
      }
      const filtros: ColorMatrixFilter[] = [];
      if (provisoria || this.mitica) {
        const cm = new ColorMatrixFilter();
        if (this.mitica) {
          cm.hue(-35, false);
          cm.brightness(0.78, true);
        } else if (torre) {
          cm.desaturate();
          cm.brightness(0.85, true);
        } else cm.brightness(0.9, false);
        filtros.push(cm);
      }
      sp.filters = filtros;
      this.ground.addChildAt(sp, 0);
    } else {
      this.larg = 2400;
      this.alt = 1350;
    }
    this.mapa = {
      area: { x0: 0, y0: 0, x1: this.larg, y1: this.alt },
      largura: 999,
      altura: 999,
    } as unknown as MapDef;
    const c = torre ? CAMINHO_TORRE : CAMINHO_MASMORRA;
    this.caminho = c.map((p) => ({ x: p.x * this.larg, y: p.y * this.alt }));
    this.paradas = torre ? [c.length - 1] : PARADAS_MASMORRA;
    // Grupo na entrada, em fila
    const ent = this.caminho[0];
    this.a.grupo.forEach((l, k) => {
      const t = toTile(ent.x - k * 18, ent.y + k * 10);
      const h = new Hero(t.i, t.j, l.look!, this.shadows, this.entities);
      h.setEquip(l.equip ?? {});
      this.herois.set(l.id, h);
    });
    this.camX = ent.x;
    this.camY = ent.y;
    this.app.stage.addChild(this.raiz);
    this.redimensionar();
    window.addEventListener('resize', this.redimensionar);
    this.pronto = true;
    // Masmorra: anda até o primeiro grupo; torre: os monstros já estão na sala
    if (torre) this.a.andando = false;
    else this.andarAte(0);
  }

  private redimensionar = (): void => {
    const w = this.app.screen.width;
    const h = this.app.screen.height;
    const cobrir = Math.max(w / this.larg, h / this.alt);
    this.zoom = Math.max(cobrir, (h * 0.13) / 62);
    this.world.scale.set(this.zoom);
  };

  // ------------------------------------------------------------ andar pelo caminho

  /** Leva o grupo até a parada da onda n (o motor espera em a.andando). */
  private andarAte(n: number): void {
    const alvoIdx = this.paradas[Math.min(n, this.paradas.length - 1)];
    // Para um pouco antes do ponto dos monstros
    const pontos: Ponto[] = [];
    for (let k = this.noCaminho + 1; k <= alvoIdx; k++) pontos.push(this.caminho[k]);
    if (!pontos.length) return;
    const fim = pontos[pontos.length - 1];
    const antes = this.caminho[Math.max(0, alvoIdx - 1)];
    const d = Math.hypot(fim.x - antes.x, fim.y - antes.y) || 1;
    const recuo = 150;
    pontos[pontos.length - 1] = { x: fim.x - ((fim.x - antes.x) / d) * recuo, y: fim.y - ((fim.y - antes.y) / d) * recuo };
    this.noCaminho = alvoIdx;
    this.indoPara = n;
    this.a.andando = true;
    let k = 0;
    for (const [, h] of this.herois) {
      if (h.down) continue;
      const lado = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 16;
      const atras = k * 12;
      const rota = pontos.map((p, idx) => {
        const prox = pontos[idx + 1] ?? p;
        const ant = pontos[idx - 1] ?? this.caminho[Math.max(0, alvoIdx - pontos.length)];
        const dx = (prox.x - ant.x) || 1;
        const dy = prox.y - ant.y;
        const dd = Math.hypot(dx, dy) || 1;
        return toTile(p.x - (dx / dd) * atras - (dy / dd) * lado, p.y - (dy / dd) * atras + (dx / dd) * lado);
      });
      this.rotas.set(h, rota);
      k++;
    }
  }

  /** Centro de onde os monstros da onda n ficam. */
  private pontoDaOnda(n: number): Ponto {
    return this.caminho[this.paradas[Math.min(n, this.paradas.length - 1)]];
  }

  // ------------------------------------------------------------ eventos do motor

  tratar(evs: EventoArena[]): void {
    if (!this.pronto) return;
    for (const ev of evs) {
      switch (ev.tipo) {
        case 'onda':
          this.surgirOnda(ev.n - 1);
          break;
        case 'golpe':
          this.golpe(ev);
          break;
        case 'habilidade': {
          const h = this.herois.get(ev.de);
          const hab = ev.id ? HABILIDADE[ev.id] : undefined;
          if (!h || !hab) break;
          const p = h.screenPos;
          this.fx.damage(p.x, p.y - 46, ev.nome, 'critico');
          // Cura e escudo: a animação sai aqui. Em área: uma animação só (os números saem nos golpes)
          if (hab.cura || hab.buff) animarHabilidade(hab.id, { fx: this.fx, heroi: h, alvo: () => h.screenPos, acerto: () => {} });
          else if (hab.area) {
            const alvo = ev.alvo ? this.monstros.get(ev.alvo) : undefined;
            animarHabilidade(hab.id, { fx: this.fx, heroi: h, alvo: () => (alvo ? this.meio(alvo) : h.screenPos), acerto: () => tremer(this.world, 3) });
          }
          break;
        }
        case 'cura': {
          const h = this.herois.get(ev.alvo);
          if (!h) break;
          const p = h.screenPos;
          this.fx.damage(p.x, p.y - 40, `+${ev.valor}`, 'cura');
          this.fx.burst(p.x, p.y - 20, 0x9dffb0, 8);
          break;
        }
        case 'pocao': {
          const h = this.herois.get('jogador');
          if (!h) break;
          const p = h.screenPos;
          this.fx.damage(p.x, p.y - 40, `+${ev.cura}`, 'cura');
          break;
        }
        case 'caiu': {
          const h = this.herois.get(ev.id);
          if (h) h.down = true;
          const m = this.monstros.get(ev.id);
          if (m) {
            const atraso = 350;
            window.setTimeout(() => {
              const p = m.screenPos;
              m.die();
              this.fx.burst(p.x, p.y - 6, 0xfff6d0, 14, 1.2);
            }, atraso);
          }
          break;
        }
        case 'golpeForte': {
          tremer(this.world, 8);
          const chefe = [...this.monstros.values()].find((s) => s.alive);
          if (chefe) chefe.lunge(chefe.i - 1, chefe.j + 1);
          for (const [id, h] of this.herois) {
            const l = this.a.grupo.find((x) => x.id === id);
            if (!l || l.hp <= 0) continue;
            h.flash();
          }
          break;
        }
        case 'carga': {
          const chefe = [...this.monstros.values()].find((s) => s.alive);
          if (chefe) {
            const p = chefe.screenPos;
            this.fx.ring(p.x, p.y);
            this.fx.burst(p.x, p.y - 30, 0xff6a5a, 20, 1.4);
          }
          break;
        }
        case 'quebrou': {
          const chefe = [...this.monstros.values()].find((s) => s.alive);
          if (chefe) {
            const p = chefe.screenPos;
            this.fx.burst(p.x, p.y - 30, 0xffb45a, 30, 2);
            this.fx.ring(p.x, p.y, 0xffb45a);
          }
          break;
        }
        case 'inspirou':
          for (const [, h] of this.herois) {
            const p = h.screenPos;
            this.fx.burst(p.x, p.y - 20, 0xffe27a, 12, 1.2);
          }
          break;
      }
    }
  }

  private meio(s: Slime): Ponto {
    const p = s.screenPos;
    return { x: p.x, y: p.y - Math.min(40, s.altura / 2) };
  }

  /** A onda n aparece no ponto dela (cresce do chão) e olha para o grupo. */
  private surgirOnda(n: number): void {
    for (const [, s] of this.monstros) {
      s.sprite.destroy();
      s.shadow.destroy();
    }
    this.monstros.clear();
    const c = this.pontoDaOnda(n);
    const lista = this.a.inimigos;
    lista.forEach((l: Lutador, k) => {
      const ang = (k / Math.max(1, lista.length)) * Math.PI * 2 + 0.6;
      const r = l.chefe ? 0 : lista.length > 1 ? 52 + lista.length * 4 : 0;
      const t = toTile(c.x + Math.cos(ang) * r * 1.3, c.y + Math.sin(ang) * r * 0.7);
      const def = MONSTROS[l.monstroId!];
      const s = new Slime(t.i, t.j, l.monstroId!, def?.variante ?? 0, 700 + k + n * 10, this.shadows, this.entities, this.mapa);
      if (l.chefe) s.aumentar(1.6);
      s.frozen = true;
      this.monstros.set(l.id, s);
      const p = s.screenPos;
      this.fx.burst(p.x, p.y - 10, l.chefe ? 0xffd84a : 0xfff1a0, l.chefe ? 26 : 8, l.chefe ? 1.6 : 1);
      if (l.chefe) this.fx.ring(p.x, p.y);
    });
    // O grupo se espalha: corpo a corpo encostado, arco e cajado mais longe
    const centro = c;
    let k = 0;
    for (const [id, h] of this.herois) {
      if (h.down) continue;
      const hp = h.screenPos;
      const dx = hp.x - centro.x;
      const dy = hp.y - centro.y;
      const d = Math.hypot(dx, dy) || 1;
      const chefe = lista.some((x) => x.chefe);
      const raio = chefe ? 60 : lista.length > 1 ? 52 + lista.length * 4 : 0;
      const dist = raio + (h.aDistancia ? h.alcance * 22 : 34);
      const lado = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.55;
      const ang = Math.atan2(dy, dx) + lado;
      const t = toTile(centro.x + Math.cos(ang) * dist, centro.y + Math.sin(ang) * dist * 0.75);
      this.rotas.set(h, [t]);
      void id;
      k++;
    }
    // Monstros olham para o grupo
    const eu = this.herois.get('jogador');
    if (eu) for (const [, s] of this.monstros) s.sprite.scale.x = (eu.screenPos.x > s.screenPos.x ? -1 : 1) * Math.abs(s.sprite.scale.x);
  }

  private golpe(ev: Extract<EventoArena, { tipo: 'golpe' }>): void {
    const h = this.herois.get(ev.de);
    if (h) {
      // Golpe do grupo num monstro
      const s = this.monstros.get(ev.alvo);
      if (!s) return;
      const acerto = () => {
        const p = this.meio(s);
        if (ev.acertou) {
          s.hit(h.i, h.j);
          this.fx.damage(p.x, p.y, ev.dano, ev.critico ? 'critico' : 'normal');
          if (ev.fraqueza) this.fx.burst(p.x, p.y, 0xff8a3a, 10, 1.3);
          this.fx.burst(p.x, p.y, ev.critico ? 0xffd84a : 0xfff1a0, ev.critico ? 14 : 5);
        } else this.fx.damage(p.x, p.y, 'Errou', 'errou');
      };
      const hab = ev.habId ? HABILIDADE[ev.habId] : undefined;
      if (hab?.area) {
        window.setTimeout(acerto, 320); // a animação única saiu no evento "habilidade"
        return;
      }
      if (hab && animarHabilidade(hab.id, { fx: this.fx, heroi: h, alvo: () => this.meio(s), acerto, golpeN: ev.golpeN })) return;
      h.atacar(s.i, s.j, () => {
        if (!h.aDistancia) {
          const p = this.meio(s);
          if (ev.acertou) this.fx.slash(p.x, p.y, p.x >= h.screenPos.x ? 1 : -1, ev.critico);
          return acerto();
        }
        tiroSimples(this.fx, h.pontaDaArma(), () => this.meio(s), h.tipoArma === 'arco' ? 'flecha' : 'magia', acerto);
      });
      return;
    }
    // Golpe de um monstro no grupo
    const s = this.monstros.get(ev.de);
    const alvo = this.herois.get(ev.alvo);
    if (!s || !alvo) return;
    s.lunge(alvo.i, alvo.j);
    const p = alvo.screenPos;
    if (ev.acertou) {
      alvo.flash();
      this.fx.damage(p.x, p.y - 20, ev.dano, 'recebido');
    } else this.fx.damage(p.x, p.y - 20, 'Esquivou', 'errou');
  }

  // ------------------------------------------------------------ quadro a quadro

  update(dt: number): void {
    if (!this.pronto) return;
    // Rotas: cada um segue os pontos dele
    let andando = false;
    for (const [h, rota] of this.rotas) {
      if (h.down) {
        this.rotas.delete(h);
        continue;
      }
      if (!h.moving) {
        const n = rota.shift();
        if (n) h.walkTo(n.i, n.j, 3.8, true);
        else this.rotas.delete(h);
      }
      if (h.moving || rota.length) andando = true;
    }
    // Chegou: libera a próxima onda
    if (this.a.andando && !andando) this.a.andando = false;
    // Onda vencida e ainda tem mais: anda até a próxima
    const vivos = this.a.inimigos.some((x) => x.hp > 0);
    const total = this.a.cfg.ondas.length + (this.a.cfg.chefe ? 1 : 0);
    if (!this.a.fim && !vivos && !this.a.andando && this.a.onda < total && this.a.onda > this.indoPara && this.op.tipo !== 'torre') {
      this.andarAte(this.a.onda);
    }
    for (const [, h] of this.herois) h.update(dt);
    for (const [, s] of this.monstros) s.update(dt);
    this.fx.update(dt);
    // Câmera: segue o jogador (ou o meio do grupo)
    const eu = this.herois.get('jogador');
    const alvo = eu && !eu.down ? eu.screenPos : this.meioDoGrupo();
    const k = 1 - Math.pow(0.03, dt);
    this.camX += (alvo.x - this.camX) * k;
    this.camY += (alvo.y - 16 - this.camY) * k;
    const w = this.app.screen.width;
    const hh = this.app.screen.height;
    let wx = w / 2 - this.camX * this.zoom;
    let wy = hh * 0.55 - this.camY * this.zoom;
    wx = Math.min(0, Math.max(w - this.larg * this.zoom, wx));
    wy = Math.min(0, Math.max(hh - this.alt * this.zoom, wy));
    this.world.position.set(Math.round(wx), Math.round(wy));
  }

  private meioDoGrupo(): Ponto {
    let x = 0;
    let y = 0;
    let n = 0;
    for (const [, h] of this.herois) {
      const p = h.screenPos;
      x += p.x;
      y += p.y;
      n++;
    }
    return n ? { x: x / n, y: y / n } : toScreen(0, 0);
  }

  /** Torre: o grupo sobe a escada do canto (antes do próximo andar). */
  subirEscada(): Promise<void> {
    const alvo = toTile(this.larg * 0.86, this.alt * 0.17);
    for (const [, h] of this.herois) {
      h.down = false;
      this.rotas.set(h, [alvo]);
    }
    return new Promise((r) => window.setTimeout(r, 1400));
  }

  destruir(): void {
    window.removeEventListener('resize', this.redimensionar);
    Hero.cenario = this.cenarioAntes;
    this.raiz.destroy({ children: true });
  }
}

