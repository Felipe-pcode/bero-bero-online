# Itens e drops do nível 1 ao 99

> Gerado a partir dos dados do jogo por `node scripts/doc-itens.cjs`. Não edite à mão: mude os JSON e rode de novo.

## 1. Como um monstro derruba itens

A cada monstro derrotado, o jogo sorteia, nesta ordem:

1. **Itens próprios do monstro** (a lista dele): o material de refino (30%) e, às vezes, um equipamento especial (veja a seção 4).
2. **Um equipamento da faixa do monstro**, no máximo um, do mais raro para o mais comum:

| Raridade | Chance por monstro | Em média |
|---|---|---|
| Comum | 2% | 1 a cada 50 monstros |
| Incomum | 0,6% | 1 a cada 167 monstros |
| Raro | 0,06% | 1 a cada 1.667 monstros |
| Épico | 0,005% | 1 a cada 20.000 monstros |
| Lendário | 0,002% | 1 a cada 59.880 monstros |

3. **Extras de qualquer monstro:** Fragmento Mítico 0,05%, Vela da Verdade 0,08% e uma poção 1%. A poção acompanha o nível do monstro: Pequena até o Nv 19, Média do 20 ao 39, Grande do 40 ao 69 e Enorme do 70 em diante.

**Contador de azar (pity):** cada monstro sem item Raro ou melhor soma 1. Depois de 400 monstros, a chance de Raro e Épico vai subindo até ×6. Em 1500 monstros cai um Raro com certeza.

**Raro, Épico, Lendário e Mítico** caem *não identificados*: use uma Vela da Verdade para ver os status. Há 1 Lendário por faixa.

**Míticos:** não caem de monstros. Junte 50 Fragmentos Míticos na Mochila para formar um, sorteado na geração mais alta que você já pode usar (Nv 1–10, 40, 70 ou 95).

**Masmorra, Torre e Mítica+:** o baú do fim sorteia um equipamento da faixa do nível da aventura, com mais chance de ser da sua classe.

## 2. Faixas de equipamento

Cada monstro derruba os equipamentos de **uma faixa**. Acima do nível 40, é a faixa mais alta que não passa do nível do monstro + 2.

| Faixa | Nível dos itens | Monstros que derrubam | Itens da faixa |
|---|---|---|---|
| 1 | 1 | Nv 1 a 8 (6 monstros) | 14 comum, 4 incomum, 3 raro, 2 épico, 1 lendário |
| 2 | 8 | Nv 9 a 16 (6 monstros) | 14 comum, 4 incomum, 3 raro, 2 épico, 1 lendário |
| 3 | 15 | Nv 17 a 24 (6 monstros) | 14 comum, 4 incomum, 3 raro, 2 épico, 1 lendário |
| 4 | 25 | Nv 25 a 32 (6 monstros) | 14 comum, 4 incomum, 3 raro, 2 épico, 1 lendário |
| 5 | 35 | Nv 33 a 42 (8 monstros) | 14 comum, 4 incomum, 3 raro, 2 épico, 1 lendário |
| 6 | 45 | Nv 44 a 52 (7 monstros) | 14 comum, 4 incomum, 3 raro, 2 épico, 1 lendário |
| 7 | 55 | Nv 53 a 62 (8 monstros) | 14 comum, 4 incomum, 3 raro, 2 épico, 1 lendário |
| 8 | 65 | Nv 64 a 72 (7 monstros) | 14 comum, 4 incomum, 3 raro, 2 épico, 1 lendário |
| 9 | 75 | Nv 73 a 82 (8 monstros) | 14 comum, 4 incomum, 3 raro, 2 épico, 1 lendário |
| 10 | 85 | Nv 84 a 92 (7 monstros) | 14 comum, 4 incomum, 3 raro, 2 épico, 1 lendário |
| 11 | 95 | Nv 93 a 99 (6 monstros) | 14 comum, 4 incomum, 3 raro, 2 épico, 1 lendário |

## 3. Equipamentos comuns (loja e drop)

Os comuns caem de **qualquer monstro da faixa** e também são **vendidos na loja** (preço = 5× o valor de venda). Há um de cada tipo por faixa.

### Nível 1

| Item | Tipo | Status | Loja | Venda |
|---|---|---|---|---|
| 🗡️ Espada Longa de Madeira | Montante (2 mãos) | Atq +11 | 35 z | 7 z |
| ⛏️ Machado de Lenhador | Machado (2 mãos) | Atq +11 · Dano Crít +6,5% | 35 z | 7 z |
| 🔮 Cajado de Galho | Cajado (2 mãos) | Atq.Mág +11 | 35 z | 7 z |
| 🔨 Maça de Madeira | Maça | Atq +6 · Atq.Mág +5 | 35 z | 7 z |
| ⚔️ Espada Curta de Bronze | Espada | Atq +8 | 35 z | 7 z |
| 🏹 Arco Simples | Arco (2 mãos) | Atq +11 · Precisão +2 | 35 z | 7 z |
| 🔪 Adaga de Bronze | Adaga | Atq +8 · Crít +2,5% | 35 z | 7 z |
| 🛡️ Escudo de Tábua | Escudo | Def +5 · Vida +15 | 35 z | 7 z |
| ⛑️ Gorro de Lã | Cabeça | Def +3 · Def.Mág +2 | 35 z | 7 z |
| 👕 Túnica Acolchoada | Armadura | Def +6 · Vida +20 | 35 z | 7 z |
| 🧣 Capa de Viagem | Capa | Def +2 · Esquiva +2 | 35 z | 7 z |
| 👢 Botas de Couro | Botas | Def +2 · Esquiva +1 · AGI +1 | 35 z | 7 z |
| 💍 Anel de Cobre | Acessório | FOR +1 · INT +1 | 35 z | 7 z |
| 📿 Colar de Conchas | Acessório | Vida +25 · SOR +1 | 35 z | 7 z |

### Nível 8

| Item | Tipo | Status | Loja | Venda |
|---|---|---|---|---|
| 🗡️ Montante de Ferro | Montante (2 mãos) | Atq +22 | 110 z | 22 z |
| ⛏️ Machado de Ferro | Machado (2 mãos) | Atq +22 · Dano Crít +8,6% | 110 z | 22 z |
| 🔮 Cajado de Carvalho | Cajado (2 mãos) | Atq.Mág +22 | 110 z | 22 z |
| 🔨 Maça de Ferro | Maça | Atq +13 · Atq.Mág +10 | 110 z | 22 z |
| ⚔️ Espada de Ferro | Espada | Atq +16 | 110 z | 22 z |
| 🏹 Arco de Caça | Arco (2 mãos) | Atq +22 · Precisão +5 | 110 z | 22 z |
| 🔪 Adaga de Ferro | Adaga | Atq +16 · Crít +3,2% | 110 z | 22 z |
| 🛡️ Escudo de Ferro | Escudo | Def +11 · Vida +36 | 110 z | 22 z |
| ⛑️ Elmo de Ferro | Cabeça | Def +6 · Def.Mág +5 | 110 z | 22 z |
| 👕 Cota de Malha | Armadura | Def +13 · Vida +48 | 110 z | 22 z |
| 🧣 Capa de Lã Grossa | Capa | Def +5 · Esquiva +4 | 110 z | 22 z |
| 👢 Botas de Ferro | Botas | Def +5 · Esquiva +2 · AGI +1 | 110 z | 22 z |
| 💍 Anel de Prata | Acessório | FOR +2 · INT +2 | 110 z | 22 z |
| 📿 Colar de Prata | Acessório | Vida +60 · SOR +1 | 110 z | 22 z |

### Nível 15

| Item | Tipo | Status | Loja | Venda |
|---|---|---|---|---|
| 🗡️ Montante de Aço | Montante (2 mãos) | Atq +33 | 200 z | 40 z |
| ⛏️ Machado de Guerra | Machado (2 mãos) | Atq +33 · Dano Crít +10,7% | 200 z | 40 z |
| 🔮 Cajado de Cristal | Cajado (2 mãos) | Atq.Mág +33 | 200 z | 40 z |
| 🔨 Cetro de Coral | Maça | Atq +20 · Atq.Mág +15 | 200 z | 40 z |
| ⚔️ Sabre de Aço | Espada | Atq +25 | 200 z | 40 z |
| 🏹 Arco Longo | Arco (2 mãos) | Atq +33 · Precisão +8 | 200 z | 40 z |
| 🔪 Punhal de Aço | Adaga | Atq +25 · Crít +3,9% | 200 z | 40 z |
| 🛡️ Escudo de Coral | Escudo | Def +17 · Vida +57 | 200 z | 40 z |
| ⛑️ Elmo de Aço | Cabeça | Def +10 · Def.Mág +8 | 200 z | 40 z |
| 👕 Armadura de Aço | Armadura | Def +21 · Vida +76 | 200 z | 40 z |
| 🧣 Capa de Marinheiro | Capa | Def +8 · Esquiva +6 | 200 z | 40 z |
| 👢 Botas de Aço | Botas | Def +8 · Esquiva +4 · AGI +2 | 200 z | 40 z |
| 💍 Anel de Ouro | Acessório | FOR +3 · INT +3 | 200 z | 40 z |
| 📿 Colar de Pérolas | Acessório | Vida +95 · SOR +2 | 200 z | 40 z |

### Nível 25

