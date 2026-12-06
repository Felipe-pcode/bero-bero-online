/**
 * SIMULAÇÃO DA SUBIDA DE REGIÃO
 * Rode com:  npm run sim:regioes
 *
 * Regra do jogo: o equipamento que cai numa região + atributos + talentos
 * devem bastar para entrar na próxima. Refino e despertar ajudam depois
 * (e, no futuro, as runas), mas não são obrigatórios.
 *
 * Para cada fim de região (Nv 20, 40, 60, 80), monta as 6 classes com o
 * equipamento COMUM da última faixa que cai na região (o pior caso de drop),
 * sem refino (só drops) e com +4 (com um pouco de forja), e deixa cada uma
 * farmar 1 hora (3 sorteios de 20 min) no último mapa da região e no primeiro da próxima.
 * Mostra: segundos por monstro e quedas por hora.
 * Meta: no primeiro mapa da próxima região, sem refino e sem poção automática,
 * nenhuma classe cai mais que 1 vez por hora e cada monstro leva no máximo
 * 30% a mais de tempo que no último mapa da região que ela acabou de fechar.
 * (O tempo por monstro sobe devagar com o nível no jogo todo; o que importa
 * é o salto entre uma região e a seguinte.)
 */
import { criarBot } from '../src/core/arena.ts';
import { novoFarm, avancarFarm } from '../src/core/farm.ts';
import { TALENTOS } from '../src/core/talentos.ts';
import { Rng } from '../src/core/rng.ts';
// @ts-ignore -- roda só no Node, sem os tipos do Node instalados
import { readFileSync } from 'node:fs';
declare const process: { argv: string[] };
import type { MapaFarm, Personagem } from '../src/core/types.ts';

// Ordem dos mapas = a mesma de src/game/maps.ts
const ORDEM = ['prado', 'bosque_sussurrante', 'costa_das_conchas', 'pantano_das_ninfeias', 'colinas_de_algodao', 'dunas_douradas', 'oasis_das_palmeiras', 'canion_vermelho', 'ruinas_do_sol', 'templo_soterrado', 'trilha_nevada', 'bosque_de_pinheiros', 'lago_congelado', 'caverna_cristal_gelo', 'cume_da_nevasca', 'campos_de_cinza', 'rio_de_lava', 'forjas_esquecidas', 'cratera_fumegante', 'coracao_do_vulcao', 'pontes_de_nuvem', 'jardins_suspensos', 'ruinas_estelares', 'bosque_de_cristal', 'trono_da_aurora'];
const MAPAS = ORDEM.map((id) => JSON.parse(readFileSync(new URL(`../src/data/maps/${id}.json`, import.meta.url), 'utf8')));

const look = { sex: 'F', hairStyle: 0, hairColor: '#f29bb6', eyeColor: '#7a5ad0', skin: '#ffd9bf', outfit: '#7fa8dc' } as const;
const SEG = 1200; // 3 sorteios de 20 min = 1 hora por classe e mapa
const SEEDS = [1, 2, 3];
const classes = TALENTOS.linhas.map((l) => l.id);

function farmar(p: Personagem, mapa: MapaFarm, seed: number) {
  const rng = new Rng(seed);
  const f = novoFarm({ id: mapa.id, monstros: mapa.monstros }, p);
  let mortes = 0, quedas = 0, xp = 0;
  const nivel = p.nivel;
  for (let t = 0; t < SEG; t++) {
    p.nivel = nivel;
    for (const ev of avancarFarm(f, p, 1, rng)) {
      if (ev.tipo === 'derrotou') { mortes++; xp += ev.xp; }
      if (ev.tipo === 'caiu') quedas++;
    }
  }
  return { mortes, quedas, xp };
}

const args = process.argv.slice(2);
const refinos = args.includes('--so-drops') ? [0] : [0, 4];
console.log('\nFim da região → mapa | refino | classe: s/monstro · quedas/h');
for (let r = 1; r < 5; r++) {
  const nivel = r * 20;
  const ultimo = MAPAS[r * 5 - 1];
  const proximo = MAPAS[r * 5];
  if (!proximo) break;
  for (const ref of refinos) {
    const antes: Record<string, number> = {};
    for (const mapa of [ultimo, proximo]) {
      const linhas: string[] = [];
      let ok = true;
      for (const c of classes) {
        let mortes = 0, quedas = 0;
        for (const seed of SEEDS) {
          const p = criarBot(nivel, c, new Rng(nivel + c.length + seed), { ...look }, 99);
          for (const it of Object.values(p.equipado)) if (it) it.refino = ref;
          p.opcoes.pocaoAuto = 0;
          const r = farmar(p, mapa as unknown as MapaFarm, nivel * 31 + ref + seed * 1000);
          mortes += r.mortes; quedas += r.quedas;
        }
        const s = { seg: mortes ? (SEG * SEEDS.length) / mortes : Infinity, quedasH: (quedas * 3600) / (SEG * SEEDS.length) };
        if (mapa === ultimo) antes[c] = s.seg;
        else if (s.quedasH > 1 || s.seg > antes[c] * 1.3) ok = false;
        linhas.push(`${c} ${s.seg.toFixed(1)}s·${s.quedasH.toFixed(1)}`);
      }
      const tag = mapa === ultimo ? '   ' : ok ? 'OK ' : 'RUIM';
      console.log(`${tag} Nv ${nivel} → ${mapa.nome.padEnd(22)} | +${ref} | ${linhas.join('  ')}`);
    }
  }
}
console.log('');
