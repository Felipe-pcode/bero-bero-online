/**
 * ITENS: mochila, equipar, identificar (Vela da Verdade), vender, comprar,
 * poções e fragmentos. Só regras, nada de desenho.
 *
 * - Equipamentos ficam na MOCHILA (limite de espaços). Ao encher, o que cair é
 *   vendido sozinho.
 * - Poções, velas e materiais ficam no ESTOQUE, empilhados e sem limite.
 * - Itens raros ou melhores caem NÃO IDENTIFICADOS: não dá para equipar até
 *   acender uma Vela da Verdade.
 */
import itemsData from '../data/items.json' with { type: 'json' };
import { B, pontosDePoder } from './formulas.ts';
import type { Rng } from './rng.ts';
import { classeDe, LINHA, sincronizarAtalhos } from './talentos.ts';
import { ENCAIXES, RARIDADES, type Bonus, type Encaixe, type ItemDef, type ItemInst, type Personagem, type Raridade, type SubStatus } from './types.ts';

export const ITENS: Record<string, ItemDef> = Object.fromEntries((itemsData.lista as ItemDef[]).map((i) => [i.id, i]));

export const NOME_RARIDADE: Record<Raridade, string> = {
  comum: 'Comum',
  incomum: 'Incomum',
  raro: 'Raro',
  epico: 'Épico',
  lendario: 'Lendário',
  mitico: 'Mítico',
  divino: 'Divino',
};

export const NOME_ENCAIXE: Record<Encaixe, string> = {
  arma: 'Arma',
  secundaria: 'Mão secundária',
  cabeca: 'Cabeça',
  corpo: 'Corpo',
  capa: 'Capa',
  botas: 'Botas',
  luvas: 'Luvas',
  acessorio1: 'Acessório 1',
  acessorio2: 'Acessório 2',
};

export const ID_VELA = 'vela_da_verdade';
export const ID_FRAGMENTO = 'fragmento_mitico';

export const rank = (r: Raridade) => RARIDADES.indexOf(r);

/** Tipo geral do item (espada2m, anel, escudo, cabeca…): ícone compartilhado e visual no personagem. */
export function tipoDoItem(d: ItemDef): string | null {
  if (d.tipo !== 'equip') return null;
  if (d.arma) return d.arma;
  if (d.encaixe === 'acessorio') return d.id.startsWith('colar') || d.id.startsWith('amuleto') ? 'colar' : 'anel';
  if (d.encaixe === 'secundaria') return 'escudo';
  return d.encaixe ?? null;
}


/** Preenche campos novos em personagens de saves antigos. */
/** Teclas da barra de atalhos (padrão): 1 a 6 na primeira linha; 7, 8, 9, 0, - e = na segunda. */
export const TECLAS_ATALHO = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-', '='];
/** Espaços em cada linha da barra de atalhos. */
export const POR_LINHA = 6;

