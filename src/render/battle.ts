/**
 * BattleView: transforma os EVENTOS do motor de luta (core/farm.ts) em animação.
 * Não decide nada de regra: só escolhe qual slime da tela representa o
 * monstro da vez, anda até ele e mostra golpes, números e efeitos.
 */
import { Container, Graphics, Text, TextStyle } from 'pixi.js';
import type { EventoFarm, MonstroVivo } from '../core/farm';
import { MONSTROS, ehAgressivo } from '../core/farm';
import { Rng } from '../core/rng';
import type { Slime } from './entities';
import { separarCorpos, type Corpo } from './entities';
import type { Hero } from './hero';
import type { Effects } from './fx';
import type { Emotes } from './emotes';
import type { MapDef } from './ground';
import { isOnPath } from './ground';
import { ITENS, nomeItem } from '../core/items';
import { B } from '../core/formulas';
import { animarHabilidade, carregarFxHabilidades, tremer } from './habFx';
import { HABILIDADE } from '../core/talentos';
import { limitar, lugarDeNascer, lugarQualquer } from './area';

/** Raio do corpo do personagem (em tiles). */
const RAIO_HEROI = 0.32;
/** Cor do projétil dos monstros que atacam de longe, pelo elemento. */
const COR_ELEMENTO: Record<string, number> = { agua: 0x6ec8ff, vento: 0xb8f0a8, terra: 0xc89a5a, fogo: 0xff7a3a, sagrado: 0xfff2a0, sombra: 0x9a6ad8, sombrio: 0x9a6ad8, neutro: 0xf0d8c0, gelo: 0xbfefff, raio: 0xfff36a, veneno: 0x9ad84a };

export class BattleView {
  target: Slime | null = null;
  private respawns: { slime: Slime; t: number }[] = [];
  private bars = new Graphics();
  private nameTag: Text;
  /** Opção do jogador: mostrar a vida embaixo do personagem. */
  mostrarBarras = true;
  private rng = new Rng(4242);
  private wanderT = 3;
  /** Onde o último monstro caiu (os itens aparecem ali). */
  private ultimaMorte = { x: 0, y: 0 };
  private pilhaItens = 0;
  /**
   * Golpe do jogador ainda no ar (espada descendo, flecha voando). Enquanto
   * isso, a morte do monstro e os drops esperam o golpe chegar.
   */
  private golpesNoAr = 0;
  private esperando: (() => void)[] = [];
  private esperaT = 0;
  private projeteis: { g: Graphics; de: { x: number; y: number }; para: () => { x: number; y: number }; t: number; dur: number; tipo: 'flecha' | 'magia' | 'inimigo'; cor?: number; chega: () => void }[] = [];
  /** Monstros de corpo a corpo andando até o personagem para bater. */
  private investidas: { s: Slime; t: number; golpe: () => void }[] = [];
  private air: Container;
  /** Monstros já derrotados pelo motor, esperando o golpe chegar para sumir. */
  private condenados = new Set<Slime>();
  /** O bando na luta do jogador: monstro do motor → o desenho dele. */
  private naLutaS = new Map<MonstroVivo, Slime>();
  /** Bandos do mapa (s.grupo é o índice aqui). */
  bandos: Slime[][] = [];
  /** Acertos da habilidade de área da vez: todos acontecem juntos quando o efeito chega. */
  private areaAtual: (() => void)[] | null = null;

  /** Este monstro está na luta do jogador? (os outros aventureiros não pegam) */
  naLuta(s: Slime): boolean {
    for (const x of this.naLutaS.values()) if (x === s) return true;
    return false;
  }

  /** O jogador largou a luta (sentou, andou, aventura): o bando volta a passear. */
  largar(): void {
    for (const x of this.naLutaS.values()) x.frozen = false;
    this.naLutaS.clear();
    this.target = null;
  }

  /** Um monstro morreu: renasce sozinho, ou o bando inteiro renasce junto quando o último cai. */
  private morreu(s: Slime, t: number): void {
    const b = s.grupo >= 0 ? this.bandos[s.grupo] : null;
    if (!b) return void this.respawns.push({ slime: s, t });
    if (b.every((x) => !x.alive) && !this.respawns.some((r) => r.slime.grupo === s.grupo)) this.respawns.push({ slime: s, t: (t + 3) / this.ritmo() });
  }

  constructor(
    private hero: Hero,
    private slimes: Slime[],
    private fx: Effects,
    private emotes: Emotes,
    private map: MapDef,
    airLayer: Container,
    screenLayer: Container,
    private world: Container,
    nome: string,
  ) {
    this.air = airLayer;
    airLayer.addChild(this.bars);
    this.nameTag = new Text({
      text: nome,
      style: new TextStyle({
        fontFamily: '"Trebuchet MS", Verdana, sans-serif',
        fontWeight: '900',
        fontSize: 13,
        fill: '#ffffff',
        stroke: { color: '#3b2f5c', width: 4, join: 'round' },
      }),
    });
    this.nameTag.anchor.set(0.5, 0);
    void carregarFxHabilidades();
    screenLayer.addChild(this.nameTag);
  }

