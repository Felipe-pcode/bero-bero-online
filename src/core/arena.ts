/**
 * ARENA: luta em grupo das MASMORRAS (Etapa 6), da TORRE SEM FIM e da MÍTICA+
 * (Etapa 7). Só regras, nada de desenho. Passos fixos de 0,1 s, como o farm.
 *
 *  - Grupo: você (+ 2 bots na masmorra e na Mítica+). Os bots são personagens
 *    de verdade (mesmas fórmulas), com classe, talentos e equipamento comum
 *    refinado, e nunca passam do nível "botNivelMax" (poder de meio de jogo).
 *  - Ondas de monstros e um CHEFE no fim.
 *  - Chefe:
 *      BARRA DE QUEBRA: acertar a fraqueza física (corte, perfuração, impacto:
 *      vem da arma) ou a elemental (das habilidades) esvazia a barra. Vazia: o
 *      chefe fica QUEBRADO (não ataca e leva +50% de dano). Matar o chefe
 *      quebrado aumenta o drop (na Mítica+ esse bônus diminui a cada nível).
 *      GOLPE FORTE: de tempos em tempos ele carrega; tocar em "Defender" a
 *      tempo cancela e atordoa. Se não, acerta o grupo todo.
 *      ORBE DE INSPIRAÇÃO: aparece por pouco tempo; tocar dá +25% de dano ao grupo.
 */
import dados from '../data/aventuras.json' with { type: 'json' };
import { B, ataqueBasico, golpe, statusDoJogador, statusDoMonstro } from './formulas.ts';
import { MONSTROS } from './farm.ts';
import { ITENS, criarItem, receberEquipamento, adicionarEstoque, melhorPocao, tirarEstoque } from './items.ts';
import { ganharXp, novoPersonagem, type EventoNivel } from './character.ts';
import { caminhoDaClasse, classeDe, habilidadesDe, LINHA, TALENTOS, type Habilidade } from './talentos.ts';
import { materiaisValidos } from './refino.ts';
import { SETS } from './sets.ts';
import { ATRIBUTOS, type Atributo, type DanoFisico, type ItemInst, type Look, type MonstroDef, type Personagem, type TipoArma } from './types.ts';
import type { Rng } from './rng.ts';

export const AVENTURAS = dados;
const G = dados.grupo;
const C = dados.chefe;
export const TICK_ARENA = 0.1;

export type Dificuldade = 'facil' | 'normal' | 'dificil' | 'insana' | 'abissal';
export const DIFICULDADES: Dificuldade[] = ['facil', 'normal', 'dificil', 'insana', 'abissal'];

export const FISICO_DA_ARMA: Record<TipoArma, DanoFisico> = {
  espada2m: 'corte', machado: 'corte', espada1m: 'corte', adaga: 'perfuracao', arco: 'perfuracao', maca: 'impacto', cajado: 'impacto',
};
export const NOME_FISICO: Record<DanoFisico, string> = { corte: 'Corte', perfuracao: 'Perfuração', impacto: 'Impacto' };
export const NOME_ELEMENTO: Record<string, string> = { fogo: 'Fogo', agua: 'Água', terra: 'Terra', vento: 'Vento', sagrado: 'Sagrado', sombrio: 'Sombrio', neutro: 'Neutro' };

export interface Lutador {
  id: string;
  nome: string;
  lado: 'grupo' | 'inimigo';
  /** Para a tela: o jogador, um bot (com aparência) ou um monstro. */
  look?: Look;
  monstroId?: string;
  classe?: string;
  jogador?: boolean;
  hpMax: number;
  hp: number;
  ataque: number;
  ataqueFisico: number;
  ataqueMagico: number;
  multDano: number;
  defesa: number;
  vel: number;
  critico: number;
  danoCritico: number;
  roubo: number;
  recarga: number;
  fisico: DanoFisico | null;
  habilidades: Habilidade[];
  recargas: Record<string, number>;
  timer: number;
  buffDef: number;
  buffT: number;
  atordoado: number;
  chefe?: boolean;
  /** Equipamento que aparece no personagem do mapa (arma, mão secundária, cabeça). */
  equip?: { arma?: string; secundaria?: string; cabeca?: string };
}

export interface QuebraChefe {
  atual: number;
  max: number;
  fisico: DanoFisico;
  elemento: string;
  /** Segundos que ainda fica quebrado (0 = inteiro). */
  quebrado: number;
}

export interface ConfigArena {
  tipo: 'masmorra' | 'torre' | 'mitica';
  titulo: string;
  nivel: number;
  /** Ondas (ids dos monstros) e o chefe no fim (pode não ter). */
  ondas: string[][];
  chefe?: { id: string; nome: string; fraquezas: { fisico: DanoFisico; elemento: string } };
  /** Multiplicadores extras dos inimigos (Mítica+, Torre). */
  mult: number;
  hpMult: number;
  chefeHp: number;
  bots: number;
  /** Segundos (Mítica+). */
  limite?: number;
  /** Multiplicador do bônus de drop do chefe quebrado (Mítica+ diminui). */
  bonusQuebra: number;
  recompensa: number;
  /** Identificação: masmorra + dificuldade, andar da torre, nível da Mítica+. */
  chave: { masmorra?: string; dificuldade?: Dificuldade; andar?: number; mitica?: number };
}

