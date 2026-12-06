// Gerador dos equipamentos LENDÁRIOS (1 por faixa, entre o Épico e o Mítico).
// Idempotente. Rode na pasta do projeto: node scripts/gerar-lendarios.cjs
// Status: os do item comum do mesmo tipo e faixa × 2,45 (o Épico é ×2,1 e o Mítico ×2,8), mais 2 extras.
const fs = require('fs');
const ler = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const gravar = (f, o) => fs.writeFileSync(f, JSON.stringify(o, null, 2) + '\n');
const I = ler('src/data/items.json');
const M = ler('src/data/monsters.json');
const B = ler('src/data/balance.json');
const F = B.loot.faixas;
const MULT = 2.45;
const DONO = 0.00015; // chance no monstro dono (o Épico é 0,0004)

const L = [
  { nv: 1, id: 'machado_do_primeiro_lenhador', nome: 'Machado do Primeiro Lenhador', tipo: { arma: 'machado' }, icone: '🪓', extra: { FOR: 1, VIT: 1 }, desc: 'Derrubou a primeira árvore do reino. A árvore pediu desculpas.' },
  { nv: 8, id: 'maca_do_sino_da_floresta', nome: 'Maça do Sino da Floresta', tipo: { arma: 'maca' }, icone: '🔔', extra: { INT: 1, VIT: 1 }, desc: 'Cada golpe toca uma nota que acalma os amigos.' },
  { nv: 15, id: 'sabre_das_mares', nome: 'Sabre das Marés', tipo: { arma: 'espada1m' }, icone: '🗡️', extra: { FOR: 1, AGI: 1 }, desc: 'Sobe e desce como a maré, sem nunca errar o tempo.' },
  { nv: 25, id: 'capa_da_miragem_dourada', nome: 'Capa da Miragem Dourada', tipo: { encaixe: 'capa' }, icone: '🧣', extra: { AGI: 1, SOR: 1 }, desc: 'Quem tenta acertar você acerta só a miragem.' },
  { nv: 35, id: 'armadura_do_sol_nascente', nome: 'Armadura do Sol Nascente', tipo: { encaixe: 'corpo' }, icone: '🛡️', extra: { VIT: 1, FOR: 1 }, desc: 'Brilha mais forte a cada manhã.' },
  { nv: 45, id: 'arco_da_aurora_boreal', nome: 'Arco da Aurora Boreal', tipo: { arma: 'arco' }, icone: '🏹', extra: { DES: 1, AGI: 1 }, desc: 'As flechas deixam um rastro de luz verde no céu.' },
  { nv: 55, id: 'anel_do_coracao_de_gelo', nome: 'Anel do Coração de Gelo', tipo: { encaixe: 'acessorio' }, icone: '💍', extra: { INT: 1, VIT: 1 }, desc: 'Frio por fora, quentinho por dentro.' },
  { nv: 65, id: 'cajado_do_magma_eterno', nome: 'Cajado do Magma Eterno', tipo: { arma: 'cajado' }, icone: '🔥', extra: { INT: 1, DES: 1 }, desc: 'Nunca esfria. Cuidado ao guardar na mochila.' },
  { nv: 75, id: 'botas_do_passo_de_fenix', nome: 'Botas do Passo de Fênix', tipo: { encaixe: 'botas' }, icone: '👢', extra: { AGI: 1, SOR: 1 }, desc: 'Cada passo deixa uma faísca que renasce.' },
  { nv: 85, id: 'coroa_das_nuvens', nome: 'Coroa das Nuvens', tipo: { encaixe: 'cabeca' }, icone: '👑', extra: { INT: 1, SOR: 1 }, desc: 'Leve como uma nuvem, pesada de responsabilidade.' },
  { nv: 95, id: 'lamina_do_amanhecer_final', nome: 'Lâmina do Amanhecer Final', tipo: { arma: 'espada2m' }, icone: '⚔️', extra: { FOR: 1, DES: 1 }, desc: 'Forjada com a última luz do Trono da Aurora.' },
];

I.lista = I.lista.filter((x) => !(x.tipo === 'equip' && x.raridade === 'lendario'));
for (const m of M.lista) m.drops = (m.drops ?? []).filter((d) => !L.some((l) => l.id === d.item));
const P = (nv) => nv + 4; // mesma escala do gerador dos itens 1–99
for (const l of L) {
  const base = I.lista.find((x) => x.tipo === 'equip' && x.raridade === 'comum' && x.nivelMin === l.nv && (l.tipo.arma ? x.arma === l.tipo.arma : x.encaixe === l.tipo.encaixe && !x.arma));
  if (!base) throw new Error('sem comum para ' + l.id);
  const bonus = {};
  for (const [k, v] of Object.entries(base.bonus)) bonus[k] = Number.isInteger(v) ? Math.round(v * MULT) : Math.round(v * MULT * 1000) / 1000;
  // 2 atributos extras do tamanho dos do Épico
  for (const k of Object.keys(l.extra)) bonus[k] = (bonus[k] ?? 0) + Math.max(3, Math.round(P(l.nv) * 0.09 * MULT));
  const epico = I.lista.find((x) => x.tipo === 'equip' && x.raridade === 'epico' && x.nivelMin === l.nv && !x.exclusivo);
  const item = { id: l.id, nome: l.nome, tipo: 'equip', raridade: 'lendario', icone: l.icone, encaixe: base.encaixe, ...(base.arma ? { arma: base.arma } : {}), ...(base.duasMaos ? { duasMaos: true } : {}), nivelMin: l.nv, bonus, venda: Math.round((epico?.venda ?? base.venda * 5) * 1.4), descricao: l.desc };
  I.lista.push(item);
  // monstro dono: o comum mais forte da faixa
  const faixa = F.indexOf(l.nv) + 1;
  const dono = M.lista.filter((m) => m.faixa === faixa && !m.chefe).sort((a, b) => b.nivel - a.nivel)[0];
  dono.drops.push({ item: l.id, chance: DONO });
  console.log(l.nv, l.nome, JSON.stringify(bonus), '· dono', dono.nome);
}
gravar('src/data/items.json', I);
gravar('src/data/monsters.json', M);
