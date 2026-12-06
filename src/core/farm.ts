/**
 * FARM AUTOMÁTICO: o "motor" da luta, sem nada de desenho.
 *
 * Funciona em passos fixos de 0,1 s (TICK). A cada passo:
 *  1. se o jogador caiu, espera para reviver;
 *  2. se não há monstro, recupera vida e depois chama o próximo;
 *  3. durante a aproximação, ninguém ataca (é o tempo de andar até o monstro);
 *  4. jogador e monstro atacam conforme a velocidade de ataque de cada um.
 *
 * Cada coisa que acontece vira um EVENTO (golpe, derrota, nível...). A tela só
 * lê os eventos e anima. No futuro, o servidor roda isto e manda os eventos.
 */
import { B, ataqueBasico, golpe, statusDoJogador, statusDoMonstro } from './formulas.ts';
import { ganharXp, type EventoNivel } from './character.ts';
import { rolarDrops, type EventoDrop } from './loot.ts';
import { melhorPocao, tirarEstoque } from './items.ts';
import type { LinhaPlacar, MapaFarm, MonstroDef, MonstroStatus, Personagem, Status } from './types.ts';
import { classeDe, LINHA } from './talentos.ts';
import { habilidadesDe } from './talentos.ts';
import type { Rng } from './rng.ts';
import monstersData from '../data/monsters.json' with { type: 'json' };

export const TICK = 0.1;

export const MONSTROS: Record<string, MonstroDef> = Object.fromEntries(
  (monstersData.lista as MonstroDef[]).map((m) => [m.id, m]),
);

export interface MonstroVivo {
  def: MonstroDef;
  status: MonstroStatus;
  hp: number;
}

export interface EstadoFarm {
  mapa: MapaFarm;
  monstro: MonstroVivo | null;
  hp: number;
  aproximar: number; // segundos até começar a luta
  proximo: number; // segundos até chamar o próximo monstro
  timerJogador: number;
  timerMonstro: number;
  morto: number; // segundos até reviver (0 = vivo)
  sentado: boolean;
  acumulado: number; // tempo ainda não processado (< 1 TICK)
  pocaoEspera: number; // segundos até poder usar outra poção
  /**
   * Mapa grande: quem decide o próximo monstro é quem vê o mapa (o mais perto
   * de verdade). Devolve o id do monstro, ou null se não há nenhum livre agora.
   */
  escolher?: () => string | null;
  /** Pausado (o jogador está numa masmorra ou na torre): o farm espera. */
  pausado?: boolean;
  /** Habilidade pedida pelo jogador (barra de atalhos): sai no próximo passo, se estiver pronta. */
  fila?: string;
  /** Segundos até cada habilidade ficar pronta. */
  recargas?: Record<string, number>;
  /** Buff de defesa (Muralha): quanto e por quanto tempo. */
  buff?: { defesaPct: number; t: number };
  /** Monstro atordoado (segundos sem atacar). */
  atordoado?: number;
  /** Luta contra o chefe do mapa (todos que estão no mapa podem entrar). */
  luta?: LutaChefe;
  /** Onde somar o dano no chefe (aliados); o jogador soma em luta.voce. */
  contaDano?: { dano: number };
}

/** Outro aventureiro lutando contra o chefe. */
export interface Aliado {
  nome: string;
  classe: string;
  p: Personagem;
  e: EstadoFarm;
  dano: number;
  caiu: boolean;
  /** Segundos até chegar no chefe. */
  chega: number;
}

/**
 * LUTA CONTRA CHEFE: todos batem no mesmo chefe (a vida é uma só) e ele ataca
 * um lutador sorteado por golpe. Quem cai sai da luta (mas o dano dele conta).
 * Se todos caírem, o chefe vence e vai embora. Se ele cair, todos que bateram
 * ganham a chance de drop, e o top 3 de dano ganha bônus.
 */
export interface LutaChefe {
  chefe: MonstroVivo;
  aliados: Aliado[];
  voce: { dano: number };
  jogadorEntrou: boolean;
  jogadorCaiu: boolean;
  /** Segundos até o próximo golpe do chefe. */
  timer: number;
  t: number;
  fim: boolean;
  /** O chefe ficou furioso (a luta passou do tempo dele: monsters.json → furia). */
  furioso?: boolean;
}

