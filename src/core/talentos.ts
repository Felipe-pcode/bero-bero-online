/**
 * RODA DE TALENTOS E CLASSES. Só regras (os dados estão em src/data/talentos.json).
 *
 *  - Todos começam no centro. Cada nó custa 1 ponto e precisa estar ligado a
 *    um nó já aprendido.
 *  - A roda tem 6 linhas (Guerreiro → Mago → Clérigo → Guardião → Caçador →
 *    Ladino → volta) e pontes entre linhas vizinhas.
 *  - Onde você concentra pontos define a classe:
 *      principal: a linha mais forte tem pelo menos "principalMinimo" pontos;
 *      dual: as duas linhas mais fortes são vizinhas e a segunda tem pelo menos "dualMinimo".
 *    Nós de ponte contam para o lado em que estão (o do meio conta meio para cada).
 *  - Classe reconhecida: libera a roupa dela e a árvore de ascensão (pontos extras).
 *  - Pena do Recomeço devolve 1 ponto (só nós da ponta, para não cortar o caminho).
 *    Reset completo custa zeny.
 *
 * Este arquivo NÃO importa formulas.ts nem items.ts (evita importação em círculo):
 * quem chama passa o tipo de arma quando precisa.
 */
import dados from '../data/talentos.json' with { type: 'json' };
import { ajusteDaHabilidade, armaDivina, bonusDeSets, DIVINO } from './sets.ts';
import type { Personagem, TipoArma } from './types.ts';

export interface BonusTalento {
  FOR?: number;
  VIT?: number;
  AGI?: number;
  DES?: number;
  INT?: number;
  SOR?: number;
  ataquePct?: number;
  magicoPct?: number;
  hpPct?: number;
  defesaPct?: number;
  defesaMagicaPct?: number;
  velAtaquePct?: number;
  chanceCritico?: number;
  danoCritico?: number;
  reducaoRecarga?: number;
  danoPorVida?: number;
  velMov?: number;
  penetracao?: number;
  danoArea?: number;
  respingo?: number;
  tamanhoArea?: number;
  /** Dano a mais das habilidades de alvo único (0.1 = +10%). */
  danoUnico?: number;
}

export interface NoTalento {
  id: string;
  nome: string;
  x: number;
  y: number;
  liga: string[];
  bonus: BonusTalento;
  linha?: string;
  anel?: number;
  ponte?: string;
  lado?: string;
  habilidade?: string;
  notavel?: boolean;
  desc?: string;
  /** Galho que sai do 6º ponto: "area" (bando) ou "unico" (alvo único, chefes). */
  ramo?: 'area' | 'unico';
}

export interface Linha {
  id: string;
  nome: string;
  atributo: string;
  armas: TipoArma[];
  dano: 'fisico' | 'magico';
  cor: string;
  icone: string;
  multDano: number;
  /** Ajuste do dano no começo do jogo (nível 20 inteiro, some até o 50). */
  ajusteInicio?: number;
  roupa: string;
}

export interface Dual {
  id: string;
  nome: string;
  de: [string, string];
  multDano: number;
  ajusteInicio?: number;
  icone: string;
  roupa: string;
}

export interface Habilidade {
  id: string;
  nome: string;
  linha: string;
  tipo: 'fisico' | 'magico';
  /** Multiplicador do ataque (0 = não dá dano). */
  mult: number;
  recarga: number;
  elemento: string;
  desc: string;
  area?: boolean;
  /** Lado da área em quadros (2 = 2x2: acerta até 4 monstros). Cresce com o Tamanho da área. */
  lado?: number;
  /** Animação emprestada de outra habilidade (enquanto esta não tem a sua). */
  fx?: string;
  golpes?: number;
  critico?: boolean;
  /** Cura esta fração da vida máxima (de todo o grupo). */
  cura?: number;
  buff?: { defesaPct?: number; dur: number };
  atordoa?: number;
  /** Habilidade de movimento: usada sozinha ao correr até o próximo bando (não conta no limite de ativas). */
  mobilidade?: { tipo: 'dash' | 'salto' | 'blink' | 'veloz'; velMov?: number; dur?: number };
}

export interface NoAscensao {
  id: string;
  nome: string;
  bonus: BonusTalento;
}