export interface EstadoArena {
  cfg: ConfigArena;
  grupo: Lutador[];
  inimigos: Lutador[];
  onda: number;
  esperaOnda: number;
  t: number;
  quebra: QuebraChefe | null;
  carga: number;
  proximaCarga: number;
  orbe: number;
  proximoOrbe: number;
  inspiracao: number;
  /** O chefe caiu enquanto estava quebrado. */
  morreuQuebrado: boolean;
  fim: null | 'vitoria' | 'derrota' | 'tempo';
  /** O grupo está andando até o próximo grupo de monstros (a próxima onda espera). */
  andando?: boolean;
  /** Habilidades do jogador que só saem quando ele aperta. */
  manual?: string[];
  /** Habilidade pedida pelo jogador na barra de atalhos (sai assim que estiver pronta). */
  fila?: string;
  acumulado: number;
  /** Vida do jogador no fim (para o mundo). */
}

export type EventoArena =
  | { tipo: 'golpe'; de: string; alvo: string; acertou: boolean; critico: boolean; dano: number; habilidade?: string; habId?: string; golpeN?: number; fraqueza?: boolean }
  | { tipo: 'cura'; alvo: string; valor: number; habilidade?: string }
  | { tipo: 'habilidade'; de: string; nome: string; id?: string; alvo?: string }
  | { tipo: 'onda'; n: number; total: number }
  | { tipo: 'chefe'; nome: string }
  | { tipo: 'carga' }
  | { tipo: 'defendeu' }
  | { tipo: 'golpeForte'; dano: number }
  | { tipo: 'quebrou' }
  | { tipo: 'orbe' }
  | { tipo: 'inspirou' }
  | { tipo: 'caiu'; id: string }
  | { tipo: 'pocao'; cura: number }
  | { tipo: 'fim'; resultado: 'vitoria' | 'derrota' | 'tempo' };

// ------------------------------------------------------------------ Montar lutadores

function lutadorDe(p: Personagem, id: string, nome: string, extra: Partial<Lutador> = {}): Lutador {
  const s = statusDoJogador(p);
  const arma = p.equipado.arma && !p.equipado.arma.quebrado ? ITENS[p.equipado.arma.id]?.arma : undefined;
  return {
    id, nome, lado: 'grupo', look: { ...p.look, roupa: p.roupa ?? p.look.roupa ?? null }, classe: classeDe(p).nome,
    hpMax: s.hpMax, hp: s.hpMax, ataque: ataqueBasico(s), ataqueFisico: s.ataqueFisico, ataqueMagico: s.ataqueMagico, multDano: s.multDano,
    defesa: s.defesa, vel: s.velAtaque, critico: s.chanceCritico, danoCritico: s.danoCritico,
    roubo: 0, recarga: s.reducaoRecarga, fisico: arma ? FISICO_DA_ARMA[arma] : 'impacto',
    equip: { arma: p.equipado.arma?.id, secundaria: p.equipado.secundaria?.id, cabeca: p.equipado.cabeca?.id },
    habilidades: habilidadesDe(p).filter((h) => !h.mobilidade), recargas: {}, timer: 0.3 + Math.random() * 0.4, buffDef: 0, buffT: 0, atordoado: 0,
    ...extra,
  };
}

/** Aparências variadas para os bots (cabelo e estilo). */
const CABELOS = ['#e86a5c', '#6fa8ff', '#f2c94c', '#8fd16a', '#c08bff', '#5c4033', '#f0f0f0', '#ff9ec7'];
const NOMES_BOT = ['Lumi', 'Tobias', 'Nina', 'Caco', 'Bel', 'Rafa', 'Duda', 'Iago', 'Mel', 'Teo', 'Zara', 'Pudim'];

/**
 * Bot de verdade: um personagem montado pelas mesmas regras do jogador, com
 * a classe escolhida, atributos na proporção da classe, talentos no caminho
 * dela e equipamento comum da faixa, refinado.
 */
