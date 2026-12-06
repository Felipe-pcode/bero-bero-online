// Gera ITENS.md (a tabela de itens e drops) a partir dos dados do jogo.
// Rode de novo sempre que mudar items.json, monsters.json ou balance.json:
//   node scripts/doc-itens.cjs
const fs = require('fs');
const path = require('path');
const raiz = path.join(__dirname, '..');
const ler = (f) => JSON.parse(fs.readFileSync(path.join(raiz, f), 'utf8'));
const I = ler('src/data/items.json').lista;
const M = ler('src/data/monsters.json').lista;
const B = ler('src/data/balance.json');
const L = B.loot;
const F = L.faixas;
const ITEM = Object.fromEntries(I.map((x) => [x.id, x]));

// mapa de cada monstro (pelos JSONs de mapa)
const pasta = path.join(raiz, 'src/data/maps');
const ONDE = {};
for (const f of fs.readdirSync(pasta)) {
  const m = JSON.parse(fs.readFileSync(path.join(pasta, f), 'utf8'));
  for (const x of m.monstros ?? []) (ONDE[x.id] ??= []).push(m.nome);
  if (m.miniBoss) (ONDE[m.miniBoss.id] ??= []).push(m.nome);
}

const RAR = { comum: 'Comum', incomum: 'Incomum', raro: 'Raro', epico: 'Épico', lendario: 'Lendário', mitico: 'Mítico' };
const TIPO = { espada2m: 'Montante (2 mãos)', machado: 'Machado (2 mãos)', cajado: 'Cajado (2 mãos)', maca: 'Maça', espada1m: 'Espada', arco: 'Arco (2 mãos)', adaga: 'Adaga', secundaria: 'Escudo', cabeca: 'Cabeça', corpo: 'Armadura', capa: 'Capa', botas: 'Botas', acessorio: 'Acessório' };
const NOME_B = { ataque: 'Atq', ataqueMagico: 'Atq.Mág', defesa: 'Def', defesaMagica: 'Def.Mág', hp: 'Vida', precisao: 'Precisão', esquiva: 'Esquiva', chanceCritico: 'Crít', danoCritico: 'Dano Crít', FOR: 'FOR', VIT: 'VIT', AGI: 'AGI', DES: 'DES', INT: 'INT', SOR: 'SOR' };
const pct = (x) => `${(x * 100).toLocaleString('pt-BR', { maximumFractionDigits: 3 })}%`;
const fmtChance = (c) => pct(c) + (c < 1 ? ` (1 em ${Math.round(1 / c).toLocaleString('pt-BR')})` : '');
const bonus = (b) => Object.entries(b ?? {}).map(([k, v]) => `${NOME_B[k] ?? k} ${k === 'chanceCritico' || k === 'danoCritico' ? '+' + pct(v) : '+' + v}`).join(' · ');
const tipoDe = (x) => TIPO[x.arma ?? x.encaixe] ?? x.encaixe;
const faixaItem = (x) => F.filter((f) => f <= (x.nivelMin ?? 1)).length;
const quem = {};
for (const m of M) for (const d of m.drops ?? []) (quem[d.item] ??= []).push({ m, c: d.chance });
const nomeMonstro = (m) => `${m.nome} (Nv ${m.nivel}${m.chefe === 'boss' ? ', Boss' : m.chefe === 'mini' ? ', Mini Boss' : ''})`;
const monstrosDaFaixa = (f) => M.filter((m) => m.faixa === f && !m.chefe);
const faixaTxt = (f) => {
  const ms = monstrosDaFaixa(f);
  if (!ms.length) return '—';
  const nv = ms.map((m) => m.nivel);
  return `Nv ${Math.min(...nv)} a ${Math.max(...nv)} (${ms.length} monstros)`;
};

