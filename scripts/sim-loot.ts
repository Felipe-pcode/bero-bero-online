/**
 * SIMULAÇÃO DE DROPS
 * Rode com:  npm run sim:loot
 *
 * Coloca um personagem do nível recomendado em cada mapa para farmar 24 h
 * (motor de luta real, com drops, poções e pity) e mostra o que caiu por hora.
 * Sem venda automática e com mochila "infinita", para contar tudo.
 */
import { novoPersonagem, alocarAutomatico, pontosAteNivel } from '../src/core/character.ts';
import { novoFarm, avancarFarm } from '../src/core/farm.ts';
import { B } from '../src/core/formulas.ts';
import { ITENS } from '../src/core/items.ts';
import { Rng } from '../src/core/rng.ts';
import prado from '../src/data/maps/prado.json' with { type: 'json' };
import bosque from '../src/data/maps/bosque_sussurrante.json' with { type: 'json' };
import costa from '../src/data/maps/costa_das_conchas.json' with { type: 'json' };
import pantano from '../src/data/maps/pantano_das_ninfeias.json' with { type: 'json' };
import colinas from '../src/data/maps/colinas_de_algodao.json' with { type: 'json' };
import type { MapaFarm } from '../src/core/types.ts';

const HORAS = 24;
(B.mochila as { espacos: number }).espacos = 1e9;
const look = { sex: 'F', hairStyle: 0, hairColor: '#f29bb6', eyeColor: '#7a5ad0', skin: '#ffd9bf', outfit: '#7fa8dc' } as const;

for (const [mapa, nivel] of [[prado, 5], [bosque, 12], [costa, 20], [pantano, 30], [colinas, 40]] as [MapaFarm & { nome: string }, number][]) {
  const p = novoPersonagem('Sim', { ...look });
  p.nivel = nivel;
  p.pontosLivres = pontosAteNivel(nivel);
  alocarAutomatico(p);
  p.estoque.pocao_pequena = 0;
  const farm = novoFarm({ id: mapa.id, monstros: mapa.monstros, miniBoss: mapa.miniBoss }, p);
  const rng = new Rng(nivel * 31337);
  const cont: Record<string, number> = {};
  let mortes = 0;
  let quedas = 0;
  let pity = 0;
  let chefes = 0;
  let fugas = 0;
  for (let t = 0; t < HORAS * 3600; t += 60) {
    p.nivel = nivel;
    for (const ev of avancarFarm(farm, p, 60, rng)) {
      if (ev.tipo === 'derrotou') { mortes++; if (ev.monstro.def.chefe) chefes++; }
      if (ev.tipo === 'chefeFugiu') fugas++;
      if (ev.tipo === 'caiu') quedas++;
      if (ev.tipo === 'drop') {
        const r = ITENS[ev.item.id].raridade;
        cont[r] = (cont[r] ?? 0) + 1;
        if (ev.pity) pity++;
      }
      if (ev.tipo === 'estoque') cont[ev.id] = (cont[ev.id] ?? 0) + 1;
    }
  }
  const h = (n = 0) => (n / HORAS).toFixed(n / HORAS < 1 ? 2 : 1);
  console.log(`\n${mapa.nome} (personagem nível ${nivel}, ${HORAS} h de farm)`);
  console.log(`  monstros/h ${h(mortes)}   quedas/h ${h(quedas)}   zeny/h ${h(p.zeny)}`);
  console.log(`  equipamentos/h: comum ${h(cont.comum)} · incomum ${h(cont.incomum)} · raro ${h(cont.raro)} · épico ${h(cont.epico)}   (raros garantidos pelo pity: ${pity})`);
  console.log(`  por hora: fragmento mítico ${h(cont.fragmento_mitico)} · vela ${h(cont.vela_da_verdade)} · poção ${h(cont.pocao_pequena)}`);
  if (mapa.miniBoss) console.log(`  Mini Boss: ${chefes} derrotados e ${fugas} fugiram em ${HORAS} h (${h(chefes)}/h)`);
  const fr = (cont.fragmento_mitico ?? 0) / HORAS;
  console.log(`  tempo para juntar ${B.loot.fragmentosParaMitico} fragmentos: ~${fr > 0 ? (B.loot.fragmentosParaMitico / fr).toFixed(0) : '∞'} h de farm`);
}