export const TALENTOS = {
  regras: dados.regras,
  linhas: dados.linhas as Linha[],
  duais: dados.duais as Dual[],
  nos: dados.nos as NoTalento[],
  habilidades: dados.habilidades as Habilidade[],
  ascensao: dados.ascensao as Record<string, NoAscensao[]>,
};
const RG = TALENTOS.regras;

export const NO: Record<string, NoTalento> = Object.fromEntries(TALENTOS.nos.map((n) => [n.id, n]));
export const HABILIDADE: Record<string, Habilidade> = Object.fromEntries(TALENTOS.habilidades.map((h) => [h.id, h]));
export const LINHA: Record<string, Linha> = Object.fromEntries(TALENTOS.linhas.map((l) => [l.id, l]));
const ORDEM = TALENTOS.linhas.map((l) => l.id);

export interface Classe {
  id: string;
  nome: string;
  icone: string;
  tipo: 'principal' | 'dual' | 'nenhuma';
  /** Linhas da classe (1 para principal, 2 para dual). */
  linhas: string[];
  multDano: number;
  ajusteInicio: number;
  roupa: string | null;
}

export const APRENDIZ: Classe = { id: 'aprendiz', nome: 'Aprendiz', icone: '🌱', tipo: 'nenhuma', linhas: [], multDano: 1, ajusteInicio: 0, roupa: null };

export function aprendidos(p: Personagem): Set<string> {
  return new Set(['centro', ...(p.talentos ?? [])]);
}

/** Pontos em cada linha (nós da linha + pontes do lado dela; o meio da ponte vale meio para cada). */
export function pontosPorLinha(p: Personagem): Record<string, number> {
  const t: Record<string, number> = Object.fromEntries(ORDEM.map((l) => [l, 0]));
  for (const id of p.talentos ?? []) {
    const n = NO[id];
    if (!n) continue;
    if (n.linha) t[n.linha] += 1;
    else if (n.lado) t[n.lado] += 1;
    else if (n.ponte) {
      const d = TALENTOS.duais.find((x) => x.id === n.ponte)!;
      t[d.de[0]] += 0.5;
      t[d.de[1]] += 0.5;
    }
  }
  return t;
}

const vizinhas = (a: string, b: string) => {
  const i = ORDEM.indexOf(a);
  const j = ORDEM.indexOf(b);
  return Math.abs(i - j) === 1 || Math.abs(i - j) === ORDEM.length - 1;
};

/** A classe que os pontos formam agora. */
export function classeDe(p: Personagem): Classe {
  const pts = pontosPorLinha(p);
  const ord = ORDEM.slice().sort((a, b) => pts[b] - pts[a]);
  const [a, b] = ord;
  if (pts[a] < RG.principalMinimo) return APRENDIZ;
  if (pts[b] >= RG.dualMinimo && vizinhas(a, b)) {
    const d = TALENTOS.duais.find((x) => x.de.includes(a) && x.de.includes(b))!;
    return { id: d.id, nome: d.nome, icone: d.icone, tipo: 'dual', linhas: [...d.de], multDano: d.multDano, ajusteInicio: d.ajusteInicio ?? 0, roupa: d.roupa };
  }
  const l = LINHA[a];
  return { id: l.id, nome: l.nome, icone: l.icone, tipo: 'principal', linhas: [l.id], multDano: l.multDano, ajusteInicio: l.ajusteInicio ?? 0, roupa: l.roupa };
}

/** Pontos livres (não gastos). */
export function pontosLivresTalento(p: Personagem): number {
  return p.pontosTalento ?? 0;
}

export function podeAprender(p: Personagem, id: string): string | null {
  const n = NO[id];
  if (!n || id === 'centro') return 'Nó inválido.';
  const tem = aprendidos(p);
  if (tem.has(id)) return 'Você já tem este talento.';
  if (pontosLivresTalento(p) <= 0) return 'Sem pontos de talento (ganhe com o Nível de Talento).';
  if (!n.liga.some((l) => tem.has(l))) return 'Precisa estar ligado a um talento que você já tem.';
  return null;
}

export function aprender(p: Personagem, id: string): string | null {
  const err = podeAprender(p, id);
  if (err) return err;
  (p.talentos ??= []).push(id);
  p.pontosTalento--;
  atualizarRoupas(p);
  sincronizarAtalhos(p);
  return null;
}