| Item | Tipo | Status | Loja | Venda |
|---|---|---|---|---|
| 🗡️ Montante de Mitrilo | Montante (2 mãos) | Atq +49 | 330 z | 66 z |
| ⛏️ Machado de Mitrilo | Machado (2 mãos) | Atq +49 · Dano Crít +13,7% | 330 z | 66 z |
| 🔮 Cajado de Âmbar | Cajado (2 mãos) | Atq.Mág +49 | 330 z | 66 z |
| 🔨 Maça de Mitrilo | Maça | Atq +30 · Atq.Mág +22 | 330 z | 66 z |
| ⚔️ Espada de Mitrilo | Espada | Atq +38 | 330 z | 66 z |
| 🏹 Arco de Teixo | Arco (2 mãos) | Atq +49 · Precisão +12 | 330 z | 66 z |
| 🔪 Adaga de Mitrilo | Adaga | Atq +38 · Crít +4,9% | 330 z | 66 z |
| 🛡️ Escudo de Mitrilo | Escudo | Def +26 · Vida +87 | 330 z | 66 z |
| ⛑️ Elmo de Mitrilo | Cabeça | Def +16 · Def.Mág +12 | 330 z | 66 z |
| 👕 Armadura de Mitrilo | Armadura | Def +32 · Vida +116 | 330 z | 66 z |
| 🧣 Capa de Juncos | Capa | Def +12 · Esquiva +9 | 330 z | 66 z |
| 👢 Botas de Mitrilo | Botas | Def +12 · Esquiva +7 · AGI +3 | 330 z | 66 z |
| 💍 Anel de Jade | Acessório | FOR +4 · INT +4 | 330 z | 66 z |
| 📿 Colar de Jade | Acessório | Vida +145 · SOR +3 | 330 z | 66 z |

### Nível 35

| Item | Tipo | Status | Loja | Venda |
|---|---|---|---|---|
| 🗡️ Montante Rúnico | Montante (2 mãos) | Atq +64 | 455 z | 91 z |
| ⛏️ Machado Rúnico | Machado (2 mãos) | Atq +64 · Dano Crít +16,7% | 455 z | 91 z |
| 🔮 Cajado de Nuvem | Cajado (2 mãos) | Atq.Mág +64 | 455 z | 91 z |
| 🔨 Maça Rúnica | Maça | Atq +40 · Atq.Mág +29 | 455 z | 91 z |
| ⚔️ Espada Rúnica | Espada | Atq +51 | 455 z | 91 z |
| 🏹 Arco de Salgueiro | Arco (2 mãos) | Atq +64 · Precisão +17 | 455 z | 91 z |
| 🔪 Adaga Rúnica | Adaga | Atq +51 · Crít +5,9% | 455 z | 91 z |
| 🛡️ Escudo Rúnico | Escudo | Def +34 · Vida +117 | 455 z | 91 z |
| ⛑️ Elmo Rúnico | Cabeça | Def +21 · Def.Mág +17 | 455 z | 91 z |
| 👕 Armadura Rúnica | Armadura | Def +44 · Vida +156 | 455 z | 91 z |
| 🧣 Capa de Algodão | Capa | Def +17 · Esquiva +12 | 455 z | 91 z |
| 👢 Botas Rúnicas | Botas | Def +17 · Esquiva +10 · AGI +5 | 455 z | 91 z |
| 💍 Anel de Safira | Acessório | FOR +6 · INT +6 | 455 z | 91 z |
| 📿 Colar de Safira | Acessório | Vida +195 · SOR +5 | 455 z | 91 z |

### Nível 45

| Item | Tipo | Status | Loja | Venda |
|---|---|---|---|---|
| 🗡️ Montante Glacial | Montante (2 mãos) | Atq +82 | 650 z | 130 z |
| 🪓 Machado de Gelo | Machado (2 mãos) | Atq +82 · Dano Crít +19,7% | 650 z | 130 z |
| 🪄 Cajado de Geada | Cajado (2 mãos) | Atq.Mág +82 | 650 z | 130 z |
| 🔨 Maça Congelada | Maça | Atq +49 · Atq.Mág +36 | 650 z | 130 z |
| ⚔️ Espada Glacial | Espada | Atq +61 | 650 z | 130 z |
| 🏹 Arco de Abeto | Arco (2 mãos) | Atq +82 · Precisão +20 | 650 z | 130 z |
| 🔪 Adaga de Gelo | Adaga | Atq +61 · Crít +6,9% | 650 z | 130 z |
| 🛡️ Escudo Glacial | Escudo | Def +44 · Vida +147 | 650 z | 130 z |
| ⛑️ Gorro de Pele | Cabeça | Def +25 · Def.Mág +20 | 650 z | 130 z |
| 🦺 Casaco de Pele | Armadura | Def +54 · Vida +196 | 650 z | 130 z |
| 🧣 Capa de Neve | Capa | Def +20 · Esquiva +15 | 650 z | 130 z |
| 👢 Botas de Neve | Botas | Def +20 · Esquiva +10 · AGI +6 | 650 z | 130 z |
| 💍 Anel de Gelo | Acessório | FOR +8 · INT +8 | 650 z | 130 z |
| 📿 Colar de Gelo | Acessório | Vida +245 · SOR +7 | 650 z | 130 z |

### Nível 55

| Item | Tipo | Status | Loja | Venda |
|---|---|---|---|---|
| 🗡️ Montante de Cristal | Montante (2 mãos) | Atq +98 | 820 z | 164 z |
| 🪓 Machado de Cristal | Machado (2 mãos) | Atq +98 · Dano Crít +22,7% | 820 z | 164 z |
| 🪄 Cajado Boreal | Cajado (2 mãos) | Atq.Mág +98 | 820 z | 164 z |
| 🔨 Maça de Cristal | Maça | Atq +58 · Atq.Mág +44 | 820 z | 164 z |
| ⚔️ Espada de Cristal | Espada | Atq +73 | 820 z | 164 z |
| 🏹 Arco de Cristal | Arco (2 mãos) | Atq +98 · Precisão +24 | 820 z | 164 z |
| 🔪 Adaga de Cristal | Adaga | Atq +73 · Crít +7,9% | 820 z | 164 z |
| 🛡️ Escudo de Cristal | Escudo | Def +53 · Vida +177 | 820 z | 164 z |
| ⛑️ Elmo de Cristal | Cabeça | Def +30 · Def.Mág +24 | 820 z | 164 z |
| 🦺 Armadura de Cristal | Armadura | Def +65 · Vida +236 | 820 z | 164 z |
| 🧣 Capa Boreal | Capa | Def +24 · Esquiva +18 | 820 z | 164 z |
| 👢 Botas de Cristal | Botas | Def +24 · Esquiva +12 · AGI +7 | 820 z | 164 z |
| 💍 Anel Boreal | Acessório | FOR +9 · INT +9 | 820 z | 164 z |
| 📿 Colar de Cristal | Acessório | Vida +295 · SOR +8 | 820 z | 164 z |

### Nível 65

| Item | Tipo | Status | Loja | Venda |
|---|---|---|---|---|
| 🗡️ Montante de Basalto | Montante (2 mãos) | Atq +114 | 995 z | 199 z |
| 🪓 Machado de Lava | Machado (2 mãos) | Atq +114 · Dano Crít +25,7% | 995 z | 199 z |
| 🪄 Cajado de Brasa | Cajado (2 mãos) | Atq.Mág +114 | 995 z | 199 z |
| 🔨 Maça de Basalto | Maça | Atq +68 · Atq.Mág +51 | 995 z | 199 z |
| ⚔️ Espada de Brasa | Espada | Atq +85 | 995 z | 199 z |
| 🏹 Arco de Cinzas | Arco (2 mãos) | Atq +114 · Precisão +28 | 995 z | 199 z |
| 🔪 Adaga de Brasa | Adaga | Atq +85 · Crít +8,9% | 995 z | 199 z |
| 🛡️ Escudo de Basalto | Escudo | Def +62 · Vida +207 | 995 z | 199 z |
| ⛑️ Elmo de Basalto | Cabeça | Def +35 · Def.Mág +28 | 995 z | 199 z |
| 🦺 Armadura de Basalto | Armadura | Def +76 · Vida +276 | 995 z | 199 z |
| 🧣 Capa de Cinzas | Capa | Def +28 · Esquiva +21 | 995 z | 199 z |
| 👢 Botas de Basalto | Botas | Def +28 · Esquiva +14 · AGI +8 | 995 z | 199 z |
| 💍 Anel de Brasa | Acessório | FOR +11 · INT +11 | 995 z | 199 z |
| 📿 Colar de Rubi | Acessório | Vida +345 · SOR +9 | 995 z | 199 z |

### Nível 75

| Item | Tipo | Status | Loja | Venda |
|---|---|---|---|---|
| 🗡️ Montante de Obsidiana | Montante (2 mãos) | Atq +131 | 1.180 z | 236 z |
| 🪓 Machado de Obsidiana | Machado (2 mãos) | Atq +131 · Dano Crít +28,7% | 1.180 z | 236 z |
| 🪄 Cajado de Magma | Cajado (2 mãos) | Atq.Mág +131 | 1.180 z | 236 z |
| 🔨 Maça de Obsidiana | Maça | Atq +77 · Atq.Mág +58 | 1.180 z | 236 z |
| ⚔️ Espada de Obsidiana | Espada | Atq +97 | 1.180 z | 236 z |
| 🏹 Arco de Magma | Arco (2 mãos) | Atq +131 · Precisão +32 | 1.180 z | 236 z |
| 🔪 Adaga de Obsidiana | Adaga | Atq +97 · Crít +9,9% | 1.180 z | 236 z |
| 🛡️ Escudo de Obsidiana | Escudo | Def +71 · Vida +237 | 1.180 z | 236 z |
| ⛑️ Elmo de Obsidiana | Cabeça | Def +40 · Def.Mág +32 | 1.180 z | 236 z |
| 🦺 Armadura de Obsidiana | Armadura | Def +87 · Vida +316 | 1.180 z | 236 z |
| 🧣 Capa de Magma | Capa | Def +32 · Esquiva +24 | 1.180 z | 236 z |
| 👢 Grevas de Obsidiana | Botas | Def +32 · Esquiva +16 · AGI +9 | 1.180 z | 236 z |
| 💍 Anel de Obsidiana | Acessório | FOR +13 · INT +13 | 1.180 z | 236 z |
| 📿 Colar de Magma | Acessório | Vida +395 · SOR +11 | 1.180 z | 236 z |

### Nível 85