export function garantirCampos(p: Personagem): void {
  p.mochila ??= [];
  p.equipado ??= {};
  // Itens que saíram do jogo (ex.: peças de cabeça e acessório dos sets) somem do save
  p.mochila = p.mochila.filter((it) => ITENS[it.id]);
  for (const k of Object.keys(p.equipado) as Encaixe[]) if (p.equipado[k] && !ITENS[p.equipado[k]!.id]) delete p.equipado[k];
  p.estoque ??= { pocao_pequena: 10, vela_da_verdade: 1 }; // kit inicial para saves antigos
  p.pity ??= 0;
  p.proximoUid ??= 1;
  p.opcoes ??= { vendaAuto: null, pocaoAuto: 0.35, autoEquipar: false, mostrarBarras: true };
  p.opcoes.autoEquipar ??= false;
  p.opcoes.mostrarBarras ??= true;
  p.opcoes.autoAtaque ??= true;
  p.opcoes.naoAtacar ??= {};
  // Etapas 4, 6 e 7
  p.talentos ??= [];
  p.ascensao ??= [];
  p.roupas ??= [];
  p.roupa ??= null;
  p.aventuras ??= { vencidas: {}, miticaMax: 0, torreMax: 0 };
  p.pontosTalento ??= 0;
  // Precisão e esquiva saíram do jogo (2026-12-08): os sub-status viram Dano em alvo único e Defesa,
  // com a mesma qualidade do sorteio
  const S = B.subs.base as Record<string, number[]>;
  const VELHO: Record<string, [string, number[]]> = { precisao: ['danoUnico', [2, 0.2]], esquiva: ['defesa', [2, 0.2]] };
  for (const it of [...Object.values(p.equipado), ...p.mochila]) {
    if (!it?.subs) continue;
    for (const sb of it.subs as { k: string; v: number }[]) {
      const troca = VELHO[sb.k];
      if (!troca) continue;
      const nv = ITENS[it.id]?.nivelMin ?? 1;
      const [a0, b0] = troca[1];
      const [a1, b1] = S[troca[0]];
      const v = (sb.v * (a1 + b1 * nv)) / (a0 + b0 * nv);
      sb.k = troca[0];
      sb.v = a1 < 0.5 ? Math.round(v * 1000) / 1000 : Math.max(1, Math.round(v));
    }
  }
  // Barra de atalhos: começa com as poções e o Sentar, numa linha só
  p.linhasAtalho ??= 1;
  if (!p.atalhos) {
    p.atalhos = TECLAS_ATALHO.map(() => null);
    p.atalhos[0] = { tipo: 'item', id: 'pocao_pequena' };
    p.atalhos[1] = { tipo: 'item', id: 'pocao_media' };
    p.atalhos[2] = { tipo: 'item', id: 'pocao_grande' };
    p.atalhos[POR_LINHA - 1] = { tipo: 'acao', id: 'sentar' };
  }
  // Barra antiga (11 espaços, Sentar no "-"): o Sentar vem para a primeira linha
  if (p.teclasAtalho && p.teclasAtalho.length < TECLAS_ATALHO.length) {
    const a = p.atalhos;
    if (a[10]?.tipo === 'acao' && a[10].id === 'sentar' && !a[POR_LINHA - 1]) {
      a[POR_LINHA - 1] = a[10];
      a[10] = null;
    }
    for (const t of TECLAS_ATALHO) if (p.teclasAtalho.length < TECLAS_ATALHO.length && !p.teclasAtalho.includes(t)) p.teclasAtalho.push(t);
  }
  p.teclasAtalho ??= [...TECLAS_ATALHO];
  while (p.atalhos.length < TECLAS_ATALHO.length) p.atalhos.push(null);
  sincronizarAtalhos(p);
  // O preset de atributos saiu do jogo; o automático começa desligado.
  const velho = p as Personagem & { preset?: unknown };
  if (velho.preset !== undefined || p.autoAtributos === undefined) {
    delete velho.preset;
    p.autoAtributos = false;
  }
}

/** Nome e cor de cada qualidade de sub-status. */
export const QUALIDADE_SUB = ['Fraco', 'Bom', 'Ótimo', 'Excelente', 'Lendário'];

/** Sorteia os sub-status de um equipamento (balance.json → "subs"). */
export function sortearSubs(id: string, rnd: () => number): SubStatus[] {
  const d = ITENS[id];
  if (d?.tipo !== 'equip') return [];
  const S = B.subs;
  const [min, max] = S.quantidade[d.raridade as keyof typeof S.quantidade] ?? [0, 0];
  const qtd = min + Math.floor(rnd() * (max - min + 1));
  const nv = d.nivelMin ?? 1;
  const livres = Object.keys(S.base) as (keyof Bonus)[];
  const subs: SubStatus[] = [];
  for (let k = 0; k < qtd && livres.length; k++) {
    const chave = livres.splice(Math.floor(rnd() * livres.length), 1)[0];
    const u = rnd();
    const q = S.qualidade.filter((lim) => u >= lim).length;
    const [a, b] = (S.base as Record<string, number[]>)[chave];
    let v = (a + b * nv) * (S.minimo + (1 - S.minimo) * u) * (q === 4 ? S.bonusLendario : 1) * ((S.porRaridade as Record<string, number>)[d.raridade] ?? 1);
    v = a < 0.5 ? Math.round(v * 1000) / 1000 : Math.max(1, Math.round(v));
    subs.push({ k: chave, v, q });
  }
  return subs;
}