export function criarBot(nivel: number, classeId: string, rng: Rng, base: Look, limite = G.botNivelMax): Personagem {
  const n = Math.max(1, Math.min(limite, nivel));
  const look: Look = { ...base, sex: rng.chance(0.5) ? 'F' : 'M', hairStyle: Math.floor(rng.next() * 6), hairColor: rng.pick(CABELOS), roupa: classeId };
  const p = novoPersonagem(rng.pick(NOMES_BOT), look);
  p.nivel = n;
  // Bots sempre têm pontos para a classe (principal: 8 pontos; dual: as duas linhas + a ponte)
  const ehDual = TALENTOS.duais.some((d) => d.id === classeId);
  p.nivelTalento = Math.min(B.nivelTalentoMaximo, Math.max(ehDual ? 16 : 9, Math.round(n * 0.55)));
  // Atributos: o do dano (FOR ou INT) 35%, o da classe 25%, VIT 20%, DES e AGI 10% cada
  const linhas = TALENTOS.duais.find((d) => d.id === classeId)?.de ?? [classeId];
  let pontos = B.pontosAtributoPorNivel * n;
  const pesos: Partial<Record<Atributo, number>> = { VIT: 0.2, DES: 0.1, AGI: 0.1 };
  for (const l of linhas) {
    const dano: Atributo = LINHA[l].dano === 'magico' ? 'INT' : 'FOR';
    pesos[dano] = (pesos[dano] ?? 0) + 0.35 / linhas.length;
    const attr = LINHA[l].atributo as Atributo;
    pesos[attr] = (pesos[attr] ?? 0) + 0.25 / linhas.length;
  }
  for (const a of ATRIBUTOS) {
    const q = Math.floor(pontos * (pesos[a] ?? 0));
    p.atributos[a] = Math.min(B.atributoMaximo, B.atributoInicial + q);
  }
  pontos = 0;
  p.pontosLivres = 0;
  p.talentos = caminhoDaClasse(classeId, p.nivelTalento - 1);
  p.pontosTalento = 0;
  // Equipamento comum da faixa (a arma é da linha da classe)
  const faixa = B.loot.faixas.filter((f) => f <= n).pop() ?? 1;
  const daFaixa = Object.values(ITENS).filter((d) => d.tipo === 'equip' && (d.nivelMin ?? 1) === faixa && d.raridade === 'comum');
  const armas = linhas.flatMap((l) => LINHA[l].armas);
  const arma = daFaixa.find((d) => d.arma && armas.includes(d.arma)) ?? daFaixa.find((d) => d.encaixe === 'arma');
  const vestir = (id: string | undefined, slot: keyof Personagem['equipado']) => {
    if (!id) return;
    const it = criarItem(p, id, true);
    it.refino = G.botRefino;
    p.equipado[slot] = it;
  };
  vestir(arma?.id, 'arma');
  if (!arma?.duasMaos) vestir(daFaixa.find((d) => d.encaixe === 'secundaria')?.id, 'secundaria');
  for (const e of ['cabeca', 'corpo', 'capa', 'botas', 'luvas'] as const) vestir(daFaixa.find((d) => d.encaixe === e)?.id, e);
  return p;
}

function lutadorMonstro(def: MonstroDef, nivel: number, cfg: ConfigArena, k: number, chefe = false): Lutador {
  // Chefes do mundo já vêm fortes (mult de vida/ataque); na aventura quem manda é o chefeHp/chefeAtaque
  // A força por região não vale nas aventuras (elas têm os próprios multiplicadores)
  const st = statusDoMonstro({ ...def, nivel, regiao: undefined, mult: chefe ? { ...def.mult, hp: 1, ataque: 1 } : def.mult });
  const grupo = cfg.bots > 0;
  const hpM = (grupo ? G.hpInimigo : 1) * cfg.hpMult * cfg.mult * (chefe ? cfg.chefeHp : 1);
  const atkM = (grupo ? G.ataqueInimigo : 1) * cfg.mult * (chefe ? G.chefeAtaque : 1);
  const hp = Math.round(st.hpMax * hpM);
  return {
    id: `m${k}`, nome: chefe && cfg.chefe ? cfg.chefe.nome : def.nome, lado: 'inimigo', monstroId: def.id, chefe,
    hpMax: hp, hp, ataque: st.ataque * atkM, ataqueFisico: st.ataque * atkM, ataqueMagico: 0, multDano: 1,
    defesa: st.defesa, vel: st.velAtaque * (chefe ? 1.1 : 1), critico: 0, danoCritico: 1,
    roubo: 0, recarga: 0, fisico: null, habilidades: [], recargas: {}, timer: 0.6 + Math.random() * 0.8, buffDef: 0, buffT: 0, atordoado: 0,
  };
}

/** Classes dos bots: diferentes da sua e entre si. */
function classesDosBots(p: Personagem, qtd: number, rng: Rng, cfg: ConfigArena): string[] {
  const minha = classeDe(p).id;
  // Duais só a partir do nível 30 (antes disso ninguém tem pontos para duas linhas)
  const duais = cfg.nivel >= 30 ? TALENTOS.duais.map((d) => d.id) : [];
  const todas = [...TALENTOS.linhas.map((l) => l.id), ...duais].filter((c) => c !== minha);
  const out: string[] = [];
  // Um dos bots sempre acerta a fraqueza física do chefe (senão a barra de quebra nunca desce)
  if (cfg.chefe && qtd > 0) {
    const cobre = TALENTOS.linhas.filter((l) => l.dano === 'fisico' && l.armas.some((a) => FISICO_DA_ARMA[a as TipoArma] === cfg.chefe!.fraquezas.fisico) && l.id !== minha);
    if (cobre.length) out.push(rng.pick(cobre).id);
  }
  while (out.length < qtd) {
    const c = rng.pick(todas);
    if (!out.includes(c)) out.push(c);
  }
  return out;
}

