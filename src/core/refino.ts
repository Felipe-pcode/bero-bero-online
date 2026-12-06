/**
 * REFINO (+0 a +20), DESPERTAR (+0 a +10) e REPARO. Só regras, nada de desenho.
 *
 * Os números ficam em src/data/balance.json → "refino" e "despertar".
 *
 * Refino:
 *  - a chance cai a cada nível (tabela "chance");
 *  - cada falha seguida soma +2% na próxima tentativa (até +20%), e zera ao passar;
 *  - Trevo da Sorte: +5% nesta tentativa;
 *  - ao falhar a partir do +4, há 3% de chance de QUEBRAR (o item para de contar
 *    até ser consertado com um Kit de Reparo; mantém refino e despertar);
 *  - se não quebrar, pode baixar 1 nível (tabela "descer") ou nada acontecer;
 *  - custa zeny e materiais de monstros da faixa do item (ou de faixas acima).
 *
 * Despertar:
 *  - gasta cópias do MESMO item (da mochila); quantidade e dificuldade sobem;
 *  - falhou: perde as cópias e o item fica como estava, a não ser com Selo de Proteção.
 */
import { B } from './formulas.ts';
import { ITENS, desequipar } from './items.ts';
import { MONSTROS } from './farm.ts';
import { ENCAIXES, type Encaixe, type ItemInst, type Personagem } from './types.ts';
import type { Rng } from './rng.ts';

export const ID_TREVO = 'trevo_da_sorte';
export const ID_SELO = 'selo_de_protecao';
export const ID_REPARO = 'kit_de_reparo';

const R = B.refino;
const D = B.despertar;

export { multItem } from './formulas.ts';

/** Faixa do item (1 = itens de nível 1, 2 = nível 8...), pelo nível mínimo. */
export function faixaDoItem(id: string): number {
  const nv = ITENS[id]?.nivelMin ?? 1;
  let f = 1;
  B.loot.faixas.forEach((min, k) => {
    if (nv >= min) f = k + 1;
  });
  return f;
}

/** Material de cada monstro → faixa do monstro. */
const FAIXA_MATERIAL: Record<string, number> = {};
for (const m of Object.values(MONSTROS))
  for (const d of m.drops) if (ITENS[d.item]?.tipo === 'material' && d.item !== 'fragmento_mitico') FAIXA_MATERIAL[d.item] ??= m.faixa;

/** Materiais que servem para refinar um item desta faixa (da faixa dele ou acima). */
export function materiaisValidos(faixa: number): string[] {
  return Object.keys(FAIXA_MATERIAL).filter((id) => FAIXA_MATERIAL[id] >= faixa);
}

export interface CustoRefino {
  zeny: number;
  materiais: number;
}

export function custoRefino(it: ItemInst): CustoRefino {
  const f = faixaDoItem(it.id);
  const n = it.refino;
  return {
    zeny: Math.round(R.zenyBase * f * Math.pow(R.zenyCresce, n)),
    materiais: Math.round(R.materiaisBase + n * R.materiaisPorNivel),
  };
}

/** Quantos materiais válidos o personagem tem para este item. */
export function materiaisDisponiveis(p: Personagem, it: ItemInst): number {
  return materiaisValidos(faixaDoItem(it.id)).reduce((s, id) => s + (p.estoque[id] ?? 0), 0);
}

/** Chance desta tentativa (0..1), com o bônus das falhas e o trevo. */
export function chanceRefino(it: ItemInst, trevo: boolean): number {
  const base = R.chance[it.refino] ?? 0;
  const falhas = Math.min(R.bonusFalhaMax, (it.falhas ?? 0) * R.bonusPorFalha);
  return Math.min(1, base + falhas + (trevo ? R.sorte : 0));
}

/** Chance de quebrar se falhar (0 antes do +4). */
export function chanceQuebra(it: ItemInst): number {
  return it.refino >= R.quebraAPartirDe ? R.quebraChance : 0;
}

/** Chance de baixar 1 nível se falhar (e não quebrar). */
export function chanceDescer(it: ItemInst): number {
  return R.descer[it.refino] ?? 0;
}

/** Onde está o item: vestido (encaixe) ou na mochila. */
export function acharItem(p: Personagem, uid: number): { it: ItemInst; vestido: Encaixe | null } | null {
  for (const e of ENCAIXES) if (p.equipado[e]?.uid === uid) return { it: p.equipado[e]!, vestido: e };
  const it = p.mochila.find((i) => i.uid === uid);
  return it ? { it, vestido: null } : null;
}

/** Por que não dá para refinar (ou null se dá). */
export function motivoNaoRefina(p: Personagem, it: ItemInst, trevo = false): string | null {
  if (!it.identificado) return 'Identifique o item primeiro.';
  if (it.quebrado) return 'O item está quebrado. Conserte com um Kit de Reparo.';
  if (it.refino >= R.maximo) return `Já está no máximo (+${R.maximo}).`;
  const c = custoRefino(it);
  if (p.zeny < c.zeny) return `Faltam zeny (${c.zeny} z).`;
  if (materiaisDisponiveis(p, it) < c.materiais) return `Faltam materiais (${c.materiais} da faixa do item ou acima).`;
  if (trevo && !(p.estoque[ID_TREVO] > 0)) return 'Você não tem Trevo da Sorte.';
  return null;
}

/** Gasta materiais: primeiro os mais baratos. */
function gastarMateriais(p: Personagem, faixa: number, qtd: number): void {
  const lista = materiaisValidos(faixa).sort((a, b) => (ITENS[a].venda ?? 0) - (ITENS[b].venda ?? 0));
  for (const id of lista) {
    while (qtd > 0 && (p.estoque[id] ?? 0) > 0) {
      p.estoque[id]--;
      qtd--;
    }
    if (!p.estoque[id]) delete p.estoque[id];
  }
}