/** Tirar este nó deixa todos os outros ligados ao centro? */
export function podeRemover(p: Personagem, id: string): boolean {
  const resto = new Set(aprendidos(p));
  if (!resto.has(id) || id === 'centro') return false;
  resto.delete(id);
  const visto = new Set(['centro']);
  const fila = ['centro'];
  while (fila.length) {
    const x = fila.pop()!;
    for (const l of NO[x].liga) if (resto.has(l) && !visto.has(l)) {
      visto.add(l);
      fila.push(l);
    }
  }
  return visto.size === resto.size;
}

/** Pena do Recomeço: devolve o ponto de um nó da ponta. */
export function removerComPena(p: Personagem, id: string): string | null {
  if (!(p.estoque['pena_do_recomeco'] > 0)) return 'Você precisa de uma Pena do Recomeço (loja).';
  if (!podeRemover(p, id)) return 'Só dá para tirar um talento da ponta (sem cortar o caminho dos outros).';
  p.estoque['pena_do_recomeco']--;
  if (!p.estoque['pena_do_recomeco']) delete p.estoque['pena_do_recomeco'];
  p.talentos = (p.talentos ?? []).filter((x) => x !== id);
  p.pontosTalento++;
  limparAscensao(p);
  sincronizarAtalhos(p);
  return null;
}

export function custoReset(p: Personagem): number {
  return Math.round(RG.resetZenyPorNivelTalento * p.nivelTalento);
}

/** Reset completo: devolve todos os pontos (custa zeny). */
export function resetarTalentos(p: Personagem): string | null {
  const n = (p.talentos ?? []).length + (p.ascensao ?? []).length;
  if (!n) return 'Não há talentos para devolver.';
  const c = custoReset(p);
  if (p.zeny < c) return `Faltam zeny (${c} z).`;
  p.zeny -= c;
  p.pontosTalento += (p.talentos ?? []).length;
  p.talentos = [];
  p.ascensao = [];
  sincronizarAtalhos(p);
  return null;
}

// ------------------------------------------------------------------ Ascensão

export function pontosAscensaoTotal(p: Personagem): number {
  if (classeDe(p).tipo === 'nenhuma') return 0;
  return Math.min(RG.ascensaoMaximo, Math.floor(p.nivelTalento / RG.ascensaoACadaNiveis));
}

/** Nós de ascensão da classe atual (os de outra classe ficam guardados, mas não contam). */
export function ascensaoAtiva(p: Personagem): NoAscensao[] {
  const c = classeDe(p);
  const lista = TALENTOS.ascensao[c.id] ?? [];
  return lista.filter((n) => (p.ascensao ?? []).includes(n.id));
}

/** Aprende o próximo nó da ascensão (em ordem). */
export function aprenderAscensao(p: Personagem, id: string): string | null {
  const c = classeDe(p);
  const lista = TALENTOS.ascensao[c.id] ?? [];
  const k = lista.findIndex((n) => n.id === id);
  if (k < 0) return 'Esse nó não é da sua classe.';
  const tem = ascensaoAtiva(p);
  if (tem.some((n) => n.id === id)) return 'Você já tem este nó.';
  if (k > 0 && !tem.some((n) => n.id === lista[k - 1].id)) return 'Aprenda o nó anterior primeiro.';
  if (tem.length >= pontosAscensaoTotal(p)) return `Sem pontos de ascensão (1 a cada ${RG.ascensaoACadaNiveis} Níveis de Talento).`;
  (p.ascensao ??= []).push(id);
  return null;
}

/** Se a classe mudou, os nós de ascensão de outras classes deixam de contar (mas ficam guardados). */
function limparAscensao(p: Personagem): void {
  const c = classeDe(p);
  const lista = TALENTOS.ascensao[c.id] ?? [];
  const ativos = (p.ascensao ?? []).filter((id) => lista.some((n) => n.id === id));
  if (ativos.length > pontosAscensaoTotal(p)) p.ascensao = (p.ascensao ?? []).filter((id) => !ativos.slice(pontosAscensaoTotal(p)).includes(id));
}

