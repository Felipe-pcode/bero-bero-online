/**
 * O PERSONAGEM na tela: anda, senta, cai e ataca.
 *
 * O que aparece por cima da roupa são só ARMA, MÃO SECUNDÁRIA e CABEÇA. A
 * roupa não muda com equipamento: ela vem do visual (loja/cash ou o visual
 * exclusivo da classe).
 *
 * As armas usam o mesmo desenho do ícone do item (diagonal: cabo embaixo à
 * esquerda, ponta em cima à direita). Cada tipo de arma tem o seu golpe:
 *   espadas, machado, maça → corte (levanta e desce)
 *   adaga                  → estocada rápida
 *   arco                   → puxa e solta uma flecha (de longe)
 *   cajado                 → ergue e lança uma esfera mágica (de longe)
 *   sem arma               → empurrão (como antes)
 *
 * Quem decide QUANDO atacar é o motor (core). Aqui só tem o "como".
 */
import { Container, Sprite, Texture } from 'pixi.js';
import { heroFrames, texturaDoEquip, texturaVestido, type CabecaMedida, type PoseTex, type TexturasHeroi, type VestidoTex, type MaosMundo } from './assets';
import { ART_H, FEET_Y } from './heroArt';
import { carregarRoupa, roupaCarregada } from './heroPack';
import { Walker } from './entities';
import type { Cenario } from './cenario';
import { ITENS } from '../core/items';
import { B } from '../core/formulas';
import type { Look, TipoArma } from '../core/types';

/** Lado maior de cada arma, em unidades do mundo (o personagem tem ~59). */
const TAMANHO_ARMA: Record<TipoArma, number> = {
  espada2m: 30,
  machado: 26,
  maca: 21,
  espada1m: 22,
  adaga: 13,
  cajado: 34,
  arco: 26,
};
const TAMANHO_ESCUDO = 17;

/**
 * Onde ficam as mãos (a partir dos pés, com a arte sem espelhar), medido nos desenhos:
 * - de frente (olhando para baixo-direita) a mão DIREITA (arma) fica à esquerda da tela
 *   e a ESQUERDA (escudo) à direita;
 * - de costas (olhando para cima-direita) inverte: a direita fica à direita da tela.
 * Assim a arma e o escudo nunca vão para a mesma mão, em nenhuma direção.
 */
const MAOS = {
  frente: { arma: { x: -7.5, y: -19 }, escudo: { x: 11.5, y: -19 } },
  costas: { arma: { x: 11, y: -19.5 }, escudo: { x: -13, y: -19.5 } },
};

/** Ângulo do braço móvel parado (0 = pendurado reto; positivo = para a frente). */
const BRACO_PARADO = 0.3;

/**
 * Giro da arma (ícone na diagonal ↗) com o braço móvel parado: lâmina para a
 * frente e um pouco para baixo. No golpe ela gira junto com o braço.
 */
const ARMA_NO_PUNHO: Record<TipoArma, number> = {
  espada2m: 1.25,
  espada1m: 1.3,
  machado: 1.1,
  maca: 1.1,
  adaga: 1.75,
  cajado: -0.45,
  arco: 0,
};

type Golpe = 'corte' | 'corte2m' | 'estocada' | 'arco' | 'cajado' | 'soco';

function golpeDe(tipo: TipoArma | null): Golpe {
  switch (tipo) {
    case 'espada2m':
    case 'machado':
      return 'corte2m';
    case 'espada1m':
    case 'maca':
      return 'corte';
    case 'adaga':
      return 'estocada';
    case 'arco':
      return 'arco';
    case 'cajado':
      return 'cajado';
    default:
      return 'soco';
  }
}

/** Duração do golpe e em que ponto dele o golpe "sai" (0..1). */
const TEMPO: Record<Golpe, { dur: number; sai: number }> = {
  corte: { dur: 0.52, sai: 0.54 },
  corte2m: { dur: 0.72, sai: 0.6 },
  estocada: { dur: 0.36, sai: 0.4 },
  arco: { dur: 0.62, sai: 0.6 },
  cajado: { dur: 0.64, sai: 0.55 },
  soco: { dur: 0.3, sai: 0.45 },
};

/** Golpes de impacto (corpo a corpo): ganham a "travadinha" no acerto e o tranco no corpo. */
const IMPACTO: Record<Golpe, number> = { corte: 1, corte2m: 1.4, estocada: 0.6, arco: 0, cajado: 0.3, soco: 0.7 };

/**
 * Curvas do braço por arma: [tempo 0..1, ângulo, jeito de chegar lá].
 * 'sai' = desacelera (preparo, volta), 'entra' = acelera (o golpe em si), 'suave' = os dois.
 * Ideia: preparo pesado → segura um instante → golpe rápido que PASSA do alvo → quica e volta.
 */