| Item | Tipo | Status | Loja | Venda |
|---|---|---|---|---|
| 🗡️ Montante Celeste | Montante (2 mãos) | Atq +147 | 1.365 z | 273 z |
| 🪓 Machado Celeste | Machado (2 mãos) | Atq +147 · Dano Crít +31,7% | 1.365 z | 273 z |
| 🪄 Cajado Celeste | Cajado (2 mãos) | Atq.Mág +147 | 1.365 z | 273 z |
| 🔨 Maça Celeste | Maça | Atq +87 · Atq.Mág +65 | 1.365 z | 273 z |
| ⚔️ Espada Celeste | Espada | Atq +109 | 1.365 z | 273 z |
| 🏹 Arco Celeste | Arco (2 mãos) | Atq +147 · Precisão +36 | 1.365 z | 273 z |
| 🔪 Adaga Celeste | Adaga | Atq +109 · Crít +10,9% | 1.365 z | 273 z |
| 🛡️ Escudo Celeste | Escudo | Def +80 · Vida +267 | 1.365 z | 273 z |
| ⛑️ Elmo Celeste | Cabeça | Def +45 · Def.Mág +36 | 1.365 z | 273 z |
| 🦺 Armadura Celeste | Armadura | Def +98 · Vida +356 | 1.365 z | 273 z |
| 🧣 Capa de Nuvem | Capa | Def +36 · Esquiva +27 | 1.365 z | 273 z |
| 👢 Botas Celestes | Botas | Def +36 · Esquiva +18 · AGI +11 | 1.365 z | 273 z |
| 💍 Anel Celeste | Acessório | FOR +14 · INT +14 | 1.365 z | 273 z |
| 📿 Colar Celeste | Acessório | Vida +445 · SOR +12 | 1.365 z | 273 z |

### Nível 95

| Item | Tipo | Status | Loja | Venda |
|---|---|---|---|---|
| 🗡️ Montante Estelar | Montante (2 mãos) | Atq +163 | 1.560 z | 312 z |
| 🪓 Machado Estelar | Machado (2 mãos) | Atq +163 · Dano Crít +34,7% | 1.560 z | 312 z |
| 🪄 Cajado Estelar | Cajado (2 mãos) | Atq.Mág +163 | 1.560 z | 312 z |
| 🔨 Maça Estelar | Maça | Atq +97 · Atq.Mág +72 | 1.560 z | 312 z |
| ⚔️ Lâmina Estelar | Espada | Atq +121 | 1.560 z | 312 z |
| 🏹 Arco Estelar | Arco (2 mãos) | Atq +163 · Precisão +40 | 1.560 z | 312 z |
| 🔪 Adaga Estelar | Adaga | Atq +121 · Crít +11,9% | 1.560 z | 312 z |
| 🛡️ Escudo Estelar | Escudo | Def +89 · Vida +297 | 1.560 z | 312 z |
| ⛑️ Elmo Estelar | Cabeça | Def +50 · Def.Mág +40 | 1.560 z | 312 z |
| 🦺 Armadura Estelar | Armadura | Def +109 · Vida +396 | 1.560 z | 312 z |
| 🧣 Capa da Aurora | Capa | Def +40 · Esquiva +30 | 1.560 z | 312 z |
| 👢 Botas Estelares | Botas | Def +40 · Esquiva +20 · AGI +12 | 1.560 z | 312 z |
| 💍 Anel da Aurora | Acessório | FOR +16 · INT +16 | 1.560 z | 312 z |
| 📿 Colar Estelar | Acessório | Vida +495 · SOR +14 | 1.560 z | 312 z |

## 4. Equipamentos especiais (Incomum, Raro, Épico e Lendário)

Caem de **qualquer monstro da faixa** pelas chances da seção 1 e, com uma chance própria maior, do **monstro dono** do item. Não são vendidos na loja.

### Nível 1

| Item | Raridade | Tipo | Status | Monstro dono (chance) |
|---|---|---|---|---|
| ⚔️ Espada do Orvalho | Incomum | Espada | Atq +10 · DES +2 | Slime d'Água (Nv 1), 0,4% (1 em 250) |
| 🔮 Cajado Florido | Incomum | Cajado (2 mãos) | Atq.Mág +13 · INT +2 | Slime Rosa (Nv 2), 0,4% (1 em 250) |
| 👢 Botas Saltitantes | Incomum | Botas | Def +3 · Esquiva +1 · AGI +3 | Slime do Musgo (Nv 8), 0,4% (1 em 250) |
| 💍 Anel de Gosma | Incomum | Acessório | FOR +1 · INT +1 · VIT +2 | Slime d'Água (Nv 1), 0,4% (1 em 250) |
| 🔪 Lâmina de Pétala | Raro | Adaga | Atq +12 · Crít +5,8% · SOR +3 | Slime Rosa (Nv 2), 0,1% (1 em 1.000) |
| 📿 Gema de Mel | Raro | Acessório | Vida +40 · SOR +4 · Crít +2% | Slime de Mel (Nv 4), 0,15% (1 em 667) |
| 🛡️ Escudo Gelatina | Raro | Escudo | Def +7 · Vida +84 · VIT +3 | Slime de Mel (Nv 4), 0,1% (1 em 1.000) |
| ⛑️ Coroa do Slime Rei | Épico | Cabeça | Def +5 · Def.Mág +4 · FOR +3 · VIT +3 · AGI +3 · DES +3 · INT +3 · SOR +3 | Cogumelo Saltitante (Nv 5), 0,04% (1 em 2.500) |
| 🗡️ Espada Aurora | Épico | Montante (2 mãos) | Atq +20 · FOR +4 · Crít +4% | Raposa do Musgo (Nv 6), 0,04% (1 em 2.500) |
| 🪓 Machado do Primeiro Lenhador | Lendário | Machado (2 mãos) | Atq +27 · Dano Crít +15,9% · FOR +3 · VIT +3 | Slime do Musgo (Nv 8), 0,015% (1 em 6.667) |

### Nível 8

| Item | Raridade | Tipo | Status | Monstro dono (chance) |
|---|---|---|---|---|
| ⛏️ Machado Musgoso | Incomum | Machado (2 mãos) | Atq +27 · Dano Crít +9,5% · FOR +3 | Água-viva Bolha (Nv 10), 0,4% (1 em 250) |
| 🏹 Arco do Bosque | Incomum | Arco (2 mãos) | Atq +27 · Precisão +6 · DES +3 | Caranguejo Ermitão (Nv 9), 0,4% (1 em 250) |
| ⛑️ Chapéu de Cogumelo | Incomum | Cabeça | Def +8 · Def.Mág +6 · INT +3 | Cogumelo Saltitante (Nv 5), 0,4% (1 em 250) |
| 🧣 Capa de Folhas | Incomum | Capa | Def +6 · Esquiva +11 | Água-viva Bolha (Nv 10), 0,4% (1 em 250) |
| 🗡️ Montante Raiz-Antiga | Raro | Montante (2 mãos) | Atq +34 · FOR +5 · VIT +3 | Slime Coral (Nv 12), 0,1% (1 em 1.000) |
| 🔮 Cajado Lua-Musgo | Raro | Cajado (2 mãos) | Atq.Mág +34 · INT +5 · Def.Mág +6 | Sapo Ninfeia (Nv 13), 0,1% (1 em 1.000) |
| 👕 Manto da Raposa | Raro | Armadura | Def +21 · Vida +77 · AGI +5 · Esquiva +8 | Raposa do Musgo (Nv 6), 0,1% (1 em 1.000) |
| 🔮 Cajado Sussurro do Bosque | Épico | Cajado (2 mãos) | Atq.Mág +44 · INT +8 · Vida +80 | Libélula Vitral (Nv 14), 0,04% (1 em 2.500) |
| 👢 Botas do Vento Verde | Épico | Botas | Def +10 · Esquiva +15 · AGI +11 | Slime de Lodo (Nv 16), 0,04% (1 em 2.500) |
| 🔔 Maça do Sino da Floresta | Lendário | Maça | Atq +32 · Atq.Mág +25 · INT +3 · VIT +3 | Slime de Lodo (Nv 16), 0,015% (1 em 6.667) |

### Nível 15

| Item | Raridade | Tipo | Status | Monstro dono (chance) |
|---|---|---|---|---|
| 🔪 Adaga Maré | Incomum | Adaga | Atq +31 · Crít +4,4% · AGI +4 | Slime de Areia (Nv 21), 0,4% (1 em 250) |
| 🔨 Maça Concha | Incomum | Maça | Atq +24 · Atq.Mág +18 · VIT +4 | Lagartixa da Duna (Nv 22), 0,4% (1 em 250) |
| ⛑️ Elmo Caranguejo | Incomum | Cabeça | Def +18 · Def.Mág +10 | Caranguejo Ermitão (Nv 9), 0,4% (1 em 250) |
| 📿 Colar de Coral | Incomum | Acessório | Vida +199 · SOR +3 | Cacto Saltitante (Nv 24), 0,4% (1 em 250) |
| 🏹 Arco Canto-das-Ondas | Raro | Arco (2 mãos) | Atq +52 · Precisão +12 · DES +6 · Crít +3% | Cacto Saltitante (Nv 24), 0,1% (1 em 1.000) |
| 👕 Armadura de Concha Real | Raro | Armadura | Def +33 · Vida +122 · VIT +6 · Def.Mág +10 | Slime Coral (Nv 12), 0,08% (1 em 1.250) |
| 💍 Anel Tridente | Raro | Acessório | FOR +8 · INT +8 · DES +3 | Slime de Areia (Nv 21), 0,1% (1 em 1.000) |
| 🔪 Lâmina Abissal | Épico | Adaga | Atq +50 · Crít +11% · AGI +6 · SOR +6 | Lagartixa da Duna (Nv 22), 0,04% (1 em 2.500) |
| 🛡️ Égide de Coral | Épico | Escudo | Def +36 · Vida +120 · VIT +8 · Def.Mág +12 | Cacto Saltitante (Nv 24), 0,04% (1 em 2.500) |
| 🗡️ Sabre das Marés | Lendário | Espada | Atq +61 · FOR +4 · AGI +4 | Cacto Saltitante (Nv 24), 0,015% (1 em 6.667) |

### Nível 25