// ------------------------------------------------------------------ Efeitos

/** Soma de todos os bônus dos talentos aprendidos e da ascensão da classe atual. */
export function bonusTalentos(p: Personagem): Required<BonusTalento> {
  const t: Required<BonusTalento> = {
    FOR: 0, VIT: 0, AGI: 0, DES: 0, INT: 0, SOR: 0, ataquePct: 0, magicoPct: 0, hpPct: 0, defesaPct: 0, defesaMagicaPct: 0,
    velAtaquePct: 0, chanceCritico: 0, danoCritico: 0, reducaoRecarga: 0, danoPorVida: 0,
    velMov: 0, penetracao: 0, danoArea: 0, respingo: 0, tamanhoArea: 0, danoUnico: 0,
  };
  const somar = (b: BonusTalento) => {
    for (const k of Object.keys(b) as (keyof BonusTalento)[]) t[k] += b[k] ?? 0;
  };
  for (const id of p.talentos ?? []) if (NO[id]) somar(NO[id].bonus);
  for (const n of ascensaoAtiva(p)) somar(n.bonus);
  somar(bonusDeSets(p));
  return t;
}

/** Multiplicador de dano da classe (com o bônus da arma da linha). */
export function multDanoClasse(p: Personagem, arma: TipoArma | undefined): number {
  const c = classeDe(p);
  const daLinha = !!arma && c.linhas.some((l) => LINHA[l].armas.includes(arma));
  // No começo do jogo as classes ganham habilidades em momentos diferentes: um ajuste que some até o nível 50
  const inicio = 1 + c.ajusteInicio * Math.min(1, Math.max(0, (50 - p.nivel) / 30));
  return c.multDano * inicio * (daLinha ? 1 + RG.bonusArmaDaLinha : 1);
}

/** Que ataque a classe usa: físico, mágico ou o maior dos dois (sem classe ou dual misto). */
export function tipoDeDano(p: Personagem): 'fisico' | 'magico' | 'maior' {
  const c = classeDe(p);
  const tipos = new Set(c.linhas.map((l) => LINHA[l].dano));
  if (tipos.size === 1) return [...tipos][0];
  return 'maior';
}

/**
 * Habilidades ativas aprendidas: as primeiras "maxHabilidadesAtivas" de
 * combate e, por fora do limite, a primeira de movimento.
 */
export function habilidadesDe(p: Personagem): Habilidade[] {
  const mob = mobilidadeDe(p);
  return [...ativasEscolhidas(p).map((id) => comAjuste(p, HABILIDADE[id])), ...(mob ? [mob] : [])];
}

/** A habilidade com o que os sets lendários e a arma divina mudam nela. */
export function comAjuste(p: Personagem, h: Habilidade): Habilidade {
  const a = ajusteDaHabilidade(p, h.id);
  if (!a.dano && !a.recarga && !a.lado) return h;
  return { ...h, mult: h.mult * (1 + (a.dano ?? 0)), recarga: Math.round(h.recarga * (1 - (a.recarga ?? 0)) * 10) / 10, lado: h.area ? (h.lado ?? 2) + (a.lado ?? 0) : h.lado };
}

/** Quantas habilidades podem ficar ativas (a arma divina libera uma a mais). */
export function maxAtivas(p: Personagem): number {
  return RG.maxHabilidadesAtivas + (armaDivina(p) ? DIVINO.ativasExtra : 0);
}

/** Todas as habilidades de combate aprendidas (sem as de movimento), na ordem em que foram aprendidas. */
export function habilidadesAprendidas(p: Personagem): Habilidade[] {
  return (p.talentos ?? [])
    .map((id) => NO[id]?.habilidade)
    .filter((h): h is string => !!h)
    .map((h) => HABILIDADE[h])
    .filter((h) => h && !h.mobilidade);
}

/**
 * As ativas (no máximo "maxHabilidadesAtivas"). Enquanto o jogador não escolheu
 * nenhuma, são as primeiras aprendidas; depois que escolheu, são só as dele
 * (espaço vago fica vago até ele ligar outra).
 */