const out = [];
const p = (s = '') => out.push(s);
p('# Itens e drops do nível 1 ao 99');
p();
p('> Gerado a partir dos dados do jogo por `node scripts/doc-itens.cjs`. Não edite à mão: mude os JSON e rode de novo.');
p();
p('## 1. Como um monstro derruba itens');
p();
p('A cada monstro derrotado, o jogo sorteia, nesta ordem:');
p();
p('1. **Itens próprios do monstro** (a lista dele): o material de refino (30%) e, às vezes, um equipamento especial (veja a seção 4).');
p('2. **Um equipamento da faixa do monstro**, no máximo um, do mais raro para o mais comum:');
p();
p('| Raridade | Chance por monstro | Em média |');
p('|---|---|---|');
for (const [r, c] of Object.entries(L.chances)) p(`| ${RAR[r]} | ${pct(c)} | 1 a cada ${Math.round(1 / c).toLocaleString('pt-BR')} monstros |`);
p();
p(`3. **Extras de qualquer monstro:** Fragmento Mítico ${pct(L.fragmentoChance)}, Vela da Verdade ${pct(L.velaChance)} e uma poção ${pct(L.pocaoChance)}. A poção acompanha o nível do monstro: Pequena até o Nv 19, Média do 20 ao 39, Grande do 40 ao 69 e Enorme do 70 em diante.`);
p();
p(`**Contador de azar (pity):** cada monstro sem item Raro ou melhor soma 1. Depois de ${L.pityInicio} monstros, a chance de Raro e Épico vai subindo até ×${L.pityMultMax}. Em ${L.pityGarantido} monstros cai um Raro com certeza.`);
p();
p('**Raro, Épico, Lendário e Mítico** caem *não identificados*: use uma Vela da Verdade para ver os status. Há 1 Lendário por faixa.');
p();
p(`**Míticos:** não caem de monstros. Junte ${L.fragmentosParaMitico} Fragmentos Míticos na Mochila para formar um, sorteado na geração mais alta que você já pode usar (Nv 1–10, 40, 70 ou 95).`);
p();
p('**Masmorra, Torre e Mítica+:** o baú do fim sorteia um equipamento da faixa do nível da aventura, com mais chance de ser da sua classe.');
p();
p('## 2. Faixas de equipamento');
p();
p('Cada monstro derruba os equipamentos de **uma faixa**. Acima do nível 40, é a faixa mais alta que não passa do nível do monstro + 2.');
p();
p('| Faixa | Nível dos itens | Monstros que derrubam | Itens da faixa |');
p('|---|---|---|---|');
F.forEach((nv, k) => {
  const f = k + 1;
  const n = I.filter((x) => x.tipo === 'equip' && !x.exclusivo && x.nivelMin === nv);
  const cont = ['comum', 'incomum', 'raro', 'epico', 'lendario'].map((r) => `${n.filter((x) => x.raridade === r).length} ${RAR[r].toLowerCase()}`).join(', ');
  p(`| ${f} | ${nv} | ${faixaTxt(f)} | ${cont} |`);
});
p();
p('## 3. Equipamentos comuns (loja e drop)');
p();
p('Os comuns caem de **qualquer monstro da faixa** e também são **vendidos na loja** (preço = 5× o valor de venda). Há um de cada tipo por faixa.');
p();
for (const nv of F) {
  const lista = I.filter((x) => x.tipo === 'equip' && x.raridade === 'comum' && x.nivelMin === nv);
  if (!lista.length) continue;
  p(`### Nível ${nv}`);
  p();
  p('| Item | Tipo | Status | Loja | Venda |');
  p('|---|---|---|---|---|');
  for (const x of lista) p(`| ${x.icone} ${x.nome} | ${tipoDe(x)} | ${bonus(x.bonus)} | ${x.compra?.toLocaleString('pt-BR') ?? '—'} z | ${x.venda.toLocaleString('pt-BR')} z |`);
  p();
}
p('## 4. Equipamentos especiais (Incomum, Raro, Épico e Lendário)');
p();
p('Caem de **qualquer monstro da faixa** pelas chances da seção 1 e, com uma chance própria maior, do **monstro dono** do item. Não são vendidos na loja.');
p();
for (const nv of F) {
  const lista = I.filter((x) => x.tipo === 'equip' && !x.exclusivo && ['incomum', 'raro', 'epico', 'lendario'].includes(x.raridade) && x.nivelMin === nv);
  if (!lista.length) continue;
  p(`### Nível ${nv}`);
  p();
  p('| Item | Raridade | Tipo | Status | Monstro dono (chance) |');
  p('|---|---|---|---|---|');
  for (const x of lista) {
    const q = (quem[x.id] ?? []).map(({ m, c }) => `${nomeMonstro(m)}, ${fmtChance(c)}`).join('; ') || 'só pela faixa';
    p(`| ${x.icone} ${x.nome} | ${RAR[x.raridade]} | ${tipoDe(x)} | ${bonus(x.bonus)} | ${q} |`);
  }
  p();
}
p('## 5. Itens exclusivos dos chefes');
p();
p('Só caem do chefe indicado (nunca de outros monstros nem de baús).');
p();
p('| Item | Raridade | Tipo | Nv | Status | Quem derruba |');
p('|---|---|---|---|---|---|');
for (const x of I.filter((x) => x.exclusivo)) {
  const q = (quem[x.id] ?? []).map(({ m, c }) => `${nomeMonstro(m)}, ${fmtChance(c)}`).join('; ');
  p(`| ${x.icone} ${x.nome} | ${RAR[x.raridade]} | ${tipoDe(x)} | ${x.nivelMin} | ${bonus(x.bonus)} | ${q} |`);
}
p();
p('## 6. Míticos (50 Fragmentos Míticos)');
p();
p('| Item | Geração | Tipo | Status |');
p('|---|---|---|---|');
for (const x of I.filter((x) => x.raridade === 'mitico' && x.tipo === 'equip')) p(`| ${x.icone} ${x.nome} | Nv ${x.nivelMin <= 10 ? '1–10' : x.nivelMin} | ${tipoDe(x)} | ${bonus(x.bonus)} |`);
p();
p('## 7. Consumíveis');
p();
p('| Item | Efeito | Nv | Loja | Onde mais |');
p('|---|---|---|---|---|');
const ondeCons = { pocao_pequena: 'Drop de monstros Nv 1–19; kit inicial', pocao_media: 'Drop de monstros Nv 20–39', pocao_grande: 'Drop de monstros Nv 40–69', pocao_enorme: 'Drop de monstros Nv 70+', vela_da_verdade: `Drop de qualquer monstro (${pct(L.velaChance)})` };
for (const x of I.filter((x) => x.tipo === 'consumivel')) p(`| ${x.icone} ${x.nome} | ${x.descricao ?? ''} | ${x.nivelMin ?? 1} | ${x.compra?.toLocaleString('pt-BR') ?? '—'} z | ${ondeCons[x.id] ?? 'Só na loja'} |`);
p();
p('## 8. Materiais de refino (um por monstro)');
p();
p('Cada monstro comum derruba o seu material com 30% de chance. O refino de um item aceita materiais da faixa dele ou de faixas acima. Os chefes derrubam um material especial (100%).');
p();
p('| Monstro | Nv | Faixa | Onde | Material | Venda |');
p('|---|---|---|---|---|---|');
for (const m of [...M].sort((a, b) => a.nivel - b.nivel)) {
  const mats = (m.drops ?? []).filter((d) => ITEM[d.item]?.tipo === 'material');
  for (const d of mats) p(`| ${m.nome}${m.chefe ? (m.chefe === 'boss' ? ' (Boss)' : ' (Mini Boss)') : ''}${m.agressivo ? ' ⚔️' : ''} | ${m.nivel} | ${m.faixa} | ${(ONDE[m.id] ?? []).join(', ')} | ${ITEM[d.item].icone} ${ITEM[d.item].nome} (${pct(d.chance)}) | ${ITEM[d.item].venda} z |`);
}
p();
p('⚔️ = ataca sozinho.');
p();
p('## 9. Runas (uma por monstro)');
p();
p(`Todo monstro derruba a runa dele. A raridade é fixa por monstro: nos monstros comuns vai de Comum a Lendário (os mais fortes da região têm as mais raras); as **Míticas** só caem de Mini Boss e Boss. O valor **não depende do nível**: a runa de um monstro do Prado serve igual no Nv 99. Todo equipamento tem **${B.runas.encaixes} encaixes**; a Encantadora Runa (Capital) engata. Tirar uma runa na Encantadora devolve ela ao estoque.`);
p();
p('| Raridade | Chance por monstro | Custo para engatar |');
p('|---|---|---|');
for (const [r, c] of Object.entries(B.runas.chance)) p(`| ${RAR[r]} | ${fmtChance(c)} | ${B.runas.custo[r].toLocaleString('pt-BR')} z |`);
p();
p('| Runa | Raridade | Bônus | Monstro | Onde |');
p('|---|---|---|---|---|');
for (const x of I.filter((x) => x.tipo === 'runa')) {
  const m = M.find((y) => 'runa_' + y.id === x.id);
  p(`| ${x.icone} ${x.nome} | ${RAR[x.raridade]} | ${bonus(x.bonus)} | ${m ? nomeMonstro(m) : ''} | ${m ? (ONDE[m.id] ?? []).join(', ') : ''} |`);
}
p();
const total = { runa: I.filter((x) => x.tipo === 'runa').length, equip: I.filter((x) => x.tipo === 'equip').length, consumivel: I.filter((x) => x.tipo === 'consumivel').length, material: I.filter((x) => x.tipo === 'material').length };
p(`**Total:** ${total.equip} equipamentos, ${total.consumivel} consumíveis, ${total.material} materiais e ${total.runa} runas.`);
fs.writeFileSync(path.join(raiz, 'ITENS.md'), out.join('\n') + '\n');
console.log('ITENS.md:', out.length, 'linhas', total);
