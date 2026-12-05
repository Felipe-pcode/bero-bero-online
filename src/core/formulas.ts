/**
 * TODAS AS FÓRMULAS DO JOGO, num lugar só.
 *
 * Os números ficam em src/data/balance.json. Aqui fica só "como" eles se
 * combinam. Se quiser deixar algo mais forte ou mais fraco, mude o JSON;
 * se quiser mudar a regra em si, mude aqui.
 */
import balance from '../data/balance.json' with { type: 'json' };
import itemsData from '../data/items.json' with { type: 'json' };
import { ATRIBUTOS, type Atributos, type Bonus, type ItemDef, type MonstroDef, type MonstroStatus, type Personagem, type Status } from './types.ts';
import type { Rng } from './rng.ts';

export const B = balance;

/** a + b × nível^c (o formato das listas [a, b, c] do balance.json) */
function porNivel([a, b, c]: number[], nivel: number): number {
  return a + b * Math.pow(nivel, c);
}

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

// ------------------------------------------------------------------ XP

/**
 * XP necessária para ir do nível N ao N+1.
 * Cresce como uma potência (N^b) e, além disso, de forma exponencial (c^N):
 * no começo sobe rápido, e perto do 99 cada nível demora bastante.
 */
export function xpParaProximo(nivel: number): number {
  const { a, b, c } = B.xp;
  return Math.round(a * Math.pow(nivel, b) * Math.pow(c, nivel));
}

/** Mesma ideia para o Nível de Talento (máx. 50), que fica pronto antes do 99. */
export function xpTalentoParaProximo(nivel: number): number {
  const { a, b, c } = B.xpTalento;
  return Math.round(a * Math.pow(nivel, b) * Math.pow(c, nivel));
}

// ------------------------------------------------------------------ Jogador

const DEFS: Record<string, ItemDef> = Object.fromEntries((itemsData.lista as ItemDef[]).map((i) => [i.id, i]));

/**
 * Soma os bônus de tudo que está equipado.
 * Item não identificado ou quebrado não conta.
 * [Etapa 3] refino e despertar vão multiplicar estes bônus.
 */
export function bonusEquipado(p: Personagem): Required<Bonus> {
  const t: Required<Bonus> = {
    ataque: 0, ataqueMagico: 0, defesa: 0, defesaMagica: 0, hp: 0, precisao: 0, esquiva: 0,
    chanceCritico: 0, danoCritico: 0, FOR: 0, VIT: 0, AGI: 0, DES: 0, INT: 0, SOR: 0,
  };
  for (const it of Object.values(p.equipado ?? {})) {
    if (!it || !it.identificado || it.quebrado) continue;
    const b = DEFS[it.id]?.bonus;
    if (!b) continue;
    for (const k of Object.keys(b) as (keyof Bonus)[]) t[k] += b[k] ?? 0;
  }
  return t;
}

/**
 * Status do personagem a partir do nível e dos atributos.
 * - FOR: ataque físico      - INT: ataque mágico
 * - VIT: vida e defesa      - AGI: velocidade de ataque e esquiva
 * - DES: precisão           - SOR: crítico (chance e dano)
 * Tudo que tem teto é limitado pelos valores de "tetos" no balance.json.
 */
export function statusDoJogador(p: Personagem): Status {
  const j = B.jogador;
  const e = bonusEquipado(p);
  // Atributos dos itens somam nos do personagem (podem passar do máximo de pontos)
  const a = { ...p.atributos } as Atributos;
  for (const k of ATRIBUTOS) a[k] += e[k];
  const n = p.nivel;
  return {
    hpMax: Math.round(j.hpBase + j.hpPorNivel * n + j.hpPorVit * a.VIT + e.hp),
    ataqueFisico: Math.round(j.ataqueBase + j.ataquePorFor * a.FOR + j.ataquePorNivel * n + e.ataque),
    ataqueMagico: Math.round(j.ataqueBase + j.ataquePorInt * a.INT + j.ataquePorNivel * n + e.ataqueMagico),
    defesa: Math.round(j.defesaPorVit * a.VIT + j.defesaPorNivel * n + e.defesa),
    defesaMagica: Math.round(0.6 * a.INT + 0.4 * n + e.defesaMagica),
    precisao: Math.round(j.precisaoPorDes * a.DES + j.precisaoPorNivel * n + e.precisao),
    esquiva: Math.round(j.esquivaPorAgi * a.AGI + j.esquivaPorNivel * n + e.esquiva),
    velAtaque: Math.min(B.tetos.velAtaque, j.velAtaqueBase * (1 + j.velAtaquePorAgi * a.AGI + j.velAtaquePorDes * a.DES)),
    chanceCritico: Math.min(B.tetos.chanceCritico, j.chanceCriticoBase + j.chanceCriticoPorSor * a.SOR + e.chanceCritico),
    danoCritico: Math.min(B.tetos.danoCritico, j.danoCriticoBase + j.danoCriticoPorSor * a.SOR + e.danoCritico),
    reducaoRecarga: 0,
  };
}