| Item | Raridade | Tipo | Status | Monstro dono (chance) |
|---|---|---|---|---|
| 👢 Botas de Ninfeia | Incomum | Botas | Def +13 · Esquiva +9 · AGI +5 | Slime de Lodo (Nv 16), 0,4% (1 em 250) |
| 🔮 Cajado de Junco | Incomum | Cajado (2 mãos) | Atq.Mág +58 · INT +5 | Tartaruga Palmeira (Nv 25), 0,4% (1 em 250) |
| 🛡️ Escudo Casco de Sapo | Raro | Escudo | Def +34 · Vida +160 · VIT +6 · Def.Mág +10 | Sapo Ninfeia (Nv 13), 0,08% (1 em 1.250) |
| 🗡️ Adaga Ferrão de Libélula | Raro | Adaga | Atq +58 · Crít +7% · AGI +6 · DES +4 | Libélula Vitral (Nv 14), 0,1% (1 em 1.000) |
| 🏹 Arco Orvalho Eterno | Épico | Arco (2 mãos) | Atq +78 · Precisão +18 · DES +10 · Crít +5% | Slime do Oásis (Nv 28), 0,04% (1 em 2.500) |
| ⚔️ Cimitarra de Areia | Incomum | Espada | Atq +46 · AGI +5 | Raposinha Feneco (Nv 29), 0,4% (1 em 250) |
| ⛑️ Turbante do Deserto | Incomum | Cabeça | Def +18 · Def.Mág +15 · INT +5 | Pássaro Tâmara (Nv 26), 0,4% (1 em 250) |
| 🪓 Machado do Sol Poente | Raro | Machado (2 mãos) | Atq +78 · Dano Crít +28,9% · FOR +6 | Escaravelho Rubi (Nv 32), 0,1% (1 em 1.000) |
| 🪄 Cajado da Miragem | Épico | Cajado (2 mãos) | Atq.Mág +101 · INT +10 · Vida +120 | Abutre da Poeira (Nv 30), 0,04% (1 em 2.500) |
| 🧣 Capa da Miragem Dourada | Lendário | Capa | Def +29 · Esquiva +22 · AGI +6 · SOR +6 | Escaravelho Rubi (Nv 32), 0,015% (1 em 6.667) |

### Nível 35

| Item | Raridade | Tipo | Status | Monstro dono (chance) |
|---|---|---|---|---|
| 🔨 Maça Nuvem | Incomum | Maça | Atq +46 · Atq.Mág +34 · VIT +5 | Múmia de Pelúcia (Nv 33), 0,4% (1 em 250) |
| 🧣 Capa de Lã de Carneiro | Incomum | Capa | Def +19 · Esquiva +18 · Vida +80 | Carneirinho de Algodão (Nv 17), 0,4% (1 em 250) |
| ⚔️ Espada Brisa Doce | Raro | Espada | Atq +70 · DES +6 · AGI +6 · Precisão +8 | Golem de Arenito (Nv 36), 0,1% (1 em 1.000) |
| 💍 Anel do Favo | Raro | Acessório | FOR +10 · INT +10 · SOR +5 | Abelha de Pelúcia (Nv 18), 0,1% (1 em 1.000) |
| 🗡️ Montante Arco-íris | Épico | Montante (2 mãos) | Atq +100 · FOR +10 · Crít +6% · Vida +100 | Slime Nuvem (Nv 20), 0,04% (1 em 2.500) |
| 🔪 Adaga de Âmbar | Incomum | Adaga | Atq +61 · Crít +6,9% · SOR +5 | Escaravelho Dourado (Nv 38), 0,4% (1 em 250) |
| 🦺 Peitoral de Escaravelho | Incomum | Armadura | Def +54 · Vida +195 · VIT +5 | Slime de Neve (Nv 41), 0,4% (1 em 250) |
| 🪄 Cajado do Oásis | Raro | Cajado (2 mãos) | Atq.Mág +104 · INT +7 · Def.Mág +10 | Slime de Âmbar (Nv 40), 0,1% (1 em 1.000) |
| 🛡️ Escudo Solar | Épico | Escudo | Def +74 · Vida +246 · VIT +10 · Def.Mág +14 | Cobrinha do Cesto (Nv 34), 0,04% (1 em 2.500) |
| 🛡️ Armadura do Sol Nascente | Lendário | Armadura | Def +108 · Vida +382 · VIT +9 · FOR +9 | Coelho Floco (Nv 42), 0,015% (1 em 6.667) |

### Nível 45

| Item | Raridade | Tipo | Status | Monstro dono (chance) |
|---|---|---|---|---|
| 🏹 Arco de Pinho | Incomum | Arco (2 mãos) | Atq +102 · Precisão +25 · DES +6 | Ouriço da Geada (Nv 45), 0,4% (1 em 250) |
| ⛑️ Gorro de Pompom | Incomum | Cabeça | Def +31 · Def.Mág +25 · VIT +6 | Pinguim Patinador (Nv 49), 0,4% (1 em 250) |
| 🪓 Machado do Lenhador Gelado | Incomum | Machado (2 mãos) | Atq +102 · Dano Crít +23,4% · FOR +6 | Boneco de Neve (Nv 44), 0,4% (1 em 250) |
| 🧣 Capa de Pele de Coelho | Incomum | Capa | Def +25 · Esquiva +28 | Esquilo Pinha (Nv 46), 0,4% (1 em 250) |
| 🗡️ Montante da Nevasca | Raro | Montante (2 mãos) | Atq +130 · FOR +7 · VIT +4 | Pinheirinho Vivo (Nv 48), 0,1% (1 em 1.000) |
| 🪄 Cajado do Inverno | Raro | Cajado (2 mãos) | Atq.Mág +130 · INT +8 · Def.Mág +12 | Slime de Gelo (Nv 52), 0,1% (1 em 1.000) |
| 👢 Botas de Patinador | Raro | Botas | Def +31 · Esquiva +26 · AGI +17 | Foca Bolinha (Nv 50), 0,1% (1 em 1.000) |
| 🔪 Adaga Presa de Gelo | Épico | Adaga | Atq +125 · Crít +18,3% · AGI +8 · SOR +8 | Pinheirinho Vivo (Nv 48), 0,04% (1 em 2.500) |
| 🦺 Armadura do Mamute | Épico | Armadura | Def +113 · Vida +662 · VIT +12 | Slime de Gelo (Nv 52), 0,04% (1 em 2.500) |
| 🏹 Arco da Aurora Boreal | Lendário | Arco (2 mãos) | Atq +201 · Precisão +49 · DES +11 · AGI +11 | Slime de Gelo (Nv 52), 0,015% (1 em 6.667) |

### Nível 55

| Item | Raridade | Tipo | Status | Monstro dono (chance) |
|---|---|---|---|---|
| ⚔️ Espada de Estalactite | Incomum | Espada | Atq +91 · DES +6 | Mamute de Pelúcia (Nv 58), 0,4% (1 em 250) |
| 🛡️ Escudo de Iglu | Incomum | Escudo | Def +66 · Vida +221 · VIT +6 | Slime de Cinza (Nv 61), 0,4% (1 em 250) |
| 💍 Anel de Pinguim | Incomum | Acessório | FOR +12 · INT +12 · AGI +6 | Morcego de Cristal (Nv 53), 0,4% (1 em 250) |
| 👢 Botas de Raquete | Incomum | Botas | Def +30 · Esquiva +15 · AGI +15 | Cristal Vivo (Nv 54), 0,4% (1 em 250) |
| 🏹 Arco da Aurora Boreal | Raro | Arco (2 mãos) | Atq +156 · Precisão +38 · DES +9 · Crít +3% | Slime de Gelo (Nv 52), 0,015% (1 em 6.667) |
| 🔨 Maça do Golem de Gelo | Raro | Maça | Atq +92 · Atq.Mág +69 · VIT +8 · Def +10 | Slime Aurora (Nv 60), 0,1% (1 em 1.000) |
| 📿 Colar da Nevasca | Raro | Acessório | Vida +472 · SOR +13 · AGI +8 · Esquiva +10 | Espírito da Nevasca (Nv 57), 0,1% (1 em 1.000) |
| 🪄 Cajado Coração de Cristal | Épico | Cajado (2 mãos) | Atq.Mág +203 · INT +14 · Vida +200 | Corvo Fuligem (Nv 62), 0,04% (1 em 2.500) |
| ⛑️ Elmo do Cume | Épico | Cabeça | Def +62 · Def.Mág +70 · VIT +10 | Golem de Gelo (Nv 56), 0,04% (1 em 2.500) |
| 💍 Anel do Coração de Gelo | Lendário | Acessório | FOR +22 · INT +35 · VIT +13 | Corvo Fuligem (Nv 62), 0,015% (1 em 6.667) |

### Nível 65

| Item | Raridade | Tipo | Status | Monstro dono (chance) |
|---|---|---|---|---|
| 🪓 Machado de Fuligem | Incomum | Machado (2 mãos) | Atq +142 · Dano Crít +30,9% · FOR +7 | Salamandra de Fogo (Nv 65), 0,4% (1 em 250) |
| ⛑️ Capacete de Mineiro | Incomum | Cabeça | Def +43 · Def.Mág +35 · VIT +7 | Martelinho Vivo (Nv 69), 0,4% (1 em 250) |
| 🔪 Adaga Salamandra | Incomum | Adaga | Atq +106 · Crít +10,6% · AGI +7 | Peixe de Magma (Nv 66), 0,4% (1 em 250) |
| 🧣 Capa de Fumaça | Incomum | Capa | Def +35 · Esquiva +38 | Lampião Vivo (Nv 70), 0,4% (1 em 250) |
| ⚔️ Espada Rio de Lava | Raro | Espada | Atq +134 · FOR +8 · DES +6 | Toupeira Brasa (Nv 64), 0,1% (1 em 1.000) |
| 🛡️ Escudo Casco Vulcânico | Raro | Escudo | Def +99 · Vida +331 · VIT +9 · Def.Mág +12 | Tartaruga Brasa (Nv 68), 0,1% (1 em 1.000) |
| 💍 Anel de Lava | Raro | Acessório | FOR +18 · INT +18 · Crít +3% | Engrenagem de Bronze (Nv 72), 0,1% (1 em 1.000) |
| 🗡️ Montante Rio Ardente | Épico | Montante (2 mãos) | Atq +237 · FOR +12 · Crít +6% · Dano Crít +20% | Toupeira Brasa (Nv 64), 0,04% (1 em 2.500) |
| 👢 Botas de Brasa Viva | Épico | Botas | Def +58 · Esquiva +45 · AGI +30 | Tartaruga Brasa (Nv 68), 0,04% (1 em 2.500) |
| 🔥 Cajado do Magma Eterno | Lendário | Cajado (2 mãos) | Atq.Mág +279 · INT +15 · DES +15 | Engrenagem de Bronze (Nv 72), 0,015% (1 em 6.667) |

