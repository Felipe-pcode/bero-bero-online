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
import { criarBot } from '../src/core/arena.ts';
import { novoFarm, avancarFarm, MONSTROS } from '../src/core/farm.ts';
import { TALENTOS } from '../src/core/talentos.ts';
import { ITENS } from '../src/core/items.ts';
import { B } from '../src/core/formulas.ts';
import { Rng } from '../src/core/rng.ts';
import { pocaoDoNivel } from '../src/core/loot.ts';
// @ts-ignore -- roda só no Node, sem os tipos do Node instalados
import { readFileSync } from 'node:fs';
import type { MapaFarm, Personagem } from '../src/core/types.ts';
declare const process: { argv: string[] };

// Ordem dos mapas = a mesma de src/game/maps.ts
const ORDEM = ['prado', 'bosque_sussurrante', 'costa_das_conchas', 'pantano_das_ninfeias', 'colinas_de_algodao', 'dunas_douradas', 'oasis_das_palmeiras', 'canion_vermelho', 'ruinas_do_sol', 'templo_soterrado', 'trilha_nevada', 'bosque_de_pinheiros', 'lago_congelado', 'caverna_cristal_gelo', 'cume_da_nevasca', 'campos_de_cinza', 'rio_de_lava', 'forjas_esquecidas', 'cratera_fumegante', 'coracao_do_vulcao', 'pontes_de_nuvem', 'jardins_suspensos', 'ruinas_estelares', 'bosque_de_cristal', 'trono_da_aurora'];
const MAPAS = ORDEM.map((id) => JSON.parse(readFileSync(new URL(`../src/data/maps/${id}.json`, import.meta.url), 'utf8')));

const look = { sex: 'F', hairStyle: 0, hairColor: '#f29bb6', eyeColor: '#7a5ad0', skin: '#ffd9bf', outfit: '#7fa8dc' } as const;
const SEG = 1200;
const SEEDS = [1, 2, 3];
const classes = TALENTOS.linhas.map((l) => l.id);

/** Perfil n = o jogador que a Região n pede. */
const PERFIL = [
  null,
  { nome: 'só drops, pontos espalhados', refino: 0, despertar: 0, build: false, runas: false },
  { nome: '+ atributos e talentos', refino: 0, despertar: 0, build: true, runas: false },
  { nome: '+ refino +5', refino: 5, despertar: 0, build: true, runas: false },
  { nome: '+ refino +7 e ✦2', refino: 7, despertar: 2, build: true, runas: false },
  { nome: '+ refino +9, ✦4 e runas', refino: 9, despertar: 4, build: true, runas: true },
];

/** Uma runa com este bônus, rara se houver (senão incomum): o que dá para juntar farmando antes da Região 5. */
function runaCom(k: string): string {
  const tem = (r: string) => Object.values(ITENS).find((d) => d.tipo === 'runa' && d.raridade === r && d.bonus?.[k as 'hp']);
  return (tem('raro') ?? tem('incomum') ?? tem('comum'))!.id;
}

function montar(perfil: number, nivel: number, classe: string, seed: number): Personagem {
  const f = PERFIL[perfil]!;
  const p = criarBot(nivel, classe, new Rng(nivel + classe.length + seed), { ...look }, 99);
  if (!f.build) {
    // Sem pensar na build: os pontos espalhados igual nos 6 atributos e nenhum talento
    const ks = Object.keys(p.atributos) as (keyof typeof p.atributos)[];
    const cada = Math.floor((B.pontosAtributoPorNivel * nivel) / ks.length);
    for (const k of ks) p.atributos[k] = Math.min(B.atributoMaximo, B.atributoInicial + cada);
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
// CHEFES: o perfil da região, no nível em que se chega nele (no máximo o fim
// da região), com 5 poções do nível e poção automática em 40%.
// Meta (classes frágeis): Mini Boss vencido em 50% a 85% das lutas; Boss em
// 30% a 60% (pede preparo: mais refino, poções, a classe certa). Testar ajustes sem mexer no
// monsters.json:  -- chefes 3 chefe yeti_anciao vidaChefe 20 ataqueChefe 4
const META: Record<string, [number, number]> = { mini: [50, 85], boss: [30, 60] };
// A meta vale para as classes frágeis (guerreiro, mago, caçador): as de defesa e cura (guardião, clérigo, ladino) ganham mais.
const FRAGEIS = ['guerreiro', 'mago', 'cacador'];
const iChefe = process.argv.indexOf('chefe');
if (iChefe > 0) {
  const m = MONSTROS[process.argv[iChefe + 1]];
  if (!isNaN(arg('vidaChefe'))) m.mult.hp = arg('vidaChefe');
  if (!isNaN(arg('ataqueChefe'))) m.mult.ataque = arg('ataqueChefe');
}
console.log('\nChefes (perfil da região, 5 poções, 20 lutas por classe): % de vitórias por classe');
for (const m of Object.values(MONSTROS).filter((x) => x.chefe && x.regiao).sort((a, b) => a.nivel - b.nivel)) {
  const r = m.regiao!;
  if (so && so !== r) continue;
  if (iChefe > 0 && process.argv[iChefe + 1] !== m.id) continue;
  const nivel = Math.min(m.nivel, r === 5 ? 99 : r * 20);
  const res: string[] = [];
  let soma = 0, tempo = 0, pocoes = 0, fragil = 0;
  for (const c of classes) {
    let v = 0;
    for (let k = 0; k < 20; k++) {
      const p = montar(r, nivel, c, k);
      p.opcoes.pocaoAuto = 0.4;
      const pocao = pocaoDoNivel(nivel);
      p.estoque[pocao] = 5;
      const rng = new Rng(m.nivel * 977 + k);
      const farm = novoFarm({ id: 'sim', monstros: [{ id: m.id, peso: 1 }] }, p);
      let t = 0, fim = false;
      while (!fim && t < 600) {
        for (const ev of avancarFarm(farm, p, 0.5, rng)) {
          if (ev.tipo === 'derrotou') { v++; tempo += t; fim = true; }
          if (ev.tipo === 'caiu') fim = true;
        }
        t += 0.5;
      }
      p.nivel = nivel;
      pocoes += 5 - (p.estoque[pocao] ?? 0);
    }
    soma += v;
    if (FRAGEIS.includes(c)) fragil += v;
    res.push(`${c} ${v * 5}%`);
  }
  const media = Math.round((soma * 5) / classes.length);
  const mediaFragil = Math.round((fragil * 5) / FRAGEIS.length);
  const [min, max] = META[m.chefe!];
  const ok = mediaFragil >= min && mediaFragil <= max;
  if (!ok) falhas++;
  console.log(`${ok ? 'OK  ' : 'RUIM'} ${m.chefe === 'boss' ? 'Boss' : 'Mini'} ${m.nome} (Nv ${m.nivel}, perfil ${r} no Nv ${nivel}): frágeis ${mediaFragil}% (meta ${min}–${max}%) · todas ${media}% · luta ${soma ? Math.round(tempo / soma) : '-'} s · ${(pocoes / (classes.length * 20)).toFixed(1)} poções
       ${res.join('  ')}`);
}
console.log(falhas ? `\n${falhas} teste(s) fora da meta.\n` : '\nTudo dentro da meta.\n');