export function novaArena(p: Personagem, cfg: ConfigArena, rng: Rng): EstadoArena {
  const grupo = [lutadorDe(p, 'jogador', p.nome, { jogador: true })];
  for (const [k, c] of classesDosBots(p, cfg.bots, rng, cfg).entries()) {
    const bot = criarBot(Math.min(cfg.nivel, G.botNivelMax), c, rng, p.look);
    grupo.push(lutadorDe(bot, `bot${k}`, bot.nome, { classe: classeDe(bot).nome }));
  }
  const a: EstadoArena = {
    cfg, grupo, inimigos: [], onda: 0, esperaOnda: 0.8, t: 0, quebra: null, carga: 0, proximaCarga: C.cargaACada,
    orbe: 0, proximoOrbe: C.orbeACada * 0.6, inspiracao: 0, morreuQuebrado: false, fim: null, acumulado: 0,
    manual: p.habManual ?? [],
  };
  return a;
}

// ------------------------------------------------------------------ Configurações prontas

export function configMasmorra(id: string, dif: Dificuldade): ConfigArena {
  const m = dados.masmorras.find((x) => x.id === id)!;
  const d = m.dificuldades[dif];
  return {
    tipo: 'masmorra', titulo: `${m.nome} · ${d.nome}`, nivel: d.nivel, ondas: m.ondas, chefe: m.chefe as ConfigArena['chefe'],
    mult: 1, hpMult: 1, chefeHp: G.chefeHp, bots: 2, bonusQuebra: 1, recompensa: d.recompensa, chave: { masmorra: id, dificuldade: dif },
  };
}

export function configMitica(nivelChave: number): ConfigArena {
  const M = dados.mitica;
  const m = dados.masmorras.find((x) => x.id === M.masmorra)!;
  return {
    tipo: 'mitica', titulo: `${m.nome} · Mítica+${nivelChave}`, nivel: M.nivelBase + nivelChave * M.nivelPorChave, ondas: m.ondas,
    chefe: m.chefe as ConfigArena['chefe'], mult: Math.pow(M.mult, nivelChave), hpMult: 1, chefeHp: G.chefeHp, bots: 2, limite: M.tempo,
    bonusQuebra: Math.max(0, 1 - M.perdaBonusQuebra * nivelChave), recompensa: 3 + nivelChave * 0.4, chave: { mitica: nivelChave },
  };
}

const ELEMENTOS = ['fogo', 'agua', 'terra', 'vento', 'sagrado', 'sombrio'];
const FISICOS: DanoFisico[] = ['corte', 'perfuracao', 'impacto'];

/** Andar da Torre: monstros do nível do andar; a cada 5 andares, um chefe. */
export function configTorre(andar: number, rng: Rng): ConfigArena {
  const T = dados.torre;
  const nivel = Math.round(T.nivelBase + andar * T.nivelPorAndar);
  const lista = Object.values(MONSTROS).filter((m) => !m.chefe);
  const perto = lista.slice().sort((a, b) => Math.abs(a.nivel - nivel) - Math.abs(b.nivel - nivel)).slice(0, 4);
  const chefeAndar = andar % T.chefeACada === 0;
  const ondas: string[][] = chefeAndar ? [] : [Array.from({ length: 1 + Math.floor(rng.next() * 3) }, () => rng.pick(perto).id)];
  const def = rng.pick(perto);
  return {
    tipo: 'torre', titulo: `Torre sem Fim · Andar ${andar}`, nivel, ondas,
    chefe: chefeAndar ? { id: def.id, nome: `${def.nome} Guardião`, fraquezas: { fisico: rng.pick(FISICOS), elemento: rng.pick(ELEMENTOS) } } : undefined,
    mult: 1, hpMult: T.hpMult, chefeHp: T.chefeHp, bots: 0, bonusQuebra: 1, recompensa: 1 + andar * 0.05, chave: { andar },
  };
}

// ------------------------------------------------------------------ Pré-requisitos

export function poderMinMitica(n: number): number {
  return dados.mitica.poderMinBase + dados.mitica.poderPorNivel * n;
}