/** A melhor qualidade de sub-status do item (−1 se não tem). */
export function melhorSub(it: ItemInst): number {
  return Math.max(-1, ...(it.subs ?? []).map((s) => s.q));
}

/**
 * Cria um item de verdade a partir do modelo. Raro ou melhor vem sem identificar.
 * rnd: sorteio dos sub-status (sem rnd = item de loja, sem sub-status).
 */
export function criarItem(p: Personagem, id: string, identificado?: boolean, rnd?: () => number): ItemInst {
  const def = ITENS[id];
  return {
    uid: p.proximoUid++,
    id,
    identificado: identificado ?? rank(def.raridade) < rank('raro'),
    refino: 0,
    despertar: 0,
    quebrado: false,
    subs: rnd ? sortearSubs(id, rnd) : [],
  };
}

/** Nome visível (item não identificado esconde o nome). */
export function nomeItem(it: ItemInst): string {
  const d = ITENS[it.id];
  if (!it.identificado) return `${NOME_RARIDADE[d.raridade]} não identificado`;
  return `${it.refino > 0 ? `+${it.refino} ` : ''}${d.nome}${it.despertar > 0 ? ` ✦${it.despertar}` : ''}${it.quebrado ? ' (quebrado)' : ''}`;
}

/** Preço de venda ao NPC. Não identificado vale um pouco menos. */
export function precoVenda(it: ItemInst): number {
  const v = ITENS[it.id].venda;
  return it.identificado ? v : Math.round(v * 0.6);
}

export function mochilaCheia(p: Personagem): boolean {
  return p.mochila.length >= B.mochila.espacos;
}

export type ResultadoGanho = { item: ItemInst; guardado: boolean; vendidoPor: number };

/**
 * Coloca um equipamento recém-caído na mochila. Se a raridade estiver na venda
 * automática, ou se a mochila estiver cheia, vende na hora.
 */
export function receberEquipamento(p: Personagem, it: ItemInst): ResultadoGanho {
  const r = ITENS[it.id].raridade;
  const auto = p.opcoes.vendaAuto !== null && rank(r) <= rank(p.opcoes.vendaAuto);
  if (auto || mochilaCheia(p)) {
    const z = precoVenda(it);
    p.zeny += z;
    return { item: it, guardado: false, vendidoPor: z };
  }
  p.mochila.push(it);
  return { item: it, guardado: true, vendidoPor: 0 };
}

export function adicionarEstoque(p: Personagem, id: string, qtd = 1): void {
  p.estoque[id] = (p.estoque[id] ?? 0) + qtd;
}

export function tirarEstoque(p: Personagem, id: string, qtd = 1): boolean {
  if ((p.estoque[id] ?? 0) < qtd) return false;
  p.estoque[id] -= qtd;
  if (p.estoque[id] <= 0) delete p.estoque[id];
  return true;
}

// ------------------------------------------------------------------ equipar

/** Em qual encaixe o item entra (acessório: o primeiro livre). */
function encaixeDe(p: Personagem, def: ItemDef): Encaixe | null {
  if (!def.encaixe) return null;
  if (def.encaixe === 'acessorio') return !p.equipado.acessorio1 ? 'acessorio1' : !p.equipado.acessorio2 ? 'acessorio2' : 'acessorio1';
  return def.encaixe;
}

/** Diz por que não pode equipar (ou null se pode). */
export function motivoNaoEquipa(p: Personagem, it: ItemInst): string | null {
  const def = ITENS[it.id];
  if (def.tipo !== 'equip') return 'Não é um equipamento.';
  if (!it.identificado) return 'Identifique com uma Vela da Verdade antes.';
  if (it.quebrado) return 'Item quebrado: precisa de reparo.';
  if ((def.nivelMin ?? 1) > p.nivel) return `Precisa do nível ${def.nivelMin}.`;
  if (def.classe && !classeDe(p).linhas.includes(def.classe)) return `Só para ${LINHA[def.classe]?.nome ?? def.classe}.`;
  return null;
}