export type EventoFarm =
  | { tipo: 'surgiu'; monstro: MonstroVivo }
  | { tipo: 'golpe'; de: 'jogador' | 'monstro'; acertou: boolean; critico: boolean; dano: number; habilidade?: string; habId?: string; golpeN?: number }
  /** Habilidade sem dano (buff, cura): só o nome aparece na tela. */
  | { tipo: 'habilidade'; nome: string; id?: string }
  | { tipo: 'derrotou'; monstro: MonstroVivo; xp: number; zeny: number }
  | { tipo: 'caiu' }
  /** O jogador caiu lutando com um chefe: ele vai embora (volta a aparecer depois). */
  | { tipo: 'chefeFugiu'; monstro: MonstroVivo }
  | { tipo: 'reviveu' }
  /** Outro aventureiro (k) bateu no chefe. */
  | { tipo: 'grupoGolpe'; k: number; acertou: boolean; critico: boolean; dano: number; habilidade?: string }
  /** O chefe atacou o aventureiro k. */
  | { tipo: 'chefeBate'; k: number; acertou: boolean; dano: number }
  | { tipo: 'aliadoChegou'; k: number }
  /** A luta passou do tempo: o chefe ficou furioso (bate muito mais forte). */
  | { tipo: 'chefeFuria'; monstro: MonstroVivo }
  | { tipo: 'aliadoCaiu'; k: number }
  /** O chefe caiu: tabela de dano (maior primeiro) e a sua posição (-1 = não bateu). */
  | { tipo: 'chefeVencido'; monstro: MonstroVivo; placar: LinhaPlacar[]; posicao: number; xp: number; zeny: number }
  /** Todos caíram: o chefe venceu e vai embora. */
  | { tipo: 'chefeVenceu'; monstro: MonstroVivo }
  | { tipo: 'pocao'; id: string; cura: number }
  | EventoDrop
  | EventoNivel;

/** Agressivo: ataca quem entra no alcance. Todo Boss é. */
export function ehAgressivo(def: { chefe?: 'mini' | 'boss'; agressivo?: boolean }): boolean {
  return def.chefe === 'boss' || !!def.agressivo;
}

export function novoFarm(mapa: MapaFarm, p: Personagem): EstadoFarm {
  return {
    mapa,
    monstro: null,
    hp: statusDoJogador(p).hpMax,
    aproximar: 0,
    proximo: 0.5,
    timerJogador: 0,
    timerMonstro: 0,
    morto: 0,
    sentado: false,
    acumulado: 0,
    pocaoEspera: 0,
  };
}

function sortearMonstro(mapa: MapaFarm, rng: Rng): MonstroDef {
  // Mini Boss: de vez em quando ele aparece no lugar de um monstro comum
  if (mapa.miniBoss && MONSTROS[mapa.miniBoss.id] && rng.chance(mapa.miniBoss.chance)) return MONSTROS[mapa.miniBoss.id];
  const total = mapa.monstros.reduce((s, m) => s + m.peso, 0);
  let r = rng.next() * total;
  for (const m of mapa.monstros) {
    r -= m.peso;
    if (r <= 0) return MONSTROS[m.id];
  }
  return MONSTROS[mapa.monstros[0].id];
}

/** Avança o farm em dt segundos e devolve tudo que aconteceu. */
export function avancarFarm(e: EstadoFarm, p: Personagem, dt: number, rng: Rng): EventoFarm[] {
  const eventos: EventoFarm[] = [];
  e.acumulado += dt;
  while (e.acumulado >= TICK) {
    e.acumulado -= TICK;
    tick(e, p, rng, eventos);
    if (e.luta && !e.pausado) tickLuta(e, p, rng, eventos);
  }
  return eventos;
}

/** O monstro caiu: XP, zeny, drops e chama o próximo. */
function derrotar(e: EstadoFarm, p: Personagem, rng: Rng, out: EventoFarm[]): void {
  const m = e.monstro!;
  if (e.luta && m === e.luta.chefe) {
    // Chefe: quem fecha a luta (tabela, prêmios) é tickLuta
    e.monstro = null;
    e.proximo = B.combate.tempoProximoMonstro;
    return;
  }
  p.zeny += m.status.zeny;
  out.push({ tipo: 'derrotou', monstro: m, xp: m.status.xp, zeny: m.status.zeny });
  out.push(...ganharXp(p, m.status.xp));
  out.push(...rolarDrops(p, m.def, rng));
  e.monstro = null;
  e.atordoado = 0;
  e.proximo = B.combate.tempoProximoMonstro;
}

/**
 * Habilidades ativas da classe: cada uma é usada sozinha quando a recarga
 * acaba (uma por passo). Devolve true se o monstro caiu.
 */
