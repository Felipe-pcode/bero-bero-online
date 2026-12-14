/**
 * SIMULAÇÃO DAS AVENTURAS (Etapa 6/7)
 * Rode com:  npm run sim:aventuras
 * Um jogador "típico" (bot de classe, equipamento comum +4) entra em cada
 * dificuldade da masmorra, na Torre e na Mítica+, defende o golpe forte metade
 * das vezes e pega o orbe. Mostra a taxa de vitória e o tempo médio.
 */
import { criarBot, novaArena, avancarArena, defender, pegarOrbe, configMasmorra, configMitica, configTorre, receberRecompensa, type ConfigArena } from '../src/core/arena.ts';
import { Rng } from '../src/core/rng.ts';
import { pontosDePoder } from '../src/core/formulas.ts';

const look = { sex: 'F', hairStyle: 0, hairColor: '#f29bb6', eyeColor: '#7a5ad0', skin: '#ffd9bf', outfit: '#7fa8dc' } as const;
const classes = ['guerreiro', 'mago', 'clerigo', 'guardiao', 'cacador', 'ladino'];

function testa(nome: string, nivel: number, mk: (rng: Rng) => ConfigArena, n = 24) {
  let v = 0, t = 0, quebrado = 0, xp = 0, itens = 0;
  for (let r = 0; r < n; r++) {
    const rng = new Rng(500 + r);
    const p = criarBot(nivel, classes[r % classes.length], rng, { ...look }, 99);
    p.aventuras = { vencidas: {}, miticaMax: 0, torreMax: 0 };
    const a = novaArena(p, mk(rng), rng);
    let s = 0;
    while (!a.fim && s < 900) {
      const evs = avancarArena(a, p, 0.1, rng);
      s += 0.1;
      for (const e of evs) {
        if (e.tipo === 'carga' && rng.next() < 0.5) avancarArena(a, p, 0.5, rng), defender(a);
        if (e.tipo === 'orbe') pegarOrbe(a);
      }
    }
    if (a.fim === 'vitoria') {
      v++; t += a.t;
      if (a.morreuQuebrado) quebrado++;
      const rec = receberRecompensa(p, a, rng);
      xp += rec.xp; itens += rec.itens.length;
    }
  }
  const pd = pontosDePoder(criarBot(nivel, 'guerreiro', new Rng(1), { ...look }, 99));
  console.log(`poder~${String(pd).padStart(6)} ${nome.padEnd(30)} Nv.${String(nivel).padStart(3)}  vitórias ${String(Math.round((100 * v) / n)).padStart(3)}%  tempo ${(v ? t / v : 0).toFixed(0).padStart(4)} s  chefe quebrado ${v ? Math.round((100 * quebrado) / v) : 0}%  itens/vitória ${(v ? itens / v : 0).toFixed(1)}`);
}

for (const [d, nv] of [['facil', 10], ['facil', 14], ['normal', 22], ['normal', 28], ['dificil', 40], ['dificil', 48], ['insana', 70], ['insana', 80], ['abissal', 90], ['abissal', 99]] as const)
  testa(`Masmorra ${d}`, nv, () => configMasmorra('toca_do_berossauro', d));
for (const [andar, nv] of [[1, 5], [10, 16], [25, 33], [50, 65]]) testa(`Torre andar ${andar}`, nv, (rng) => configTorre(andar, rng));
for (const [m, nv] of [[1, 42], [3, 48], [5, 55], [10, 70], [20, 90], [30, 99]]) testa(`Mítica +${m}`, nv, () => configMitica(m));
