/**
 * AVENTUREIROS (bots): outros "jogadores" caçando no mesmo mapa. Disputam os
 * monstros com você (monstro que um bot pegou fica ocupado). Quando o chefe do
 * mapa nasce, eles (e outros que chegam de fora) lutam contra ele junto com
 * você: quem decide os golpes é o motor (core/farm.ts → luta), aqui só anima.
 * No jogo online, aqui entram os jogadores de verdade.
 */
import { Container, Text, TextStyle } from 'pixi.js';
import type { Look } from '../core/types';
import type { EventoFarm } from '../core/farm';
import { Rng } from '../core/rng';
import { MONSTROS } from '../core/farm';
import { Hero } from './hero';
import type { Slime } from './entities';
import type { MapDef } from './ground';
import { limitar, lugarQualquer } from './area';
import type { Effects } from './fx';
import type { BattleView } from './battle';

const NOMES = ['Lumi', 'Kaito', 'Bia_Star', 'Draknor', 'Mel', 'Tet0', 'Yuna', 'Rafa', 'Nino', 'Sora', 'Pudim', 'Zeca', 'Akira', 'Duda', 'Ravena', 'Thor_BR', 'Kiki', 'Lobinho', 'Nyx', 'Pipoca', 'Gael', 'Mirai'];
const CABELOS = ['#f29bb6', '#7a5a3c', '#ffd25a', '#3b3b4f', '#9ad0f5', '#b48be8', '#e86a5a', '#f4efe4'];
const ARMAS = ['espada_do_orvalho', 'arco_do_bosque', 'cajado_florido', 'montante_raiz_antiga', 'adaga_mare', 'espada_aurora'];

const ESTILO = new TextStyle({
  fontFamily: '"Trebuchet MS", Verdana, sans-serif',
  fontWeight: '900',
  fontSize: 12,
  fill: '#dff3ff',
  stroke: { color: '#2a3a5c', width: 4, join: 'round' },
});

interface Bot {
  hero: Hero;
  nome: Text;
  alvo: Slime | null;
  golpes: number;
  atacaT: number;
  pensaT: number;
  /** Na luta contra o chefe: o índice dele na luta. */
  grupo?: number;
  /** Veio de fora só para a luta (vai embora depois). */
  extra?: boolean;
  /** Indo embora: some quando o tempo acabar. */
  saindo?: number;
}

export class Aventureiros {
  private bots: Bot[] = [];
  private rng = new Rng((Date.now() & 0xffff) + 77);
  /** Avisos (ex.: um bot venceu o Mini Boss). */
  aoAvisar: (msg: string) => void = () => {};

  constructor(
    private map: MapDef,
    quantos: number,
    shadows: Container,
    entities: Container,
    private telaLayer: Container,
    private world: Container,
    private battle: BattleView,
    private slimes: Slime[],
    private fx: Effects,
  ) {
    this.nomes = [...NOMES].sort(() => this.rng.next() - 0.5);
    this.shadows = shadows;
    this.entities = entities;
    for (let k = 0; k < quantos; k++) this.criar(lugarQualquer(map, this.rng));
  }
  private nomes: string[];
  private shadows: Container;
  private entities: Container;
  private nomeK = 0;

  private criar(p: { i: number; j: number }, extra = false): Bot {
    {
      const look: Look = {
        sex: this.rng.chance(0.5) ? 'F' : 'M',
        hairStyle: this.rng.int(0, 5),
        hairColor: this.rng.pick(CABELOS),
        eyeColor: '#6a4a9a',
        skin: '#ffd9bf',
        outfit: '#7fa8dc',
      };
      const hero = new Hero(p.i, p.j, look, this.shadows, this.entities);
      hero.setEquip({ arma: this.rng.pick(ARMAS) });
      const nome = new Text({ text: this.nomes[this.nomeK++ % this.nomes.length], style: ESTILO });
      nome.anchor.set(0.5, 0);
      this.telaLayer.addChild(nome);
      const b: Bot = { hero, nome, alvo: null, golpes: 0, atacaT: 0, pensaT: this.rng.range(0.5, 3), extra };
      this.bots.push(b);
      return b;
    }
  }

