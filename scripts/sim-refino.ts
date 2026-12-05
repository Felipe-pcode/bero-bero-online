/**
 * SIMULAÇÃO DO REFINO E DO DESPERTAR (Etapa 5)
 * Rode com:  npm run sim:refino
 *
 * Refina um item da faixa 3 do +0 até +10, +15 e +20 (10.000 vezes cada) e
 * mostra a média de tentativas, de zeny, de materiais e de quebras.
 * Depois, quantas cópias e zeny o despertar gasta até ✦5 e ✦10.
 */
import { B } from '../src/core/formulas.ts';
import { chanceDescer, chanceQuebra, chanceRefino, custoRefino, custoDespertar, chanceDespertar } from '../src/core/refino.ts';
import { Rng } from '../src/core/rng.ts';
import type { ItemInst } from '../src/core/types.ts';

const rng = new Rng(7);
const ID = 'montante_de_aco';
const VEZES = 10000;
for (const meta of [10, 15, 20]) {
  let tent = 0, zeny = 0, mats = 0, quebras = 0;
  for (let v = 0; v < VEZES; v++) {
    const it: ItemInst = { uid: 1, id: ID, identificado: true, refino: 0, despertar: 0, quebrado: false };
    while (it.refino < meta) {
      const c = custoRefino(it);
      tent++; zeny += c.zeny; mats += c.materiais;
      if (rng.chance(chanceRefino(it, false))) { it.refino++; it.falhas = 0; continue; }
      it.falhas = (it.falhas ?? 0) + 1;
      if (rng.chance(chanceQuebra(it))) { quebras++; continue; } // conserta e continua
      if (rng.chance(chanceDescer(it))) it.refino--;
    }
  }
  console.log(`Até +${meta}: ${(tent / VEZES).toFixed(0)} tentativas, ${(zeny / VEZES).toFixed(0)} zeny, ${(mats / VEZES).toFixed(0)} materiais, ${(quebras / VEZES).toFixed(1)} quebras (Kit de Reparo ${B.refino.quebraChance * 100}% por falha a partir do +${B.refino.quebraAPartirDe})`);
}
for (const meta of [5, 10]) {
  let copias = 0, zeny = 0;
  for (let v = 0; v < VEZES; v++) {
    const it: ItemInst = { uid: 1, id: ID, identificado: true, refino: 0, despertar: 0, quebrado: false };
    while (it.despertar < meta) {
      const c = custoDespertar(it);
      copias += c.copias; zeny += c.zeny;
      if (rng.chance(chanceDespertar(it))) it.despertar++;
    }
  }
  console.log(`Despertar até ✦${meta}: ${(copias / VEZES).toFixed(1)} cópias, ${(zeny / VEZES).toFixed(0)} zeny (sem Selo)`);
}