### Nível 75

| Item | Raridade | Tipo | Status | Monstro dono (chance) |
|---|---|---|---|---|
| 🔨 Martelo do Ferreiro | Incomum | Maça | Atq +96 · Atq.Mág +72 · FOR +8 | Slime de Magma (Nv 73), 0,4% (1 em 250) |
| 🏹 Arco de Bronze | Incomum | Arco (2 mãos) | Atq +163 · Precisão +40 · DES +8 | Dragãozinho Brasa (Nv 78), 0,4% (1 em 250) |
| ⛑️ Elmo de Engrenagem | Incomum | Cabeça | Def +49 · Def.Mág +40 · VIT +8 | Slime Celeste (Nv 81), 0,4% (1 em 250) |
| 📿 Colar de Brasa | Incomum | Acessório | Vida +694 · SOR +14 | Fumacinha (Nv 74), 0,4% (1 em 250) |
| 🪓 Machado da Forja Antiga | Raro | Machado (2 mãos) | Atq +207 · Dano Crít +52,9% · FOR +10 | Caranguejo de Obsidiana (Nv 76), 0,1% (1 em 1.000) |
| 🪄 Cajado do Lampião | Raro | Cajado (2 mãos) | Atq.Mág +207 · INT +10 · Def.Mág +14 | Slime Rubi (Nv 80), 0,1% (1 em 1.000) |
| 🦺 Armadura de Escamas de Dragãozinho | Raro | Armadura | Def +139 · Vida +506 · VIT +10 · Def.Mág +14 | Fênix Filhote (Nv 77), 0,1% (1 em 1.000) |
| 🏹 Arco Asa Flamejante | Épico | Arco (2 mãos) | Atq +271 · Precisão +66 · DES +14 · Crít +6% | Pássaro Brisa (Nv 82), 0,04% (1 em 2.500) |
| 💍 Anel do Coração do Vulcão | Épico | Acessório | FOR +27 · INT +27 · SOR +8 · Vida +200 | Caranguejo de Obsidiana (Nv 76), 0,04% (1 em 2.500) |
| 👢 Botas do Passo de Fênix | Lendário | Botas | Def +78 · Esquiva +39 · AGI +39 · SOR +17 | Pássaro Brisa (Nv 82), 0,015% (1 em 6.667) |

### Nível 85

| Item | Raridade | Tipo | Status | Monstro dono (chance) |
|---|---|---|---|---|
| ⚔️ Espada de Pena | Incomum | Espada | Atq +136 · AGI +9 | Borboleta Aurora (Nv 85), 0,4% (1 em 250) |
| 🪄 Cajado de Pétala | Incomum | Cajado (2 mãos) | Atq.Mág +183 · INT +9 | Coruja Lunar (Nv 89), 0,4% (1 em 250) |
| 👢 Botas de Nuvem | Incomum | Botas | Def +45 · Esquiva +22 · AGI +22 | Flor Estelar (Nv 86), 0,4% (1 em 250) |
| 💍 Anel de Pétala | Incomum | Acessório | FOR +18 · INT +18 · SOR +8 | Estrelinha Viva (Nv 90), 0,4% (1 em 250) |
| 🗡️ Montante do Observatório | Raro | Montante (2 mãos) | Atq +233 · FOR +11 · DES +6 | Potrinho Alado (Nv 84), 0,1% (1 em 1.000) |
| 🔪 Adaga Pena de Brisa | Raro | Adaga | Atq +173 · Crít +20,2% · AGI +10 | Golem Jardineiro (Nv 88), 0,1% (1 em 1.000) |
| 🧣 Capa da Borboleta Aurora | Raro | Capa | Def +57 · Esquiva +63 · AGI +8 | Armadura Vazia (Nv 92), 0,1% (1 em 1.000) |
| 🛡️ Égide Celestial | Épico | Escudo | Def +168 · Vida +561 · VIT +14 · Def.Mág +24 | Potrinho Alado (Nv 84), 0,04% (1 em 2.500) |
| 📿 Colar Lunar | Épico | Acessório | Vida +935 · SOR +38 · INT +12 | Golem Jardineiro (Nv 88), 0,04% (1 em 2.500) |
| 👑 Coroa das Nuvens | Lendário | Cabeça | Def +110 · Def.Mág +88 · INT +20 · SOR +20 | Armadura Vazia (Nv 92), 0,015% (1 em 6.667) |

### Nível 95

| Item | Raridade | Tipo | Status | Monstro dono (chance) |
|---|---|---|---|---|
| 🪓 Machado de Prisma | Incomum | Machado (2 mãos) | Atq +203 · Dano Crít +42,1% · FOR +10 | Veado de Cristal (Nv 93), 0,4% (1 em 250) |
| 🔨 Maça Arco-Íris | Incomum | Maça | Atq +120 · Atq.Mág +90 · VIT +10 | Leãozinho Celeste (Nv 97), 0,4% (1 em 250) |
| ⛑️ Elmo de Leãozinho | Incomum | Cabeça | Def +62 · Def.Mág +50 · VIT +10 | Fada de Cristal (Nv 94), 0,4% (1 em 250) |
| 🏹 Arco Cometa | Incomum | Arco (2 mãos) | Atq +203 · Precisão +50 · DES +10 | Cometa Vivo (Nv 98), 0,4% (1 em 250) |
| ⚔️ Espada Juba de Estrelas | Raro | Espada | Atq +192 · FOR +12 · AGI +8 | Slime Prisma (Nv 96), 0,1% (1 em 1.000) |
| 🪄 Cajado do Prisma | Raro | Cajado (2 mãos) | Atq.Mág +259 · INT +14 · Def.Mág +16 | Slime Arco-Íris (Nv 99), 0,1% (1 em 1.000) |
| 🦺 Armadura de Cristal Celeste | Raro | Armadura | Def +174 · Vida +634 · VIT +12 · Def.Mág +18 | Slime Prisma (Nv 96), 0,1% (1 em 1.000) |
| 🗡️ Montante do Topo do Mundo | Épico | Montante (2 mãos) | Atq +339 · FOR +16 · Crít +7% · Dano Crít +25% | Slime Arco-Íris (Nv 99), 0,04% (1 em 2.500) |
| 🔪 Adaga Cauda de Cometa | Épico | Adaga | Atq +251 · Crít +30,8% · AGI +14 · SOR +14 | Fada de Cristal (Nv 94), 0,04% (1 em 2.500) |
| ⚔️ Lâmina do Amanhecer Final | Lendário | Montante (2 mãos) | Atq +399 · FOR +22 · DES +22 | Slime Arco-Íris (Nv 99), 0,015% (1 em 6.667) |

## 5. Itens exclusivos dos chefes

Só caem do chefe indicado (nunca de outros monstros nem de baús).

| Item | Raridade | Tipo | Nv | Status | Quem derruba |
|---|---|---|---|---|---|
| 🦖 Capuz do Berossauro | Raro | Cabeça | 20 | Def +19 · Def.Mág +15 · VIT +3 · AGI +3 · SOR +3 | Berossauro (Nv 23, Mini Boss), 4% (1 em 25) |
| 🦕 Cauda de Pelúcia | Incomum | Acessório | 20 | Vida +150 · AGI +3 · SOR +3 | Berossauro (Nv 23, Mini Boss), 12% (1 em 8) |
| 💍 Anel de Âmbar | Raro | Acessório | 25 | FOR +6 · AGI +6 · Crít +3% | Escorpião de Âmbar (Nv 35, Mini Boss), 6% (1 em 17) |
| 👑 Coroa do Faraó | Raro | Cabeça | 35 | Def +32 · Def.Mág +26 · INT +5 · VIT +5 · SOR +5 | Faraó Escaravelho (Nv 42, Boss), 5% (1 em 20) |
| 🪲 Amuleto do Escaravelho | Épico | Acessório | 35 | Vida +300 · FOR +8 · INT +8 · SOR +6 | Faraó Escaravelho (Nv 42, Boss), 2% (1 em 50) |
| 📿 Colar do Lobo | Raro | Acessório | 45 | FOR +8 · AGI +8 · Crít +4% | Lobo da Geada (Nv 51, Mini Boss), 6% (1 em 17) |
| 👑 Coroa de Cristal | Raro | Cabeça | 55 | Def +44 · Def.Mág +36 · INT +7 · VIT +7 · SOR +6 | Yeti Ancião (Nv 62, Boss), 5% (1 em 20) |
| ❄️ Floco Eterno | Épico | Acessório | 55 | Vida +450 · FOR +11 · INT +11 · SOR +8 | Yeti Ancião (Nv 62, Boss), 2% (1 em 50) |
| 👢 Botas de Obsidiana | Raro | Botas | 65 | Def +30 · Esquiva +16 · AGI +9 · VIT +9 | Golem de Obsidiana (Nv 79, Mini Boss), 6% (1 em 17) |
| 👑 Coroa do Dragão | Raro | Cabeça | 75 | Def +56 · Def.Mág +46 · INT +9 · VIT +9 · SOR +8 | Dragão de Magma (Nv 82, Boss), 5% (1 em 20) |
| 🐲 Capa de Escamas de Magma | Épico | Capa | 75 | Vida +600 · Def +30 · FOR +14 · INT +14 | Dragão de Magma (Nv 82, Boss), 2% (1 em 50) |
| 💍 Anel Estelar | Raro | Acessório | 85 | FOR +12 · AGI +12 · Crít +5% | Quimera Estelar (Nv 95, Mini Boss), 6% (1 em 17) |
| 👑 Coroa da Aurora | Raro | Cabeça | 95 | Def +70 · Def.Mág +58 · INT +12 · VIT +12 · SOR +10 | Guardião da Aurora (Nv 99, Boss), 5% (1 em 20) |
| 🪽 Asas da Aurora | Épico | Capa | 95 | Vida +900 · Def +40 · FOR +18 · INT +18 · AGI +10 | Guardião da Aurora (Nv 99, Boss), 2% (1 em 50) |