type Curva = [number, number, 'sai' | 'entra' | 'suave'][];
const CURVAS: Record<Golpe, (r: number) => Curva> = {
  corte: (r) => [[0, r, 'suave'], [0.36, 2.6, 'sai'], [0.45, 2.78, 'suave'], [0.55, 0.12, 'entra'], [0.7, 0.4, 'sai'], [1, r, 'suave']],
  corte2m: (r) => [[0, r, 'suave'], [0.4, 2.95, 'sai'], [0.5, 3.15, 'suave'], [0.61, 0.0, 'entra'], [0.8, 0.32, 'sai'], [1, r, 'suave']],
  estocada: (r) => [[0, r, 'suave'], [0.26, -0.5, 'sai'], [0.4, 1.7, 'entra'], [0.52, 1.45, 'sai'], [0.64, 1.55, 'suave'], [1, r, 'suave']],
  arco: (r) => [[0, r, 'suave'], [0.24, 1.48, 'sai'], [0.6, 1.55, 'suave'], [0.68, 1.85, 'sai'], [1, r, 'suave']],
  cajado: (r) => [[0, r, 'suave'], [0.4, 2.5, 'sai'], [0.47, 2.6, 'suave'], [0.56, 1.15, 'entra'], [0.76, 1.32, 'sai'], [1, r, 'suave']],
  soco: (r) => [[0, r, 'suave'], [0.28, -0.35, 'sai'], [0.45, 1.5, 'entra'], [0.6, 1.3, 'sai'], [1, r, 'suave']],
};
const ease = { sai: (t: number) => 1 - (1 - t) * (1 - t), entra: (t: number) => t * t * t, suave: (t: number) => t * t * (3 - 2 * t) };

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const suave = (t: number) => t * t * (3 - 2 * t);

export interface EquipVisual {
  arma?: string;
  secundaria?: string;
  cabeca?: string;
}

export class Hero extends Walker {
  private q: TexturasHeroi;
  private animTime = 0;
  private idleTime = 0;
  private speed = 2.4;
  /** Velocidade (quadros/s) em que a caminhada roda no ritmo normal da arte. */
  static passoBase = 6.2;
  /** Habilidade de movimento em curso: anda várias vezes mais rápido (salto: pulando; blink: some e aparece). */
  impulso: { tipo: 'dash' | 'salto' | 'blink'; mult: number; d0: number } | null = null;

  /** Começa a investida/salto/teleporte até onde já está indo. */
  impulsionar(tipo: 'dash' | 'salto' | 'blink', mult = 5): void {
    const d = this.destino;
    this.impulso = { tipo, mult, d0: Math.max(0.01, Math.hypot(d.i - this.i, d.j - this.j)) };
  }
  private flashT = 0;
  sitting = false;
  down = false;
  /** Tempo caído (para a pose "caindo" → "caido") e tempo que falta para terminar de levantar. */
  private quedaT = 0;
  private levantarT = 0;
  /** Cabeça no quadro atual (o chapéu acompanha). */
  private cabAtual: CabecaMedida;

  // Equipamentos visíveis
  private arma: Sprite;
  private escudo: Sprite;
  private chapeu: Sprite;
  /** Parte de trás do item de cabeça vestido (atrás da cabeça). */
  private chapeuTras: Sprite;
  /** Braço da frente (só quem tem a arte do corpo sem o braço). */
  private braco: Sprite;
  /** Arte vestida do item de cabeça atual (null: usa o ícone). */
  private vestido: VestidoTex | null = null;
  private texChapeu: Texture | null = null;
  /** O item de cabeça é um capuz (vai por trás da cabeça). */
  private capuz = false;
  private equip: EquipVisual = {};
  tipoArma: TipoArma | null = null;

  /** Virado de costas (andou para cima e parou): usa a pose de costas. */
  private deCostas = false;
  /** O desenho atual é de costas (a arma e o escudo vão por trás do corpo). */
  private mostrandoCostas = false;
  /** Mãos marcadas na arte do quadro atual (a arma e o escudo vão exatamente ali). */
  private maosQuadro: MaosMundo | undefined;

  /** Movimento próprio de uma habilidade (giro, investida, conjurar, salto). */
  private especialT = 0;
  private especialDur = 0;
  private especialTipo: 'giro' | 'investida' | 'conjurar' | 'salto' | null = null;
  private especialDir = { x: 0, y: 0 };
  private especialLado = 1;
  especial(tipo: 'giro' | 'investida' | 'conjurar' | 'salto', alvo?: { x: number; y: number }): void {
    this.especialTipo = tipo;
    this.especialDur = tipo === 'giro' ? 0.5 : tipo === 'investida' ? 0.42 : tipo === 'conjurar' ? 0.6 : 0.45;
    this.especialT = this.especialDur;
    this.especialLado = this.lado;
    if (alvo) {
      const a = this.screenPos;
      const d = Math.hypot(alvo.x - a.x, alvo.y - a.y) || 1;
      this.especialDir = { x: (alvo.x - a.x) / d, y: (alvo.y - a.y) / d };
    }
  }

  // Golpe em andamento
  private golpe: { tipo: Golpe; t: number; sai: () => void; saiu: boolean; dur: number } | null = null;

  /** Aparência atual (com a roupa da classe, se houver). */
  look: Look;

  constructor(i: number, j: number, look: Look, shadows: Container, entities: Container) {
    const q = heroFrames(look);
    super(i, j, q.parado, shadows, entities, 30);
    this.q = q;
    this.look = look;
    this.esperarRoupa();
    this.cabAtual = q.cabeca;
    // O pé do desenho fica um pouco acima da borda de baixo da imagem
    this.sprite.anchor.set(0.5, FEET_Y / ART_H);
    const novo = () => {
      const s = new Sprite(Texture.EMPTY);
      s.visible = false;
      entities.addChild(s);
      return s;
    };
    this.escudo = novo();
    this.arma = novo();
    this.chapeu = novo();
    this.chapeuTras = novo();
    this.braco = novo();
  }