/**
 * PONTOS DE PODER: um número que resume a força do personagem.
 * Soma cada status multiplicado por um peso (balance.json → "poder").
 * Usa o MAIOR ataque (físico ou mágico), igual ao ataque básico.
 * [Etapa 4] talentos entram aqui também.
 */
export function pontosDePoder(p: Personagem): number {
  const s = statusDoJogador(p);
  const w = B.poder;
  return Math.round(
    w.hp * s.hpMax +
      w.ataque * Math.max(s.ataqueFisico, s.ataqueMagico) +
      w.defesa * s.defesa +
      w.defesaMagica * s.defesaMagica +
      w.precisao * s.precisao +
      w.esquiva * s.esquiva +
      w.velAtaque * s.velAtaque +
      w.chanceCritico * s.chanceCritico +
      w.danoCritico * (s.danoCritico - 1) +
      w.nivel * p.nivel,
  );
}

/**
 * Ataque básico enquanto o personagem não tem classe: usa o MAIOR entre
 * ataque físico e mágico, para que quem investe em INT não fique para trás.
 * [PROVISÓRIO] Com a árvore de talentos (Etapa 4), cada classe terá seu tipo de ataque.
 */
export function ataqueBasico(s: Status): number {
  return Math.max(s.ataqueFisico, s.ataqueMagico);
}

// ------------------------------------------------------------------ Monstros

export function statusDoMonstro(m: MonstroDef): MonstroStatus {
  const mb = B.monstroBase;
  const n = m.nivel;
  return {
    hpMax: Math.round(porNivel(mb.hp, n) * m.mult.hp),
    ataque: Math.round(porNivel(mb.ataque, n) * m.mult.ataque),
    defesa: Math.round(porNivel(mb.defesa, n) * m.mult.defesa),
    precisao: Math.round(porNivel(mb.precisao, n)),
    esquiva: Math.round(porNivel(mb.esquiva, n)),
    velAtaque: mb.velAtaque,
    xp: Math.round(porNivel(mb.xp, n) * m.mult.xp),
    zeny: Math.round(porNivel(mb.zeny, n) * m.mult.zeny),
  };
}

// ------------------------------------------------------------------ Golpes

/**
 * Chance de acertar: começa em 85% e muda 1% para cada ponto de diferença
 * entre a precisão de quem ataca e a esquiva de quem defende (entre 55% e 98%).
 */
export function chanceAcerto(precisao: number, esquiva: number): number {
  const c = B.acerto;
  return clamp(c.base + (precisao - esquiva) * c.porPonto, c.minimo, c.maximo);
}

/**
 * Redução por defesa: dano × 100 / (100 + defesa).
 * Defesa 100 corta o dano pela metade, 300 corta 75%. Nunca chega a 100%.
 */
export function reducaoDefesa(defesa: number): number {
  const k = B.defesaConstante;
  return k / (k + Math.max(0, defesa));
}

export interface ResultadoGolpe {
  acertou: boolean;
  critico: boolean;
  dano: number;
}

/**
 * Um golpe completo: acerto → dano base com variação de ±10% → crítico → defesa.
 * O crítico sempre acerta (ignora a esquiva).
 */
export function golpe(
  rng: Rng,
  ataque: number,
  precisao: number,
  chanceCritico: number,
  danoCritico: number,
  defesaAlvo: number,
  esquivaAlvo: number,
): ResultadoGolpe {
  const critico = rng.chance(chanceCritico);
  const acertou = critico || rng.chance(chanceAcerto(precisao, esquivaAlvo));
  if (!acertou) return { acertou: false, critico: false, dano: 0 };
  const v = B.variacaoDano;
  let dano = ataque * rng.range(1 - v, 1 + v);
  if (critico) dano *= danoCritico;
  dano *= reducaoDefesa(defesaAlvo);
  return { acertou: true, critico, dano: Math.max(1, Math.round(dano)) };
}