function usarHabilidades(e: EstadoFarm, p: Personagem, s: Status, rng: Rng, out: EventoFarm[]): boolean {
  const r = (e.recargas ??= {});
  const manual = p.habManual ?? [];
  for (const h of habilidadesDe(p)) {
    r[h.id] = Math.max(-1, (r[h.id] ?? h.recarga * 0.4) - TICK);
    if (r[h.id] > 0) continue;
    if (manual.includes(h.id) && e.fila !== h.id) continue;
    if (e.fila === h.id) e.fila = undefined;
    r[h.id] = h.recarga * (1 - s.reducaoRecarga);
    if (h.cura) {
      const cura = Math.round(s.hpMax * h.cura);
      e.hp = Math.min(s.hpMax, e.hp + cura);
      out.push({ tipo: 'habilidade', nome: h.nome, id: h.id });
      out.push({ tipo: 'pocao', id: h.id, cura });
      return false;
    }
    if (h.buff) {
      e.buff = { defesaPct: h.buff.defesaPct ?? 0, t: h.buff.dur };
      out.push({ tipo: 'habilidade', nome: h.nome, id: h.id });
      return false;
    }
    const m = e.monstro!;
    const base = h.tipo === 'magico' ? s.ataqueMagico : s.ataqueFisico;
    const atk = base * s.multDano * h.mult;
    for (let k = 0; k < (h.golpes ?? 1); k++) {
      const g = golpe(rng, atk, s.precisao + (h.id === 'tiro_certeiro' ? 999 : 0), h.critico ? 1 : s.chanceCritico, s.danoCritico, m.status.defesa, m.status.esquiva);
      contar(e, m, g.dano);
      m.hp -= g.dano;
      if (s.rouboVida) e.hp = Math.min(s.hpMax, e.hp + g.dano * s.rouboVida);
      out.push({ tipo: 'golpe', de: 'jogador', ...g, habilidade: h.nome, habId: h.id, golpeN: k });
      if (m.hp <= 0) {
        derrotar(e, p, rng, out);
        return true;
      }
    }
    if (h.atordoa) e.atordoado = h.atordoa;
    return false;
  }
  return false;
}

/** Soma o dano no chefe (só o que tirou de vida de verdade). */
function contar(e: EstadoFarm, m: MonstroVivo, dano: number): void {
  if (e.luta && m === e.luta.chefe) (e.contaDano ?? e.luta.voce).dano += Math.max(0, Math.min(dano, m.hp));
}