  /** Tira o personagem da tela de vez (aventureiro que foi embora). */
  remover(): void {
    for (const s of [this.sprite, this.shadow, this.escudo, this.arma, this.chapeu, this.chapeuTras, this.braco]) if (!s.destroyed) s.destroy();
  }

  /** A roupa da classe ainda está carregando: quando chegar, veste. */
  private esperarRoupa(): void {
    const r = this.look.roupa;
    if (!r || roupaCarregada(r)) return;
    void carregarRoupa(r).then((tem) => {
      if (tem && this.look.roupa === r && !this.sprite.destroyed) this.setLook(this.look);
    });
  }

  /** Troca a aparência (ex.: depois da criação de personagem). */
  setLook(look: Look): void {
    this.look = look;
    this.q = heroFrames(look);
    this.esperarRoupa();
    this.cabAtual = this.q.cabeca;
    this.setEquip(this.equip, true);
  }

  /** Mostra no personagem a arma, a mão secundária e o equipamento de cabeça. */
  setEquip(eq: EquipVisual, forcar = false): void {
    const antes = this.equip;
    this.equip = { ...eq };
    const armaDef = eq.arma ? ITENS[eq.arma] : undefined;
    this.tipoArma = armaDef?.arma ?? null;
    const capuz = !!eq.cabeca && ITENS[eq.cabeca]?.visual === 'capuz';
    this.capuz = capuz;
    const carregar = (s: Sprite, id: string | undefined, idAntes: string | undefined, tam: () => number, porLargura = false, semTeto = false) => {
      if (!forcar && id === idAntes) return;
      if (!id) {
        s.visible = false;
        s.texture = Texture.EMPTY;
        return;
      }
      void texturaDoEquip(id, tam(), porLargura, semTeto).then((t) => {
        if (this.equip.arma !== id && this.equip.secundaria !== id && this.equip.cabeca !== id) return; // já trocou
        s.texture = t ?? Texture.EMPTY;
      });
    };
    carregar(this.arma, eq.arma, antes.arma, () => TAMANHO_ARMA[armaDef?.arma ?? 'espada1m']);
    carregar(this.escudo, eq.secundaria, antes.secundaria, () => TAMANHO_ESCUDO);
    // Capuz: maior que a cabeça e por trás dela (o rosto aparece na abertura)
    if (forcar || eq.cabeca !== antes.cabeca) {
      this.vestido = null;
      this.texChapeu = null;
      const id = eq.cabeca;
      if (id) {
        void texturaVestido(id).then((v) => {
          if (this.equip.cabeca === id) this.vestido = v;
        });
        void texturaDoEquip(id, this.q.cabeca.largura * (capuz ? 1.55 : 1.02), true, capuz).then((t) => {
          if (this.equip.cabeca === id) this.texChapeu = t;
        });
      }
    }
    // Ponto de apoio: cabo (armas na diagonal), meio (arco, escudo), base (chapéu)
    if (this.tipoArma === 'arco') this.arma.anchor.set(0.5, 0.5);
    else if (this.tipoArma === 'cajado') this.arma.anchor.set(0.22, 0.78);
    else this.arma.anchor.set(0.16, 0.84);
    this.escudo.anchor.set(0.5, 0.5);
  }

  /** Distância (em tiles) em que o personagem para para atacar. */
  get alcance(): number {
    // Números em balance.json → combate.alcance (atacar de longe não rende mais farm)
    const a = B.combate.alcance;
    const d = this.tipoArma === 'arco' ? a.arco : this.tipoArma === 'cajado' ? a.cajado : a.corpoACorpo;
    return Math.min(a.maximo, d);
  }

  get aDistancia(): boolean {
    return this.tipoArma === 'arco' || this.tipoArma === 'cajado';
  }

  /** Mapa com cenário de verdade: quem anda desvia das árvores, pedras e água. */
  static cenario: Cenario | null = null;
  /** Pontos que faltam do caminho (o alvo atual já saiu daqui). */
  private rota: { i: number; j: number }[] = [];

  override get moving(): boolean {
    return super.moving || this.rota.length > 0;
  }

  /** Onde o personagem vai parar (fim do caminho). */
  get destino(): { i: number; j: number } {
    return this.rota[this.rota.length - 1] ?? { i: this.targetI, j: this.targetJ };
  }

  /** direto: sem procurar caminho (teclas: quem cuida da parede é o jogo). */
  walkTo(i: number, j: number, speed = 2.4, direto = false): void {
    const c = Hero.cenario;
    this.rota = [];
    if (c && !direto && !c.retaLivre(this.i, this.j, i, j)) {
      // Algo no meio: vai por um caminho que desvia (ou até o ponto livre mais perto)
      const r = c.caminho(this.i, this.j, i, j);
      const p = r.shift() ?? c.livreMaisPerto(i, j);
      i = p.i;
      j = p.j;
      this.rota = r;
    }
    this.targetI = i;
    this.targetJ = j;
    this.speed = speed;
    this.idleTime = 0;
  }

  /** Pisca vermelho ao levar dano. */
  flash(): void {
    this.flashT = 0.2;
  }