export type ResultadoRefino =
  | { ok: false; erro: string }
  | { ok: true; resultado: 'sucesso' | 'nada' | 'desceu' | 'quebrou'; nivel: number; chance: number };

/** Uma tentativa de refino. */
export function refinar(p: Personagem, uid: number, trevo: boolean, rng: Rng): ResultadoRefino {
  const achado = acharItem(p, uid);
  if (!achado) return { ok: false, erro: 'Item não encontrado.' };
  const { it, vestido } = achado;
  const erro = motivoNaoRefina(p, it, trevo);
  if (erro) return { ok: false, erro };
  const c = custoRefino(it);
  const chance = chanceRefino(it, trevo);
  p.zeny -= c.zeny;
  gastarMateriais(p, faixaDoItem(it.id), c.materiais);
  if (trevo) {
    p.estoque[ID_TREVO]--;
    if (!p.estoque[ID_TREVO]) delete p.estoque[ID_TREVO];
  }
  if (rng.chance(chance)) {
    it.refino++;
    it.falhas = 0;
    return { ok: true, resultado: 'sucesso', nivel: it.refino, chance };
  }
  it.falhas = (it.falhas ?? 0) + 1;
  if (rng.chance(chanceQuebra(it))) {
    it.quebrado = true;
    // Quebrado sai do corpo (vai para a mochila, mesmo se ela estiver cheia)
    if (vestido) forcarDesequipar(p, vestido);
    return { ok: true, resultado: 'quebrou', nivel: it.refino, chance };
  }
  if (rng.chance(chanceDescer(it))) {
    it.refino = Math.max(0, it.refino - 1);
    return { ok: true, resultado: 'desceu', nivel: it.refino, chance };
  }
  return { ok: true, resultado: 'nada', nivel: it.refino, chance };
}

function forcarDesequipar(p: Personagem, slot: Encaixe): void {
  if (desequipar(p, slot)) {
    // Mochila cheia: o item quebrado entra mesmo assim (não pode sumir)
    const it = p.equipado[slot];
    if (it) {
      delete p.equipado[slot];
      p.mochila.push(it);
    }
  }
}

/** Conserta um item quebrado com um Kit de Reparo. */
export function reparar(p: Personagem, uid: number): string | null {
  const achado = acharItem(p, uid);
  if (!achado || !achado.it.quebrado) return 'Esse item não está quebrado.';
  if (!(p.estoque[ID_REPARO] > 0)) return 'Você precisa de um Kit de Reparo (loja da Tia Marta).';
  p.estoque[ID_REPARO]--;
  if (!p.estoque[ID_REPARO]) delete p.estoque[ID_REPARO];
  achado.it.quebrado = false;
  return null;
}

// ------------------------------------------------------------------ Despertar

export function custoDespertar(it: ItemInst): { zeny: number; copias: number } {
  const n = it.despertar;
  return { zeny: Math.round(D.zenyBase * faixaDoItem(it.id) * Math.pow(D.zenyCresce, n)), copias: D.copias[n] ?? 99 };
}

export function chanceDespertar(it: ItemInst): number {
  return D.chance[it.despertar] ?? 0;
}

/** Cópias que podem ser gastas: o mesmo item, na mochila, identificado, sem trava, não quebrado. Os mais fracos primeiro. */
export function copiasDisponiveis(p: Personagem, it: ItemInst): ItemInst[] {
  return p.mochila
    .filter((c) => c.uid !== it.uid && c.id === it.id && c.identificado && !c.travado && !c.quebrado && !c.runas?.length)
    .sort((a, b) => a.refino + a.despertar - (b.refino + b.despertar));
}

export function motivoNaoDesperta(p: Personagem, it: ItemInst, selo = false): string | null {
  if (!it.identificado) return 'Identifique o item primeiro.';
  if (it.quebrado) return 'O item está quebrado. Conserte com um Kit de Reparo.';
  if (it.despertar >= D.maximo) return `Já está no máximo (+${D.maximo}).`;
  const c = custoDespertar(it);
  if (p.zeny < c.zeny) return `Faltam zeny (${c.zeny} z).`;
  if (copiasDisponiveis(p, it).length < c.copias) return `Faltam cópias deste item na mochila (${c.copias}).`;
  if (selo && !(p.estoque[ID_SELO] > 0)) return 'Você não tem Selo de Proteção.';
  return null;
}

export type ResultadoDespertar = { ok: false; erro: string } | { ok: true; sucesso: boolean; protegido: boolean; nivel: number; chance: number };

export function despertar(p: Personagem, uid: number, selo: boolean, rng: Rng): ResultadoDespertar {
  const achado = acharItem(p, uid);
  if (!achado) return { ok: false, erro: 'Item não encontrado.' };
  const { it } = achado;
  const erro = motivoNaoDesperta(p, it, selo);
  if (erro) return { ok: false, erro };
  const c = custoDespertar(it);
  const chance = chanceDespertar(it);
  p.zeny -= c.zeny;
  if (selo) {
    p.estoque[ID_SELO]--;
    if (!p.estoque[ID_SELO]) delete p.estoque[ID_SELO];
  }
  const copias = copiasDisponiveis(p, it).slice(0, c.copias);
  const sucesso = rng.chance(chance);
  if (sucesso || !selo) {
    const fora = new Set(copias.map((x) => x.uid));
    p.mochila = p.mochila.filter((x) => !fora.has(x.uid));
  }
  if (sucesso) it.despertar++;
  return { ok: true, sucesso, protegido: !sucesso && selo, nivel: it.despertar, chance };
}