  setName(nome: string): void {
    this.nameTag.text = nome;
  }

  /** Posição da cabeça do personagem na TELA (para emotes). */
  heroHead = () => {
    const p = this.hero.screenPos;
    const g = this.world.toGlobal({ x: p.x, y: p.y - 66 });
    return { x: g.x, y: g.y };
  };

  /** Posição acima da cabeça de um monstro, na TELA (balão de fala). */
  private cabecaDe(s: Slime) {
    return () => {
      const p = s.screenPos;
      const g = this.world.toGlobal({ x: p.x, y: p.y - s.altura - 4 });
      return { x: g.x, y: g.y };
    };
  }

  /** Chefe grita a fala dele (ex.: "Bero Bero!"). */
  private gritar(s: Slime, frase?: string): void {
    const f = frase ?? MONSTROS[s.monsterId]?.fala;
    if (f) this.emotes.falar(`chefe`, f, this.cabecaDe(s), '#2f7a5e');
  }

  private randomSpot(id: string): { i: number; j: number } {
    if (this.map.area) return lugarDeNascer(this.map, this.rng, id);
    for (let k = 0; k < 30; k++) {
      const i = this.rng.range(1.2, this.map.largura - 1.2);
      const j = this.rng.range(1.2, this.map.altura - 1.2);
      if (!isOnPath(this.map, i, j, -0.3)) return { i, j };
    }
    return { i: this.map.largura / 2, j: this.map.altura / 2 };
  }

  // ---------------------------------------------------------------- Mapa grande: caça e Mini Boss

  /** Chefe do mapa (Boss ou Mini Boss, um só): nasce num lugar sorteado quando chega a hora. */
  chefe: Slime | null = null;
  /** Hora (relógio, ms) em que o chefe volta. */
  chefeVolta = 0;
  /** Segundos até o chefe voltar (0 = já pode nascer). */
  get chefeT(): number {
    return Math.max(0, (this.chefeVolta - Date.now()) / 1000);
  }
  set chefeT(seg: number) {
    this.chefeVolta = Date.now() + seg * 1000;
  }
  /** Avisos para a interface (o chefe nasceu). */
  aoSurgirChefe: (nome: string) => void = () => {};
  /** O chefe morreu (pelo jogador ou por outro aventureiro): quem chama marca a hora e sorteia a volta. */
  aoMorrerChefe: () => void = () => {};
  /** Monstros que outro aventureiro (bot) já pegou: o jogador não disputa o mesmo. */
  ocupados = new Set<Slime>();

  configurarChefe(s: Slime, volta: number): void {
    this.chefe = s;
    this.chefeVolta = volta;
    s.die();
  }

  /** Outro aventureiro derrubou este monstro: some e renasce depois. */
  derrotadoPorOutro(s: Slime): void {
    const p = s.screenPos;
    s.die();
    this.ocupados.delete(s);
    this.fx.burst(p.x, p.y - 6, 0xfff6d0, 10, 1);
    if (s === this.chefe) this.aoMorrerChefe();
    else this.morreu(s, 4);
  }

  /** O personagem ainda está andando até o monstro da vez (a luta espera). */
  get chegando(): boolean {
    return !!this.target && this.hero.moving && !this.hero.down;
  }