  /**
   * Começa um golpe contra (toI, toJ). "sai" é chamado no momento em que o
   * golpe acerta (corpo a corpo) ou em que a flecha/magia é solta (à distância).
   */
  atacar(toI: number, toJ: number, sai: () => void): void {
    if (this.golpe && !this.golpe.saiu) this.golpe.sai(); // golpe anterior não terminou: resolve já
    const tipo = golpeDe(this.tipoArma);
    // O golpe nunca dura mais que ~85% do intervalo entre ataques (com ataque rápido, ele encurta)
    const agora = performance.now() / 1000;
    const intervalo = this.ultimoAtaque ? agora - this.ultimoAtaque : 9;
    this.ultimoAtaque = agora;
    const dur = Math.max(0.18, Math.min(TEMPO[tipo].dur, intervalo * 0.85));
    this.golpe = { tipo, t: 0, sai, saiu: false, dur };
    this.deCostas = false;
    // Vira para o alvo
    const dx = toI - toJ - (this.i - this.j);
    if (Math.abs(dx) > 0.01) this.sprite.scale.x = Math.sign(dx) * Math.abs(this.sprite.scale.x);
    // Corpo a corpo: um passo macio na direção do alvo (sem o tranco de antes)
    if (!this.aDistancia) {
      const a = this.screenPos;
      const b = { x: (toI - toJ) * 16, y: (toI + toJ) * 8 };
      const d = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      this.passo = { x: (b.x - a.x) / d, y: (b.y - a.y) / d };
    } else this.passo = null;
  }

  /** Ponta da arma no mundo (de onde sai a flecha ou a magia). */
  pontaDaArma(): { x: number; y: number } {
    const s = this.arma;
    if (!s.visible || !s.texture.width) return { x: this.sprite.x + 10 * this.lado, y: this.sprite.y - 26 };
    // Canto de cima à direita da imagem, girado junto com a arma
    const lx = (1 - s.anchor.x) * s.texture.width * this.lado * 0.9;
    const ly = -s.anchor.y * s.texture.height * 0.9;
    const r = s.rotation;
    return { x: s.x + lx * Math.cos(r) - ly * Math.sin(r), y: s.y + lx * Math.sin(r) + ly * Math.cos(r) };
  }

  /** Direção do passo do golpe (na tela), ou null. */
  private passo: { x: number; y: number } | null = null;
  private ultimoAtaque = 0;

  /**
   * Movimento do CORPO no golpe: recua um pouco (preparo), avança junto com a
   * arma e volta macio. Devolve o deslocamento e a inclinação do corpo.
   */
  private corpoNoGolpe(): { ox: number; oy: number; incl: number; esmaga: number } {
    const g = this.golpe;
    if (!g) return { ox: 0, oy: 0, incl: 0, esmaga: 0 };
    const t = Math.min(1, g.t);
    const T = TEMPO[g.tipo];
    // Preparo até um pouco antes do acerto, avanço até o acerto, volta depois
    const prep = T.sai * 0.7;
    let k: number;
    if (t < prep) k = -0.35 * suave(t / prep);
    else if (t < T.sai) k = lerp(-0.35, 1, suave((t - prep) / (T.sai - prep)));
    else k = 1 - suave((t - T.sai) / (1 - T.sai));
    const dist = this.aDistancia ? 0 : g.tipo === 'corte2m' ? 5 : g.tipo === 'estocada' ? 4 : 3.5;
    const p = this.passo ?? { x: 0, y: 0 };
    // Inclina para a frente no golpe e para trás no preparo (arco: recua no disparo)
    const incl = (g.tipo === 'arco' ? -Math.max(0, k) * 0.05 : k * (this.aDistancia ? 0.04 : g.tipo === 'corte2m' ? 0.1 : 0.07)) * this.lado;
    // Tranco do impacto: o corpo "afunda" um pouquinho no acerto
    const esmaga = IMPACTO[g.tipo] * Math.exp(-(((t - T.sai) / 0.07) ** 2)) * 0.045;
    return { ox: p.x * dist * k, oy: p.y * dist * k, incl, esmaga };
  }

  private get lado(): number {
    return Math.sign(this.sprite.scale.x || 1);
  }