## 6. Míticos (50 Fragmentos Míticos)

| Item | Geração | Tipo | Status |
|---|---|---|---|
| 🗡️ Espada Estelar | Nv 1–10 | Montante (2 mãos) | Atq +66 · FOR +8 · Crít +5% · Dano Crít +20% |
| 🔮 Cajado do Primeiro Sol | Nv 1–10 | Cajado (2 mãos) | Atq.Mág +66 · INT +10 · Vida +150 |
| 🏹 Arco Asa de Fênix | Nv 1–10 | Arco (2 mãos) | Atq +66 · Precisão +16 · DES +10 · AGI +5 |
| 📿 Amuleto do Viajante | Nv 1–10 | Acessório | Vida +70 · SOR +7 · FOR +5 · VIT +5 · AGI +5 · DES +5 · INT +5 |
| 🗡️ Espada Lua Gelada | Nv 40 | Montante (2 mãos) | Atq +202 · FOR +12 · Crít +6% · Dano Crít +25% |
| 🪄 Cajado da Aurora Boreal | Nv 40 | Cajado (2 mãos) | Atq.Mág +202 · INT +14 · Vida +300 |
| 🏹 Arco Flecha de Neve | Nv 40 | Arco (2 mãos) | Atq +202 · Precisão +49 · DES +14 · AGI +7 |
| 📿 Amuleto do Inverno | Nv 40 | Acessório | Vida +616 · SOR +25 · FOR +8 · VIT +8 · AGI +8 · DES +8 · INT +8 |
| 🗡️ Espada do Vulcão Eterno | Nv 70 | Montante (2 mãos) | Atq +338 · FOR +16 · Crít +7% · Dano Crít +30% |
| 🪄 Cajado do Magma Antigo | Nv 70 | Cajado (2 mãos) | Atq.Mág +338 · INT +18 · Vida +450 |
| 🏹 Arco Asa de Dragão | Nv 70 | Arco (2 mãos) | Atq +338 · Precisão +83 · DES +18 · AGI +9 |
| 📿 Amuleto da Brasa Viva | Nv 70 | Acessório | Vida +1036 · SOR +41 · FOR +12 · VIT +12 · AGI +12 · DES +12 · INT +12 |
| 🗡️ Espada do Céu Infinito | Nv 95 | Montante (2 mãos) | Atq +452 · FOR +22 · Crít +8% · Dano Crít +35% |
| 🪄 Cajado das Mil Estrelas | Nv 95 | Cajado (2 mãos) | Atq.Mág +452 · INT +24 · Vida +700 |
| 🏹 Arco do Cometa Eterno | Nv 95 | Arco (2 mãos) | Atq +452 · Precisão +111 · DES +24 · AGI +12 |
| 📿 Amuleto do Herói | Nv 95 | Acessório | Vida +1386 · SOR +57 · FOR +18 · VIT +18 · AGI +18 · DES +18 · INT +18 |

## 7. Consumíveis

| Item | Efeito | Nv | Loja | Onde mais |
|---|---|---|---|---|
| 🧪 Poção Pequena | Recupera 25% da vida. | 1 | 15 z | Drop de monstros Nv 1–19; kit inicial |
| 🧪 Poção Média | Recupera 45% da vida. | 8 | 60 z | Drop de monstros Nv 20–39 |
| 🧪 Poção Grande | Recupera 70% da vida. | 15 | 200 z | Drop de monstros Nv 40–69 |
| 🧪 Poção Enorme | Recupera 85% da vida. | 40 | 600 z | Drop de monstros Nv 70+ |
| ⚗️ Elixir da Aurora | Recupera toda a vida. | 70 | 1.500 z | Só na loja |
| 🕯️ Vela da Verdade | Sua chama revela um item não identificado. | 1 | 120 z | Drop de qualquer monstro (0,08%) |
| 🍀 Trevo da Sorte | No refino: +5% de chance nesta tentativa. | 1 | 300 z | Só na loja |
| 🔰 Selo de Proteção | No despertar: se falhar, as cópias não se perdem. | 1 | 2.500 z | Só na loja |
| 🧰 Kit de Reparo | Conserta um item quebrado no refino (mantém refino e despertar). | 1 | 1.500 z | Só na loja |
| 🪶 Pena do Recomeço | Devolve 1 ponto de talento (tira um nó da ponta). | 1 | 800 z | Só na loja |

## 8. Materiais de refino (um por monstro)

Cada monstro comum derruba o seu material com 30% de chance. O refino de um item aceita materiais da faixa dele ou de faixas acima. Os chefes derrubam um material especial (100%).