  /**
   * Quem caçar agora (o motor pergunta): o Mini Boss, se estiver vivo; senão
   * o monstro livre mais perto. Null = ninguém por perto ainda.
   */
  escolher = (): string[] | null => {
    const r = this.escolherAlvo();
    if (!r) {
      this.escolhidos = [];
      return null;
    }
    if (r === this.chefe) {
      this.escolhidos = [r];
      return [r.monsterId];
    }
    // O bando: os companheiros dele e quem mais estiver livre bem perto
    const B2 = B.bando;
    // Área maior puxa mais gente de perto para a luta
    const junta = B2.junta * (1 + this.tamArea());
    const perto = this.slimes
      .filter((s) => s !== r && s !== this.chefe && this.livre(s) && (s.grupo === r.grupo && r.grupo >= 0 ? Math.hypot(s.i - r.i, s.j - r.j) < junta * 2 : Math.hypot(s.i - r.i, s.j - r.j) < junta))
      .sort((a, b) => Math.hypot(a.i - r.i, a.j - r.j) - Math.hypot(b.i - r.i, b.j - r.j))
      .slice(0, B2.maxNaLuta - 1);
    this.escolhidos = [r, ...perto];
    return this.escolhidos.map((s) => s.monsterId);
  };
  private livre(s: Slime): boolean {
    return s.alive && !this.condenados.has(s) && !this.ocupados.has(s) && !this.naLuta(s);
  }
  private escolherAlvo(): Slime | null {
    const c = this.chefe;
    const hp = this.hero.screenPos;
    const livre = (s: Slime) => this.livre(s);
    // O jogador clicou num monstro: é ele
    const pf = this.preferido;
    this.preferido = null;
    if (pf && livre(pf) && (pf !== c || this.podeChefe())) return pf;
    if (!this.autoLigado()) return null;
    // Mini Boss: vai atrás dele em qualquer canto, a não ser que o jogador esteja
    // levando o personagem (aí só se ele estiver perto, para dar para fugir)
    const levando = performance.now() - this.ultimoComando < 60_000;
    if (c && livre(c) && this.podeChefe() && this.podeAtacar(c.monsterId) && (!levando || Math.hypot(c.screenPos.x - hp.x, c.screenPos.y - hp.y) < 520)) return c;
    // Monstro agressivo que te viu vem primeiro (ele te ataca, você revida)
    const raio = B.combate.raioAgressivo * 18;
    let melhor: Slime | null = null;
    let md = Infinity;
    for (const s of this.slimes) {
      if (!livre(s) || !ehAgressivo(MONSTROS[s.monsterId] ?? {}) || !this.podeAtacar(s.monsterId) || (s === c && !this.podeChefe())) continue;
      const p = s.screenPos;
      const d = Math.hypot(p.x - hp.x, p.y - hp.y);
      if (d < raio && d < md) {
        md = d;
        melhor = s;
      }
    }
    if (melhor) return melhor;
    md = Infinity;
    for (const s of this.slimes) {
      if (s === c || !livre(s) || !this.podeAtacar(s.monsterId)) continue;
      const p = s.screenPos;
      const d = Math.hypot(p.x - hp.x, p.y - hp.y);
      if (d < md) {
        md = d;
        melhor = s;
      }
    }
    return melhor;
  }
  private escolhidos: Slime[] = [];
  /** Auto-ataque ligado? (desligado: só luta com quem o jogador clicar) */
  autoLigado: () => boolean = () => true;
  /** O auto-ataque pode ir atrás deste tipo de monstro? */
  podeAtacar: (id: string) => boolean = () => true;
  /** O jogador pode entrar na luta contra o chefe agora? (não se já caiu nesta luta) */
  podeChefe: () => boolean = () => true;
  /** Vida do chefe (0..1) enquanto a luta de grupo acontece, para a barra dele. */
  vidaChefe: () => number | null = () => null;
  /** Velocidade de andar do personagem (quadros/s), com a velocidade de movimento dos itens. */
  velAndar: () => number = () => B.jogador.velocidadeAndar;
  /** Ritmo do jogo para este personagem (1 = sem velocidade de movimento; 3 = no teto): os bandos renascem mais rápido. */
  ritmo = (): number => Math.max(1, this.velAndar() / B.jogador.velocidadeAndar);
  /** Tamanho da área do personagem (0.5 = +50%). */
  tamArea: () => number = () => 0;
  /** Tamanho do desenho da habilidade de área (1 = 2x2). */
  private escalaArea(id: string): number {
    const h = HABILIDADE[id];
    return h?.area ? ((h.lado ?? 2) / 2) * (1 + this.tamArea()) : 1;
  }
  /** Abates seguidos (para o "x5 abates!"). */
  private combo = { n: 0, t: 0 };
  /** Rastro da habilidade de movimento (faíscas atrás do personagem). */
  private rastro: { t: number; cor: number; mov: string } | null = null;
  /** Monstro em que o jogador clicou (o próximo alvo). */
  preferido: Slime | null = null;
  /** Quando o jogador mandou andar pela última vez (performance.now). */
  ultimoComando = -1e9;

  /** Escolhe qual slime representa o monstro que o motor chamou. */
  private pickSlime(monsterId: string, k = 0): Slime | null {
    if (this.chefe && this.chefe.alive && this.chefe.monsterId === monsterId) return this.chefe;
    const e = this.escolhidos[k];
    if (e && e.monsterId === monsterId && this.livre(e)) return e;
    const alive = this.slimes.filter((s) => this.livre(s) && s !== this.chefe);
    if (!alive.length) return null;
    const dist = (s: Slime) => Math.hypot(s.i - this.hero.i, s.j - this.hero.j);
    const same = alive.filter((s) => s.monsterId === monsterId).sort((a, b) => dist(a) - dist(b));
    const chosen = same[0] ?? alive.sort((a, b) => dist(a) - dist(b))[0];
    if (chosen.monsterId !== monsterId) chosen.setMonster(monsterId, MONSTROS[monsterId].variante);
    return chosen;
  }

  /** Um golpe do jogador chegou: libera o que estava esperando (morte, drops). */
  private golpeChegou(): void {
    this.golpesNoAr = Math.max(0, this.golpesNoAr - 1);
    if (this.golpesNoAr === 0) {
      const lista = this.esperando;
      this.esperando = [];
      lista.forEach((f) => f());
    }
  }

  onEvent(ev: EventoFarm): void {
    if (this.golpesNoAr > 0 && (ev.tipo === 'derrotou' || ev.tipo === 'drop' || ev.tipo === 'estoque' || (ev.tipo === 'chefeVencido' && this.target === this.chefe))) {
      // Guarda QUAL monstro morreu: o próximo pode surgir antes do golpe chegar
      const alvo = ev.tipo === 'derrotou' ? this.naLutaS.get(ev.monstro) ?? this.target : this.target;
      if (ev.tipo === 'chefeVencido') this.target = null;
      if (ev.tipo === 'derrotou') {
        if (this.target === alvo) this.target = null;
        this.naLutaS.delete(ev.monstro);
        if (alvo) this.condenados.add(alvo);
      }
      this.esperando.push(() => this.tratar(ev, alvo));
      return;
    }
    this.tratar(ev, ev.tipo === 'derrotou' ? this.naLutaS.get(ev.monstro) ?? this.target : this.target);
  }

