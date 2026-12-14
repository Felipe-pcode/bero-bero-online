/**
 * AJUSTE AUTOMÁTICO DA CURVA DE XP
 * Rode com:  npm run ajustar:xp
 *
 * Mede a XP por hora em cada nível (com o motor de luta real) e procura os
 * números a, b, c da curva de XP que deixam o tempo total mais perto das METAS
 * abaixo. Depois é só copiar o resultado para "xp" no balance.json.
 */
import { novoPersonagem, alocarAutomatico, pontosAteNivel } from '../src/core/character.ts';
import { novoFarm, avancarFarm, MONSTROS } from '../src/core/farm.ts';
import { B } from '../src/core/formulas.ts';
import { Rng } from '../src/core/rng.ts';
import type { MonstroDef } from '../src/core/types.ts';

/** Metas: nível → horas de farm somadas desde o nível 1 */
const METAS: [number, number][] = [
  [10, 0.4],
  [20, 2.5],
  [30, 8],
  [50, 50],
  [70, 220],
  [90, 800],
  [99, 1500],
];

function xpPorHora(nivel: number): number {
  const p = novoPersonagem('Sim', { sex: 'F', hairStyle: 1, hairColor: '#f29bb6', eyeColor: '#7a5ad0', skin: '#ffd9bf', outfit: '#7fa8dc' });
  p.nivel = nivel;
  p.pontosLivres = pontosAteNivel(nivel);
  alocarAutomatico(p);
  MONSTROS.sim = { ...MONSTROS.slime_agua, id: 'sim', nivel, mult: { hp: 1, ataque: 1, defesa: 1, xp: 1, zeny: 1 } } as MonstroDef;
  const farm = novoFarm({ id: 'sim', monstros: [{ id: 'sim', peso: 1 }] }, p);
  const rng = new Rng(nivel * 7919);
  let xp = 0;
  for (let t = 0; t < 3600; t++) {
    p.nivel = nivel;
    for (const ev of avancarFarm(farm, p, 1, rng)) if (ev.tipo === 'derrotou') xp += ev.xp;
  }
  return xp;
}

const taxa: number[] = [];
for (let n = 1; n < B.nivelMaximo; n++) taxa[n] = xpPorHora(n);

function horasAte(a: number, b: number, c: number): number[] {
  const acum: number[] = [0, 0];
  for (let n = 1; n < B.nivelMaximo; n++) acum[n + 1] = acum[n] + (a * Math.pow(n, b) * Math.pow(c, n)) / taxa[n];
  return acum;
}

function erro(a: number, b: number, c: number): number {
  const h = horasAte(a, b, c);
  return METAS.reduce((s, [n, alvo]) => s + Math.pow(Math.log(h[n] / alvo), 2), 0);
}

let melhor = { a: 0, b: 0, c: 0, e: Infinity };
for (let b = 1.0; b <= 3.5; b += 0.05)
  for (let c = 1.0; c <= 1.12; c += 0.002) {
    // Para cada b e c, o melhor "a" sai direto (a curva é proporcional a "a")
    const h1 = horasAte(1, b, c);
    const logA = METAS.reduce((s, [n, alvo]) => s + Math.log(alvo / h1[n]), 0) / METAS.length;
    const a = Math.exp(logA);
    const e = erro(a, b, c);
    if (e < melhor.e) melhor = { a, b, c, e };
  }

const h = horasAte(melhor.a, melhor.b, melhor.c);
console.log(`\nMelhor curva: "xp": { "a": ${melhor.a.toFixed(2)}, "b": ${melhor.b.toFixed(2)}, "c": ${melhor.c.toFixed(3)} }\n`);
for (const [n, alvo] of METAS) console.log(`  nível ${String(n).padStart(2)}: meta ${alvo} h → fica ${h[n].toFixed(1)} h`);
console.log('');