/** Por que não pode entrar (ou null). poder: Pontos de Poder do jogador. */
export function motivoNaoEntra(p: Personagem, poder: number, cfg: ConfigArena): string | null {
  const av = p.aventuras!;
  if (cfg.chave.masmorra && cfg.chave.dificuldade) {
    const m = dados.masmorras.find((x) => x.id === cfg.chave.masmorra)!;
    const d = m.dificuldades[cfg.chave.dificuldade] as { nivelMin: number; poderMin: number; requer?: string; nome: string };
    if (p.nivel < d.nivelMin) return `Precisa do nível ${d.nivelMin}.`;
    if (poder < d.poderMin) return `Precisa de ${d.poderMin} de Poder.`;
    if (d.requer && !(av.vencidas[m.id] ?? []).includes(d.requer)) return `Vença antes a dificuldade ${(m.dificuldades as Record<string, { nome: string }>)[d.requer].nome}.`;
  }
  if (cfg.chave.mitica !== undefined) {
    const M = dados.mitica;
    if (!(av.vencidas[M.masmorra] ?? []).includes(M.requer)) return 'Vença a masmorra no Difícil primeiro.';
    if (cfg.chave.mitica > av.miticaMax + 1) return `Vença a Mítica+${av.miticaMax + 1} primeiro.`;
    if (poder < poderMinMitica(cfg.chave.mitica)) return `Precisa de ${poderMinMitica(cfg.chave.mitica)} de Poder.`;
  }
  if (cfg.chave.andar !== undefined && cfg.chave.andar > av.torreMax + 1) return `Vença o andar ${av.torreMax + 1} primeiro.`;
  return null;
}

// ------------------------------------------------------------------ Luta

const vivos = (l: Lutador[]) => l.filter((x) => x.hp > 0);

function chamarOnda(a: EstadoArena, out: EventoArena[]): void {
  const cfg = a.cfg;
  if (a.onda < cfg.ondas.length) {
    a.inimigos = cfg.ondas[a.onda].map((id, k) => lutadorMonstro(MONSTROS[id], cfg.nivel, cfg, a.onda * 10 + k));
    a.onda++;
    out.push({ tipo: 'onda', n: a.onda, total: cfg.ondas.length + (cfg.chefe ? 1 : 0) });
    return;
  }
  if (cfg.chefe && a.onda === cfg.ondas.length) {
    const def = MONSTROS[cfg.chefe.id];
    a.inimigos = [lutadorMonstro(def, cfg.nivel + 2, cfg, 99, true)];
    a.quebra = { atual: C.quebraMax, max: C.quebraMax, fisico: cfg.chefe.fraquezas.fisico, elemento: cfg.chefe.fraquezas.elemento, quebrado: 0 };
    a.onda++;
    a.proximaCarga = C.cargaACada * 0.7;
    out.push({ tipo: 'onda', n: a.onda, total: cfg.ondas.length + 1 });
    out.push({ tipo: 'chefe', nome: cfg.chefe.nome });
    return;
  }
  fim(a, 'vitoria', out);
}

function fim(a: EstadoArena, r: 'vitoria' | 'derrota' | 'tempo', out: EventoArena[]): void {
  if (a.fim) return;
  a.fim = r;
  out.push({ tipo: 'fim', resultado: r });
}

/** Dano num inimigo, com quebra do chefe. */
function bater(a: EstadoArena, de: Lutador, alvo: Lutador, atk: number, h: Habilidade | null, rng: Rng, out: EventoArena[], golpeN = 0): void {
  const q = alvo.chefe ? a.quebra : null;
  const insp = a.inspiracao > 0 ? 1 + C.inspiracao : 1;
  const g = golpe(rng, atk * insp * (q && q.quebrado > 0 ? C.danoQuebrado : 1), h?.critico ? 1 : de.critico, de.danoCritico, alvo.defesa);
  let fraqueza = false;
  if (q && g.acertou && q.quebrado <= 0) {
    let tira = 0;
    if ((!h || h.tipo === 'fisico') && de.fisico === q.fisico) tira += h ? C.quebraHabilidade : C.quebraGolpe;
    if (h && h.elemento === q.elemento) tira += C.quebraElemento + C.quebraHabilidade * 0.5;
    if (tira) {
      fraqueza = true;
      q.atual = Math.max(0, q.atual - tira);
      if (q.atual <= 0) {
        q.quebrado = C.tempoQuebrado;
        a.carga = 0;
        out.push({ tipo: 'quebrou' });
      }
    }
  }
  alvo.hp -= g.dano;
  if (de.roubo) de.hp = Math.min(de.hpMax, de.hp + g.dano * de.roubo);
  out.push({ tipo: 'golpe', de: de.id, alvo: alvo.id, ...g, habilidade: h?.nome, habId: h?.id, golpeN, fraqueza });
  if (alvo.hp <= 0) {
    alvo.hp = 0;
    if (alvo.chefe && q && q.quebrado > 0) a.morreuQuebrado = true;
    out.push({ tipo: 'caiu', id: alvo.id });
  }
}