  /** Leva o personagem até o monstro (encostado, ou mais longe com arco/cajado). */
  private irAte(s: Slime, chefe: boolean, soSeLonge = false): void {
    const hero = this.hero;
    const di = hero.i - s.i;
    const dj = hero.j - s.j;
    const d = Math.hypot(di, dj) || 1;
    // Para encostado no corpo do monstro (nunca dentro dele), ou mais longe com arco/cajado
    const encosta = s.raio + RAIO_HEROI + 0.05;
    if (soSeLonge && d <= Math.max(hero.alcance, encosta) + 0.35) return;
    const perto = Math.min(Math.max(hero.alcance + (chefe ? 0.7 : 0), encosta), Math.max(d, encosta));
    let ti = s.i + (di / d) * perto;
    let tj = s.j + (dj / d) * perto;
    if (chefe) {
      // Chefe alto: o personagem para AO LADO dele na tela (não na frente nem atrás)
      const lado = hero.screenPos.x >= s.screenPos.x ? 1 : -1;
      const k = Math.max(perto, 1.2) / Math.SQRT2;
      const lim = limitar(this.map, s.i + lado * k, s.j - lado * k, 0.8);
      ti = lim.i;
      tj = lim.j;
      s.sprite.scale.x = -lado * Math.abs(s.sprite.scale.x);
    }
    const far = Math.hypot(ti - hero.i, tj - hero.j);
    // Mapa grande: anda de verdade até o monstro (a luta espera ele chegar)
    if (this.map.area) hero.walkTo(ti, tj, this.velAndar());
    else hero.walkTo(ti, tj, Math.max(2.4, far / 1.0)); // chega dentro do tempo de aproximação
  }

