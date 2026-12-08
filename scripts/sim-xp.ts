/**
 * SIMULAÇÃO DA CURVA DE XP
 * Rode com:  npm run sim:xp
 *
 * Para cada faixa de nível, monta um jogador com o PERFIL da região (equipamento,
 * talentos, refino... igual ao sim:regioes) e coloca para farmar o mapa daquela
 * faixa com o motor de luta real (src/core/farm.ts), nas 6 classes. Mede a XP por
 * hora e calcula quanto tempo leva cada nível com a curva do balance.json.
 *
 *   Região 1 (Nv 1–20): perfil 1 · Região 2: perfil 2 · ... · Região 5 (81–99): perfil 5
 *
 * Opcional:  npm run sim:xp -- c 1.05   (testa outro "c" da curva sem mexer no JSON)
 */
import { CLASSES, jogadorDoPerfil } from '../src/core/perfil.ts';
import { novoFarm, avancarFarm } from '../src/core/farm.ts';
import { B, xpParaProximo } from '../src/core/formulas.ts';
import { Rng } from '../src/core/rng.ts';
// @ts-ignore -- roda só no Node, sem os tipos do Node instalados
import { readFileSync } from 'node:fs';
declare const process: { argv: string[] };

const ORDEM = ['prado', 'bosque_sussurrante', 'costa_das_conchas', 'pantano_das_ninfeias', 'colinas_de_algodao', 'dunas_douradas', 'oasis_das_palmeiras', 'canion_vermelho', 'ruinas_do_sol', 'templo_soterrado', 'trilha_nevada', 'bosque_de_pinheiros', 'lago_congelado', 'caverna_cristal_gelo', 'cume_da_nevasca', 'campos_de_cinza', 'rio_de_lava', 'forjas_esquecidas', 'cratera_fumegante', 'coracao_do_vulcao', 'pontes_de_nuvem', 'jardins_suspensos', 'ruinas_estelares', 'bosque_de_cristal', 'trono_da_aurora'];
const MAPAS = ORDEM.map((id) => JSON.parse(readFileSync(new URL(`../src/data/maps/${id}.json`, import.meta.url), 'utf8')));

const arg = (k: string) => {
  const i = process.argv.indexOf(k);
  return i > 0 ? Number(process.argv[i + 1]) : NaN;
};
for (const k of ['a', 'b', 'c'] as const) if (!isNaN(arg(k))) B.xp[k] = arg(k);

const SEG = 900;
const AMOSTRAS = [1, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90, 95, 99];

/** XP por hora (média das 6 classes) e quedas por hora, no nível dado. */
function medir(nivel: number): { xpH: number; quedasH: number; perfil: number; mapa: string } {
  const regiao = Math.min(5, Math.floor((nivel - 1) / 20) + 1);
  const dentro = Math.min(4, Math.floor(((nivel - 1) % 20) / 4));
  const mapa = MAPAS[(regiao - 1) * 5 + dentro];
  let xp = 0;
  let quedas = 0;
  for (const c of CLASSES) {
    const p = jogadorDoPerfil(regiao, nivel, c, 1);
    const rng = new Rng(nivel * 131 + c.length);
    const f = novoFarm({ id: mapa.id, monstros: mapa.monstros }, p);
    for (let t = 0; t < SEG; t++) {
      p.nivel = nivel;
      for (const ev of avancarFarm(f, p, 1, rng)) {
        if (ev.tipo === 'derrotou') xp += ev.xp;
        if (ev.tipo === 'caiu') quedas++;
      }
    }
  }
  const horas = (SEG * CLASSES.length) / 3600;
  return { xpH: xp / horas, quedasH: quedas / horas, perfil: regiao, mapa: mapa.nome };
}

const med = AMOSTRAS.map((n) => ({ n, ...medir(n) }));
/** XP/h no nível n (entre duas amostras: interpolação no log). */
function xpH(n: number): number {
  let k = med.findIndex((m) => m.n >= n);
  if (k <= 0) return med[Math.max(0, k)].xpH;
  const a = med[k - 1], b = med[k];
  const t = (n - a.n) / (b.n - a.n);
  return Math.exp(Math.log(a.xpH) * (1 - t) + Math.log(b.xpH) * t);
}

console.log(`Curva: a ${B.xp.a} · b ${B.xp.b} · c ${B.xp.c}\n`);
console.log('Nível | perfil | mapa                   | XP/h       | este nível | total (farm sem parar)');
console.log('------+--------+------------------------+------------+------------+-----------------------');
let total = 0;
const fmt = (h: number) => (h < 1 ? `${Math.round(h * 60)} min` : h < 48 ? `${h.toFixed(1)} h` : `${(h / 24).toFixed(1)} dias`);
for (let n = 1; n < 99; n++) {
  const h = xpParaProximo(n) / xpH(n);
  total += h;
  const m = med.find((x) => x.n === n + 1);
  if (m) console.log(`${String(n + 1).padStart(5)} | ${String(m.perfil).padStart(6)} | ${m.mapa.padEnd(22)} | ${Math.round(m.xpH).toLocaleString('pt-BR').padStart(10)} | ${fmt(h).padStart(10)} | ${fmt(total)}`);
}
console.log(`\nCom ~14 h de farm por dia (12 h offline + 2 h online): 99 em ${Math.round(total / 14)} dias.`);
