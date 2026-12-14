/**
 * AJUSTE AUTOMÁTICO DOS CHEFES: para cada chefe, procura um fator (vida e
 * ataque juntos, mantendo a proporção) que coloca a luta na meta do
 * sim:regioes (mínimo de jogadores vence 70%–95%; com 1 a menos, no máximo 35%).
 * Rode com: node scripts/ajustar-chefes.ts [id do chefe]
 * Só mostra os números: copie para o monsters.json.
 */
import { CLASSES, lutadorDoChefe, novaLutaChefe, jogadoresDoChefe } from '../src/core/perfil.ts';
import { novoFarm, avancarFarm, MONSTROS } from '../src/core/farm.ts';
import { Rng } from '../src/core/rng.ts';
declare const process: { argv: string[] };

const LUTAS = 30;
function luta(m: (typeof MONSTROS)[string], n: number, seed: number) {
  const rng = new Rng(m.nivel * 977 + seed * 13 + n);
  const L = novaLutaChefe(m, Array.from({ length: n - 1 }, (_, k) => 'bot' + k), rng);
  for (const a of L.aliados) a.chega = rng.range(0, 3);
  const p = lutadorDoChefe(m, rng.pick(CLASSES), seed);
  const farm = novoFarm({ id: 'sim', monstros: [] }, p);
  farm.luta = L;
  farm.escolher = () => [m.id];
  for (let t = 0; t < 900; t += 0.5) for (const ev of avancarFarm(farm, p, 0.5, rng)) {
    if (ev.tipo === 'chefeVencido') return { v: true, t };
    if (ev.tipo === 'chefeVenceu') return { v: false, t };
  }
  return { v: false, t: 900 };
}
function medir(m: (typeof MONSTROS)[string], q: number) {
  let v = 0, t = 0;
  for (let k = 0; k < LUTAS; k++) { const x = luta(m, q, k); if (x.v) { v++; t += x.t; } }
  return { pct: Math.round((100 * v) / LUTAS), t: v ? Math.round(t / v) : 0 };
}
const so = process.argv[2];
for (const m of Object.values(MONSTROS).filter((x) => x.chefe && x.regiao && (!so || x.id === so))) {
  const hp0 = m.mult.hp, at0 = m.mult.ataque;
  const n = jogadoresDoChefe(m);
  // fator f: mais forte (>1) ou mais fraco (<1). Busca binária em log.
  let lo = 0.4, hi = 2.5, melhor = 1, res = medir(m, n);
  const alvo = 85;
  for (let it = 0; it < 9; it++) {
    const f = Math.sqrt(lo * hi);
    m.mult.hp = hp0 * f; m.mult.ataque = at0 * f;
    const r = medir(m, n);
    if (r.pct > alvo) lo = f; else hi = f;
    if (Math.abs(r.pct - alvo) <= Math.abs(res.pct - alvo) || it === 0) { melhor = f; res = r; }
  }
  m.mult.hp = hp0 * melhor; m.mult.ataque = at0 * melhor;
  const menos = medir(m, n - 1);
  const r2 = (x: number) => Math.round(x * 10) / 10;
  console.log(`${m.id.padEnd(20)} fator ${melhor.toFixed(2)}  hp ${r2(hp0 * melhor)} ataque ${r2(at0 * melhor)}  → ${n} jogadores ${res.pct}% em ${res.t} s · ${n - 1}: ${menos.pct}%`);
}
