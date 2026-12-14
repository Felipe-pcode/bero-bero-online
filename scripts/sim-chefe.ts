/**
 * SIMULAÇÃO DO MINI BOSS
 * Rode com:  npm run sim:chefe
 *
 * Coloca personagens de vários níveis, com equipamento COMUM da faixa e um
 * estoque de poções, para lutar 200 vezes contra o Mini Boss. Mostra quantas
 * vezes venceram e quanto tempo cada luta levou.
 */
import { novoPersonagem, alocarAutomatico, pontosAteNivel } from '../src/core/character.ts';
import { novoFarm, avancarFarm, MONSTROS } from '../src/core/farm.ts';
import { B } from '../src/core/formulas.ts';
import { ITENS, criarItem, equipar } from '../src/core/items.ts';
import { Rng } from '../src/core/rng.ts';

declare const process: { argv: string[] };

const CHEFE = process.argv[2] ?? 'berossauro';
// Para testar outros números: npm run sim:chefe -- berossauro <vida> <ataque>
if (process.argv[3]) MONSTROS[CHEFE].mult.hp = Number(process.argv[3]);
if (process.argv[4]) MONSTROS[CHEFE].mult.ataque = Number(process.argv[4]);
const look = { sex: 'F', hairStyle: 0, hairColor: '#f29bb6', eyeColor: '#7a5ad0', skin: '#ffd9bf', outfit: '#7fa8dc' } as const;
const faixaDoNivel = (nv: number) => [...B.loot.faixas].reverse().find((f) => f <= nv) ?? 1;

console.log(`Mini Boss: ${MONSTROS[CHEFE].nome} (nível ${MONSTROS[CHEFE].nivel})`);
for (const nivel of [36, 40, 43, 45, 48]) {
  const p = novoPersonagem('Sim', { ...look });
  p.nivel = nivel;
  p.pontosLivres = pontosAteNivel(nivel);
  alocarAutomatico(p);
  // Equipamento comum da faixa: montante, elmo, armadura, capa, botas, 2 acessórios
  const f = faixaDoNivel(nivel);
  const kit = Object.values(ITENS).filter((d) => d.tipo === 'equip' && d.raridade === 'comum' && d.nivelMin === f && (d.encaixe !== 'arma' || d.arma === 'espada2m') && d.encaixe !== 'secundaria');
  for (const d of kit) {
    const it = criarItem(p, d.id, true);
    p.mochila.push(it);
    equipar(p, it.uid);
  }
  p.opcoes.pocaoAuto = 0.4;
  const rng = new Rng(nivel * 977);
  let vitorias = 0;
  let tempo = 0;
  for (let k = 0; k < 200; k++) {
    p.estoque.pocao_grande = 5;
    const farm = novoFarm({ id: 'sim', monstros: [{ id: CHEFE, peso: 1 }] }, p);
    let t = 0;
    let fim = false;
    while (!fim && t < 600) {
      for (const ev of avancarFarm(farm, p, 0.5, rng)) {
        if (ev.tipo === 'derrotou') { vitorias++; tempo += t; fim = true; }
        if (ev.tipo === 'caiu') fim = true;
      }
      t += 0.5;
    }
  }
  console.log(`  nível ${nivel} (equip. comum nível ${f}, 5 poções grandes): venceu ${Math.round(vitorias / 2)}% · luta média ${vitorias ? (tempo / vitorias).toFixed(0) : '-'} s`);
}