function acaoDoGrupo(a: EstadoArena, l: Lutador, rng: Rng, out: EventoArena[]): void {
  const alvos = vivos(a.inimigos);
  if (!alvos.length) return;
  if (l.buffT > 0) l.buffT -= TICK_ARENA;
  // Habilidades
  const manual = l.jogador ? (a.manual ?? []) : [];
  for (const h of l.habilidades) {
    l.recargas[h.id] = Math.max(-1, (l.recargas[h.id] ?? h.recarga * 0.5) - TICK_ARENA);
    if (l.recargas[h.id] > 0) continue;
    if (manual.includes(h.id) && a.fila !== h.id) continue;
    if (l.jogador && a.fila === h.id) a.fila = undefined;
    l.recargas[h.id] = h.recarga * (1 - l.recarga);
    out.push({ tipo: 'habilidade', de: l.id, nome: h.nome, id: h.id, alvo: alvos[0].id });
    if (h.cura) {
      for (const x of vivos(a.grupo)) {
        const v = Math.round(x.hpMax * h.cura);
        x.hp = Math.min(x.hpMax, x.hp + v);
        out.push({ tipo: 'cura', alvo: x.id, valor: v, habilidade: h.nome });
      }
      return;
    }
    if (h.buff) {
      l.buffDef = h.buff.defesaPct ?? 0;
      l.buffT = h.buff.dur;
      return;
    }
    const atk = (h.tipo === 'magico' ? l.ataqueMagico : l.ataqueFisico) * l.multDano * h.mult;
    const lista = h.area ? alvos : [alvos[0]];
    for (const alvo of lista) for (let k = 0; k < (h.golpes ?? 1) && alvo.hp > 0; k++) bater(a, l, alvo, atk, h, rng, out, k);
    if (h.atordoa && alvos[0].hp > 0) alvos[0].atordoado = Math.max(alvos[0].atordoado, h.atordoa * (alvos[0].chefe ? 0.5 : 1));
    return;
  }
  l.timer -= TICK_ARENA;
  if (l.timer > 0) return;
  l.timer += 1 / l.vel;
  bater(a, l, alvos[0], l.ataque, null, rng, out);
}

function acaoDoInimigo(a: EstadoArena, m: Lutador, rng: Rng, out: EventoArena[]): void {
  if (m.atordoado > 0) {
    m.atordoado -= TICK_ARENA;
    return;
  }
  if (m.chefe && a.quebra && a.quebra.quebrado > 0) return;
  m.timer -= TICK_ARENA;
  if (m.timer > 0) return;
  m.timer += 1 / m.vel;
  const alvos = vivos(a.grupo);
  if (!alvos.length) return;
  const alvo = rng.pick(alvos);
  const g = golpe(rng, m.ataque, 0, 1, alvo.defesa * (alvo.buffT > 0 ? 1 + alvo.buffDef : 1));
  alvo.hp -= g.dano;
  out.push({ tipo: 'golpe', de: m.id, alvo: alvo.id, ...g });
  if (alvo.hp <= 0) {
    alvo.hp = 0;
    out.push({ tipo: 'caiu', id: alvo.id });
  }
}

function chefeMecanicas(a: EstadoArena, rng: Rng, out: EventoArena[]): void {
  const chefe = a.inimigos.find((x) => x.chefe && x.hp > 0);
  if (!chefe || !a.quebra) return;
  const q = a.quebra;
  if (q.quebrado > 0) {
    q.quebrado -= TICK_ARENA;
    if (q.quebrado <= 0) {
      q.quebrado = 0;
      q.atual = q.max;
    }
    return;
  }
  if (a.carga > 0) {
    a.carga -= TICK_ARENA;
    if (a.carga <= 0) {
      a.carga = 0;
      let total = 0;
      for (const x of vivos(a.grupo)) {
        const d = Math.round(x.hpMax * C.golpeForte * (x.buffT > 0 ? 1 - x.buffDef * 0.5 : 1));
        x.hp -= d;
        total += d;
        if (x.hp <= 0) {
          x.hp = 0;
          out.push({ tipo: 'caiu', id: x.id });
        }
      }
      out.push({ tipo: 'golpeForte', dano: total });
    }
    return;
  }
  a.proximaCarga -= TICK_ARENA;
  if (a.proximaCarga <= 0) {
    a.proximaCarga = C.cargaACada * (0.85 + rng.next() * 0.3);
    a.carga = C.tempoCarga;
    out.push({ tipo: 'carga' });
  }
}

/** Toque em "Defender!" durante a carga do golpe forte. */
export function defender(a: EstadoArena): EventoArena[] {
  if (a.carga <= 0 || a.fim) return [];
  a.carga = 0;
  const chefe = a.inimigos.find((x) => x.chefe && x.hp > 0);
  if (chefe) chefe.atordoado = C.atordoaDefesa;
  return [{ tipo: 'defendeu' }];
}

/** Toque no orbe de inspiração. */
export function pegarOrbe(a: EstadoArena): EventoArena[] {
  if (a.orbe <= 0 || a.fim) return [];
  a.orbe = 0;
  a.inspiracao = C.inspiracaoDura;
  return [{ tipo: 'inspirou' }];
}

