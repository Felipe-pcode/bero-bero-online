/**
 * Personagem: criação, XP, subir de nível e pontos de atributo.
 */
import { ATRIBUTOS, type Atributo, type Atributos, type Look, type Personagem } from './types.ts';
import { B, xpParaProximo, xpTalentoParaProximo } from './formulas.ts';
import { ITENS } from './items.ts';

function atributosIguais(v: number): Atributos {
  return { FOR: v, VIT: v, AGI: v, DES: v, INT: v, SOR: v };
}

export function novoPersonagem(nome: string, look: Look): Personagem {
  return {
    nome,
    look,
    nivel: 1,
    xp: 0,
    nivelTalento: 1,
    xpTalento: 0,
    atributos: atributosIguais(B.atributoInicial),
    pontosLivres: B.pontosAtributo.inicial,
    pontosRO: true,
    pontosTalento: 0,
    autoAtributos: false,
    zeny: 0,
    // Kit inicial: algumas poções e uma Vela da Verdade para testar
    mochila: [],
    equipado: {},
    estoque: { pocao_pequena: 10, vela_da_verdade: 1 },
    pity: 0,
    proximoUid: 1,
    opcoes: { vendaAuto: null, pocaoAuto: 0.35, autoEquipar: false, mostrarBarras: true },
  };
}

export type EventoNivel = { tipo: 'nivel'; nivel: number } | { tipo: 'nivelTalento'; nivel: number };

/**
 * Soma XP no nível de base e no Nível de Talento (a mesma quantidade nos dois).
 * Cada nível de base dá pontos de atributo; cada Nível de Talento dá pontos de talento.
 * Com "Alocar automático" ligado, os pontos de atributo são distribuídos na hora.
 */
export function ganharXp(p: Personagem, quantidade: number): EventoNivel[] {
  const eventos: EventoNivel[] = [];

  if (p.nivel < B.nivelMaximo) {
    p.xp += quantidade;
    while (p.nivel < B.nivelMaximo && p.xp >= xpParaProximo(p.nivel)) {
      p.xp -= xpParaProximo(p.nivel);
      p.nivel++;
      p.pontosLivres += pontosDoNivel(p.nivel);
      eventos.push({ tipo: 'nivel', nivel: p.nivel });
    }
    if (p.nivel >= B.nivelMaximo) p.xp = 0;
  }

  if (p.nivelTalento < B.nivelTalentoMaximo) {
    p.xpTalento += quantidade;
    while (p.nivelTalento < B.nivelTalentoMaximo && p.xpTalento >= xpTalentoParaProximo(p.nivelTalento)) {
      p.xpTalento -= xpTalentoParaProximo(p.nivelTalento);
      p.nivelTalento++;
      p.pontosTalento += B.pontosTalentoPorNivel;
      eventos.push({ tipo: 'nivelTalento', nivel: p.nivelTalento });
    }
    if (p.nivelTalento >= B.nivelTalentoMaximo) p.xpTalento = 0;
  }

  if (p.autoAtributos && eventos.some((e) => e.tipo === 'nivel')) alocarAutomatico(p);
  return eventos;
}

/** Coloca 1 ponto livre num atributo. Devolve false se não puder. */
export function colocarPonto(p: Personagem, attr: Atributo): boolean {
  const c = custoPonto(p.atributos[attr]);
  if (p.pontosLivres < c || p.atributos[attr] >= B.atributoMaximo) return false;
  p.atributos[attr]++;
  p.pontosLivres -= c;
  return true;
}

/** Quanto custa subir um atributo que está em x para x + 1 (estilo Ragnarok: fica mais caro a cada 10). */
export function custoPonto(x: number): number {
  const c = B.custoAtributo;
  return Math.floor((Math.max(1, x) - 1) / c.aCada) + c.base;
}

/** Pontos para levar um atributo do inicial até x. */
export function custoAte(x: number): number {
  let s = 0;
  for (let v = B.atributoInicial; v < x; v++) s += custoPonto(v);
  return s;
}

/** Pontos que se ganha ao chegar no nível n. */
export function pontosDoNivel(n: number): number {
  const P = B.pontosAtributo;
  return Math.floor(n / P.aCada) + P.base;
}

