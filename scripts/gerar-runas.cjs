// Gerador das runas (uma por monstro). Rode na pasta do projeto: node scripts/gerar-runas.cjs
// Cria as runas (uma por monstro), a região de cada monstro e o drop das runas.
// Idempotente: apaga o que já existe de runa antes. Rode na pasta do projeto.
const fs = require('fs');
const ler = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const gravar = (f, o) => fs.writeFileSync(f, JSON.stringify(o, null, 2) + '\n');
const ORDEM = ['prado','bosque_sussurrante','costa_das_conchas','pantano_das_ninfeias','colinas_de_algodao','dunas_douradas','oasis_das_palmeiras','canion_vermelho','ruinas_do_sol','templo_soterrado','trilha_nevada','bosque_de_pinheiros','lago_congelado','caverna_cristal_gelo','cume_da_nevasca','campos_de_cinza','rio_de_lava','forjas_esquecidas','cratera_fumegante','coracao_do_vulcao','pontes_de_nuvem','jardins_suspensos','ruinas_estelares','bosque_de_cristal','trono_da_aurora'];
const B = ler('src/data/balance.json');
const I = ler('src/data/items.json');
const M = ler('src/data/monsters.json');
const reg = {};
ORDEM.forEach((id, i) => {
  const m = ler(`src/data/maps/${id}.json`);
  const r = 1 + Math.floor(i / 5);
  for (const x of m.monstros) reg[x.id] ??= r;
  if (m.miniBoss) reg[m.miniBoss.id] ??= r;
});
// chefes que só aparecem pelo covil (boss do mapa 5) — pega pelo nível
for (const m of M.lista) if (!reg[m.id] && m.chefe) reg[m.id] = Math.min(5, Math.ceil((m.nivel - 2) / 20));

// Valor da runa COMUM; as outras raridades multiplicam. Não depende do nível do monstro.
const BASE = { ataque: 8, ataqueMagico: 8, hp: 80, defesa: 6, defesaMagica: 6, precisao: 6, esquiva: 6, FOR: 2, INT: 2, VIT: 2, AGI: 2, DES: 2, SOR: 2, chanceCritico: 0.006, danoCritico: 0.02 };
const MULT = { comum: 1, incomum: 1.6, raro: 2.4, epico: 3.4, lendario: 4.6 };
const valor = (k, r) => (k === 'chanceCritico' || k === 'danoCritico' ? Math.round(BASE[k] * MULT[r] * 1000) / 1000 : Math.round(BASE[k] * MULT[r]));
const CICLO = ['ataque', 'hp', 'ataqueMagico', 'defesa', 'FOR', 'INT', 'VIT', 'chanceCritico', 'AGI', 'DES', 'esquiva', 'defesaMagica', 'precisao', 'SOR', 'danoCritico'];
// Raridade SORTEADA uma vez por monstro (semente fixa), sem olhar nível nem região:
// de cada 15 monstros comuns, 5 runas comuns, 4 incomuns, 3 raras, 2 épicas e 1 lendária.
// O bônus também é sorteado; cada raridade tem um pouco de cada bônus.
const PROP = [['comum', 5], ['incomum', 4], ['raro', 3], ['epico', 2], ['lendario', 1]];
let semente = 20261205;
const aleat = () => ((semente = (semente * 1103515245 + 12345) % 2147483648) / 2147483648);
// Míticas: só Mini Boss e Boss
const MINI = [{ hp: 600, defesa: 45, VIT: 12 }, { esquiva: 45, AGI: 12, chanceCritico: 0.03 }, { precisao: 45, DES: 12, danoCritico: 0.1 }, { defesaMagica: 45, INT: 12, hp: 400 }, { ataque: 50, FOR: 12, hp: 400 }];
const BOSS = [null, { ataque: 70, ataqueMagico: 70, chanceCritico: 0.03 }, { hp: 800, defesa: 50, defesaMagica: 50 }, { FOR: 14, INT: 14, danoCritico: 0.12 }, { ataque: 60, ataqueMagico: 60, AGI: 10, DES: 10 }];
const VENDA = { comum: 30, incomum: 80, raro: 200, epico: 500, lendario: 1500, mitico: 5000 };

I.lista = I.lista.filter((x) => x.tipo !== 'runa');
const normais = M.lista.filter((m) => reg[m.id] && !m.chefe).sort((x, y) => x.id.localeCompare(y.id));
for (let k = normais.length - 1; k > 0; k--) { const j = Math.floor(aleat() * (k + 1)); [normais[k], normais[j]] = [normais[j], normais[k]]; }
const totalP = PROP.reduce((t, [, q]) => t + q, 0);
const sorteio = {};
let k = 0;
for (const [r, q] of PROP) {
  const n = r === 'lendario' ? normais.length - k : Math.round((normais.length * q) / totalP);
  for (let i = 0; i < n; i++, k++) sorteio[normais[k].id] = { raridade: r, st: CICLO[k % CICLO.length] };
}
const novas = [];
for (let r = 1; r <= 5; r++) {
  for (const m of M.lista.filter((x) => reg[x.id] === r).sort((x, y) => x.nivel - y.nivel)) {
    m.regiao = r;
    m.drops = (m.drops ?? []).filter((d) => !d.item.startsWith('runa_'));
    let bonus, raridade;
    if (m.chefe === 'boss') { bonus = BOSS[r - 1]; raridade = 'mitico'; }
    else if (m.chefe === 'mini') { bonus = MINI[r - 1]; raridade = 'mitico'; }
    else { raridade = sorteio[m.id].raridade; const st = sorteio[m.id].st; bonus = { [st]: valor(st, raridade) }; }
    const id = `runa_${m.id}`;
    novas.push({ id, nome: `Runa ${m.nome}`, tipo: 'runa', raridade, icone: '🔮', nivelMin: 1, bonus, venda: VENDA[raridade], descricao: 'Engate num equipamento com a Encantadora Runa, na Capital (Cidade Aurora). Serve em qualquer nível.' });
    m.drops.push({ item: id, chance: B.runas.chance[raridade] });
  }
}
I.lista.push(...novas);
gravar('src/data/items.json', I);
gravar('src/data/monsters.json', M);
console.log('runas', novas.length, 'sem regiao', M.lista.filter((m) => !m.regiao).map((m) => m.id));
