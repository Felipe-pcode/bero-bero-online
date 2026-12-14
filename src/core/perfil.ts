/**
 * PERFIS DE JOGADOR POR REGIÃO e a formação da LUTA CONTRA CHEFE.
 *
 * Perfil n = o jogador que a Região n pede:
 *   1: só os equipamentos que caem (pontos espalhados, sem talentos)
 *   2: + atributos certos para a arma e talentos
 *   3: + refino +5
 *   4: + refino +7 e despertar ✦2
 *   5: + refino +9, ✦4 e 2 runas por item
 *
 * Os outros aventureiros que lutam contra um chefe são montados com o perfil
 * da região dele. A simulação (scripts/sim-regioes.ts) usa os mesmos perfis.
 */
import { criarBot } from './arena.ts';
import { novoFarm, type Aliado, type LutaChefe, type MonstroVivo } from './farm.ts';
import { TALENTOS } from './talentos.ts';
import { ITENS } from './items.ts';
import { B, statusDoMonstro } from './formulas.ts';
import { Rng } from './rng.ts';
import { pocaoDoNivel } from './loot.ts';
import { ATRIBUTOS, type MonstroDef, type Personagem } from './types.ts';
import { alocarPorPesos, pontosAteNivel } from './character.ts';

export const PERFIL = [
  null,
  { nome: 'só drops, pontos espalhados', refino: 0, despertar: 0, build: false, runas: false },
  { nome: '+ atributos e talentos', refino: 0, despertar: 0, build: true, runas: false },
  { nome: '+ refino +5', refino: 5, despertar: 0, build: true, runas: false },
  { nome: '+ refino +7 e ✦2', refino: 7, despertar: 2, build: true, runas: false },
  { nome: '+ refino +9, ✦4 e runas', refino: 9, despertar: 4, build: true, runas: true },
];

export const CLASSES = TALENTOS.linhas.map((l) => l.id);

const LOOK = { sex: 'F', hairStyle: 0, hairColor: '#f29bb6', eyeColor: '#7a5ad0', skin: '#ffd9bf', outfit: '#7fa8dc' } as const;

/** Uma runa com este bônus, rara se houver (senão incomum): o que dá para juntar farmando antes da Região 5. */
function runaCom(k: string): string {
  const tem = (r: string) => Object.values(ITENS).find((d) => d.tipo === 'runa' && d.raridade === r && d.bonus?.[k as 'hp']);
  return (tem('raro') ?? tem('incomum') ?? tem('comum'))!.id;
}

/** Monta um jogador com o perfil da região, no nível e na classe pedidos. */
export function jogadorDoPerfil(perfil: number, nivel: number, classe: string, seed: number): Personagem {
  const f = PERFIL[Math.max(1, Math.min(5, perfil))]!;
  const p = criarBot(nivel, classe, new Rng(nivel + classe.length + seed), { ...LOOK }, 99);
  if (!f.build) {
    // Sem pensar na build: os pontos espalhados igual nos 6 atributos e nenhum talento
    for (const k of ATRIBUTOS) p.atributos[k] = B.atributoInicial;
    p.pontosLivres = pontosAteNivel(nivel);
    alocarPorPesos(p, { FOR: 1, VIT: 1, AGI: 1, DES: 1, INT: 1, SOR: 1 });
    p.pontosLivres = 0;
    p.talentos = [];
  }
  const magico = classe === 'mago' || classe === 'clerigo';
  for (const [slot, it] of Object.entries(p.equipado)) {
    if (!it) continue;
    it.refino = f.refino;
    it.despertar = f.despertar;
    // 2 runas (raras ou incomuns) por item: ataque na arma, vida e defesa no resto
    if (f.runas) it.runas = slot === 'arma' ? [runaCom(magico ? 'ataqueMagico' : 'ataque'), runaCom(magico ? 'ataqueMagico' : 'ataque')] : [runaCom('hp'), runaCom('defesa')];
  }
  p.opcoes.pocaoAuto = 0;
  return p;
}

/** Nível em que se chega no chefe (no máximo o fim da região dele). */
export function nivelDoChefe(m: MonstroDef): number {
  const r = m.regiao ?? 1;
  return Math.min(m.nivel, r === 5 ? 99 : r * 20);
}

/** Quantos jogadores o chefe pede (no mínimo). */
export function jogadoresDoChefe(m: MonstroDef): number {
  return m.jogadores ?? 1;
}

/** Um jogador pronto para a luta: perfil da região, 5 poções e poção automática em 40%. */
export function lutadorDoChefe(m: MonstroDef, classe: string, seed: number): Personagem {
  const nivel = nivelDoChefe(m);
  const p = jogadorDoPerfil(m.regiao ?? 1, nivel, classe, seed);
  p.opcoes.pocaoAuto = 0.4;
  p.estoque[pocaoDoNivel(nivel)] = 5;
  return p;
}

/**
 * Nova luta contra o chefe com `quantos` outros aventureiros (eles chegam aos
 * poucos, em 2 a 12 s). O jogador entra quando quiser.
 */
export function novaLutaChefe(m: MonstroDef, nomes: string[], rng: Rng): LutaChefe {
  const status = statusDoMonstro(m);
  const chefe: MonstroVivo = { def: m, status, hp: status.hpMax };
  const aliados: Aliado[] = nomes.map((nome, k) => {
    const classe = rng.pick(CLASSES);
    const p = lutadorDoChefe(m, classe, Math.floor(rng.next() * 1e6) + k);
    p.nome = nome;
    const e = novoFarm({ id: 'chefe', monstros: [] }, p);
    return { nome, classe, p, e, dano: 0, caiu: false, chega: rng.range(2, 12) };
  });
  return { chefe, aliados, voce: { dano: 0 }, jogadorEntrou: false, jogadorCaiu: false, timer: B.combate.reacaoAgressivo, t: 0, fim: false };
}