  update(dt: number): void {
    this.flashT = Math.max(0, this.flashT - dt);
    const tinta = this.flashT > 0 ? 0xff9a9a : 0xffffff;
    this.sprite.tint = tinta;
    const queda = this.q.queda;

    // Caído: cai (pose "caindo"), fica no chão ("caido"). Sem a arte: deitado e meio transparente.
    if (this.down) {
      this.golpe = null;
      this.quedaT += dt;
      this.levantarT = 0;
      if (queda) {
        this.sprite.texture = this.quedaT < 0.3 ? queda.caindo : queda.caido;
        this.sprite.rotation = 0;
        this.sprite.alpha = 1;
      } else {
        this.sprite.texture = this.q.parado;
        this.sprite.rotation += (-1.45 * this.lado - this.sprite.rotation) * Math.min(1, dt * 10);
        this.sprite.alpha = 0.7;
      }
      this.sprite.scale.y = 1;
      this.cabAtual = this.q.cabeca;
      this.sync(0, dt);
      this.posicionarEquip(0, false, tinta, dt);
      return;
    }
    // Acabou de reviver: levanta antes de voltar a andar
    if (this.quedaT > 0) {
      this.quedaT = 0;
      if (queda) this.levantarT = 0.75;
    }
    if (this.levantarT > 0 && queda) {
      this.levantarT -= dt;
      this.sprite.texture = queda.levantando;
      this.sprite.rotation = 0;
      this.sprite.alpha = 1;
      this.sprite.scale.y = 1;
      this.sync(0, dt);
      this.posicionarEquip(0, false, tinta, dt);
      return;
    }
    this.sprite.alpha = 1;

    let lift = 0;
    let giro = 0;
    let escalaY = 1;
    // Subindo na tela (i + j diminuindo): usa a caminhada de costas, se houver a arte
    const subindo = this.targetI + this.targetJ < this.i + this.j - 0.02;
    const imp = this.impulso;
    const walking = this.step(dt, this.speed * (imp ? imp.mult : 1));
    if (imp && !this.moving) this.impulso = null;
    if (!super.moving && this.rota.length) {
      const n = this.rota.shift()!;
      this.targetI = n.i;
      this.targetJ = n.j;
    }
    this.cabAtual = this.q.cabeca;
    this.maosQuadro = this.q.maosParado;
    if (walking) {
      // Passos mais rápidos quando corre mais (a caminhada acompanha a velocidade)
      this.animTime += dt * Math.min(2.5, Math.max(1, this.speed / Hero.passoBase));
      this.deCostas = subindo && this.q.costas.length > 0;
      if (subindo && this.q.costas.length) {
        const f = Math.floor(this.animTime * 8) % this.q.costas.length;
        this.sprite.texture = this.q.costas[f];
        this.cabAtual = this.q.cabecaCostas[f] ?? this.q.cabeca;
        this.maosQuadro = this.q.maosCostas[f];
        lift = Math.abs(Math.sin(this.animTime * Math.PI * 4)) * 0.6;
      } else if (this.q.andar.length) {
        // Quadros de caminhada de verdade (o chapéu acompanha a cabeça de cada quadro)
        const f = Math.floor(this.animTime * 8) % this.q.andar.length;
        this.sprite.texture = this.q.andar[f];
        this.cabAtual = this.q.cabecaAndar[f] ?? this.q.cabeca;
        this.maosQuadro = this.q.maosAndar[f];
        lift = Math.abs(Math.sin(this.animTime * Math.PI * 4)) * 0.6;
      } else {
        // Só a figura parada: balanço de passo (sobe e desce macio, inclina de leve)
        const fase = this.animTime * Math.PI * 4; // 2 passos por segundo de cada pé
        this.sprite.texture = this.q.parado;
        lift = Math.abs(Math.sin(fase)) * 1.4;
        giro = Math.sin(fase) * 0.045;
        escalaY = 1 - Math.abs(Math.cos(fase)) * 0.025;
      }
    } else {
      this.idleTime += dt;
      if (this.sitting) {
        this.sprite.texture = this.q.sentado;
        this.cabAtual = this.q.cabecaSentado;
      } else if (this.deCostas && this.q.costasParado) {
        this.sprite.texture = this.q.costasParado;
        this.maosQuadro = this.q.maosCostasParado;
        if (this.q.cabecaCostasParado) this.cabAtual = this.q.cabecaCostasParado;
      }
      else this.sprite.texture = this.q.rig ? this.q.rig.corpo : this.q.parado;
      // "Respirar" parado
      escalaY = 1 + Math.sin(this.idleTime * 3) * (this.sitting ? 0.015 : 0.025);
    }
    // Golpe com pose desenhada (punho vazio): o corpo inteiro faz o movimento
    const pose = this.poseDoGolpe();
    if (pose) {
      this.sprite.texture = pose.p.tex;
      this.cabAtual = pose.p.cabeca;
    }
    const tex = this.sprite.texture;
    this.mostrandoCostas = tex === this.q.costasParado || this.q.costas.includes(tex);
    const cg = this.corpoNoGolpe();
    this.sprite.rotation = giro + cg.incl * (pose ? 0.4 : 1);
    this.sprite.scale.y = escalaY * (1 - cg.esmaga);
    if (this.impulso) {
      // Progresso da investida (0 no começo, 1 na chegada)
      const d = this.destino;
      const pr = 1 - Math.min(1, Math.hypot(d.i - this.i, d.j - this.j) / this.impulso.d0);
      if (this.impulso.tipo === 'salto') {
        lift += Math.sin(pr * Math.PI) * Math.min(46, 10 + this.impulso.d0 * 4);
        this.sprite.rotation += Math.sin(pr * Math.PI) * 0.12 * this.lado;
      } else if (this.impulso.tipo === 'dash') this.sprite.rotation += 0.18 * this.lado;
    }
    this.sync(lift, dt);
    this.sprite.x += Math.round(cg.ox);
    this.sprite.y += Math.round(cg.oy);
    if (this.especialT > 0 && this.especialTipo) {
      this.especialT = Math.max(0, this.especialT - dt);
      const p = 1 - this.especialT / this.especialDur;
      const sx = Math.abs(this.sprite.scale.x);
      if (this.especialTipo === 'giro') {
        // Gira duas vezes no lugar (vira de um lado para o outro) com um pulinho
        this.sprite.scale.x = (Math.floor(p * 8) % 2 && this.especialT > 0 ? -1 : 1) * sx * this.especialLado;
        this.sprite.y -= Math.round(Math.sin(p * Math.PI) * 5);
      } else if (this.especialTipo === 'investida') {
        // Avança forte na direção do alvo e volta
        const k = p < 0.35 ? p / 0.35 : 1 - (p - 0.35) / 0.65;
        this.sprite.x += Math.round(this.especialDir.x * 22 * k);
        this.sprite.y += Math.round(this.especialDir.y * 22 * k - Math.sin(Math.min(1, p / 0.35) * Math.PI) * 4);
      } else if (this.especialTipo === 'conjurar') {
        // Sobe um pouco, brilha e desce
        this.sprite.y -= Math.round(Math.sin(p * Math.PI) * 6);
        this.sprite.tint = p < 0.8 ? 0xfff3c0 : tinta;
      } else {
        this.sprite.y -= Math.round(Math.sin(p * Math.PI) * 12);
      }
    }
    this.posicionarEquip(lift, true, tinta, dt);
  }