export function ativasEscolhidas(p: Personagem): string[] {
  const todas = habilidadesAprendidas(p).map((h) => h.id);
  const max = maxAtivas(p);
  const escolhidas = (p.habAtivas ?? []).filter((id) => todas.includes(id)).slice(0, max);
  if (p.habAtivas && escolhidas.length) return escolhidas;
  return todas.slice(0, max);
}

/** Liga ou desliga uma habilidade aprendida como ativa. Devolve o erro, ou null. */
export function trocarAtiva(p: Personagem, id: string): string | null {
  const atuais = ativasEscolhidas(p);
  if (atuais.includes(id)) {
    if (atuais.length === 1) return 'Deixe pelo menos uma habilidade ativa.';
    p.habAtivas = atuais.filter((x) => x !== id);
    return null;
  }
  if (!habilidadesAprendidas(p).some((h) => h.id === id)) return 'Aprenda esta habilidade primeiro.';
  if (atuais.length >= maxAtivas(p)) return `Já tem ${maxAtivas(p)} ativas. Desligue uma antes.`;
  p.habAtivas = [...atuais, id];
  return null;
}

/** A habilidade de movimento aprendida (a primeira), se houver. */
export function mobilidadeDe(p: Personagem): Habilidade | undefined {
  for (const id of p.talentos ?? []) {
    const h = NO[id]?.habilidade ? HABILIDADE[NO[id].habilidade!] : undefined;
    if (h?.mobilidade) return h;
  }
  return undefined;
}

/**
 * Habilidades na barra de atalhos: cada habilidade ativa NOVA entra sozinha no
 * primeiro espaço vazio (uma vez só: se o jogador tirar, ela não volta); a que
 * o jogador perdeu (reset, pena) sai da barra.
 */
export function sincronizarAtalhos(p: Personagem): void {
  if (!p.atalhos) return;
  const tem = habilidadesDe(p).map((h) => h.id);
  p.atalhos = p.atalhos.map((a) => (a?.tipo === 'habilidade' && !tem.includes(a.id) ? null : a));
  p.habNaBarra = (p.habNaBarra ?? []).filter((id) => tem.includes(id));
  for (const id of tem) {
    if (p.habNaBarra.includes(id)) continue;
    p.habNaBarra.push(id);
    if (p.atalhos.some((a) => a?.tipo === 'habilidade' && a.id === id)) continue;
    const k = p.atalhos.findIndex((a) => !a);
    if (k < 0) continue;
    p.atalhos[k] = { tipo: 'habilidade', id };
    if (k >= 6) p.linhasAtalho = 2;
  }
}

/** Classe reconhecida libera a roupa dela (fica para sempre). */
export function atualizarRoupas(p: Personagem): void {
  const c = classeDe(p);
  if (!c.roupa) return;
  p.roupas ??= [];
  if (!p.roupas.includes(c.id)) p.roupas.push(c.id);
}

export function nomeRoupa(id: string): string {
  return LINHA[id]?.roupa ?? TALENTOS.duais.find((d) => d.id === id)?.roupa ?? id;
}

// ------------------------------------------------------------------ Para bots e simulações

/**
 * Caminho automático para uma classe: sobe a linha (ou as duas linhas de um
 * dual, intercalando e passando pela ponte). Devolve os ids na ordem.
 */
export function caminhoDaClasse(classeId: string, pontos: number): string[] {
  const linha = (l: string) => Array.from({ length: 10 }, (_, k) => `${l}_${k + 1}`);
  let ordem: string[];
  const d = TALENTOS.duais.find((x) => x.id === classeId);
  if (d) {
    const [a, b] = d.de.map(linha);
    const ponte = [1, 2, 3].map((k) => `ponte_${d.id}_${k}`);
    ordem = [...a.slice(0, 4), ...ponte, ...b.slice(0, 4)];
    for (let k = 4; k < 10; k++) ordem.push(a[k], b[k]);
  } else ordem = linha(classeId);
  // Depois da linha: o galho do bando (farm) e o do alvo único
  const ramos = (l: string) => [1, 2, 3, 4, 5].map((k) => `${l}_a${k}`).concat([1, 2, 3, 4, 5].map((k) => `${l}_u${k}`));
  ordem.push(...ramos(d ? d.de[0] : classeId));
  if (d) ordem.push(...ramos(d.de[1]));
  return ordem.filter((id) => NO[id]).slice(0, pontos);
}