/** Todos os pontos de atributo que um personagem do nível n já ganhou. */
export function pontosAteNivel(n: number): number {
  let s = B.pontosAtributo.inicial;
  for (let l = 2; l <= n; l++) s += pontosDoNivel(l);
  return s;
}

/**
 * Distribui os pontos livres na proporção dos pesos (em valor do atributo):
 * a cada passo sobe o atributo mais atrasado. Para quando o mais atrasado
 * fica caro demais para os pontos que sobraram.
 */
export function alocarPorPesos(p: Personagem, pesos: Partial<Atributos>): number {
  const totalPeso = ATRIBUTOS.reduce((s, a) => s + Math.max(0, pesos[a] ?? 0), 0);
  if (totalPeso <= 0) return 0;
  let gastos = 0;
  for (;;) {
    const investido = (a: Atributo) => p.atributos[a] - B.atributoInicial;
    const totalInvestido = ATRIBUTOS.reduce((s, a) => s + ((pesos[a] ?? 0) > 0 ? investido(a) : 0), 0) + 1;
    let melhor: Atributo | null = null;
    let maiorAtraso = -Infinity;
    for (const a of ATRIBUTOS) {
      const w = pesos[a] ?? 0;
      if (w <= 0 || p.atributos[a] >= B.atributoMaximo) continue;
      const atraso = (w / totalPeso) * totalInvestido - investido(a);
      if (atraso > maiorAtraso) {
        maiorAtraso = atraso;
        melhor = a;
      }
    }
    if (!melhor) break;
    const c = custoPonto(p.atributos[melhor]);
    if (p.pontosLivres < c) break;
    p.atributos[melhor]++;
    p.pontosLivres -= c;
    gastos += c;
  }
  return gastos;
}

/** Saves de antes do sistema novo: devolve tudo e recalcula os pontos pelo nível (uma vez só). */
export function migrarPontosRO(p: Personagem): boolean {
  if (p.pontosRO) return false;
  p.pontosRO = true;
  for (const a of ATRIBUTOS) p.atributos[a] = B.atributoInicial;
  p.pontosLivres = pontosAteNivel(p.nivel);
  if (p.autoAtributos) alocarAutomatico(p);
  return true;
}

/**
 * Proporção usada no "Alocar automático": FOR 2 / VIT 1 / AGI 1 / DES 1.
 * Com cajado equipado, o peso de FOR vai para INT (ataque mágico).
 */
function pesosAutomaticos(p: Personagem): Atributos {
  const arma = p.equipado?.arma ? ITENS[p.equipado.arma.id]?.arma : undefined;
  return arma === 'cajado'
    ? { FOR: 0, VIT: 1, AGI: 1, DES: 1, INT: 2, SOR: 0 }
    : { FOR: 2, VIT: 1, AGI: 1, DES: 1, INT: 0, SOR: 0 };
}

/**
 * Distribui os pontos livres na proporção de pesosAutomaticos.
 * Ex.: FOR 2, AGI 1 → de cada 3 pontos, 2 vão para FOR e 1 para AGI.
 * A cada ponto, escolhe o atributo que está mais "atrasado" em relação à
 * proporção desejada (contando também pontos colocados à mão).
 * Atributos no máximo são pulados. Devolve quantos pontos foram gastos.
 */
export function alocarAutomatico(p: Personagem): number {
  return alocarPorPesos(p, pesosAutomaticos(p));
}

/** Pontos de atributo já gastos (o que o reset devolveria). */
export function pontosGastos(p: Personagem): number {
  return ATRIBUTOS.reduce((s, a) => s + custoAte(p.atributos[a]), 0);
}

/**
 * Preço do reset de atributos: cresce com os pontos gastos
 * (balance.json → resetAtributos: base × pontos^expoente).
 */
export function custoResetAtributos(p: Personagem): number {
  const r = B.resetAtributos;
  return Math.round(r.base * Math.pow(pontosGastos(p), r.expoente));
}

/** Devolve todos os pontos de atributo (custa zeny). */
export function resetarAtributos(p: Personagem): string | null {
  const n = pontosGastos(p);
  if (!n) return 'Nenhum ponto para devolver.';
  const c = custoResetAtributos(p);
  if (p.zeny < c) return `Faltam zeny (${c} z).`;
  p.zeny -= c;
  for (const a of ATRIBUTOS) p.atributos[a] = B.atributoInicial;
  p.pontosLivres += n;
  return null;
}