| Monstro | Nv | Faixa | Onde | Material | Venda |
|---|---|---|---|---|---|
| Slime d'Água | 1 | 1 | Prado das Flores | 💧 Gosma Azul (35%) | 2 z |
| Slime Rosa | 2 | 1 | Prado das Flores | 🌸 Gosma Rosa (35%) | 3 z |
| Slime de Mel | 4 | 1 | Prado das Flores | 🍯 Mel Cristalizado (30%) | 5 z |
| Cogumelo Saltitante | 5 | 1 | Bosque Sussurrante | 🍄 Esporo Brilhante (30%) | 8 z |
| Raposa do Musgo | 6 | 1 | Bosque Sussurrante | 🌿 Pelo de Musgo (30%) | 10 z |
| Slime do Musgo | 8 | 1 | Bosque Sussurrante | 🟢 Gel de Musgo (30%) | 12 z |
| Caranguejo Ermitão | 9 | 2 | Costa das Conchas | 🦀 Garra de Caranguejo (30%) | 16 z |
| Água-viva Bolha | 10 | 2 | Costa das Conchas | 🔵 Gel de Água-viva (30%) | 19 z |
| Slime Coral | 12 | 2 | Costa das Conchas | 🐚 Coral Vivo (30%) | 23 z |
| Sapo Ninfeia | 13 | 2 | Pântano das Ninfeias | 🍃 Folha de Ninfeia (30%) | 27 z |
| Libélula Vitral | 14 | 2 | Pântano das Ninfeias | 🪽 Asa de Vitral (30%) | 31 z |
| Slime de Lodo | 16 | 2 | Pântano das Ninfeias | 🟤 Lodo Brilhante (30%) | 35 z |
| Carneirinho de Algodão | 17 | 3 | Colinas de Algodão | ☁️ Lã de Algodão (30%) | 40 z |
| Abelha de Pelúcia | 18 | 3 | Colinas de Algodão | 🍯 Favo de Pelúcia (30%) | 44 z |
| Slime Nuvem | 20 | 3 | Colinas de Algodão | 💧 Gota de Nuvem (30%) | 48 z |
| Slime de Areia | 21 | 3 | Dunas Douradas | ⏳ Areia Dourada (30%) | 44 z |
| Lagartixa da Duna | 22 | 3 | Dunas Douradas | 🦎 Escama Listrada (30%) | 45 z |
| Berossauro (Mini Boss) | 23 | 3 | Colinas de Algodão | 🧵 Retalho de Pelúcia (100%) | 200 z |
| Cacto Saltitante | 24 | 3 | Dunas Douradas | 🌵 Espinho Macio (30%) | 48 z |
| Tartaruga Palmeira | 25 | 4 | Oásis das Palmeiras | 🌴 Folha de Palmeira (30%) | 50 z |
| Pássaro Tâmara | 26 | 4 | Oásis das Palmeiras | 🌰 Semente de Tâmara (30%) | 52 z |
| Slime do Oásis | 28 | 4 | Oásis das Palmeiras | 💧 Gota de Oásis (30%) | 55 z |
| Raposinha Feneco ⚔️ | 29 | 4 | Cânion Vermelho | 🧣 Lenço Vermelho (30%) | 56 z |
| Abutre da Poeira | 30 | 4 | Cânion Vermelho | 🪶 Pena Empoeirada (30%) | 58 z |
| Escaravelho Rubi | 32 | 4 | Cânion Vermelho | 🔴 Casca de Rubi (30%) | 61 z |
| Múmia de Pelúcia ⚔️ | 33 | 5 | Ruínas do Sol | 🩹 Faixa de Linho (30%) | 63 z |
| Cobrinha do Cesto | 34 | 5 | Ruínas do Sol | 🧺 Vime Trançado (30%) | 64 z |
| Escorpião de Âmbar (Mini Boss) | 35 | 4 | Cânion Vermelho | 🦂 Ferrão de Âmbar (100%) | 300 z |
| Golem de Arenito | 36 | 5 | Ruínas do Sol | 🪨 Pedra do Sol (30%) | 68 z |
| Gato Esfinge ⚔️ | 37 | 5 | Templo Soterrado | 📿 Coleira Dourada (30%) | 69 z |
| Escaravelho Dourado | 38 | 5 | Templo Soterrado | 🟡 Casca Dourada (30%) | 71 z |
| Slime de Âmbar | 40 | 5 | Templo Soterrado | 🐚 Fóssil de Âmbar (30%) | 74 z |
| Slime de Neve | 41 | 5 | Trilha Nevada | ❄️ Floco de Neve (30%) | 76 z |
| Faraó Escaravelho (Boss) | 42 | 5 | Templo Soterrado | 🌞 Disco Solar (100%) | 600 z |
| Coelho Floco ⚔️ | 42 | 5 | Trilha Nevada | ⚪ Pompom de Neve (30%) | 77 z |
| Boneco de Neve | 44 | 6 | Trilha Nevada | 🥕 Nariz de Cenoura (30%) | 80 z |
| Ouriço da Geada ⚔️ | 45 | 6 | Bosque de Pinheiros | 🧊 Espinho de Gelo (30%) | 82 z |
| Esquilo Pinha | 46 | 6 | Bosque de Pinheiros | 🌰 Pinha Dourada (30%) | 84 z |
| Pinheirinho Vivo | 48 | 6 | Bosque de Pinheiros | 🌲 Resina de Pinheiro (30%) | 87 z |
| Pinguim Patinador | 49 | 6 | Lago Congelado | ⛸️ Patim Pequenino (30%) | 88 z |
| Foca Bolinha ⚔️ | 50 | 6 | Lago Congelado | 🫧 Bolha de Gelo (30%) | 90 z |
| Lobo da Geada (Mini Boss) ⚔️ | 51 | 6 | Bosque de Pinheiros | 🐺 Presa da Geada (100%) | 450 z |
| Slime de Gelo | 52 | 6 | Lago Congelado | 💠 Geleia Gelada (30%) | 93 z |
| Morcego de Cristal ⚔️ | 53 | 7 | Caverna de Cristal de Gelo | 🦇 Asa de Cristal (30%) | 95 z |
| Cristal Vivo | 54 | 7 | Caverna de Cristal de Gelo | 🔷 Lasca de Cristal (30%) | 96 z |
| Golem de Gelo | 56 | 7 | Caverna de Cristal de Gelo | 🧱 Bloco de Gelo (30%) | 100 z |
| Espírito da Nevasca | 57 | 7 | Cume da Nevasca | 🌬️ Sopro de Nevasca (30%) | 101 z |
| Mamute de Pelúcia ⚔️ | 58 | 7 | Cume da Nevasca | 🧣 Cachecol Listrado (30%) | 103 z |
| Slime Aurora | 60 | 7 | Cume da Nevasca | 🌈 Gota de Aurora (30%) | 106 z |
| Slime de Cinza ⚔️ | 61 | 7 | Campos de Cinza | 🌫️ Cinza Morna (30%) | 108 z |
| Yeti Ancião (Boss) | 62 | 7 | Cume da Nevasca | 💎 Coração de Gelo (100%) | 900 z |
| Corvo Fuligem ⚔️ | 62 | 7 | Campos de Cinza | 🪶 Pena de Fuligem (30%) | 109 z |
| Toupeira Brasa | 64 | 8 | Campos de Cinza | ⛑️ Capacetinho de Minerador (30%) | 112 z |
| Salamandra de Fogo ⚔️ | 65 | 8 | Rio de Lava | 🔥 Cauda Flamejante (30%) | 114 z |
| Peixe de Magma ⚔️ | 66 | 8 | Rio de Lava | 🐟 Escama de Magma (30%) | 116 z |
| Tartaruga Brasa | 68 | 8 | Rio de Lava | 🐢 Casco Vulcânico (30%) | 119 z |
| Martelinho Vivo ⚔️ | 69 | 8 | Forjas Esquecidas | 🔨 Cabo de Martelo (30%) | 120 z |
| Lampião Vivo ⚔️ | 70 | 8 | Forjas Esquecidas | 🕯️ Pavio Eterno (30%) | 122 z |
| Engrenagem de Bronze | 72 | 8 | Forjas Esquecidas | ⚙️ Engrenagem Pequena (30%) | 125 z |
| Slime de Magma ⚔️ | 73 | 9 | Cratera Fumegante | 🟠 Geleia de Magma (30%) | 127 z |
| Fumacinha | 74 | 9 | Cratera Fumegante | ♨️ Nuvem de Vapor (30%) | 128 z |
| Caranguejo de Obsidiana ⚔️ | 76 | 9 | Cratera Fumegante | 🦀 Garra de Obsidiana (30%) | 132 z |
| Fênix Filhote ⚔️ | 77 | 9 | Coração do Vulcão | 🧡 Pena de Fênix (30%) | 133 z |
| Dragãozinho Brasa ⚔️ | 78 | 9 | Coração do Vulcão | 🐉 Escama de Dragãozinho (30%) | 135 z |
| Golem de Obsidiana (Mini Boss) | 79 | 9 | Cratera Fumegante | 🖤 Núcleo de Obsidiana (100%) | 600 z |
| Slime Rubi | 80 | 9 | Coração do Vulcão | ♦️ Fragmento de Rubi (30%) | 138 z |
| Slime Celeste ⚔️ | 81 | 9 | Pontes de Nuvem | ☁️ Nuvem Fofa (30%) | 140 z |
| Dragão de Magma (Boss) | 82 | 9 | Coração do Vulcão | 🔥 Coração de Magma (100%) | 1200 z |
| Pássaro Brisa ⚔️ | 82 | 9 | Pontes de Nuvem | 🪶 Pena de Brisa (30%) | 141 z |
| Potrinho Alado ⚔️ | 84 | 10 | Pontes de Nuvem | 🦄 Crina de Nuvem (30%) | 144 z |
| Borboleta Aurora ⚔️ | 85 | 10 | Jardins Suspensos | 🦋 Pó de Asa (30%) | 146 z |
| Flor Estelar ⚔️ | 86 | 10 | Jardins Suspensos | 🌼 Pólen Estelar (30%) | 148 z |
| Golem Jardineiro ⚔️ | 88 | 10 | Jardins Suspensos | 🌿 Musgo de Mármore (30%) | 151 z |
| Coruja Lunar ⚔️ | 89 | 10 | Ruínas Estelares | 🌙 Pena Lunar (30%) | 152 z |
| Estrelinha Viva ⚔️ | 90 | 10 | Ruínas Estelares | ✨ Poeira Estelar (30%) | 154 z |
| Armadura Vazia ⚔️ | 92 | 10 | Ruínas Estelares | 🛡️ Placa Dourada (30%) | 157 z |
| Veado de Cristal ⚔️ | 93 | 11 | Bosque de Cristal | 💎 Galho de Cristal (30%) | 159 z |
| Fada de Cristal ⚔️ | 94 | 11 | Bosque de Cristal | 🧚 Asa de Fada (30%) | 160 z |
| Quimera Estelar (Mini Boss) ⚔️ | 95 | 11 | Ruínas Estelares | 🌠 Asa Estelar (100%) | 900 z |
| Slime Prisma ⚔️ | 96 | 11 | Bosque de Cristal | 🔺 Prisma Puro (30%) | 164 z |
| Leãozinho Celeste ⚔️ | 97 | 11 | Trono da Aurora | 🦁 Juba de Estrelas (30%) | 165 z |
| Cometa Vivo ⚔️ | 98 | 11 | Trono da Aurora | ☄️ Cauda de Cometa (30%) | 167 z |
| Slime Arco-Íris ⚔️ | 99 | 11 | Trono da Aurora | 🌈 Gota de Arco-Íris (30%) | 168 z |
| Guardião da Aurora (Boss) | 99 | 11 | Trono da Aurora | 🌟 Estrela da Aurora (100%) | 1800 z |

⚔️ = ataca sozinho.

## 9. Runas (uma por monstro)

Todo monstro derruba a runa dele. A raridade é fixa por monstro: nos monstros comuns vai de Comum a Lendário (os mais fortes da região têm as mais raras); as **Míticas** só caem de Mini Boss e Boss. O valor **não depende do nível**: a runa de um monstro do Prado serve igual no Nv 99. Todo equipamento tem **2 encaixes**; a Encantadora Runa (Capital) engata. Tirar uma runa na Encantadora devolve ela ao estoque.

| Raridade | Chance por monstro | Custo para engatar |
|---|---|---|
| Comum | 0,2% (1 em 500) | 200 z |
| Incomum | 0,1% (1 em 1.000) | 500 z |
| Raro | 0,04% (1 em 2.500) | 1.200 z |
| Épico | 0,015% (1 em 6.667) | 3.000 z |
| Lendário | 0,005% (1 em 20.000) | 8.000 z |
| Mítico | 1% (1 em 100) | 20.000 z |

