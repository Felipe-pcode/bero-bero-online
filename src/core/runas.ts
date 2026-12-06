/**
 * RUNAS. Só regras, nada de desenho.
 *
 * - Todo monstro derruba a runa dele (balance.json → runas.chance, pela
 *   raridade da runa). Ela vai para o estoque, como os materiais.
 * - O valor da runa não depende do nível do monstro: uma runa do começo do
 *   jogo continua útil no fim. As míticas (Mini Boss e Boss) são as fortes.
 * - Na Capital, a Encantadora Runa engata a runa num equipamento. Todo item
 *   tem 2 encaixes (balance.json → runas.encaixes).
 * - A runa soma o bônus dela ao item. Refino e despertar não mexem na runa.
 * - Tirar uma runa (na Encantadora) devolve ela ao estoque, para usar em outro item.
 */
import { B } from './formulas.ts';
import { ITENS, adicionarEstoque, tirarEstoque } from './items.ts';
import { acharItem } from './refino.ts';
import { RARIDADES, type ItemDef, type ItemInst, type Personagem } from './types.ts';

const RU = B.runas;

/** Quantos encaixes de runa o item tem (todos têm o mesmo número). */
export function encaixesRuna(_it?: ItemInst): number {
  return RU.encaixes;
}

/** Zeny para engatar esta runa. */
export function custoRuna(runaId: string): number {
  return RU.custo[(ITENS[runaId]?.raridade ?? 'comum') as keyof typeof RU.custo] ?? 0;
}

/** Runas que o jogador tem no estoque (mais fortes primeiro). */
export function runasNoEstoque(p: Personagem): { def: ItemDef; qtd: number }[] {
  return Object.entries(p.estoque)
    .filter(([id, q]) => q > 0 && ITENS[id]?.tipo === 'runa')
    .map(([id, qtd]) => ({ def: ITENS[id], qtd }))
    .sort((a, b) => RARIDADES.indexOf(b.def.raridade) - RARIDADES.indexOf(a.def.raridade) || a.def.nome.localeCompare(b.def.nome));
}

export function motivoNaoEngata(p: Personagem, it: ItemInst, runaId: string): string | null {
  if (ITENS[runaId]?.tipo !== 'runa') return 'Isso não é uma runa.';
  if (!(p.estoque[runaId] > 0)) return 'Você não tem essa runa.';
  if (!it.identificado) return 'Identifique o item primeiro.';
  if (it.quebrado) return 'Conserte o item primeiro.';
  if ((it.runas?.length ?? 0) >= encaixesRuna(it)) return 'Os 2 encaixes estão ocupados. Tire uma runa antes (ela volta para o estoque).';
  if (p.zeny < custoRuna(runaId)) return `Faltam ${custoRuna(runaId) - p.zeny} zeny.`;
  return null;
}

/** Engata a runa no próximo encaixe livre. Devolve o erro, ou null se deu certo. */
export function engatarRuna(p: Personagem, uid: number, runaId: string): string | null {
  const achado = acharItem(p, uid);
  if (!achado) return 'Item não encontrado.';
  const erro = motivoNaoEngata(p, achado.it, runaId);
  if (erro) return erro;
  p.zeny -= custoRuna(runaId);
  tirarEstoque(p, runaId);
  (achado.it.runas ??= []).push(runaId);
  return null;
}

/** Tira a runa do encaixe k e devolve ao estoque. */
export function tirarRuna(p: Personagem, uid: number, k: number): string | null {
  const achado = acharItem(p, uid);
  if (!achado?.it.runas?.[k]) return 'Não há runa nesse encaixe.';
  const [runa] = achado.it.runas.splice(k, 1);
  adicionarEstoque(p, runa);
  if (!achado.it.runas.length) delete achado.it.runas;
  return null;
}
