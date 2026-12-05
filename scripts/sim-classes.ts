/**
 * SIMULAÇÃO DAS CLASSES (Etapa 5)
 * Rode com:  npm run sim:classes
 *
 * Monta cada uma das 12 classes (e o Aprendiz) nos níveis 20, 50 e 90, com os
 * talentos no caminho da classe e o MESMO tipo de equipamento (comum da faixa,
 * +4), e deixa cada uma bater 60 s num alvo de treino do mesmo nível.
 * Mostra o dano por segundo de cada uma e quanto ela fica longe da média.
 * Meta: todas dentro de ±10% da média em cada nível.
 */
import { criarBot, novaArena, avancarArena, type ConfigArena } from '../src/core/arena.ts';
import { TALENTOS } from '../src/core/talentos.ts';
import { Rng } from '../src/core/rng.ts';

const look = { sex: 'F', hairStyle: 0, hairColor: '#f29bb6', eyeColor: '#7a5ad0', skin: '#ffd9bf', outfit: '#7fa8dc' } as const;
const classes = [...TALENTOS.linhas.map((l) => l.id), ...TALENTOS.duais.map((d) => d.id)];
const SEGUNDOS = 60;
const REPETE = 12;

for (const nivel of [20, 50, 90]) {
  const linhas: [string, number][] = [];
  // Duais só existem quando há pontos para as duas linhas (a partir do nível ~30)
  for (const c of classes.filter((x) => nivel >= 30 || TALENTOS.linhas.some((l) => l.id === x))) {
    let total = 0;
    for (let r = 0; r < REPETE; r++) {
      const rng = new Rng(1000 + r);
      const p = criarBot(nivel, c, rng, { ...look }, 99);
      p.opcoes.pocaoAuto = 0;
      const cfg: ConfigArena = {
        tipo: 'torre', titulo: 'treino', nivel, ondas: [['slime_agua']], mult: 1, hpMult: 1e6, chefeHp: 1, bots: 0,
        limite: SEGUNDOS + 2, bonusQuebra: 1, recompensa: 1, chave: {},
      };
      const a = novaArena(p, cfg, rng);
      // O alvo de treino não revida
      for (let t = 0; t < SEGUNDOS + 2; t += 0.1) {
        avancarArena(a, p, 0.1, rng);
        for (const m of a.inimigos) m.ataque = 0;
        a.grupo[0].hp = a.grupo[0].hpMax;
      }
      const alvo = a.inimigos[0];
      total += (alvo.hpMax - alvo.hp) / SEGUNDOS;
    }
    linhas.push([c, total / REPETE]);
  }
  const media = linhas.reduce((s, [, v]) => s + v, 0) / linhas.length;
  console.log(`\nNível ${nivel}: dano por segundo (média ${media.toFixed(0)})`);
  for (const [c, v] of linhas.sort((a, b) => b[1] - a[1])) {
    const d = (v / media - 1) * 100;
    console.log(`  ${c.padEnd(18)} ${v.toFixed(0).padStart(7)}  ${d >= 0 ? '+' : ''}${d.toFixed(1)}%${Math.abs(d) > 10 ? '  <-- fora da meta' : ''}`);
  }
}
