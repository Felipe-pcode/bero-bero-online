/**
 * SIMULAÇÃO DA SUBIDA DE REGIÃO
 * Rode com:  npm run sim:regioes            (todas)
 *            npm run sim:regioes -- 3       (só o que envolve a Região 3)
 *
 * Regra do jogo: cada região pede um sistema a mais.
 *   Região 1: só os equipamentos que caem.
 *   Região 2: + atributos certos para a arma e talentos.
 *   Região 3: + refino (~+5).
 *   Região 4: + despertar (~+7 e ✦2).
 *   Região 5: + runas (~+9, ✦4 e 2 runas raras ou incomuns em cada item).
 *
 * Os 5 "perfis" de jogador abaixo seguem essa lista. Cada um usa o equipamento
 * COMUM da faixa do nível (o pior caso de drop) e nenhuma poção automática.
 * Para cada classe, farma 1 hora (3 sorteios de 20 min).
 *
 * Testes:
 *   PASSA     o perfil da região farma o primeiro mapa dela no começo e o
 *             último mapa no fim (Nv 20, 40...), com no máximo 1 queda por hora
 *             em qualquer classe;
 *   NÃO PASSA o perfil da região anterior, no primeiro mapa desta região,
 *             cai 3 vezes ou mais por hora (na média das classes).
 * A força dos monstros de cada região fica em balance.json → regioes.
 */
import { CLASSES, PERFIL, jogadorDoPerfil, lutadorDoChefe, novaLutaChefe, jogadoresDoChefe, nivelDoChefe } from '../src/core/perfil.ts';
import { novoFarm, avancarFarm, MONSTROS } from '../src/core/farm.ts';
import { B } from '../src/core/formulas.ts';
import { Rng } from '../src/core/rng.ts';
// @ts-ignore -- roda só no Node, sem os tipos do Node instalados
import { readFileSync } from 'node:fs';
import type { MapaFarm, Personagem } from '../src/core/types.ts';
declare const process: { argv: string[] };

// Ordem dos mapas = a mesma de src/game/maps.ts
const ORDEM = ['prado', 'bosque_sussurrante', 'costa_das_conchas', 'pantano_das_ninfeias', 'colinas_de_algodao', 'dunas_douradas', 'oasis_das_palmeiras', 'canion_vermelho', 'ruinas_do_sol', 'templo_soterrado', 'trilha_nevada', 'bosque_de_pinheiros', 'lago_congelado', 'caverna_cristal_gelo', 'cume_da_nevasca', 'campos_de_cinza', 'rio_de_lava', 'forjas_esquecidas', 'cratera_fumegante', 'coracao_do_vulcao', 'pontes_de_nuvem', 'jardins_suspensos', 'ruinas_estelares', 'bosque_de_cristal', 'trono_da_aurora'];
const MAPAS = ORDEM.map((id) => JSON.parse(readFileSync(new URL(`../src/data/maps/${id}.json`, import.meta.url), 'utf8')));

const SEG = 1200;
const SEEDS = [1, 2, 3];
const classes = CLASSES;
const montar = jogadorDoPerfil;

function farmar(perfil: number, nivel: number, mapa: MapaFarm) {
  let quedas = 0;
  const porClasse: string[] = [];
  let piorQuedas = 0;
  for (const c of classes) {
    let m = 0, q = 0;
    for (const seed of SEEDS) {
      const p = montar(perfil, nivel, c, seed);
      const rng = new Rng(nivel * 31 + perfil + seed * 1000);
      const f = novoFarm({ id: mapa.id, monstros: mapa.monstros }, p);
      for (let t = 0; t < SEG; t++) {
        p.nivel = nivel;
        for (const ev of avancarFarm(f, p, 1, rng)) {
          if (ev.tipo === 'derrotou') m++;
          if (ev.tipo === 'caiu') q++;
        }
      }
    }
    quedas += q;
    const qh = (q * 3600) / (SEG * SEEDS.length);
    piorQuedas = Math.max(piorQuedas, qh);
    porClasse.push(`${c} ${m ? ((SEG * SEEDS.length) / m).toFixed(1) : '∞'}s·${qh.toFixed(1)}`);
  }
  const horas = (SEG * SEEDS.length * classes.length) / 3600;
  return { quedasH: quedas / horas, porClasse, piorQuedas };
}

