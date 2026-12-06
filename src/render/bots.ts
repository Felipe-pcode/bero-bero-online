/**
 * AVENTUREIROS (bots): outros "jogadores" caçando no mesmo mapa. Só visual por
 * enquanto, mas já disputam os monstros com você: monstro que um bot pegou
 * fica ocupado, e às vezes um bot chega primeiro no Mini Boss.
 * No jogo online, aqui entram os jogadores de verdade.
 */
import { Container, Text, TextStyle } from 'pixi.js';
import type { Look } from '../core/types';
import { Rng } from '../core/rng';
import { MONSTROS } from '../core/farm';
import { Hero } from './hero';
import type { Slime } from './entities';
import type { MapDef } from './ground';
import { limitar, lugarQualquer } from './area';
import type { Effects } from './fx';
import type { BattleView } from './battle';

const NOMES = ['Lumi', 'Kaito', 'Bia_Star', 'Draknor', 'Mel', 'Tet0', 'Yuna', 'Rafa', 'Nino', 'Sora', 'Pudim', 'Zeca'];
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
    const nomes = [...NOMES].sort(() => this.rng.next() - 0.5);
    for (let k = 0; k < quantos; k++) {
      const look: Look = {
        sex: this.rng.chance(0.5) ? 'F' : 'M',
        hairStyle: this.rng.int(0, 5),
        hairColor: this.rng.pick(CABELOS),
        eyeColor: '#6a4a9a',
        skin: '#ffd9bf',
        outfit: '#7fa8dc',
      };
      const p = lugarQualquer(map, this.rng);
      const hero = new Hero(p.i, p.j, look, shadows, entities);
      hero.setEquip({ arma: this.rng.pick(ARMAS) });
      const nome = new Text({ text: nomes[k % nomes.length], style: ESTILO });
      nome.anchor.set(0.5, 0);
      telaLayer.addChild(nome);
      this.bots.push({ hero, nome, alvo: null, golpes: 0, atacaT: 0, pensaT: this.rng.range(0.5, 3) });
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
    for (const b of this.bots) {
      const h = b.hero;
      // Alvo sumiu ou o jogador pegou primeiro: procura outro
      if (b.alvo && (!b.alvo.alive || this.battle.target === b.alvo)) this.soltar(b);
      if (!b.alvo) {
        b.pensaT -= dt;
        if (b.pensaT <= 0) {
          b.pensaT = this.rng.range(1, 3.5);
          const s = this.escolher(b);
          if (s) {
            b.alvo = s;
            b.golpes = MONSTROS[s.monsterId]?.chefe ? 24 : this.rng.int(3, 6);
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
              const chefe = !!MONSTROS[s.monsterId]?.chefe;
              this.battle.derrotadoPorOutro(s);
              if (chefe) this.aoAvisar(`${b.nome.text} derrotou o ${MONSTROS[s.monsterId].chefe === 'boss' ? 'Boss' : 'Mini Boss'} ${MONSTROS[s.monsterId].nome} antes de você!`);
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

  /** Monstro livre mais perto (às vezes vai atrás do Mini Boss). */
  private escolher(b: Bot): Slime | null {
    const c = this.battle.chefe;
    if (c && c.alive && !this.battle.ocupados.has(c) && this.battle.target !== c && this.rng.chance(0.25)) return c;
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