function tick(e: EstadoFarm, p: Personagem, rng: Rng, out: EventoFarm[]): void {
  if (e.pausado) return;
  const s = statusDoJogador(p);
  const j = B.jogador;

  // 1. Caído: espera e revive com vida cheia
  if (e.morto > 0) {
    e.morto -= TICK;
    if (e.morto <= 0) {
      e.morto = 0;
      e.hp = s.hpMax;
      out.push({ tipo: 'reviveu' });
    }
    return;
  }

  // Sentado: não luta, recupera vida mais rápido
  if (e.sentado) {
    e.hp = Math.min(s.hpMax, e.hp + s.hpMax * j.regenSentado * TICK);
    return;
  }

  // 2. Sem monstro: recupera vida e chama o próximo
  if (!e.monstro) {
    e.hp = Math.min(s.hpMax, e.hp + s.hpMax * j.regenForaDeCombate * TICK);
    e.proximo -= TICK;
    if (e.proximo <= 0) {
      const id = e.escolher ? e.escolher() : undefined;
      if (id === null) {
        e.proximo = 0.5; // ninguém livre por perto: espera um pouco
        return;
      }
      const lt = e.luta;
      if (lt && id === lt.chefe.def.id) {
        // Entra na luta contra o chefe (a vida dele é a mesma para todos)
        if (lt.jogadorCaiu || lt.fim) {
          e.proximo = 0.5;
          return;
        }
        lt.jogadorEntrou = true;
        e.monstro = lt.chefe;
        e.aproximar = B.combate.tempoAproximar;
        e.timerJogador = 0;
        out.push({ tipo: 'surgiu', monstro: e.monstro });
        return;
      }
      const def = id && MONSTROS[id] ? MONSTROS[id] : sortearMonstro(e.mapa, rng);
      const status = statusDoMonstro(def);
      e.monstro = { def, status, hp: status.hpMax };
      e.aproximar = B.combate.tempoAproximar;
      e.timerJogador = 0;
      // O monstro revida logo (reativo) ou já chega atacando (agressivo)
      e.timerMonstro = ehAgressivo(def) ? B.combate.reacaoAgressivo : B.combate.reacaoMonstro;
      out.push({ tipo: 'surgiu', monstro: e.monstro });
    }
    return;
  }

  // 3. Andando até o monstro
  if (e.aproximar > 0) {
    e.aproximar -= TICK;
    return;
  }

  const m = e.monstro;

  // Poção automática: vida abaixo do limite escolhido
  e.pocaoEspera = Math.max(0, e.pocaoEspera - TICK);
  if (e.pocaoEspera <= 0 && p.opcoes.pocaoAuto > 0 && e.hp < s.hpMax * p.opcoes.pocaoAuto) {
    const pot = melhorPocao(p);
    if (pot && tirarEstoque(p, pot.id)) {
      const cura = Math.round(s.hpMax * pot.efeito!.curaPct!);
      e.hp = Math.min(s.hpMax, e.hp + cura);
      e.pocaoEspera = B.pocao.intervalo;
      out.push({ tipo: 'pocao', id: pot.id, cura });
    }
  }

  if (e.buff) {
    e.buff.t -= TICK;
    if (e.buff.t <= 0) e.buff = undefined;
  }
  if (usarHabilidades(e, p, s, rng, out)) return;

  // 4a. Jogador ataca
  e.timerJogador -= TICK;
  if (e.timerJogador <= 0) {
    e.timerJogador += 1 / s.velAtaque;
    const g = golpe(rng, ataqueBasico(s), s.precisao, s.chanceCritico, s.danoCritico, m.status.defesa, m.status.esquiva);
    contar(e, m, g.dano);
    m.hp -= g.dano;
    if (s.rouboVida) e.hp = Math.min(s.hpMax, e.hp + g.dano * s.rouboVida);
    out.push({ tipo: 'golpe', de: 'jogador', ...g });
    if (m.hp <= 0) {
      derrotar(e, p, rng, out);
      return;
    }
  }
  // Atordoado (Golpe de Escudo): o monstro não ataca
  if (e.atordoado && e.atordoado > 0) {
    e.atordoado -= TICK;
    return;
  }

  // Chefe em luta de grupo: quem ataca é tickLuta (um lutador sorteado por golpe)
  if (e.luta && m === e.luta.chefe) return;

  // 4b. Monstro ataca (monstros não dão crítico por enquanto)
  e.timerMonstro -= TICK;
  if (e.timerMonstro <= 0) {
    e.timerMonstro += 1 / m.status.velAtaque;
    const g = golpe(rng, m.status.ataque, m.status.precisao, 0, 1, s.defesa * (1 + (e.buff?.defesaPct ?? 0)), s.esquiva);
    e.hp -= g.dano;
    out.push({ tipo: 'golpe', de: 'monstro', ...g });
    if (e.hp <= 0) {
      e.hp = 0;
      e.morto = j.tempoReviver;
      if (m.def.chefe) out.push({ tipo: 'chefeFugiu', monstro: m });
      e.monstro = null;
      e.proximo = B.combate.tempoProximoMonstro;
      out.push({ tipo: 'caiu' });
    }
  }
}

/** O jogador está lutando contra o chefe agora (já chegou nele)? */
function jogadorNaLuta(e: EstadoFarm): boolean {
  return !!e.luta && e.monstro === e.luta.chefe && e.aproximar <= 0 && e.morto <= 0 && !e.sentado;
}