  /**
   * Pose desenhada do golpe em andamento (se o personagem tem a arte):
   * duas mãos (espada grande, machado) → preparo, golpe, fim; arco → puxada, soltura.
   * ang = giro da arma (0 = como no ícone, na diagonal ↗); k = quanto o arco está puxado.
   */
  private poseDoGolpe(): { p: PoseTex; ang: number; k: number } | null {
    const g = this.golpe;
    if (!g) return null;
    const t = Math.min(1, Math.max(0, g.t));
    if (g.tipo === 'corte2m' && this.q.poseGolpe) {
      const P = this.q.poseGolpe;
      if (t < 0.42) return { p: P[0], ang: lerp(-2.0, -2.6, ease.sai(t / 0.42)), k: 0 };
      if (t < 0.72) return { p: P[1], ang: lerp(-0.95, -0.2, suave((t - 0.42) / 0.3)), k: 0 };
      if (t < 0.95) return { p: P[2], ang: lerp(1.0, 1.35, ease.sai((t - 0.72) / 0.23)), k: 0 };
      return null;
    }
    if (g.tipo === 'arco' && this.q.poseArco) {
      const P = this.q.poseArco;
      if (t < 0.6) return { p: P[0], ang: 0, k: suave(Math.min(1, t / 0.45)) };
      if (t < 0.92) return { p: P[1], ang: 0, k: 0 };
      return null;
    }
    return null;
  }

  /** Ponto do corpo (x para a frente, y a partir do pé) no mundo, girando junto com o corpo. */
  private noMundo(lx: number, ly: number): { x: number; y: number } {
    const r = this.sprite.rotation;
    const x = lx * this.lado;
    const y = ly * this.sprite.scale.y;
    return { x: this.sprite.x + x * Math.cos(r) - y * Math.sin(r), y: this.sprite.y + x * Math.sin(r) + y * Math.cos(r) };
  }

  /**
   * Ângulo do braço no golpe (0 = pendurado, positivo = para a frente; π = para cima).
   * Preparo → golpe rápido → volta macia.
   */
  private anguloBraco(t: number, tipo: Golpe): number {
    const pts = CURVAS[tipo](BRACO_PARADO);
    for (let k = 1; k < pts.length; k++) {
      const [t0, a0] = pts[k - 1];
      const [t1, a1, jeito] = pts[k];
      if (t <= t1) return lerp(a0, a1, ease[jeito]((t - t0) / Math.max(0.001, t1 - t0)));
    }
    return pts[pts.length - 1][1];
  }

  /** Velocidade do braço (para a arma "atrasar" no golpe e chicotear no fim). */
  private bracoAnt = BRACO_PARADO;
  private atrasoArma = 0;