  /**
   * O chefe nasceu: forma a luta com `quantos` aventureiros. Os que já estão
   * no mapa entram primeiro; o resto chega de fora. Devolve os nomes, na
   * ordem dos índices da luta.
   */
  formarGrupo(quantos: number): string[] {
    this.desfazerGrupo();
    const nomes: string[] = [];
    const livres = this.bots.filter((b) => !b.extra && b.saindo === undefined);
    for (let k = 0; k < quantos; k++) {
      let b = livres[k];
      if (!b) {
        // Chega de fora: aparece num canto qualquer do mapa
        b = this.criar(lugarQualquer(this.map, this.rng), true);
      }
      this.soltar(b);
      b.grupo = k;
      b.hero.down = false;
      nomes.push(b.nome.text);
    }
    return nomes;
  }

  /** Acabou a luta: os que vieram de fora vão embora, os outros voltam a caçar. */
  desfazerGrupo(): void {
    for (const b of this.bots) {
      if (b.grupo === undefined) continue;
      b.grupo = undefined;
      b.hero.down = false;
      if (b.extra) {
        b.saindo = this.rng.range(4, 7);
        const n = lugarQualquer(this.map, this.rng);
        b.hero.walkTo(n.i, n.j, 3);
      }
    }
  }

  private doGrupo(k: number): Bot | undefined {
    return this.bots.find((b) => b.grupo === k);
  }

  /** Animações da luta contra o chefe (o motor já decidiu tudo). */
  onEvento(ev: EventoFarm): void {
    const ch = this.battle.chefe;
    if (!ch) return;
    if (ev.tipo === 'grupoGolpe') {
      const b = this.doGrupo(ev.k);
      if (!b || b.hero.down) return;
      b.hero.atacar(ch.i, ch.j, () => {
        if (!ch.alive) return;
        const p = ch.screenPos;
        if (ev.acertou) {
          ch.hit(b.hero.i, b.hero.j);
          this.fx.damage(p.x + this.rng.range(-14, 14), p.y - 12 - this.rng.range(0, 16), ev.dano, ev.critico ? 'critico' : 'normal');
        } else this.fx.damage(p.x, p.y - 12, 'Errou', 'errou');
      });
    } else if (ev.tipo === 'chefeBate') {
      const b = this.doGrupo(ev.k);
      if (!b) return;
      ch.lunge(b.hero.i, b.hero.j);
      const p = b.hero.screenPos;
      if (ev.acertou) {
        b.hero.flash();
        this.fx.damage(p.x, p.y - 20, ev.dano, 'recebido');
      } else this.fx.damage(p.x, p.y - 20, 'Esquivou', 'errou');
    } else if (ev.tipo === 'aliadoCaiu') {
      const b = this.doGrupo(ev.k);
      if (b) b.hero.down = true;
    } else if (ev.tipo === 'chefeVencido' || ev.tipo === 'chefeVenceu') {
      this.desfazerGrupo();
    }
  }

  /** Posições (para o minimapa). */
  get posicoes(): { i: number; j: number }[] {
    return this.bots.map((b) => ({ i: b.hero.i, j: b.hero.j }));
  }

  private soltar(b: Bot): void {
    if (b.alvo) {
      this.battle.ocupados.delete(b.alvo);
      b.alvo.frozen = false;
    }
    b.alvo = null;
  }

  /** Corpos dos aventureiros (para a poeira dos passos). */
  get corpos() {
    return this.bots.map((b) => b.hero);
  }