| Runa | Raridade | Bônus | Monstro | Onde |
|---|---|---|---|---|
| 🔮 Runa Slime d'Água | Raro | VIT +5 | Slime d'Água (Nv 1) | Prado das Flores |
| 🔮 Runa Slime Rosa | Épico | Atq +27 | Slime Rosa (Nv 2) | Prado das Flores |
| 🔮 Runa Slime de Mel | Incomum | Esquiva +10 | Slime de Mel (Nv 4) | Prado das Flores |
| 🔮 Runa Cogumelo Saltitante | Comum | Vida +80 | Cogumelo Saltitante (Nv 5) | Bosque Sussurrante |
| 🔮 Runa Raposa do Musgo | Épico | Def +20 | Raposa do Musgo (Nv 6) | Bosque Sussurrante |
| 🔮 Runa Slime do Musgo | Comum | Def.Mág +6 | Slime do Musgo (Nv 8) | Bosque Sussurrante |
| 🔮 Runa Caranguejo Ermitão | Incomum | Vida +128 | Caranguejo Ermitão (Nv 9) | Costa das Conchas |
| 🔮 Runa Água-viva Bolha | Raro | Atq +19 | Água-viva Bolha (Nv 10) | Costa das Conchas |
| 🔮 Runa Slime Coral | Raro | Def +14 | Slime Coral (Nv 12) | Costa das Conchas |
| 🔮 Runa Sapo Ninfeia | Incomum | FOR +3 | Sapo Ninfeia (Nv 13) | Pântano das Ninfeias |
| 🔮 Runa Libélula Vitral | Raro | Atq.Mág +19 | Libélula Vitral (Nv 14) | Pântano das Ninfeias |
| 🔮 Runa Slime de Lodo | Comum | Crít +0,6% | Slime de Lodo (Nv 16) | Pântano das Ninfeias |
| 🔮 Runa Carneirinho de Algodão | Lendário | Precisão +28 | Carneirinho de Algodão (Nv 17) | Colinas de Algodão |
| 🔮 Runa Abelha de Pelúcia | Incomum | Precisão +10 | Abelha de Pelúcia (Nv 18) | Colinas de Algodão |
| 🔮 Runa Slime Nuvem | Incomum | Esquiva +10 | Slime Nuvem (Nv 20) | Colinas de Algodão |
| 🔮 Runa Berossauro | Mítico | Vida +600 · Def +45 · VIT +12 | Berossauro (Nv 23, Mini Boss) | Colinas de Algodão |
| 🔮 Runa Slime de Areia | Incomum | Atq +13 | Slime de Areia (Nv 21) | Dunas Douradas |
| 🔮 Runa Lagartixa da Duna | Comum | Atq +8 | Lagartixa da Duna (Nv 22) | Dunas Douradas |
| 🔮 Runa Cacto Saltitante | Comum | Def +6 | Cacto Saltitante (Nv 24) | Dunas Douradas |
| 🔮 Runa Tartaruga Palmeira | Comum | INT +2 | Tartaruga Palmeira (Nv 25) | Oásis das Palmeiras |
| 🔮 Runa Pássaro Tâmara | Incomum | INT +3 | Pássaro Tâmara (Nv 26) | Oásis das Palmeiras |
| 🔮 Runa Slime do Oásis | Raro | Esquiva +14 | Slime do Oásis (Nv 28) | Oásis das Palmeiras |
| 🔮 Runa Raposinha Feneco | Épico | Vida +272 | Raposinha Feneco (Nv 29) | Cânion Vermelho |
| 🔮 Runa Abutre da Poeira | Comum | Crít +0,6% | Abutre da Poeira (Nv 30) | Cânion Vermelho |
| 🔮 Runa Escaravelho Rubi | Raro | Vida +192 | Escaravelho Rubi (Nv 32) | Cânion Vermelho |
| 🔮 Runa Múmia de Pelúcia | Incomum | Crít +1% | Múmia de Pelúcia (Nv 33) | Ruínas do Sol |
| 🔮 Runa Cobrinha do Cesto | Comum | DES +2 | Cobrinha do Cesto (Nv 34) | Ruínas do Sol |
| 🔮 Runa Escorpião de Âmbar | Mítico | Esquiva +45 · AGI +12 · Crít +3% | Escorpião de Âmbar (Nv 35, Mini Boss) | Cânion Vermelho |
| 🔮 Runa Golem de Arenito | Comum | Precisão +6 | Golem de Arenito (Nv 36) | Ruínas do Sol |
| 🔮 Runa Gato Esfinge | Incomum | AGI +3 | Gato Esfinge (Nv 37) | Templo Soterrado |
| 🔮 Runa Escaravelho Dourado | Épico | INT +7 | Escaravelho Dourado (Nv 38) | Templo Soterrado |
| 🔮 Runa Slime de Âmbar | Lendário | SOR +9 | Slime de Âmbar (Nv 40) | Templo Soterrado |
| 🔮 Runa Faraó Escaravelho | Mítico | Atq +70 · Atq.Mág +70 · Crít +3% | Faraó Escaravelho (Nv 42, Boss) | Templo Soterrado |
| 🔮 Runa Slime de Neve | Comum | FOR +2 | Slime de Neve (Nv 41) | Trilha Nevada |
| 🔮 Runa Coelho Floco | Comum | AGI +2 | Coelho Floco (Nv 42) | Trilha Nevada |
| 🔮 Runa Boneco de Neve | Incomum | Def.Mág +10 | Boneco de Neve (Nv 44) | Trilha Nevada |
| 🔮 Runa Ouriço da Geada | Comum | Atq.Mág +8 | Ouriço da Geada (Nv 45) | Bosque de Pinheiros |
| 🔮 Runa Esquilo Pinha | Incomum | Atq.Mág +13 | Esquilo Pinha (Nv 46) | Bosque de Pinheiros |
| 🔮 Runa Pinheirinho Vivo | Comum | VIT +2 | Pinheirinho Vivo (Nv 48) | Bosque de Pinheiros |
| 🔮 Runa Pinguim Patinador | Épico | AGI +7 | Pinguim Patinador (Nv 49) | Lago Congelado |
| 🔮 Runa Foca Bolinha | Raro | Dano Crít +4,8% | Foca Bolinha (Nv 50) | Lago Congelado |
| 🔮 Runa Lobo da Geada | Mítico | Precisão +45 · DES +12 · Dano Crít +10% | Lobo da Geada (Nv 51, Mini Boss) | Bosque de Pinheiros |
| 🔮 Runa Slime de Gelo | Incomum | Dano Crít +3,2% | Slime de Gelo (Nv 52) | Lago Congelado |
| 🔮 Runa Morcego de Cristal | Lendário | Dano Crít +9,2% | Morcego de Cristal (Nv 53) | Caverna de Cristal de Gelo |
| 🔮 Runa Cristal Vivo | Raro | Precisão +14 | Cristal Vivo (Nv 54) | Caverna de Cristal de Gelo |
| 🔮 Runa Golem de Gelo | Incomum | SOR +3 | Golem de Gelo (Nv 56) | Caverna de Cristal de Gelo |
| 🔮 Runa Espírito da Nevasca | Comum | Def +6 | Espírito da Nevasca (Nv 57) | Cume da Nevasca |
| 🔮 Runa Mamute de Pelúcia | Raro | Def.Mág +14 | Mamute de Pelúcia (Nv 58) | Cume da Nevasca |
| 🔮 Runa Slime Aurora | Épico | Atq.Mág +27 | Slime Aurora (Nv 60) | Cume da Nevasca |
| 🔮 Runa Yeti Ancião | Mítico | Vida +800 · Def +50 · Def.Mág +50 | Yeti Ancião (Nv 62, Boss) | Cume da Nevasca |
| 🔮 Runa Slime de Cinza | Incomum | Def +10 | Slime de Cinza (Nv 61) | Campos de Cinza |
| 🔮 Runa Corvo Fuligem | Comum | Dano Crít +2% | Corvo Fuligem (Nv 62) | Campos de Cinza |
| 🔮 Runa Toupeira Brasa | Épico | Crít +2% | Toupeira Brasa (Nv 64) | Campos de Cinza |
| 🔮 Runa Salamandra de Fogo | Raro | Crít +1,4% | Salamandra de Fogo (Nv 65) | Rio de Lava |
| 🔮 Runa Peixe de Magma | Raro | DES +5 | Peixe de Magma (Nv 66) | Rio de Lava |
| 🔮 Runa Tartaruga Brasa | Comum | FOR +2 | Tartaruga Brasa (Nv 68) | Rio de Lava |
| 🔮 Runa Martelinho Vivo | Incomum | Dano Crít +3,2% | Martelinho Vivo (Nv 69) | Forjas Esquecidas |
| 🔮 Runa Lampião Vivo | Comum | AGI +2 | Lampião Vivo (Nv 70) | Forjas Esquecidas |
| 🔮 Runa Engrenagem de Bronze | Incomum | SOR +3 | Engrenagem de Bronze (Nv 72) | Forjas Esquecidas |
| 🔮 Runa Slime de Magma | Raro | AGI +5 | Slime de Magma (Nv 73) | Cratera Fumegante |
| 🔮 Runa Fumacinha | Incomum | Def.Mág +10 | Fumacinha (Nv 74) | Cratera Fumegante |
| 🔮 Runa Caranguejo de Obsidiana | Lendário | Def.Mág +28 | Caranguejo de Obsidiana (Nv 76) | Cratera Fumegante |
| 🔮 Runa Fênix Filhote | Épico | FOR +7 | Fênix Filhote (Nv 77) | Coração do Vulcão |
| 🔮 Runa Dragãozinho Brasa | Comum | Atq +8 | Dragãozinho Brasa (Nv 78) | Coração do Vulcão |
| 🔮 Runa Golem de Obsidiana | Mítico | Def.Mág +45 · INT +12 · Vida +400 | Golem de Obsidiana (Nv 79, Mini Boss) | Cratera Fumegante |
| 🔮 Runa Slime Rubi | Comum | Vida +80 | Slime Rubi (Nv 80) | Coração do Vulcão |
| 🔮 Runa Dragão de Magma | Mítico | FOR +14 · INT +14 · Dano Crít +12% | Dragão de Magma (Nv 82, Boss) | Coração do Vulcão |
| 🔮 Runa Slime Celeste | Comum | SOR +2 | Slime Celeste (Nv 81) | Pontes de Nuvem |
| 🔮 Runa Pássaro Brisa | Épico | DES +7 | Pássaro Brisa (Nv 82) | Pontes de Nuvem |
| 🔮 Runa Potrinho Alado | Incomum | VIT +3 | Potrinho Alado (Nv 84) | Pontes de Nuvem |
| 🔮 Runa Borboleta Aurora | Comum | Esquiva +6 | Borboleta Aurora (Nv 85) | Jardins Suspensos |
| 🔮 Runa Flor Estelar | Incomum | Precisão +10 | Flor Estelar (Nv 86) | Jardins Suspensos |
| 🔮 Runa Golem Jardineiro | Épico | VIT +7 | Golem Jardineiro (Nv 88) | Jardins Suspensos |
| 🔮 Runa Coruja Lunar | Raro | FOR +5 | Coruja Lunar (Nv 89) | Ruínas Estelares |
| 🔮 Runa Estrelinha Viva | Lendário | Esquiva +28 | Estrelinha Viva (Nv 90) | Ruínas Estelares |
| 🔮 Runa Armadura Vazia | Raro | SOR +5 | Armadura Vazia (Nv 92) | Ruínas Estelares |
| 🔮 Runa Veado de Cristal | Comum | DES +2 | Veado de Cristal (Nv 93) | Bosque de Cristal |
| 🔮 Runa Fada de Cristal | Comum | INT +2 | Fada de Cristal (Nv 94) | Bosque de Cristal |
| 🔮 Runa Quimera Estelar | Mítico | Atq +50 · FOR +12 · Vida +400 | Quimera Estelar (Nv 95, Mini Boss) | Ruínas Estelares |
| 🔮 Runa Slime Prisma | Comum | Atq.Mág +8 | Slime Prisma (Nv 96) | Bosque de Cristal |
| 🔮 Runa Leãozinho Celeste | Raro | INT +5 | Leãozinho Celeste (Nv 97) | Trono da Aurora |
| 🔮 Runa Cometa Vivo | Incomum | DES +3 | Cometa Vivo (Nv 98) | Trono da Aurora |
| 🔮 Runa Slime Arco-Íris | Comum | VIT +2 | Slime Arco-Íris (Nv 99) | Trono da Aurora |
| 🔮 Runa Guardião da Aurora | Mítico | Atq +60 · Atq.Mág +60 · AGI +10 · DES +10 | Guardião da Aurora (Nv 99, Boss) | Trono da Aurora |

**Total:** 294 equipamentos, 10 consumíveis, 85 materiais e 84 runas.
