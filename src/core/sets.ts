/**
 * SETS E ARMAS DIVINAS. Só regras (os dados estão em src/data/sets.json).
 *
 *  - Cada set tem 4 peças: corpo, capa, botas e luvas (arma, mão secundária,
 *    cabeça e acessórios ficam de fora). Vestir 2 ou 4 peças diferentes do
 *    mesmo set liga o bônus daquela faixa (as faixas somam).
 *  - Sets lendários (um por classe) também mexem nas habilidades da classe (com 2 e 4 peças):
 *    mais dano, recarga menor e área maior.
 *  - Arma divina (só cai da Mítica+): libera uma habilidade ativa a mais e
 *    deixa todas as habilidades mais fortes.
 *
 * Este arquivo só importa dados e tipos (talentos.ts e formulas.ts usam ele).
 */
import itemsData from '../data/items.json' with { type: 'json' };
import setsData from '../data/sets.json' with { type: 'json' };
import type { BonusTalento } from './talentos.ts';
import type { ItemDef, Personagem } from './types.ts';

export interface AjusteHab {
  /** Dano a mais (0.5 = +50%). */
  dano?: number;
  /** Recarga menor (0.3 = −30%). */
  recarga?: number;
  /** Quadros a mais no lado da área (1 = 2x2 vira 3x3). */
  lado?: number;
}

export interface SetDef {
  id: string;
  nome: string;
  raridade: 'raro' | 'epico' | 'lendario';
  nivel: number;
  classe?: string;
  descricao: string;
  pecas: string[];
  bonus: Record<string, BonusTalento>;
  habilidades?: Record<string, Record<string, AjusteHab>>;
}

export const SETS: Record<string, SetDef> = Object.fromEntries((setsData.lista as SetDef[]).map((s) => [s.id, s]));
export const FAIXAS_SET = [2, 4];
const DEFS: Record<string, ItemDef & { set?: string }> = Object.fromEntries((itemsData.lista as ItemDef[]).map((i) => [i.id, i]));

/** Arma divina: dano a mais em todas as habilidades e uma ativa a mais. */
export const DIVINO = { danoHabilidades: 0.25, ativasExtra: 1 };

/** Quantas peças diferentes de cada set estão vestidas (identificadas e inteiras). */
export function pecasVestidas(p: Personagem): Record<string, number> {
  const vistos: Record<string, Set<string>> = {};
  for (const it of Object.values(p.equipado ?? {})) {
    if (!it || !it.identificado || it.quebrado) continue;
    const s = DEFS[it.id]?.set;
    if (s) (vistos[s] ??= new Set()).add(it.id);
  }
  return Object.fromEntries(Object.entries(vistos).map(([k, v]) => [k, v.size]));
}

/** Soma dos bônus de set ligados (na mesma forma dos bônus de talento). */
export function bonusDeSets(p: Personagem): BonusTalento {
  const t: Record<string, number> = {};
  for (const [id, n] of Object.entries(pecasVestidas(p))) {
    const s = SETS[id];
    if (!s) continue;
    for (const f of FAIXAS_SET) {
      if (n < f) continue;
      for (const [k, v] of Object.entries(s.bonus[f] ?? {})) t[k] = (t[k] ?? 0) + (v as number);
    }
  }
  return t as BonusTalento;
}

export function armaDivina(p: Personagem): boolean {
  const a = p.equipado?.arma;
  return !!a && a.identificado && !a.quebrado && DEFS[a.id]?.raridade === ('divino' as ItemDef['raridade']);
}

/** Quanto os sets lendários e a arma divina mudam uma habilidade. */
export function ajusteDaHabilidade(p: Personagem, habId: string): AjusteHab {
  const r: Required<AjusteHab> = { dano: 0, recarga: 0, lado: 0 };
  for (const [id, n] of Object.entries(pecasVestidas(p))) {
    const h = SETS[id]?.habilidades;
    if (!h) continue;
    for (const f of FAIXAS_SET) {
      const a = n >= f ? h[f]?.[habId] : undefined;
      if (!a) continue;
      r.dano += a.dano ?? 0;
      r.recarga += a.recarga ?? 0;
      r.lado += a.lado ?? 0;
    }
  }
  if (armaDivina(p)) r.dano += DIVINO.danoHabilidades;
  r.recarga = Math.min(0.6, r.recarga);
  return r;
}
