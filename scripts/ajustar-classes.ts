/**
 * AJUSTE AUTOMÁTICO DO DANO DAS CLASSES (Etapa 5)
 * Rode com:  npm run ajustar:classes
 *
 * Mede o dano por segundo de cada classe nos níveis 20, 50 e 90 (como o
 * sim:classes) e corrige o "multDano" de cada uma em src/data/talentos.json
 * para chegar perto da META abaixo (em relação às classes de dano puro).
 * Classes com cura ou defesa ficam um pouco abaixo; duais nunca acima das principais.
 */
// @ts-ignore -- roda só no Node, sem os tipos do Node instalados
import { readFileSync, writeFileSync } from 'node:fs';
import { criarBot, novaArena, avancarArena, type ConfigArena } from '../src/core/arena.ts';
import { TALENTOS } from '../src/core/talentos.ts';
import { Rng } from '../src/core/rng.ts';

const META: Record<string, number> = {
  guerreiro: 1, mago: 1, cacador: 1, ladino: 1, clerigo: 0.92, guardiao: 0.9,
  cavaleiro_arcano: 0.97, duelista: 0.97, patrulheiro: 0.97, druida: 0.93, mestre_das_feras: 0.92, paladino: 0.88,
};
const look = { sex: 'F', hairStyle: 0, hairColor: '#f29bb6', eyeColor: '#7a5ad0', skin: '#ffd9bf', outfit: '#7fa8dc' } as const;
const SEG = 40;

function dps(c: string, nivel: number): number {
  let total = 0;
  for (let r = 0; r < 8; r++) {
    const rng = new Rng(500 + r);
    const p = criarBot(nivel, c, rng, { ...look }, 99);
    p.opcoes.pocaoAuto = 0;
    const cfg: ConfigArena = { tipo: 'torre', titulo: 't', nivel, ondas: [['slime_agua']], mult: 1, hpMult: 1e6, chefeHp: 1, bots: 0, limite: SEG + 2, bonusQuebra: 1, recompensa: 1, chave: {} };
    const a = novaArena(p, cfg, rng);
    for (let t = 0; t < SEG + 2; t += 0.1) {
      avancarArena(a, p, 0.1, rng);
      for (const m of a.inimigos) m.ataque = 0;
    }
    total += (a.inimigos[0].hpMax - a.inimigos[0].hp) / SEG;
  }
  return total / 8;
}

const todos = [...TALENTOS.linhas, ...TALENTOS.duais] as { id: string; multDano: number; ajusteInicio?: number }[];
const puras = ['guerreiro', 'mago', 'cacador', 'ladino'];
/** Mede em alguns níveis e devolve quanto cada classe está acima (r > 1) ou abaixo da meta. */
function medir(niveis: number[]): Record<string, number> {
  const m: Record<string, number> = {};
  for (const c of todos) m[c.id] = niveis.map((n) => dps(c.id, n)).reduce((s, v) => s + v, 0) / niveis.length;
  const ref = puras.reduce((s, c) => s + m[c] / META[c], 0) / puras.length;
  const r: Record<string, number> = {};
  for (const c of todos) r[c.id] = m[c.id] / ref / META[c.id];
  return r;
}
for (let passo = 1; passo <= 3; passo++) {
  // 1) multDano pelo meio e fim do jogo (níveis 50 e 90)
  const r = medir([50, 90]);
  for (const c of todos) c.multDano = Math.round((c.multDano / Math.pow(r[c.id], 0.9)) * 1000) / 1000;
  // 2) ajuste do começo (nível 20)
  const r20 = medir([20]);
  // (duais ainda não existem no nível 20: os pontos não bastam para as duas linhas)
  for (const c of TALENTOS.linhas as typeof todos) c.ajusteInicio = Math.round(((1 + (c.ajusteInicio ?? 0)) / Math.pow(r20[c.id], 0.9) - 1) * 1000) / 1000;
  console.log(`Passo ${passo}`);
  for (const c of todos) console.log(`  ${c.id.padEnd(18)} 50/90: ${(r[c.id] * 100 - 100).toFixed(1).padStart(6)}%  20: ${(r20[c.id] * 100 - 100).toFixed(1).padStart(6)}%  → multDano ${c.multDano}, ajusteInicio ${c.ajusteInicio}`);
}
const arq = 'src/data/talentos.json';
const json = JSON.parse(readFileSync(arq, 'utf8'));
for (const c of todos) {
  const alvo = json.linhas.find((l: { id: string }) => l.id === c.id) ?? json.duais.find((d: { id: string }) => d.id === c.id);
  alvo.multDano = c.multDano;
  alvo.ajusteInicio = c.ajusteInicio ?? 0;
}
writeFileSync(arq, JSON.stringify(json, null, 1) + '\n');
console.log('Gravado em', arq);