const so = Number(process.argv[2]) || 0;
// Para testar ajustes sem mexer no balance.json:  -- 3 vida 1.2 ataque 1.5
const arg = (k: string) => { const i = process.argv.indexOf(k); return i > 0 ? Number(process.argv[i + 1]) : NaN; };
if (so && !isNaN(arg('vida'))) B.regioes.mult[so - 1].hp = arg('vida');
if (so && !isNaN(arg('ataque'))) B.regioes.mult[so - 1].ataque = arg('ataque');
if (so && !isNaN(arg('defesa'))) B.regioes.mult[so - 1].defesa = arg('defesa');
let falhas = 0;
const linha = (ok: boolean, txt: string, r: ReturnType<typeof farmar>) => {
  if (!ok) falhas++;
  console.log(`${ok ? 'OK  ' : 'RUIM'} ${txt.padEnd(66)} média ${r.quedasH.toFixed(1)} quedas/h\n       ${r.porClasse.join('  ')}`);
};
console.log('\n(por classe: segundos por monstro · quedas por hora)');
const soChefes = process.argv.includes('chefes');
for (let r = 1; r <= 5; r++) {
  if ((so && so !== r) || soChefes) continue;
  const f = PERFIL[r]!;
  // Entrar na região r: o perfil r-1 não passa e o perfil r passa
  if (r > 1) {
    const nv = (r - 1) * 20;
    const mapa = MAPAS[(r - 1) * 5];
    const antes = farmar(r - 1, nv, mapa);
    linha(antes.quedasH >= 3, `Nv ${nv} ${mapa.nome}: perfil ${r - 1} (${PERFIL[r - 1]!.nome}) NÃO passa`, antes);
    const agora = farmar(r, nv, mapa);
    linha(agora.piorQuedas <= 1, `Nv ${nv} ${mapa.nome}: perfil ${r} (${f.nome}) passa`, agora);
  }
  // Fechar a região r: o perfil r farma o último mapa
  const nv = r === 5 ? 99 : r * 20;
  const ultimo = MAPAS[r * 5 - 1];
  const fim = farmar(r, nv, ultimo);
  linha(fim.piorQuedas <= 1, `Nv ${nv} ${ultimo.nome}: perfil ${r} (${f.nome}) passa`, fim);
}
// CHEFES (luta em grupo): N jogadores com o perfil da região do chefe, no nível
// em que se chega nele, 5 poções cada e poção automática em 40%. Classes sorteadas.
// Meta: com o mínimo pedido (monsters.json → jogadores) vence 70% a 95% das
// lutas; com 1 a menos, no máximo 35%. Luta de 60 a 150 s (Mini) e 90 a 240 s (Boss).
// Testar ajustes sem mexer no monsters.json:
//   -- chefes chefe yeti_anciao vidaChefe 20 ataqueChefe 4
const iChefe = process.argv.indexOf('chefe');
if (iChefe > 0) {
  const m = MONSTROS[process.argv[iChefe + 1]];
  if (!isNaN(arg('vidaChefe'))) m.mult.hp = arg('vidaChefe');
  if (!isNaN(arg('ataqueChefe'))) m.mult.ataque = arg('ataqueChefe');
  if (!isNaN(arg('furia'))) m.furia = arg('furia');
}
const LUTAS = Number.isNaN(arg('lutas')) ? 40 : arg('lutas');
function lutaGrupo(m: (typeof MONSTROS)[string], n: number, seed: number): { venceu: boolean; t: number } {
  const rng = new Rng(m.nivel * 977 + seed * 13 + n);
  const nomes = Array.from({ length: n - 1 }, (_, k) => 'bot' + k);
  const L = novaLutaChefe(m, nomes, rng);
  for (const a of L.aliados) a.chega = rng.range(0, 3);
  const p = lutadorDoChefe(m, rng.pick(classes), seed);
  const farm = novoFarm({ id: 'sim', monstros: [] }, p);
  farm.luta = L;
  farm.escolher = () => [m.id];
  let t = 0;
  while (t < 900) {
    for (const ev of avancarFarm(farm, p, 0.5, rng)) {
      if (ev.tipo === 'chefeVencido') return { venceu: true, t };
      if (ev.tipo === 'chefeVenceu') return { venceu: false, t };
    }
    t += 0.5;
  }
  return { venceu: false, t };
}
console.log(`
Chefes em grupo (${LUTAS} lutas, classes sorteadas): % de vitórias com o mínimo de jogadores e com 1 a menos`);
for (const m of Object.values(MONSTROS).filter((x) => x.chefe && x.regiao).sort((a, b) => a.nivel - b.nivel)) {
  const r = m.regiao!;
  if (so && so !== r) continue;
  if (iChefe > 0 && process.argv[iChefe + 1] !== m.id) continue;
  const n = jogadoresDoChefe(m);
  const medir = (q: number) => {
    let v = 0, tempo = 0;
    for (let k = 0; k < LUTAS; k++) {
      const x = lutaGrupo(m, q, k);
      if (x.venceu) { v++; tempo += x.t; }
    }
    return { pct: Math.round((v * 100) / LUTAS), t: v ? Math.round(tempo / v) : 0 };
  };
  const com = medir(n);
  const menos = n > 1 ? medir(n - 1) : { pct: 0, t: 0 };
  const [t0, t1] = m.chefe === 'boss' ? [90, 240] : [60, 150];
  const ok = com.pct >= 70 && com.pct <= 95 && menos.pct <= 35 && com.t >= t0 && com.t <= t1;
  if (!ok) falhas++;
  console.log(`${ok ? 'OK  ' : 'RUIM'} ${m.chefe === 'boss' ? 'Boss' : 'Mini'} ${m.nome} (Nv ${m.nivel}, perfil ${r} Nv ${nivelDoChefe(m)}): ${n} jogadores ${com.pct}% em ${com.t} s · ${n - 1} jogadores ${menos.pct}%`);
}
console.log(falhas ? `\n${falhas} teste(s) fora da meta.\n` : '\nTudo dentro da meta.\n');
