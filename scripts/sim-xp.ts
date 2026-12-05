/**
 * SIMULAÇÃO DA CURVA DE XP
 * Rode com:  npm run sim:xp
 *
 * Para cada nível, coloca o personagem (com os pontos distribuídos pelo alocar automático
 * padrão) para farmar um monstro do MESMO nível, usando o motor de luta real
 * (src/core/farm.ts). Mede a XP por hora e calcula quanto tempo leva cada nível.
 *
 * Atenção: ainda não existem equipamentos nem talentos, então isto mede o
 * "pior caso". Na Etapa 5 a simulação passa a considerar tudo.
 */
import { novoPersonagem, alocarAutomatico } from '../src/core/character.ts';
import { novoFarm, avancarFarm, MONSTROS } from '../src/core/farm.ts';
import { B, xpParaProximo, xpTalentoParaProximo } from '../src/core/formulas.ts';
import { Rng } from '../src/core/rng.ts';
import type { MonstroDef } from '../src/core/types.ts';

const SEGUNDOS_POR_AMOSTRA = 1800; // meia hora simulada por nível
const look = { sex: 'F', hairStyle: 1, hairColor: '#f29bb6', eyeColor: '#7a5ad0', skin: '#ffd9bf', outfit: '#7fa8dc' } as const;

function xpPorHora(nivel: number): { xpH: number; mortes: number; quedas: number } {
  const p = novoPersonagem('Sim', { ...look });
  p.nivel = nivel;
  p.pontosLivres = B.pontosAtributoPorNivel * nivel;
  alocarAutomatico(p);

  const def: MonstroDef = { ...MONSTROS.slime_agua, id: 'sim', nivel, mult: { hp: 1, ataque: 1, defesa: 1, xp: 1, zeny: 1 } };
  MONSTROS.sim = def;
  const farm = novoFarm({ id: 'sim', monstros: [{ id: 'sim', peso: 1 }] }, p);
  const rng = new Rng(nivel * 7919);

  let xp = 0;
  let mortes = 0;
  let quedas = 0;
  for (let t = 0; t < SEGUNDOS_POR_AMOSTRA; t += 1) {
    // Mantém o nível fixo durante a amostra
    p.nivel = nivel;
    for (const ev of avancarFarm(farm, p, 1, rng)) {
      if (ev.tipo === 'derrotou') {
        xp += ev.xp;
        mortes++;
      }
      if (ev.tipo === 'caiu') quedas++;
    }
  }
  return { xpH: (xp / SEGUNDOS_POR_AMOSTRA) * 3600, mortes, quedas };
}

const fmt = (h: number) => (h < 1 ? `${Math.round(h * 60)} min` : h < 48 ? `${h.toFixed(1)} h` : `${(h / 24).toFixed(1)} dias`);

let horasTotal = 0;
let horasTalento = 0;
let nivelTalento = 1;
let xpTalento = 0;
let talentoNoNivel = 0;
const marcos = new Set([2, 5, 10, 15, 20, 30, 40, 50, 60, 70, 80, 90, 95, 99]);

console.log('\nNível | tempo deste nível | tempo total (farm sem parar) | lutas/h | quedas/h | Nv. Talento');
console.log('------+-------------------+------------------------------+---------+----------+------------');
for (let n = 1; n < B.nivelMaximo; n++) {
  const { xpH, mortes, quedas } = xpPorHora(n);
  const xpNivel = xpParaProximo(n);
  const horas = xpNivel / xpH;
  horasTotal += horas;
  // Nível de Talento recebe a mesma XP
  xpTalento += xpNivel;
  while (nivelTalento < B.nivelTalentoMaximo && xpTalento >= xpTalentoParaProximo(nivelTalento)) {
    xpTalento -= xpTalentoParaProximo(nivelTalento);
    nivelTalento++;
    if (nivelTalento === B.nivelTalentoMaximo) {
      talentoNoNivel = n + 1;
      horasTalento = horasTotal;
    }
  }
  if (marcos.has(n + 1)) {
    const lutasH = (mortes / SEGUNDOS_POR_AMOSTRA) * 3600;
    const quedasH = (quedas / SEGUNDOS_POR_AMOSTRA) * 3600;
    console.log(
      `${String(n + 1).padStart(5)} | ${fmt(horas).padStart(17)} | ${fmt(horasTotal).padStart(28)} | ${lutasH.toFixed(0).padStart(7)} | ${quedasH.toFixed(1).padStart(8)} | ${String(nivelTalento).padStart(10)}`,
    );
  }
}
console.log(`\nNível de Talento ${B.nivelTalentoMaximo} alcançado no nível de base ${talentoNoNivel || '—'} (${talentoNoNivel ? fmt(horasTalento) : '—'}).`);
console.log(`Em dias de jogo com ~14 h de farm por dia (12 h offline + 2 h online): 99 em ${(horasTotal / 14).toFixed(0)} dias.\n`);