export function avancarArena(a: EstadoArena, p: Personagem, dt: number, rng: Rng): EventoArena[] {
  const out: EventoArena[] = [];
  a.acumulado += dt;
  while (a.acumulado >= TICK_ARENA && !a.fim) {
    a.acumulado -= TICK_ARENA;
    a.t += TICK_ARENA;
    if (a.cfg.limite && a.t >= a.cfg.limite) {
      fim(a, 'tempo', out);
      break;
    }
    if (!vivos(a.inimigos).length) {
      if (a.andando) continue; // o grupo ainda está andando até os próximos monstros
      a.esperaOnda -= TICK_ARENA;
      if (a.esperaOnda <= 0) {
        a.esperaOnda = G.intervaloOnda;
        chamarOnda(a, out);
      }
      continue;
    }
    a.inspiracao = Math.max(0, a.inspiracao - TICK_ARENA);
    if (a.orbe > 0) a.orbe = Math.max(0, a.orbe - TICK_ARENA);
    else {
      a.proximoOrbe -= TICK_ARENA;
      if (a.proximoOrbe <= 0) {
        a.proximoOrbe = C.orbeACada;
        a.orbe = C.orbeDura;
        out.push({ tipo: 'orbe' });
      }
    }
    // Poção automática do jogador (as mesmas regras do farm)
    const eu = a.grupo[0];
    if (eu.hp > 0 && p.opcoes.pocaoAuto > 0 && eu.hp < eu.hpMax * p.opcoes.pocaoAuto && Math.round(a.t * 10) % Math.round(B.pocao.intervalo * 10) === 0) {
      const pot = melhorPocao(p);
      if (pot && tirarEstoque(p, pot.id)) {
        const cura = Math.round(eu.hpMax * pot.efeito!.curaPct!);
        eu.hp = Math.min(eu.hpMax, eu.hp + cura);
        out.push({ tipo: 'pocao', cura });
      }
    }
    for (const l of vivos(a.grupo)) acaoDoGrupo(a, l, rng, out);
    for (const m of vivos(a.inimigos)) acaoDoInimigo(a, m, rng, out);
    chefeMecanicas(a, rng, out);
    if (!vivos(a.grupo).length) fim(a, 'derrota', out);
  }
  return out;
}

// ------------------------------------------------------------------ Recompensas

export interface Recompensa {
  xp: number;
  zeny: number;
  itens: ItemInst[];
  vendidos: number;
  materiais: Record<string, number>;
  primeiraVez: boolean;
  eventos: EventoNivel[];
}

/** Sorteia um equipamento do baú: mais chance de ser da sua classe. */
function sortearEquipDoBau(p: Personagem, nivel: number, rng: Rng, melhor: boolean): string | null {
  const R = dados.recompensa;
  const faixa = B.loot.faixas.filter((f) => f <= nivel).pop() ?? 1;
  let u = rng.next() * (melhor ? 0.6 : 1);
  let rar = 'epico';
  for (const [r, c] of Object.entries(R.raridade)) {
    if (u < c) {
      rar = r;
      break;
    }
    u -= c;
  }
  if (melhor && rar === 'comum') rar = 'incomum';
  const pool = Object.values(ITENS).filter((d) => d.tipo === 'equip' && (d.nivelMin ?? 1) === faixa && d.raridade === rar && !d.exclusivo);
  if (!pool.length) return null;
  const linhas = classeDe(p).linhas;
  const armasDaClasse = linhas.flatMap((l) => LINHA[l].armas);
  const daClasse = pool.filter((d) => !d.arma || armasDaClasse.includes(d.arma));
  return (daClasse.length && rng.chance(R.chanceDaClasse) ? rng.pick(daClasse) : rng.pick(pool)).id;
}

/** Uma peça de set da raridade (o lendário puxa para a classe do jogador). */
function sortearPecaDeSet(p: Personagem, raridade: string, rng: Rng): string | null {
  const sets = Object.values(SETS).filter((s) => s.raridade === raridade);
  if (!sets.length) return null;
  const linhas = classeDe(p).linhas;
  const meus = sets.filter((s) => s.classe && linhas.includes(s.classe));
  const s = meus.length && rng.chance(dados.recompensa.setDaClasse) ? rng.pick(meus) : rng.pick(sets);
  return rng.pick(s.pecas);
}

/** Chance de a arma divina cair numa vitória da Mítica+ nesta chave. */
export function chanceDivina(chave: number): number {
  const D = dados.divina;
  if (chave <= D.chaveMin) return 0;
  return Math.min(D.chanceMax, D.chancePorNivel2 * (chave - D.chaveMin) ** 2);
}