/** Equipa um item da mochila. O que estava no lugar volta para a mochila. */
/** slotDesejado: ao arrastar um acessório para o espaço 1 ou 2 (outros itens ignoram). */
export function equipar(p: Personagem, uid: number, slotDesejado?: Encaixe): string | null {
  const idx = p.mochila.findIndex((i) => i.uid === uid);
  if (idx < 0) return 'Item não encontrado.';
  const it = p.mochila[idx];
  const motivo = motivoNaoEquipa(p, it);
  if (motivo) return motivo;
  const def = ITENS[it.id];
  const slot = def.encaixe === 'acessorio' && (slotDesejado === 'acessorio1' || slotDesejado === 'acessorio2') ? slotDesejado : encaixeDe(p, def)!;
  const saem: ItemInst[] = [];
  if (p.equipado[slot]) saem.push(p.equipado[slot]!);
  // Arma de duas mãos tira o escudo; escudo tira a arma de duas mãos
  if (def.duasMaos && p.equipado.secundaria) saem.push(p.equipado.secundaria);
  if (slot === 'secundaria' && p.equipado.arma && ITENS[p.equipado.arma.id].duasMaos) saem.push(p.equipado.arma);
  // Precisa de espaço para o que sai (menos o espaço que o item novo libera)
  if (p.mochila.length - 1 + saem.length > B.mochila.espacos) return 'Mochila cheia.';
  p.mochila.splice(idx, 1);
  for (const s of saem) {
    for (const k of ENCAIXES) if (p.equipado[k]?.uid === s.uid) delete p.equipado[k];
    p.mochila.push(s);
  }
  p.equipado[slot] = it;
  return null;
}

/**
 * Auto-equipar: troca o que estiver vestido pelos itens da mochila que deixam o
 * personagem com MAIS Poder. Testa cada item numa cópia e fica com a melhor troca,
 * repetindo até não melhorar mais. Devolve os itens que foram vestidos.
 */
export function autoEquipar(p: Personagem): ItemInst[] {
  const vestidos: ItemInst[] = [];
  for (let volta = 0; volta < 12; volta++) {
    const base = pontosDePoder(p);
    let melhor: { uid: number; ganho: number } | null = null;
    for (const it of p.mochila) {
      if (motivoNaoEquipa(p, it)) continue;
      const teste = structuredClone(p);
      if (equipar(teste, it.uid)) continue;
      const ganho = pontosDePoder(teste) - base;
      if (ganho > 0 && (!melhor || ganho > melhor.ganho)) melhor = { uid: it.uid, ganho };
    }
    if (!melhor) break;
    const it = p.mochila.find((i) => i.uid === melhor!.uid)!;
    if (equipar(p, melhor.uid)) break;
    vestidos.push(it);
  }
  return vestidos;
}

export function desequipar(p: Personagem, slot: Encaixe): string | null {
  const it = p.equipado[slot];
  if (!it) return null;
  if (mochilaCheia(p)) return 'Mochila cheia.';
  delete p.equipado[slot];
  p.mochila.push(it);
  return null;
}

// ------------------------------------------------------------------ vela, venda, loja

/** Identifica TODOS os não identificados da mochila (uma vela para cada, até acabarem). */
export function identificarTodos(p: Personagem): ItemInst[] {
  const feitos: ItemInst[] = [];
  for (const it of p.mochila) {
    if (it.identificado) continue;
    if (!tirarEstoque(p, ID_VELA)) break;
    it.identificado = true;
    feitos.push(it);
  }
  return feitos;
}

/** Acende uma Vela da Verdade num item não identificado. */
export function identificar(p: Personagem, uid: number): string | null {
  const it = p.mochila.find((i) => i.uid === uid);
  if (!it) return 'Item não encontrado.';
  if (it.identificado) return 'Já está identificado.';
  if (!tirarEstoque(p, ID_VELA)) return 'Você não tem Vela da Verdade (compre na loja).';
  it.identificado = true;
  return null;
}

