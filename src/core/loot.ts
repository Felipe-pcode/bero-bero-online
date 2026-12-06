/**
 * DROPS: o que cai de cada monstro derrotado.
 *
 * 1. Itens próprios do monstro (lista "drops" em monsters.json): materiais e,
 *    às vezes, um equipamento especial.
 * 2. Um equipamento da FAIXA do monstro, com chance por raridade
 *    (balance.json → loot.chances: comum, incomum, raro, épico e lendário).
 *    No máximo um por monstro.
 * 3. Extras de qualquer monstro: Fragmento Mítico, Vela da Verdade e uma poção
 *    do tamanho certo para o nível do monstro (Pequena até o 19, Média até o 39,
 *    Grande até o 69, Enorme do 70 em diante).
 *
 * PITY (contador de azar): cada monstro sem drop raro ou melhor soma 1.
 * Depois de "pityInicio", a chance de raro/épico vai multiplicando até
 * "pityMultMax"; ao chegar em "pityGarantido", cai um raro com certeza.
 */
import { B } from './formulas.ts';
import { ITENS, adicionarEstoque, criarItem, rank, receberEquipamento, ID_FRAGMENTO, ID_VELA } from './items.ts';
import type { Rng } from './rng.ts';
import type { ItemDef, ItemInst, MonstroDef, Personagem, Raridade } from './types.ts';

export type EventoDrop =
  | { tipo: 'drop'; item: ItemInst; guardado: boolean; vendidoPor: number; pity: boolean }
  | { tipo: 'estoque'; id: string; qtd: number };

const L = B.loot;

/** Equipamentos de cada faixa e raridade (calculado uma vez). */
const POOL = new Map<string, ItemDef[]>();
function pool(faixa: number, r: Raridade): ItemDef[] {
  const key = `${faixa}:${r}`;
  let list = POOL.get(key);
  if (!list) {
    const nv = L.faixas[Math.max(0, Math.min(L.faixas.length - 1, faixa - 1))];
    list = Object.values(ITENS).filter((d) => d.tipo === 'equip' && !d.exclusivo && d.raridade === r && (d.nivelMin ?? 1) === nv);
    POOL.set(key, list);
  }
  return list;
}

/** A poção que cai de um monstro deste nível. */
export function pocaoDoNivel(nivel: number): string {
  return nivel < 20 ? 'pocao_pequena' : nivel < 40 ? 'pocao_media' : nivel < 70 ? 'pocao_grande' : 'pocao_enorme';
}

/** Multiplicador do pity para raro/épico (1 = normal). */
export function multPity(pity: number): number {
  if (pity <= L.pityInicio) return 1;
  const t = Math.min(1, (pity - L.pityInicio) / (L.pityGarantido - L.pityInicio));
  return 1 + (L.pityMultMax - 1) * t;
}

/** bonus: multiplica a chance dos itens próprios do monstro (top 3 de dano contra chefe). */
export function rolarDrops(p: Personagem, m: MonstroDef, rng: Rng, bonus = 1, peso = 1): EventoDrop[] {
  // peso: monstro de bando vale uma fração de um monstro (chance de cada drop e pity)
  if (peso !== 1) {
    const base = rng;
    rng = new Proxy(base, {
      get: (t, k) => (k === 'chance' ? (c: number) => t.chance(c * peso) : typeof t[k as keyof Rng] === 'function' ? (t[k as keyof Rng] as (...a: unknown[]) => unknown).bind(t) : t[k as keyof Rng]),
    });
  }
  const out: EventoDrop[] = [];
  let veioRaro = false;
  p.pity += peso;

  const darEquip = (id: string, pity = false) => {
    const it = criarItem(p, id, undefined, () => rng.next());
    if (rank(ITENS[id].raridade) >= rank('raro')) veioRaro = true;
    out.push({ tipo: 'drop', ...receberEquipamento(p, it), pity });
  };

  // 1. Itens próprios do monstro
  for (const d of m.drops ?? []) {
    const def = ITENS[d.item];
    if (!def || !rng.chance(Math.min(1, d.chance * bonus))) continue;
    if (def.tipo === 'equip') darEquip(d.item);
    else {
      adicionarEstoque(p, d.item);
      out.push({ tipo: 'estoque', id: d.item, qtd: 1 });
    }
  }

  // 2. Um equipamento da faixa (do mais raro para o mais comum)
  const mult = multPity(p.pity);
  if (p.pity >= L.pityGarantido && !veioRaro) {
    const lista = pool(m.faixa, 'raro');
    if (lista.length) darEquip(rng.pick(lista).id, true);
  } else {
    const ordem: Raridade[] = ['lendario', 'epico', 'raro', 'incomum', 'comum'];
    for (const r of ordem) {
      const base = L.chances[r as keyof typeof L.chances] ?? 0;
      const chance = rank(r) >= rank('raro') ? base * mult : base;
      if (!rng.chance(chance)) continue;
      const lista = pool(m.faixa, r);
      if (lista.length) darEquip(rng.pick(lista).id);
      break;
    }
  }
  if (veioRaro) p.pity = 0;

  // 3. Extras
  const extra = (id: string, chance: number) => {
    if (rng.chance(chance)) {
      adicionarEstoque(p, id);
      out.push({ tipo: 'estoque', id, qtd: 1 });
    }
  };
  extra(ID_FRAGMENTO, L.fragmentoChance);
  extra(ID_VELA, L.velaChance);
  extra(pocaoDoNivel(m.nivel), L.pocaoChance);
  return out;
}