function sortearDivina(p: Personagem, rng: Rng): string {
  const todas = Object.values(ITENS).filter((d) => d.raridade === 'divino');
  const armas = classeDe(p).linhas.flatMap((l) => LINHA[l].armas);
  const minhas = todas.filter((d) => d.arma && armas.includes(d.arma));
  return (minhas.length && rng.chance(dados.divina.armaDaClasse) ? rng.pick(minhas) : rng.pick(todas)).id;
}

/** Aplica a vitória: XP, zeny, materiais, baú e progresso. Só chame uma vez. */
export function receberRecompensa(p: Personagem, a: EstadoArena, rng: Rng): Recompensa {
  const cfg = a.cfg;
  const R = dados.recompensa;
  const av = p.aventuras!;
  let primeiraVez = false;
  if (cfg.chave.masmorra && cfg.chave.dificuldade) {
    const lista = (av.vencidas[cfg.chave.masmorra] ??= []);
    if (!lista.includes(cfg.chave.dificuldade)) {
      lista.push(cfg.chave.dificuldade);
      primeiraVez = true;
    }
  }
  if (cfg.chave.andar !== undefined && cfg.chave.andar > av.torreMax) {
    av.torreMax = cfg.chave.andar;
    primeiraVez = true;
  }
  if (cfg.chave.mitica !== undefined && a.fim === 'vitoria' && cfg.chave.mitica > av.miticaMax) {
    av.miticaMax = cfg.chave.mitica;
    primeiraVez = true;
  }
  // Na Torre, repetir um andar já vencido rende pouco
  const fator = cfg.recompensa * (cfg.tipo === 'torre' && !primeiraVez ? 0.2 : 1) * (primeiraVez ? 1.5 : 1);
  const totalMonstros = cfg.ondas.reduce((s, o) => s + o.length, 0) + (cfg.chefe ? 6 : 0);
  const xpMonstro = statusDoMonstro({ ...MONSTROS[cfg.ondas[0]?.[0] ?? cfg.chefe!.id], nivel: cfg.nivel }).xp;
  const xp = Math.round(xpMonstro * totalMonstros * R.xpMult * fator);
  const zeny = Math.round(cfg.nivel * R.zenyPorNivel * fator);
  p.zeny += zeny;
  const eventos = ganharXp(p, xp);
  // Materiais da faixa
  const materiais: Record<string, number> = {};
  const faixa = B.loot.faixas.filter((f) => f <= cfg.nivel).length;
  const exatos = materiaisValidos(faixa).filter((id) => !materiaisValidos(faixa + 1).includes(id));
  const mats = exatos.length ? exatos : materiaisValidos(1);
  const qtd = Math.round((R.materiais[0] + rng.next() * (R.materiais[1] - R.materiais[0])) * Math.max(1, fator));
  for (let k = 0; k < qtd && mats.length; k++) {
    const id = rng.pick(mats);
    materiais[id] = (materiais[id] ?? 0) + 1;
    adicionarEstoque(p, id);
  }
  // Baú: 1 item (Torre: só nos andares de chefe), +1 melhor se o chefe morreu quebrado
  const itens: ItemInst[] = [];
  let vendidos = 0;
  const rolar = (melhor: boolean) => {
    const id = sortearEquipDoBau(p, cfg.nivel, rng, melhor);
    if (!id) return;
    const it = criarItem(p, id, undefined, () => rng.next());
    const r = receberEquipamento(p, it);
    if (r.guardado) itens.push(it);
    else vendidos += r.vendidoPor;
  };
  if (cfg.tipo !== 'torre' || cfg.chefe) rolar(false);
  if (a.morreuQuebrado && rng.chance(Math.min(1, R.bonusQuebrado * cfg.bonusQuebra))) rolar(true);
  // Peça de set (Difícil: raro, Insana: épico, Abissal: lendário)
  const ganhar = (id: string | null) => {
    if (!id) return;
    const it = criarItem(p, id, undefined, () => rng.next());
    p.mochila.push(it);
    itens.push(it);
  };
  if (cfg.chave.masmorra && cfg.chave.dificuldade) {
    const D = dados.masmorras.find((x) => x.id === cfg.chave.masmorra)!.dificuldades[cfg.chave.dificuldade] as { set?: string; chanceSet?: number };
    if (D.set && rng.chance(D.chanceSet ?? 0)) ganhar(sortearPecaDeSet(p, D.set, rng));
  }
  // Arma divina: só na Mítica+ alta, chance baixíssima
  if (cfg.chave.mitica !== undefined && a.fim === 'vitoria' && rng.chance(chanceDivina(cfg.chave.mitica))) ganhar(sortearDivina(p, rng));
  // Torre: a cada 10 andares novos, um presente da loja
  if (cfg.tipo === 'torre' && primeiraVez && cfg.chave.andar! % 10 === 0) adicionarEstoque(p, rng.pick(['trevo_da_sorte', 'selo_de_protecao', 'kit_de_reparo', 'pena_do_recomeco']));
  return { xp, zeny, itens, vendidos, materiais, primeiraVez, eventos };
}