/** Item que sai do jogo (venda): as runas dele voltam para o estoque. */
function devolverRunas(p: Personagem, it: ItemInst): void {
  for (const r of it.runas ?? []) adicionarEstoque(p, r);
}

export function vender(p: Personagem, uid: number): number {
  const idx = p.mochila.findIndex((i) => i.uid === uid);
  if (idx < 0 || p.mochila[idx].travado) return 0;
  const z = precoVenda(p.mochila[idx]);
  devolverRunas(p, p.mochila[idx]);
  p.mochila.splice(idx, 1);
  p.zeny += z;
  return z;
}

/** Vende de uma vez todos os itens da mochila até a raridade escolhida. */
export function venderAte(p: Personagem, ate: Raridade): { qtd: number; zeny: number } {
  let qtd = 0;
  let zeny = 0;
  p.mochila = p.mochila.filter((it) => {
    if (it.travado || rank(ITENS[it.id].raridade) > rank(ate)) return true;
    zeny += precoVenda(it);
    devolverRunas(p, it);
    qtd++;
    return false;
  });
  p.zeny += zeny;
  return { qtd, zeny };
}

export function venderEstoque(p: Personagem, id: string, qtd: number): number {
  const v = ITENS[id].venda;
  if (v <= 0 || !tirarEstoque(p, id, qtd)) return 0;
  p.zeny += v * qtd;
  return v * qtd;
}

/** Compra na loja do NPC. */
export function comprar(p: Personagem, id: string, qtd = 1): string | null {
  const def = ITENS[id];
  if (!def.compra) return 'A loja não vende isso.';
  if (def.tipo !== 'equip' && (def.nivelMin ?? 1) > p.nivel) return `Disponível a partir do nível ${def.nivelMin}.`;
  const total = def.compra * qtd;
  if (p.zeny < total) return 'Zeny insuficiente.';
  if (def.tipo === 'equip') {
    if (p.mochila.length + qtd > B.mochila.espacos) return 'Mochila cheia.';
    for (let k = 0; k < qtd; k++) p.mochila.push(criarItem(p, id, true));
  } else adicionarEstoque(p, id, qtd);
  p.zeny -= total;
  return null;
}

/** Itens que a loja vende, em ordem de nível. */
export function itensDaLoja(): ItemDef[] {
  return Object.values(ITENS)
    .filter((d) => d.compra)
    .sort((a, b) => (a.tipo === b.tipo ? (a.nivelMin ?? 1) - (b.nivelMin ?? 1) : a.tipo === 'consumivel' ? -1 : 1));
}

// ------------------------------------------------------------------ poções e fragmentos

/** A melhor poção que o personagem tem (a que cura mais). */
export function melhorPocao(p: Personagem): ItemDef | null {
  let best: ItemDef | null = null;
  for (const id of Object.keys(p.estoque)) {
    const d = ITENS[id];
    if (d?.efeito?.curaPct && (!best || d.efeito.curaPct > best.efeito!.curaPct!)) best = d;
  }
  return best;
}

/**
 * Junta fragmentos e cria um item mítico aleatório (já identificado), da
 * geração mais alta que o personagem já pode usar (níveis 1/10, 40, 70 e 95).
 */
export function juntarFragmentos(p: Personagem, rng: Rng): ItemInst | string {
  const n = B.loot.fragmentosParaMitico;
  if ((p.estoque[ID_FRAGMENTO] ?? 0) < n) return `Precisa de ${n} fragmentos.`;
  if (mochilaCheia(p)) return 'Mochila cheia.';
  const todos = Object.values(ITENS).filter((d) => d.tipo === 'equip' && d.raridade === 'mitico');
  const geracao = (d: ItemDef) => ((d.nivelMin ?? 1) <= 10 ? 10 : d.nivelMin ?? 1);
  const teto = Math.max(10, ...todos.map(geracao).filter((g) => g <= p.nivel));
  const miticos = todos.filter((d) => geracao(d) === teto);
  tirarEstoque(p, ID_FRAGMENTO, n);
  const it = criarItem(p, rng.pick(miticos).id, true, () => rng.next());
  p.mochila.push(it);
  return it;
}