  /** Coloca arma, escudo e chapéu no lugar (e anima o golpe). */
  private posicionarEquip(lift: number, vivo: boolean, tinta: number, dt: number): void {
    const L = this.lado;
    const bx = this.sprite.x;
    const by = this.sprite.y;
    const z = this.sprite.zIndex;
    const rot = this.sprite.rotation;
    const sentado = this.sitting && !this.moving;
    const mostrarArmas = vivo && !sentado;

    // ---- Cabeça: arte VESTIDA (encaixada na cabeça) ou, sem ela, o ícone no topo
    const c = this.cabAtual;
    const ch = this.chapeu;
    const tr = this.chapeuTras;
    const v = this.vestido;
    const temCabeca = vivo && !!this.equip.cabeca;
    tr.visible = false;
    if (temCabeca && v && this.mostrandoCostas && v.costas) {
      // De costas, com a arte de costas do item (sem a parte "de trás", que agora fica na frente)
      const vc = v.costas;
      const k = c.largura / vc.larguraRef;
      const p = this.noMundo(c.centro + vc.dx * k, c.topo + vc.dy * k);
      ch.texture = vc.tex;
      ch.anchor.set(0, 0);
      ch.position.set(p.x, p.y);
      ch.scale.set(L * k, k);
      ch.rotation = rot;
      ch.zIndex = z + 0.03;
      ch.tint = tinta;
      ch.visible = true;
    } else if (temCabeca && v) {
      // Ajusta ao tamanho desta cabeça (a arte foi feita na cabeça da F_0)
      const k = (sentado ? this.q.cabecaSentado.largura : this.q.cabeca.largura) / v.larguraRef;
      const p = this.noMundo(c.centro + v.dx * k, c.topo + v.dy * k);
      ch.texture = v.frente;
      ch.anchor.set(0, 0);
      ch.position.set(p.x, p.y);
      ch.scale.set(L * k, k);
      ch.rotation = rot;
      ch.zIndex = z + 0.03;
      ch.tint = tinta;
      ch.visible = true;
      if (v.tras) {
        tr.texture = v.tras;
        tr.anchor.set(0, 0);
        tr.position.set(p.x, p.y);
        tr.scale.set(L * k, k);
        tr.rotation = rot;
        tr.zIndex = z - 0.01;
        tr.tint = tinta;
        tr.visible = true;
      }
    } else {
      ch.visible = temCabeca && !!this.texChapeu;
      if (ch.visible) {
        ch.texture = this.texChapeu!;
        ch.anchor.set(0.5, this.capuz ? 0.6 : 0.7);
        // Chapéu: apoiado no topo. Capuz: a abertura centrada no rosto.
        const p = this.noMundo(c.centro, this.capuz ? c.topo + c.largura * 0.55 : c.topo + c.largura * 0.3);
        ch.position.set(p.x, p.y);
        ch.scale.set(L, 1);
        ch.rotation = rot;
        ch.zIndex = this.capuz ? z - 0.01 : z + 0.03;
        ch.tint = tinta;
      }
    }

    // ---- Escudo: na mão esquerda (do outro lado da arma), acompanhando o balanço do corpo
    const padrao = this.mostrandoCostas ? MAOS.costas : MAOS.frente;
    // Se a arte marcou as mãos neste quadro, usa os pontos dela (acompanha o balanço da caminhada)
    const mq = this.maosQuadro;
    const maos = { arma: mq?.arma ?? padrao.arma, escudo: mq?.escudo ?? padrao.escudo };
    const marcada = (p: { x: number; y: number }) => p === mq?.arma || p === mq?.escudo;
    const es = this.escudo;
    es.visible = mostrarArmas && !!this.equip.secundaria && es.texture !== Texture.EMPTY;
    if (es.visible) {
      const p = this.noMundo(maos.escudo.x, maos.escudo.y - (marcada(maos.escudo) ? lift : lift * 0.5));
      es.position.set(p.x, p.y);
      es.scale.x = L;
      es.rotation = rot;
      // De frente o escudo fica no braço da frente do corpo; de costas, meio escondido atrás
      es.zIndex = this.mostrandoCostas ? z - 0.02 : z + 0.01;
      es.tint = tinta;
    }

    // ---- Golpe em andamento
    const g = this.golpe;
    let t = -1;
    if (g) {
      const T = TEMPO[g.tipo];
      // "Travadinha" no acerto: logo depois do impacto o tempo anda devagar (sensação de peso)
      const trava = IMPACTO[g.tipo] > 0 && g.saiu && g.t < T.sai + 0.05 * IMPACTO[g.tipo] ? 0.3 : 1;
      g.t += (dt / g.dur) * trava;
      t = Math.min(1, g.t);
      if (!g.saiu && t >= T.sai) {
        g.saiu = true;
        g.sai();
      }
    }

    const ar = this.arma;
    const temArma = !!this.equip.arma && ar.texture !== Texture.EMPTY;
    const espelho = this.tipoArma === 'arco' ? -1 : 1; // arco: madeira para o alvo, corda para o corpo
    const base = this.tipoArma === 'arco' ? -0.78 : this.tipoArma === 'cajado' ? 0.05 : this.tipoArma === 'adaga' ? 0.15 : -0.3;

    // ---- Pose desenhada do golpe: a arma vai na pega da pose, por trás dos punhos
    const pose = vivo ? this.poseDoGolpe() : null;
    if (pose) {
      this.braco.visible = false;
      ar.visible = mostrarArmas && temArma;
      if (ar.visible) {
        const p = this.noMundo(pose.p.pega.x, pose.p.pega.y);
        ar.position.set(p.x, p.y);
        if (this.tipoArma === 'arco') {
          ar.rotation = base * L * espelho + rot;
          ar.scale.set((1 - 0.14 * pose.k) * L * espelho, 1);
        } else {
          ar.rotation = pose.ang * L + rot;
          ar.scale.set(L, 1);
        }
        ar.zIndex = z - 0.015;
        ar.tint = tinta;
      }
      if (g && t >= 1) this.golpe = null;
      return;
    }

    // ---- Braço móvel (quem tem a arte do corpo sem o braço): a arma vai presa no punho
    const rig = this.q.rig;
    const br = this.braco;
    const usaRig = !!rig && vivo && this.sprite.texture === rig.corpo;
    br.visible = usaRig;
    if (usaRig && rig) {
      const a = g ? this.anguloBraco(t, g.tipo) : BRACO_PARADO;
      // A arma tem peso: atrasa um pouco quando o braço acelera e chicoteia quando ele para
      const vel = dt > 0 ? (a - this.bracoAnt) / dt : 0;
      this.bracoAnt = a;
      const pesado = this.tipoArma === 'espada2m' || this.tipoArma === 'machado' ? 1.4 : this.tipoArma === 'adaga' ? 0.5 : 1;
      const alvoAtraso = Math.max(-0.5, Math.min(0.5, -vel * 0.006 * pesado));
      this.atrasoArma += (alvoAtraso - this.atrasoArma) * Math.min(1, dt * 22);
      const phi = -a * L; // positivo = para a frente, nos dois lados
      const ombro = this.noMundo(rig.ombro.x, rig.ombro.y);
      br.texture = rig.braco;
      br.anchor.set(rig.ancora.x, rig.ancora.y);
      br.position.set(ombro.x, ombro.y);
      br.scale.set(L, 1);
      // O braço da imagem pode não estar pendurado reto: desconta o ângulo dele
      const ang = rot + phi + rig.incl * L;
      br.rotation = ang;
      br.zIndex = z + 0.02;
      br.tint = tinta;
      // Pega da arma: o punho, girando com o braço
      const gx = rig.pega.x * L;
      const gy = rig.pega.y;
      const px = ombro.x + gx * Math.cos(ang) - gy * Math.sin(ang);
      const py = ombro.y + gx * Math.sin(ang) + gy * Math.cos(ang);
      ar.visible = mostrarArmas && temArma;
      if (ar.visible) {
        ar.position.set(px, py);
        if (this.tipoArma === 'arco') {
          // O arco fica em pé na mão; ao puxar, "achata" a madeira
          const k = g && g.tipo === 'arco' ? Math.sin(Math.min(1, t / 0.85) * Math.PI) : 0;
          ar.rotation = base * L * espelho + rot + (phi + BRACO_PARADO * L) * 0.15;
          ar.scale.set((1 - 0.14 * k) * L * espelho, 1);
        } else {
          // A arma acompanha o giro do braço (no preparo do corte ela passa por trás da cabeça)
          const r0 = this.tipoArma ? ARMA_NO_PUNHO[this.tipoArma] : 0;
          ar.rotation = r0 * L + rot + phi + BRACO_PARADO * L - this.atrasoArma * L;
          ar.scale.set(L, 1);
        }
        ar.zIndex = a > 2.3 ? z - 0.015 : z + 0.015;
        ar.tint = tinta;
      }
      if (g && t >= 1) this.golpe = null;
      return;
    }

    // ---- Caído: a arma fica no chão, ao lado
    if (!vivo && (this.down || this.levantarT > 0) && this.q.queda) {
      ar.visible = temArma;
      if (ar.visible) {
        ar.position.set(bx + 17 * L, by - 2);
        ar.rotation = (this.tipoArma === 'arco' ? 0 : 0.78) * L;
        ar.scale.set(L * espelho, 1);
        ar.zIndex = z - 0.005;
        ar.tint = tinta;
      }
      return;
    }

    // ---- Sem braço móvel (caminhada, outros personagens): arma na mão do desenho
    ar.visible = mostrarArmas && temArma;
    let ox = 0;
    let oy = 0;
    let rotA = base;
    let sx = 1;
    if (g) {
      switch (g.tipo) {
        case 'corte':
        case 'corte2m': {
          // Levanta para trás e desce num arco rápido para a frente
          const alto = g.tipo === 'corte2m' ? -1.6 : -1.3;
          const baixo = g.tipo === 'corte2m' ? 1.5 : 1.3;
          rotA = t < 0.4 ? lerp(rotA, alto, suave(t / 0.4)) : t < 0.6 ? lerp(alto, baixo, suave((t - 0.4) / 0.2)) : lerp(baixo, rotA, suave((t - 0.6) / 0.4));
          oy = t < 0.4 ? -3 * suave(t / 0.4) : t < 0.6 ? lerp(-3, 2, (t - 0.4) / 0.2) : lerp(2, 0, (t - 0.6) / 0.4);
          break;
        }
        case 'estocada': {
          // Aponta para a frente e espeta
          const k = t < 0.45 ? suave(t / 0.45) : 1 - suave((t - 0.45) / 0.55);
          rotA = lerp(rotA, 0.75, Math.min(1, t * 4));
          if (t > 0.8) rotA = lerp(0.75, 0.15, (t - 0.8) / 0.2);
          ox = 9 * k;
          oy = 3 * k;
          break;
        }
        case 'arco': {
          // Ergue o arco à frente, "puxa" (achata) e solta
          const k = t < 0.6 ? suave(t / 0.6) : 1 - suave((t - 0.6) / 0.4);
          ox = 4 * Math.min(1, t * 3);
          oy = -4 * Math.min(1, t * 3);
          sx = 1 - 0.14 * k;
          if (t > 0.85) {
            ox *= (1 - t) / 0.15;
            oy *= (1 - t) / 0.15;
          }
          break;
        }
        case 'cajado': {
          // Ergue o cajado e aponta para o alvo
          const sobe = t < 0.5 ? suave(t / 0.5) : 1 - suave((t - 0.5) / 0.5);
          oy = -8 * sobe;
          rotA = t < 0.5 ? lerp(rotA, -0.45, suave(t / 0.5)) : t < 0.7 ? lerp(-0.45, 0.55, suave((t - 0.5) / 0.2)) : lerp(0.55, 0.05, suave((t - 0.7) / 0.3));
          break;
        }
        case 'soco':
          break;
      }
      if (t >= 1) this.golpe = null;
    }
    if (ar.visible) {
      const p = this.noMundo(maos.arma.x + ox, maos.arma.y + oy - (marcada(maos.arma) ? lift : lift * 0.5));
      ar.position.set(p.x, p.y);
      ar.rotation = rotA * L * espelho + rot;
      ar.scale.set(sx * L * espelho, 1);
      // Na hora do golpe a arma passa na frente do corpo; de costas, fica por trás
      ar.zIndex = this.mostrandoCostas ? z - 0.02 : z + 0.02;
      ar.tint = tinta;
    }
  }
}