  private tratar(ev: EventoFarm, alvo: Slime | null): void {
    const hero = this.hero;
    switch (ev.tipo) {
      case 'surgiu': {
        for (const x of this.naLutaS.values()) x.frozen = false;
        this.naLutaS.clear();
        ev.bando.forEach((mv, k) => {
          const b = this.pickSlime(mv.def.id, k);
          if (!b || this.naLuta(b)) return;
          this.naLutaS.set(mv, b);
          b.frozen = true;
          b.targetI = b.i; // parado até a hora de atacar
          b.targetJ = b.j;
          // Vira para o personagem (a arte dos monstros olha para a esquerda)
          b.sprite.scale.x = (hero.screenPos.x > b.screenPos.x ? -1 : 1) * Math.abs(b.sprite.scale.x);
        });
        this.escolhidos = [];
        const s = this.naLutaS.get(ev.monstro) ?? null;
        this.target = s;
        if (!s) return;
        if (ev.monstro.def.chefe) {
          const sp = s.screenPos;
          this.fx.ring(sp.x, sp.y);
          this.fx.burst(sp.x, sp.y - s.altura / 2, 0xffd84a, 24, 1.6);
          this.gritar(s);
          this.emotes.show('jogador', 'surpresa', this.heroHead);
        }
        // Para perto do monstro (de longe, com arco ou cajado), do lado em que o personagem está
        this.irAte(s, !!ev.monstro.def.chefe);
        break;
      }
      case 'alvo': {
        // O alvo caiu: o próximo do bando (anda até ele se estiver longe)
        const s = this.naLutaS.get(ev.monstro) ?? null;
        this.target = s;
        if (s && s.alive) this.irAte(s, false, true);
        break;
      }
      case 'golpe': {
        const s = (ev.alvo && this.naLutaS.get(ev.alvo)) || this.target;
        if (!s) return;
        const sp = s.screenPos;
        const hp = hero.screenPos;
        if (ev.de === 'jogador' && ev.respingo) {
          // Ataque normal em área: um número menor em cada um do bando, junto com o golpe
          this.golpesNoAr++;
          this.esperaT = 1.2;
          window.setTimeout(() => {
            const p = s.screenPos;
            if (s.alive) s.hit(hero.i, hero.j);
            this.fx.damage(p.x, p.y - 10, ev.dano, 'normal');
            this.fx.burst(p.x, p.y - 8, 0xffe6a0, 3, 0.7);
            this.golpeChegou();
          }, hero.aDistancia ? 380 : 220);
          break;
        }
        if (ev.de === 'jogador') {
          // O efeito do acerto acontece quando o golpe chega (não na hora do clique do motor)
          const acerto = () => {
            const p = s.screenPos;
            if (ev.habilidade && !ev.golpeN && !ev.areaN) {
              this.fx.damage(hp.x, hp.y - 46, ev.habilidade, 'critico');
              tremer(this.world, 3);
            }
            if (ev.acertou) {
              s.hit(hero.i, hero.j);
              if (!hero.aDistancia) this.fx.slash(p.x, p.y - 8, p.x >= hp.x ? 1 : -1, ev.critico);
              this.fx.damage(p.x, p.y - 12, ev.dano, ev.critico ? 'critico' : 'normal');
              this.fx.burst(p.x, p.y - 8, ev.critico ? 0xffd84a : hero.tipoArma === 'cajado' ? 0xc9a8ff : 0xfff1a0, ev.critico ? 16 : 6);
            } else {
              this.fx.damage(p.x, p.y - 12, 'Errou', 'errou');
            }
            this.golpeChegou();
          };
          this.golpesNoAr++;
          this.esperaT = 1.2;
          // Área: os outros monstros do bando levam o golpe junto com o primeiro (uma animação só)
          if (ev.areaN && this.areaAtual) {
            this.areaAtual.push(acerto);
            break;
          }
          let chegou: () => void = acerto;
          if (ev.areaN === 0) {
            const lista = [acerto];
            this.areaAtual = lista;
            chegou = () => {
              if (this.areaAtual === lista) this.areaAtual = null;
              lista.forEach((f) => f());
            };
          }
          // Habilidade: animação própria (giro, bola de fogo, chuva de flechas…)
          if (ev.habId && animarHabilidade(ev.habId, { fx: this.fx, heroi: hero, alvo: () => ({ x: s.screenPos.x, y: s.screenPos.y - Math.min(30, s.altura / 2) }), acerto: chegou, golpeN: ev.golpeN, escala: this.escalaArea(ev.habId) })) break;
          if (chegou !== acerto) {
            chegou();
            break;
          }
          hero.atacar(s.i, s.j, () => {
            if (!hero.aDistancia) return acerto();
            const tipo = hero.tipoArma === 'arco' ? 'flecha' : 'magia';
            const g = new Graphics();
            if (tipo === 'flecha') {
              g.moveTo(-6, 0).lineTo(5, 0).stroke({ color: 0x6a4a2a, width: 1.2 });
              g.poly([5, -1.6, 8, 0, 5, 1.6]).fill(0xd8d8e8);
              g.poly([-6, 0, -8, -1.8, -5, 0, -8, 1.8]).fill(0xff8fb8);
            } else {
              g.circle(0, 0, 4.5).fill({ color: 0xb48be8, alpha: 0.35 });
              g.circle(0, 0, 2.6).fill(0xe9dcff);
            }
            this.air.addChild(g);
            const de = hero.pontaDaArma();
            const dist = Math.hypot(sp.x - de.x, sp.y - de.y);
            this.projeteis.push({ g, de, para: () => ({ x: s.screenPos.x, y: s.screenPos.y - 10 }), t: 0, dur: Math.max(0.12, dist / (tipo === 'flecha' ? 420 : 260)), tipo, chega: acerto });
          });
        } else {
          const def = MONSTROS[s.monsterId];
          // O golpe do monstro aparece quando chega no personagem
          const levou = () => {
            const h = hero.screenPos;
            if (ev.acertou) {
              hero.flash();
              this.fx.damage(h.x, h.y - 20, ev.dano, 'recebido');
            } else {
              this.fx.damage(h.x, h.y - 20, 'Esquivou', 'errou');
            }
          };
          if (def?.chefe && this.rng.chance(0.3)) this.gritar(s);
          if (def?.ataque === 'distancia') {
            // De longe: dá um pulinho e lança um projétil na cor do elemento dele
            s.lunge(hero.i, hero.j);
            const cor = COR_ELEMENTO[def.elemento] ?? 0xff9a7a;
            const g = new Graphics();
            g.circle(0, 0, 5).fill({ color: cor, alpha: 0.35 });
            g.circle(0, 0, 3).fill(cor);
            g.circle(-0.8, -0.8, 1.1).fill(0xffffff);
            this.air.addChild(g);
            const de = { x: sp.x, y: sp.y - Math.min(18, s.altura / 2) };
            const dist = Math.hypot(hp.x - de.x, hp.y - de.y);
            this.projeteis.push({ g, de, para: () => ({ x: hero.screenPos.x, y: hero.screenPos.y - 14 }), t: 0, dur: Math.max(0.15, dist / 240), tipo: 'inimigo', cor, chega: levou });
          } else {
            // Corpo a corpo: se estiver longe (você ataca de longe), anda até encostar e só então bate
            const di = hero.i - s.i;
            const dj = hero.j - s.j;
            const d = Math.hypot(di, dj) || 1;
            const encosta = s.raio + RAIO_HEROI + 0.1;
            const bater = () => {
              s.lunge(hero.i, hero.j);
              levou();
            };
            if (d > encosta + 0.35 && !this.investidas.some((x) => x.s === s)) {
              const alvo = limitar(this.map, hero.i - (di / d) * encosta, hero.j - (dj / d) * encosta, 0.8);
              s.targetI = alvo.i;
              s.targetJ = alvo.j;
              this.investidas.push({ s, t: 0, golpe: bater });
            } else if (this.investidas.some((x) => x.s === s)) {
              this.investidas.push({ s, t: 0, golpe: bater });
            } else bater();
          }
        }
        break;
      }
      case 'derrotou': {
        const s = alvo;
        if (this.target === alvo) this.target = null;
        if (s) this.condenados.delete(s);
        if (!s) return;
        const sp = s.screenPos;
        s.die();
        if (ev.monstro.def.chefe) this.gritar(s, 'Bero… bero…');
        this.ultimaMorte = { x: sp.x, y: sp.y };
        this.pilhaItens = 0;
        // Morte em massa: estouro maior e o contador de abates seguidos
        this.fx.burst(sp.x, sp.y - 6, 0xfff6d0, 18, 1.5);
        this.fx.burst(sp.x, sp.y - 10, COR_ELEMENTO[MONSTROS[s.monsterId]?.elemento ?? 'neutro'] ?? 0xfff6d0, 8, 1.1);
        this.fx.damage(sp.x, sp.y - 4, ev.xp, 'xp');
        const agora = performance.now();
        this.combo.n = agora - this.combo.t < 1600 ? this.combo.n + 1 : 1;
        this.combo.t = agora;
        if (this.combo.n >= 3 && (this.combo.n <= 5 || this.combo.n % 5 === 0)) {
          const h = hero.screenPos;
          this.fx.damage(h.x, h.y - 62, `x${this.combo.n} ABATES!`, 'critico');
          if (this.combo.n === 5 || this.combo.n === 10) tremer(this.world, this.combo.n === 10 ? 4 : 2);
        }
        if (s === this.chefe) this.aoMorrerChefe();
        else this.morreu(s, this.map.area ? 4 : 2.5);
        if (this.rng.chance(0.06)) this.emotes.show('jogador', this.rng.pick(['feliz', 'risada', 'estrela'] as const), this.heroHead);
        break;
      }
      case 'nivel': {
        const p = hero.screenPos;
        this.fx.levelUp(p.x, p.y, `NÍVEL ${ev.nivel}!`, '#ffd84a');
        this.emotes.show('jogador', 'estrela', this.heroHead);
        break;
      }
      case 'nivelTalento': {
        const p = hero.screenPos;
        this.fx.levelUp(p.x, p.y - 26, `Talento ${ev.nivel}`, '#d9b8ff', 0xd9c2ff);
        break;
      }
      case 'chefeVencido': {
        const s = this.chefe;
        if (this.target === s) this.target = null;
        if (!s || !s.alive) return;
        const sp = s.screenPos;
        this.gritar(s, 'Bero… bero…');
        s.die();
        this.ultimaMorte = { x: sp.x, y: sp.y };
        this.pilhaItens = 0;
        this.fx.burst(sp.x, sp.y - 6, 0xfff6d0, 30, 1.8);
        this.fx.ring(sp.x, sp.y);
        if (ev.xp) this.fx.damage(sp.x, sp.y - 4, ev.xp, 'xp');
        this.aoMorrerChefe();
        if (ev.posicao >= 0) this.emotes.show('jogador', 'estrela', this.heroHead);
        break;
      }
      case 'chefeFuria': {
        const s = this.chefe;
        if (s && s.alive) {
          const sp = s.screenPos;
          this.fx.burst(sp.x, sp.y - s.altura / 2, 0xff4a3a, 34, 1.8);
          this.fx.ring(sp.x, sp.y);
          this.gritar(s, 'GRRRAAAH!!');
        }
        break;
      }
      case 'chefeVenceu': {
        const s = this.chefe;
        if (this.target === s) this.target = null;
        if (s && s.alive) {
          this.gritar(s, 'Bero bero bero!');
          s.die();
          this.chefeT = B.chefeVolta.fugiuSeg; // venceu: vai embora e volta logo, em outro lugar
        }
        break;
      }
      case 'chefeFugiu': {
        const s = this.target;
        if (s) {
          this.gritar(s, 'Bero bero bero!');
          s.die();
          if (s === this.chefe) this.chefeT = B.chefeVolta.fugiuSeg; // fugiu: volta logo, em outro lugar
          else this.morreu(s, 2.5);
        }
        this.target = null;
        break;
      }
      case 'caiu': {
        hero.down = true;
        for (const x of this.naLutaS.values()) if (x !== this.chefe) x.frozen = false;
        this.naLutaS.clear();
        this.target = null;
        this.emotes.show('jogador', 'duvida', this.heroHead);
        break;
      }
      case 'drop': {
        const r = ITENS[ev.item.id].raridade;
        const u = this.ultimaMorte;
        const y = u.y - 26 - this.pilhaItens++ * 9;
        this.fx.damage(u.x, y, `${ITENS[ev.item.id].icone} ${nomeItem(ev.item)}${ev.guardado ? '' : ' (vendido)'}`, `item_${r}`);
        if (r === 'raro' || r === 'epico' || r === 'lendario' || r === 'mitico' || r === 'divino') {
          this.fx.burst(u.x, u.y - 10, r === 'raro' ? 0x7cc4ff : r === 'epico' ? 0xd39bff : r === 'lendario' ? 0xffe066 : r === 'divino' ? 0xbfe6ff : 0xff4a3a, r === 'divino' ? 60 : 26, 1.6);
          this.fx.ring(u.x, u.y);
          this.emotes.show('jogador', 'surpresa', this.heroHead);
        }
        break;
      }
      case 'estoque': {
        const d = ITENS[ev.id];
        const u = this.ultimaMorte;
        this.fx.damage(u.x, u.y - 26 - this.pilhaItens++ * 9, `${d.icone} ${d.nome}`, `item_${d.raridade}`);
        break;
      }
      case 'habilidade': {
        const p = hero.screenPos;
        this.fx.damage(p.x, p.y - 46, ev.nome, 'critico');
        if (!ev.id || !animarHabilidade(ev.id, { fx: this.fx, heroi: hero, alvo: () => hero.screenPos, acerto: () => {}, escala: this.escalaArea(ev.id) })) this.fx.burst(p.x, p.y - 20, 0xc9a8ff, 14, 1.3);
        break;
      }
      case 'mobilidade': {
        const p = hero.screenPos;
        this.fx.damage(p.x, p.y - 46, ev.nome, 'critico');
        const cor = { salto: 0xffb36a, dash: 0xbfe3ff, blink: 0xc9a8ff, veloz: 0xfff3a0 }[ev.mov];
        this.rastro = { t: ev.mov === 'veloz' ? 6 : 2, cor, mov: ev.mov };
        if (ev.mov === 'veloz') {
          this.fx.burst(p.x, p.y - 20, cor, 24, 1.6);
          if (this.target) this.irAte(this.target, this.target === this.chefe); // já corre mais rápido
          break;
        }
        if (ev.mov === 'blink') {
          // Some num estouro e aparece no bando quase na hora
          this.fx.burst(p.x, p.y - 18, cor, 22, 1.5);
          hero.impulsionar('blink', 40);
        } else hero.impulsionar(ev.mov, ev.mov === 'salto' ? 3.2 : 4.5);
        break;
      }
      case 'pocao': {
        const p = hero.screenPos;
        this.fx.damage(p.x, p.y - 40, ev.cura, 'cura');
        this.fx.burst(p.x, p.y - 20, 0x9dffb0, 10);
        break;
      }
      case 'reviveu': {
        hero.down = false;
        const p = hero.screenPos;
        this.fx.burst(p.x, p.y - 14, 0x9dffb0, 18);
        this.fx.damage(p.x, p.y - 30, 'Reviveu!', 'cura');
        break;
      }
    }
  }

