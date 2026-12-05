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
    pontosLivres: B.pontosAtributoPorNivel, // começa com um punhado para testar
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
      p.pontosLivres += B.pontosAtributoPorNivel;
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
  if (p.pontosLivres <= 0 || p.atributos[attr] >= B.atributoMaximo) return false;
  p.atributos[attr]++;
  p.pontosLivres--;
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
  const pesos = pesosAutomaticos(p);
  const totalPeso = ATRIBUTOS.reduce((s, a) => s + Math.max(0, pesos[a]), 0);
  if (totalPeso <= 0) return 0;
  let gastos = 0;
  while (p.pontosLivres > 0) {
    const investido = (a: Atributo) => p.atributos[a] - B.atributoInicial;
    const totalInvestido = ATRIBUTOS.reduce((s, a) => s + investido(a), 0) + 1;
    let melhor: Atributo | null = null;
    let maiorAtraso = -Infinity;
    for (const a of ATRIBUTOS) {
      if (pesos[a] <= 0 || p.atributos[a] >= B.atributoMaximo) continue;
      const atraso = (pesos[a] / totalPeso) * totalInvestido - investido(a);
      if (atraso > maiorAtraso) {
        maiorAtraso = atraso;
        melhor = a;
      }
    }
    if (!melhor) break;
    p.atributos[melhor]++;
    p.pontosLivres--;
    gastos++;
  }
  return gastos;
}

/** Pontos de atributo já gastos (o que o reset devolveria). */
export function pontosGastos(p: Personagem): number {
  return ATRIBUTOS.reduce((s, a) => s + Math.max(0, p.atributos[a] - B.atributoInicial), 0);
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