  update(dt: number): void {
    for (let q = this.bots.length - 1; q >= 0; q--) {
      const b = this.bots[q];
      if (b.saindo === undefined) continue;
      b.saindo -= dt;
      b.hero.sprite.alpha = Math.min(1, b.saindo);
      if (b.saindo <= 0) {
        b.hero.remover();
        b.nome.destroy();
        this.bots.splice(q, 1);
      }
    }
    for (const b of this.bots) {
      const h = b.hero;
      if (b.grupo !== undefined) {
        // Na luta contra o chefe: vai até um lugar em volta dele e fica lá (os golpes vêm do motor)
        const ch = this.battle.chefe;
        if (ch && ch.alive && !h.down && !h.moving && Math.hypot(h.i - ch.i, h.j - ch.j) > h.alcance + 1.6) {
          const ang = (b.grupo / 10) * Math.PI * 2 + 0.4;
          const r = Math.max(1.3, Math.min(h.alcance + 0.6, 3));
          const n = limitar(this.map, ch.i + Math.cos(ang) * r, ch.j + Math.sin(ang) * r, 0.8);
          h.walkTo(n.i, n.j, 3.6);
        }
        h.update(dt);
        const p = h.screenPos;
        const g = this.world.toGlobal({ x: p.x, y: p.y + 2 });
        b.nome.position.set(Math.round(g.x), Math.round(g.y));
        continue;
      }
      if (b.saindo !== undefined) {
        h.update(dt);
        const p = h.screenPos;
        const g = this.world.toGlobal({ x: p.x, y: p.y + 2 });
        b.nome.position.set(Math.round(g.x), Math.round(g.y));
        b.nome.alpha = Math.min(1, b.saindo);
        continue;
      }
      // Alvo sumiu ou o jogador pegou primeiro: procura outro
      if (b.alvo && (!b.alvo.alive || this.battle.target === b.alvo)) this.soltar(b);
      if (!b.alvo) {
        b.pensaT -= dt;
        if (b.pensaT <= 0) {
          b.pensaT = this.rng.range(1, 3.5);
          const s = this.escolher(b);
          if (s) {
            b.alvo = s;
            b.golpes = this.rng.int(3, 6);
            this.battle.ocupados.add(s);
            s.frozen = true;
            const lado = h.i - s.i;
            const n = limitar(this.map, s.i + Math.sign(lado || 1) * (h.alcance + 0.4), s.j);
            h.walkTo(n.i, n.j, 3);
          } else if (!h.moving) {
            const n = limitar(this.map, h.i + this.rng.range(-3, 3), h.j + this.rng.range(-3, 3), 1);
            h.walkTo(n.i, n.j, 2.2);
          }
        }
      } else if (!h.moving) {
        // Chegou: bate até derrubar
        const s = b.alvo;
        b.atacaT -= dt;
        if (b.atacaT <= 0) {
          b.atacaT = this.rng.range(0.8, 1.2);
          h.atacar(s.i, s.j, () => {
            if (!s.alive || b.alvo !== s) return;
            s.hit(h.i, h.j);
            const p = s.screenPos;
            this.fx.damage(p.x, p.y - 12, this.rng.int(20, 140), 'normal');
            if (--b.golpes <= 0) {
              this.battle.derrotadoPorOutro(s);
              this.soltar(b);
            }
          });
        }
      }
      h.update(dt);
      const p = h.screenPos;
      const g = this.world.toGlobal({ x: p.x, y: p.y + 2 });
      b.nome.position.set(Math.round(g.x), Math.round(g.y));
    }
  }

  /** Monstro livre mais perto (o chefe só na luta de grupo). */
  private escolher(b: Bot): Slime | null {
    const c = this.battle.chefe;
    let melhor: Slime | null = null;
    let md = Infinity;
    for (const s of this.slimes) {
      if (!s.alive || s === c || s === this.battle.target || this.battle.ocupados.has(s)) continue;
      const d = Math.hypot(s.i - b.hero.i, s.j - b.hero.j);
      if (d < md) {
        md = d;
        melhor = s;
      }
    }
    return md < 40 ? melhor : null;
  }
}