  /** hpFrac: vida do jogador (0..1). monsterFrac: vida do alvo (ou null). */
  update(dt: number, hpFrac: number, monsterFrac: number | null): void {
    // Rastro da habilidade de movimento; na chegada, um estouro (e um tranco no salto)
    if (this.rastro) {
      const r = this.rastro;
      r.t -= dt;
      const hp0 = this.hero.screenPos;
      if (this.hero.impulso || (r.mov === 'veloz' && this.hero.moving)) {
        if (r.mov !== 'blink' && Math.random() < 0.8) this.fx.burst(hp0.x + (Math.random() - 0.5) * 8, hp0.y - 6 - Math.random() * 20, r.cor, 1, 0.35);
      } else if (r.mov !== 'veloz') {
        this.fx.burst(hp0.x, hp0.y - 14, r.cor, r.mov === 'blink' ? 22 : 12, 1.3);
        if (r.mov === 'salto') tremer(this.world, 3);
        r.t = 0;
      }
      if (r.t <= 0) this.rastro = null;
    }
    // Flechas e magias voando
    for (let k = this.projeteis.length - 1; k >= 0; k--) {
      const pr = this.projeteis[k];
      pr.t += dt / pr.dur;
      const alvo = pr.para();
      const t = Math.min(1, pr.t);
      const arco = pr.tipo === 'flecha' ? Math.sin(t * Math.PI) * 10 : Math.sin(t * Math.PI * 3) * 2;
      const x = pr.de.x + (alvo.x - pr.de.x) * t;
      const y = pr.de.y + (alvo.y - pr.de.y) * t - arco;
      if (pr.tipo === 'flecha') pr.g.rotation = Math.atan2(alvo.y - pr.de.y - Math.cos(t * Math.PI) * 10 * Math.PI, alvo.x - pr.de.x);
      else if (Math.random() < 0.5) this.fx.burst(x, y, pr.cor ?? 0xd9c2ff, 1, 0.4);
      pr.g.position.set(x, y);
      if (pr.t >= 1) {
        pr.g.destroy();
        this.projeteis.splice(k, 1);
        pr.chega();
      }
    }
    // Monstros indo até o personagem: bate quando chega (ou depois de 1,6 s, para não travar)
    for (let k = this.investidas.length - 1; k >= 0; k--) {
      const iv = this.investidas[k];
      iv.t += dt;
      if (!iv.s.alive) this.investidas.splice(k, 1);
      else if (!iv.s.moving || iv.t > 1.6) {
        this.investidas.splice(k, 1);
        iv.golpe();
      }
    }
    // Segurança: se algo travar (ex.: o personagem caiu), não deixa a morte do monstro presa
    if (this.golpesNoAr > 0) {
      this.esperaT -= dt;
      if (this.esperaT <= 0 || this.hero.down) {
        this.golpesNoAr = 1;
        this.golpeChegou();
      }
    }

    for (let k = this.respawns.length - 1; k >= 0; k--) {
      const r = this.respawns[k];
      r.t -= dt;
      if (r.t <= 0) {
        const id = this.rng.pick(this.map.monstros.flatMap((m) => Array(m.peso).fill(m.id) as string[]));
        const spot = this.randomSpot(id);
        const b = r.slime.grupo >= 0 ? this.bandos[r.slime.grupo] : [r.slime];
        // O bando inteiro renasce junto, num lugar novo
        for (const x of b) {
          const q = b.length > 1 ? limitar(this.map, spot.i + this.rng.range(-1.1, 1.1), spot.j + this.rng.range(-1.1, 1.1), 0.8) : spot;
          x.respawn(q.i, q.j, id, MONSTROS[id].variante);
          if (x.grupo >= 0) x.casa = { i: spot.i, j: spot.j };
        }
        this.respawns.splice(k, 1);
      }
    }

    // Chefe: nasce num lugar sorteado do mapa quando chega a hora
    const ch = this.chefe;
    if (ch && !ch.alive && this.map.miniBoss) {
      if (Date.now() >= this.chefeVolta) {
        const q = lugarQualquer(this.map, this.rng);
        const p = limitar(this.map, q.i, q.j, 1);
        ch.respawn(p.i, p.j, this.map.miniBoss.id, MONSTROS[this.map.miniBoss.id].variante);
        ch.frozen = true; // o chefe espera parado: todos vão até ele
        this.fx.ring(ch.screenPos.x, ch.screenPos.y);
        this.gritar(ch);
        this.aoSurgirChefe(MONSTROS[this.map.miniBoss.id].nome);
      }
    }

    // Sem alvo e sem andar: dá uns passinhos pelo mapa de vez em quando
    if (!this.target && !this.hero.down && !this.hero.sitting && !this.hero.moving) {
      this.wanderT -= dt;
      if (this.wanderT <= 0) {
        this.wanderT = this.rng.range(3, 6);
        const n = limitar(this.map, this.hero.i + this.rng.range(-1.5, 1.5), this.hero.j + this.rng.range(-1.5, 1.5), 1.5);
        this.hero.walkTo(n.i, n.j);
      }
    }

    // Ninguém ocupa o mesmo espaço: personagem e monstros vivos se empurram
    const corpos: Corpo[] = [];
    if (!this.hero.down) corpos.push({ w: this.hero, raio: RAIO_HEROI, cede: this.hero.moving ? 0.6 : 0.25 });
    for (const s of this.slimes) {
      if (!s.alive) continue;
      corpos.push({ w: s, raio: s.raio, cede: s === this.target ? 0.4 : 1 });
    }
    separarCorpos(corpos, this.map);

    // Barrinhas de vida (no mundo, acima das cabeças)
    const g = this.bars;
    g.clear();
    const bar = (x: number, y: number, w: number, frac: number, color: number) => {
      g.rect(Math.round(x - w / 2) - 1, Math.round(y) - 1, w + 2, 4).fill(0x3b2f5c);
      g.rect(Math.round(x - w / 2), Math.round(y), w, 2).fill(0x6a5a80);
      g.rect(Math.round(x - w / 2), Math.round(y), Math.max(0, Math.round(w * frac)), 2).fill(color);
    };
    const hp = this.hero.screenPos;
    // A vida do personagem fica EMBAIXO dele (a mana entra aqui quando existir)
    const comBarra = this.mostrarBarras && !this.hero.down;
    if (comBarra) bar(hp.x, hp.y + 3, 24, hpFrac, hpFrac > 0.3 ? 0x7be08a : 0xff7b7b);
    const vc = this.chefe && this.chefe.alive && this.target !== this.chefe ? this.vidaChefe() : null;
    if (vc !== null && this.chefe) {
      const sp = this.chefe.screenPos;
      const alto = this.chefe.altura;
      bar(sp.x, sp.y - alto - 5, Math.max(18, alto * 0.9), vc, 0xff8a7a);
    }
    // O resto do bando na luta: barrinha de cada um
    for (const [mv, x] of this.naLutaS) {
      if (!x.alive || x === this.target || mv.hp <= 0) continue;
      const sp = x.screenPos;
      bar(sp.x, sp.y - x.altura - 5, Math.max(14, x.altura * 0.7), mv.hp / mv.status.hpMax, 0xff8a7a);
    }
    if (this.target && monsterFrac !== null) {
      const sp = this.target.screenPos;
      const alto = this.target.altura;
      bar(sp.x, sp.y - alto - 5, Math.max(18, alto * 0.9), monsterFrac, 0xff8a7a);
    }

    // Nome embaixo dos pés
    const feet = this.world.toGlobal({ x: hp.x, y: hp.y + (comBarra ? 7 : 2) });
    this.nameTag.position.set(Math.round(feet.x), Math.round(feet.y));
  }
}
