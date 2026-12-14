/**
 * SIMULAÇÃO DAS MASMORRAS NOVAS (Insana e Abissal) e da Mítica+ alta, com os
 * perfis de jogador (src/core/perfil.ts). Rode com: npm run sim:sets
 * Mostra o Poder médio, a taxa de vitória e o tempo, com e sem set.
 */
import { novaArena, avancarArena, defender, pegarOrbe, configMasmorra, configMitica, chanceDivina, type ConfigArena } from '../src/core/arena.ts';
import { pontosDePoder } from '../src/core/formulas.ts';
import { jogadorDoPerfil, CLASSES } from '../src/core/perfil.ts';
import { criarItem, ITENS } from '../src/core/items.ts';
import { SETS } from '../src/core/sets.ts';
import { classeDe, habilidadesAprendidas, LINHA, maxAtivas } from '../src/core/talentos.ts';
import { Rng } from '../src/core/rng.ts';
import type { Encaixe, Personagem } from '../src/core/types.ts';

function vestirSet(p: Personagem, raridade: string) {
  const linhas = classeDe(p).linhas;
  const s = Object.values(SETS).find((x) => x.raridade === raridade && (!x.classe || linhas.includes(x.classe)))!;
  for (const id of s.pecas) {
    const enc = ITENS[id].encaixe === 'acessorio' ? 'acessorio1' : (ITENS[id].encaixe as Encaixe);
    const velho = p.equipado[enc];
    const it = criarItem(p, id, true);
    it.refino = velho?.refino ?? 0;
    it.despertar = velho?.despertar ?? 0;
    it.runas = velho?.runas;
    p.equipado[enc] = it;
  }
}

function vestirDivina(p: Personagem) {
  const armas = classeDe(p).linhas.flatMap((l) => LINHA[l].armas);
  const d = Object.values(ITENS).find((x) => x.raridade === 'divino' && x.arma && armas.includes(x.arma))!;
  const velho = p.equipado.arma;
  const it = criarItem(p, d.id, true);
  it.refino = velho?.refino ?? 0;
  it.despertar = velho?.despertar ?? 0;
  it.runas = velho?.runas;
  p.equipado.arma = it;
  if (d.duasMaos) delete p.equipado.secundaria;
  // a 5ª ativa: liga a que estiver aprendida e fora
  const todas = habilidadesAprendidas(p).map((h) => h.id);
  p.habAtivas = todas.slice(0, maxAtivas(p));
}

function testa(nome: string, perfil: number, nivel: number, mk: () => ConfigArena, set?: string, n = 18) {
  let v = 0, t = 0, pd = 0;
  for (let r = 0; r < n; r++) {
    const rng = new Rng(900 + r);
    const p = jogadorDoPerfil(perfil, nivel, CLASSES[r % CLASSES.length], r);
    if (set) vestirSet(p, set.replace('+divina', ''));
    if (set?.includes('divina')) vestirDivina(p);
    p.aventuras = { vencidas: {}, miticaMax: 0, torreMax: 0 };
    pd += pontosDePoder(p);
    const a = novaArena(p, mk(), rng);
    let s = 0;
    while (!a.fim && s < 900) {
      const evs = avancarArena(a, p, 0.1, rng);
      s += 0.1;
      for (const e of evs) {
        if (e.tipo === 'carga' && rng.next() < 0.6) avancarArena(a, p, 0.5, rng), defender(a);
        if (e.tipo === 'orbe') pegarOrbe(a);
      }
    }
    if (a.fim === 'vitoria') (v++, (t += a.t));
  }
  console.log(`${nome.padEnd(22)} perfil ${perfil} Nv.${String(nivel).padStart(3)} ${(set ? 'set ' + set : 'sem set').padEnd(20)} poder ${String(Math.round(pd / n)).padStart(6)}  vitórias ${String(Math.round((100 * v) / n)).padStart(3)}%  tempo ${(v ? t / v : 0).toFixed(0).padStart(4)} s`);
}

declare const process: { argv: string[] };
const arg = process.argv.slice(2);
const so = arg[0];
if (!so || so === 'masmorra') {
  for (const [pf, nv] of [[2, 40], [3, 45]] as const) testa('Difícil', pf, nv, () => configMasmorra('toca_do_berossauro', 'dificil'));
  for (const [pf, nv, set] of [[3, 70], [4, 70], [4, 75], [4, 75, 'raro'], [5, 80]] as [number, number, string?][]) testa('Insana', pf, nv, () => configMasmorra('toca_do_berossauro', 'insana'), set);
  for (const [pf, nv, set] of [[4, 90], [5, 90], [5, 90, 'epico'], [5, 95, 'epico'], [5, 99, 'lendario']] as [number, number, string?][]) testa('Abissal', pf, nv, () => configMasmorra('toca_do_berossauro', 'abissal'), set);
}
if (!so || so === 'mitica') {
  for (const [k, nv, set] of [[10, 70, undefined], [15, 85, 'epico'], [20, 90, 'epico'], [25, 95, 'lendario'], [30, 99, 'lendario'], [15, 99, 'lendario'], [15, 99, 'lendario+divina'], [20, 99, 'lendario+divina'], [25, 99, 'lendario+divina']] as [number, number, string?][]) {
    testa(`Mítica +${k} (${(chanceDivina(k) * 100).toFixed(2)}%)`, 5, nv, () => configMitica(k), set);
  }
}