/** Um passo da luta contra o chefe: os aventureiros batem e o chefe ataca alguém. */
function tickLuta(e: EstadoFarm, p: Personagem, rng: Rng, out: EventoFarm[]): void {
  const L = e.luta!;
  if (L.fim) return;
  const ch = L.chefe;
  // Só conta o tempo depois que alguém chegou nele
  if (L.aliados.some((a) => a.chega <= 0) || L.jogadorEntrou) L.t += TICK;
  if (!L.furioso && ch.def.furia && L.t >= ch.def.furia) {
    L.furioso = true;
    out.push({ tipo: 'chefeFuria', monstro: ch });
  }
  // 1. Os outros aventureiros chegam e batem
  L.aliados.forEach((a, k) => {
    if (a.caiu || ch.hp <= 0) return;
    if (a.chega > 0) {
      a.chega -= TICK;
      if (a.chega <= 0) out.push({ tipo: 'aliadoChegou', k });
      return;
    }
    a.e.luta = L;
    a.e.contaDano = a;
    if (!a.e.monstro) {
      a.e.monstro = ch;
      a.e.aproximar = 0;
    }
    const evs: EventoFarm[] = [];
    tick(a.e, a.p, rng, evs);
    for (const ev of evs) if (ev.tipo === 'golpe' && ev.de === 'jogador') out.push({ tipo: 'grupoGolpe', k, acertou: ev.acertou, critico: ev.critico, dano: ev.dano, habilidade: ev.golpeN ? undefined : ev.habilidade });
  });
  if (ch.hp <= 0) return vencerLuta(e, p, rng, out);

  // 2. Quem está na luta agora
  const naLuta = L.aliados.map((a, k) => ({ a, k })).filter(({ a }) => !a.caiu && a.chega <= 0);
  const voce = jogadorNaLuta(e);
  if (!naLuta.length && !voce) {
    const aCaminho = L.aliados.some((a) => !a.caiu && a.chega > 0);
    const alguemLutou = L.aliados.some((a) => a.caiu) || L.jogadorCaiu;
    if (!aCaminho && alguemLutou) {
      // Todos caíram: o chefe vence, recupera a vida e vai embora
      L.fim = true;
      ch.hp = ch.status.hpMax;
      out.push({ tipo: 'chefeVenceu', monstro: ch });
      e.luta = undefined;
    }
    return;
  }
  // Atordoado (Golpe de Escudo de alguém): o chefe não ataca
  if ((e.monstro === ch && (e.atordoado ?? 0) > 0) || naLuta.some(({ a }) => (a.e.atordoado ?? 0) > 0)) return;

  // 3. O chefe ataca um lutador sorteado
  L.timer -= TICK;
  if (L.timer > 0) return;
  L.timer += 1 / ch.status.velAtaque;
  const atk = ch.status.ataque * (L.furioso ? B.chefeGrupo.furiaMult : 1);
  const n = naLuta.length + (voce ? 1 : 0);
  const sorteio = Math.floor(rng.next() * n);
  if (voce && sorteio === naLuta.length) {
    const s = statusDoJogador(p);
    const g = golpe(rng, atk, ch.status.precisao, 0, 1, s.defesa * (1 + (e.buff?.defesaPct ?? 0)), s.esquiva);
    e.hp -= g.dano;
    out.push({ tipo: 'golpe', de: 'monstro', ...g });
    if (e.hp <= 0) {
      e.hp = 0;
      e.morto = B.jogador.tempoReviver;
      e.monstro = null;
      e.proximo = B.combate.tempoProximoMonstro;
      L.jogadorCaiu = true;
      out.push({ tipo: 'caiu' });
    }
    return;
  }
  const { a, k } = naLuta[sorteio];
  const s = statusDoJogador(a.p);
  const g = golpe(rng, atk, ch.status.precisao, 0, 1, s.defesa * (1 + (a.e.buff?.defesaPct ?? 0)), s.esquiva);
  a.e.hp -= g.dano;
  out.push({ tipo: 'chefeBate', k, acertou: g.acertou, dano: g.dano });
  if (a.e.hp <= 0) {
    a.caiu = true;
    a.e.monstro = null;
    out.push({ tipo: 'aliadoCaiu', k });
  }
}

/** O chefe caiu: monta a tabela de dano e dá os prêmios (top 3 com bônus de drop). */
function vencerLuta(e: EstadoFarm, p: Personagem, rng: Rng, out: EventoFarm[]): void {
  const L = e.luta!;
  L.fim = true;
  e.luta = undefined;
  if (e.monstro === L.chefe) {
    e.monstro = null;
    e.atordoado = 0;
    e.proximo = B.combate.tempoProximoMonstro;
  }
  const placar: LinhaPlacar[] = L.aliados.filter((a) => a.chega <= 0).map((a) => ({ nome: a.nome, classe: LINHA[a.classe]?.nome ?? classeDe(a.p).nome, dano: Math.round(a.dano), caiu: a.caiu }));
  const bateu = L.voce.dano > 0;
  if (bateu) placar.push({ nome: p.nome, classe: classeDe(p).nome, dano: Math.round(L.voce.dano), voce: true, caiu: L.jogadorCaiu });
  placar.sort((x, y) => y.dano - x.dano);
  const posicao = placar.findIndex((x) => x.voce);
  const m = L.chefe;
  out.push({ tipo: 'chefeVencido', monstro: m, placar, posicao, xp: bateu ? m.status.xp : 0, zeny: bateu ? m.status.zeny : 0 });
  if (!bateu) return;
  // Todos que bateram ganham XP, zeny e a chance de drop
  p.zeny += m.status.zeny;
  out.push(...ganharXp(p, m.status.xp));
  out.push(...rolarDrops(p, m.def, rng, posicao >= 0 && posicao < 3 ? B.chefeGrupo.bonusTop3 : 1));
}
