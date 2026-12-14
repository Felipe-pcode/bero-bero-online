# DESIGN.md — Regras e números do jogo

Documento vivo: toda regra decidida entra aqui. Itens marcados com **[A DEFINIR]** ainda precisam de decisão. Itens marcados com **[PROPOSTA]** são sugestões que valem até alguém mudar.

Nomes como *zeny*, *runa* e *Vela da Verdade* são **provisórios** e ficam nos arquivos de dados, para trocar fácil.

---

## 1. Visão geral

- **Bero Bero Online**: idle MMORPG de navegador, single player, com bots no lugar de outros jogadores.
- O jogo farma sozinho (inclusive offline); o jogador decide build, mapa, talentos e equipamentos.
- **Sem redução de ganho diário.** O ritmo vem da curva de XP: cada nível pede bem mais XP que o anterior, e **chegar ao nível final é demorado**.
- **Progresso offline: limite de 12 horas.**

## 2. Personagem

- Criação: sexo, cabelo (curto, longo, espetado), cor do cabelo (8 opções), nome (3 a 16 letras). Não escolhe classe nem atributos.
- **Nível de Base: 1 a 99.** **Pontos de atributo estilo Ragnarok (2026-12-14):** começa com 48; ao chegar no nível N ganha floor(N/5) + 3. Subir um atributo que está em X custa floor((X − 1)/10) + 1 (até 10 custa 1, do 91 ao 98 custa 10). Do 1 ao 99 custa 530; no Nv 99 há ~1290 pontos: 2 atributos no máximo e um terceiro perto de 64, ou espalhar. Nunca tudo. Saves antigos têm os pontos devolvidos uma vez (aviso no chat). O reset custa 30 × pontos^1,15.
- **Nível de Talento: 1 a 50** [PROPOSTA] (parecido com o "nível de classe" do Ragnarok). Ganha a **mesma XP** do nível de base, com uma curva própria. Cada nível dá **1 ponto de talento**. Assim os pontos de talento acabam e o jogador não consegue pegar várias ascensões.
- Atributos: FOR, VIT, AGI, DES, INT, SOR. Começam em **1**, máximo **99** [PROPOSTA].
  | Atributo | Efeito |
  |---|---|
  | FOR | Ataque físico (+2 por ponto) |
  | VIT | Vida (+14 por ponto) e defesa (+0,6) |
  | AGI | Velocidade de ataque (+1,2%) e esquiva (+1) |
  | DES | Precisão (+1) e um pouco de velocidade de ataque (+0,3%) |
  | INT | Ataque mágico (+2) e defesa mágica |
  | SOR | Chance de crítico (+0,4%) e dano crítico (+0,6%) |
- Cada nível também dá: +18 de vida, +1,5 de ataque, +0,4 de defesa, +1 de precisão e esquiva.
- **Tetos:** chance de crítico 60%, dano crítico 300%, velocidade de ataque 3/s, redução de recarga 40%, resistência elemental 60%.
- **Sem classe, o ataque básico usa o maior entre ataque físico e mágico** [PROVISÓRIO até a Etapa 4].
- **Alocar automático (liga/desliga, começa desligado):** na aba Atributos. Ligado, os pontos vão sozinhos ao subir de nível na proporção FOR 2 / VIT 1 / AGI 1 / DES 1 (com cajado, INT no lugar de FOR). Desligado, o jogador coloca cada ponto no +. Personagem novo começa com 5 pontos livres. (O antigo preset de atributos saiu: não haverá renascer/ascensão no início.)
- Só arma e equipamento de cabeça aparecem no visual. A roupa vem da classe (sem classe: roupa azul de aprendiz).

## 2.1 Curva de XP e ritmo (Etapa 1)

- XP do nível N para o N+1 = **17,9 × N^2,3 × 1,03^N** (do 1 ao 99 em ~124 h de caça; antes 1,044 = ~362 h). Nível de Talento: **30 × N^2,3 × 1,115^N**.
- Metas usadas para calcular a curva (farm sem parar, sem equipamento, contra monstros do mesmo nível):

  | Nível | Tempo total de farm |
  |---|---|
  | 10 | ~25 min |
  | 20 | ~2,5 h |
  | 30 | ~8 h |
  | 50 | ~2 dias |
  | 70 | ~9 dias |
  | 90 | ~34 dias |
  | 99 | ~64 dias de farm sem parar ≈ **110 dias de jogo** (12 h offline + 2 h online por dia) |

- Nível de Talento 50 sai por volta do **nível de base 89**.
- Para recalcular: `npm run sim:xp` (mostra a tabela) e `npm run ajustar:xp` (acha a curva a partir das metas).
- Quando houver equipamentos (Etapa 2), o farm fica mais rápido; a curva será revista na Etapa 5.

## 2.2 Combate (Etapa 1)

- Automático, em passos de 0,1 s. Ciclo: **chamar monstro → 1,2 s andando até ele → luta → 1 s até o próximo**.
- **Acerto:** 85% + 1% por ponto de (precisão − esquiva), entre 55% e 98%. **Crítico sempre acerta.**
- **Dano:** ataque × (variação de ±10%) × (dano crítico, se for crítico) × **100 / (100 + defesa)**.
- Fora de luta recupera **6% da vida por segundo**; **sentado, 12%/s** e o farm pausa.
- Ao cair: **5 s** e revive com vida cheia, **sem perder nada** [PROPOSTA].
- Monstros: status saem do nível (`a + b × nível^c`) × multiplicadores de cada monstro (`src/data/monsters.json`). Contra um monstro do mesmo nível, sem equipamento, uma luta dura ~4 a 8 s e o personagem cai ~10 a 30 vezes por hora (é o limite: o ideal é farmar um pouco abaixo).
- Prado das Flores (Nv. 1 a 8): Slime d'Água Nv. 1, Slime Rosa Nv. 3, Slime de Mel Nv. 5.
- Moeda provisória: **zeny**, cai de todo monstro.
- **Bandos (modo ARPG, 2026-12-06):** os monstros andam em **bandos de 3 a 7** da mesma espécie, juntinhos; cada mapa tem ~30 bandos (~150 monstros). A luta é contra o **bando todo**: todos atacam ao mesmo tempo (o 1º golpe de cada um é escalonado), o **ataque normal acerta um** e as **habilidades de área acertam todos**. Quando o alvo cai, o próximo do bando vira o alvo (o personagem anda até ele se estiver longe). Monstros livres bem perto do alvo entram junto (até 10 na luta). Cada monstro de bando tem **30% da vida, 25% do ataque, 30% da XP, do zeny e da chance de cada drop** de um monstro sozinho (e conta 0,3 para o pity): um bando médio vale ~1,5 monstro antigo, então **o tempo para subir de nível e o drop por hora continuam iguais** sem habilidades de área (sim:xp e sim:loot); com área, sobe mais rápido. Ataque dos bandos por região: R1 ×0,65, R3 ×0,9, R4 ×1,06 (`balance.json → bando`). Chefes não andam em bando e não mudaram. O offline usa a mesma conta (bandos sorteados). O bando inteiro renasce junto, num lugar novo, ~7 s depois de o último cair.
- **Correria e spam (Fase 2, 2026-12-06):** o personagem anda a **4,6 quadros/s** (antes 3,2–3,4), mais a velocidade de movimento dos itens. **Todas as habilidades de dano recarregam na metade do tempo e batem a metade** (mesmo dano por segundo, o dobro de vezes): as de área do 1º ponto a cada **2,5 s**. Luz Restauradora 8 s e cura 14%; Muralha 12 s; Golpe de Escudo atordoa 0,9 s. Cada monstro de bando vale **28%** da XP (antes 30%). Ao matar vários seguidos aparece **"x5 ABATES!"** (a tela treme no 5 e no 10) e cada morte solta faíscas na cor do elemento do monstro.
- **Sub-atributos de ARPG (Fase 3, 2026-12-06):** novos status, que caem como **sub-status** nos itens (e já podem entrar em talentos): **Velocidade de movimento** (teto +60%; as **botas** agora têm de base +4% a +10%), **Penetração de defesa** (ignora parte da defesa do monstro, teto 50%), **Dano em área** (só habilidades de área, teto +150%), **Recarga das habilidades** (agora também nos itens, soma com os talentos, teto 40%) e **Ataque normal em área** (o ataque normal acerta o resto do bando com essa parte do dano, teto 60%: é o que faz o "mago de ataque normal" limpar bandos). Aparecem na ficha de Atributos e no Poder.
- **Mapas maiores (Fase 4, 2026-12-06):** os 25 mapas de caça ficaram **30% maiores em cada lado** (~1,7× a área; a pintura é esticada, e como a câmera ficou mais longe, ela aparece até menos esticada na tela do que antes), com ~55–61 bandos (~270–300 monstros) e **6 aventureiros** por mapa (antes 4). As cidades não mudaram. Mapas maiores de verdade, com pintura nova, dependem da arte (GPT).
- **Velocidade de movimento (2026-12-07):** o personagem anda a **6,2 quadros/s** desde o início (teto de velocidade de movimento +100%). **Toda bota tem velocidade de movimento como atributo principal** (+10% no Nv 1 até +30% nas melhores). Cada linha da roda dá +4% no 2º ponto e +4% (Caçador e Ladino +6%) no 7º. O **4º ponto de cada linha é uma habilidade de movimento**, que sai sozinha ao correr para o próximo bando e **não conta no limite de 4 ativas**: Guerreiro **Salto Brutal** (salta e esmaga o bando, área ×0,6), Mago **Teleporte** (some e aparece), Clérigo **Asas da Luz** (+60% de velocidade por 6 s), Guardião **Investida de Escudo** (avança, acerta e atordoa o bando), Caçador **Rolamento** e Ladino **Passo Sombrio** (some e surge com um crítico). O +3 do atributo que ficava no 4º ponto foi para o 5º. Não é usada para chegar no chefe. Ícones provisórios.
- **Ritmo por progressão (2026-12-08):** a velocidade de movimento é o "ritmo" do personagem: sem equipamento o jogo roda como 1×, no meio do jogo (botas + talentos, perfil 3) como ~1,5× e no fim (perfil 5) como ~2×. Teto de velocidade de movimento +200% (2026-12-08, pedido do usuário): quem empilha tudo em velocidade passa de 2× e chega até 3×. Fontes extras de velocidade: sub-status de velocidade mais forte (0,04 + 0,0012 × nível) e 7 runas de bichos rápidos (Coelho Floco e Lagartixa da Duna +4%, Potrinho Alado e Cometa Vivo +6%, Pinguim Patinador e Pássaro Brisa +10%, Estrelinha Viva +14%). O ritmo acelera a corrida, a espera entre bandos (1 s ÷ ritmo, com a recuperação de vida no mesmo ritmo), a volta dos bandos no mapa e os passos da caminhada. Botas: 0,08 + 0,0042 × nível (× raridade, × refino/despertar). O jogo nunca muda a própria velocidade; quem acelera é o personagem.
- **Câmera de ARPG (2026-12-06):** nos mapas pintados a câmera fica mais longe (o personagem com ~7% da altura da tela, antes 11%) para ver o bando todo e os bandos em volta. A rodinha do mouse aproxima (até a câmera antiga e além) e afasta mais um pouco (`CAMERA_ARPG` em main.ts).

## 2.3 Emotes e sentar

- 8 emotes em balão: Coração, Surpresa, Dúvida, Feliz, Estrela, Risada, Hmm, Sono. O personagem também usa alguns sozinho (ao subir de nível, ao cair e às vezes ao vencer).
- Sentar: pausa o farm e recupera vida mais rápido.

## 2.4 Visual do personagem, armas e interface (Etapa 3,5)

- **O que aparece no personagem:** só a arma principal, a arma secundária (escudo) e o equipamento de cabeça. Armaduras, botas, anéis etc. não mudam o visual.
- **A roupa só muda por visual:** comprado (cash) ou o visual exclusivo da classe, ganho ao pegar a classe pelos talentos.
- **Golpes por tipo de arma:**

| Arma | Golpe | Distância |
|---|---|---|
| Espada de uma mão | corte | corpo a corpo |
| Espada de duas mãos, machado | corte largo e mais lento | corpo a corpo |
| Adaga, maça | estocada / pancada rápida | corpo a corpo |
| Arco | flecha | longe (2,8 quadros) |
| Cajado | magia | média (2,3 quadros) |
| Sem arma | soco | corpo a corpo |

- O dano aparece quando o golpe, a flecha ou a magia acerta.
- **Caminhada:** com a imagem `<nome>_andar.png` (4 poses) o personagem anda de verdade; sem ela, balança de leve.
- **Interface:** tela de abertura (Continuar, Criar personagem, Opções); barra de ícones com dica; chat com abas Exp, Geral, Grupo, Guild, Mercado; mapa do mundo em trilha com detalhes de cada mapa. Por enquanto existe **um save só**: criar outro personagem apaga o atual (o jogo pede confirmação).
- Nome do jogo: **Bero Bero Online**.
- **Ataque de longe:** só **arco** (10,8 quadros) e **cajado** (magia, 9,2 quadros) atacam de longe (alcance dobrado em 2026-12-05). Nenhuma arma passa de **12 quadros** (`balance.json → combate.alcance`). A distância é **só visual**: no motor da luta, todas as armas levam o mesmo tempo para chegar ao monstro e o monstro ataca igual. Assim, quem ataca de longe **não farma mais** do que quem bate colado. Um **livro** (magia) pode virar um tipo de arma novo no futuro, com as mesmas regras do cajado.

- **Cada um no seu espaço:** personagem, monstros e (no futuro) outros jogadores têm um "corpo" no chão. Ninguém fica dentro do corpo de outro; quem esbarra é empurrado para o lado. O personagem para encostado no monstro, nunca em cima dele.
- **Aparência:** em Opções → "Aparência do personagem" dá para mudar sexo, penteado e cor do cabelo a qualquer momento (o nome não muda).
- **Capuz:** itens de cabeça com `visual: "capuz"` ficam por trás da cabeça, com o rosto na abertura (ex.: Capuz do Berossauro). Os outros ficam por cima, como chapéu.
- **Trocar de mapa:** mostra só a tela de carregamento ("Viajando para…") e entra direto no mapa, sem o menu de abertura.

## 2.5 Regiões, Mini Boss e Boss (Etapa 3,5)

- O mundo é dividido em **regiões de 5 mapas**. O **5º mapa de cada região tem um Mini Boss**.
- **Região 1 · Terras do Amanhecer:** Prado das Flores (1–8), Bosque Sussurrante (8–15), Costa das Conchas (15–25), Pântano das Ninfeias (25–35), Colinas de Algodão (35–45, Mini Boss).
- **Mini Boss:** aparece de vez em quando no lugar de um monstro comum (`miniBoss.chance` no JSON do mapa; hoje 0,5%, cerca de 1 a cada 200 monstros, umas 2 vezes por hora). É bem mais forte, grita a fala dele na luta e, se o jogador cair, vai embora. Dropa um item um pouco mais raro, **sem ser quebrado**, com chance baixa. Itens com `exclusivo` só caem do chefe.
- **Chefes no mapa (2026-12-06):** cada mapa de chefe tem **um** chefe por vez, com volta no **relógio de verdade** (salvo no personagem, conta mesmo com o jogo fechado): **Boss volta entre 1 h e 1 h 30**, **Mini Boss entre 25 e 35 min** depois de morrer (`balance.json → chefeVolta`). Ele nasce **num lugar sorteado do mapa** a cada vez e fica parado esperando. No minimapa aparece como **coroa dourada (Boss)** ou **coroa prata (Mini Boss)**; morto, o minimapa mostra "morto às HH:MM · volta entre HH:MM e HH:MM". O farm offline não luta com chefes.
- **Luta de chefe em grupo (2026-12-06):** **todos que estão no mapa quando o chefe nasce podem lutar**, sem precisar formar grupo (os aventureiros do mapa e outros que chegam de fora; no online, jogadores de verdade). A vida do chefe é uma só; ele ataca um lutador sorteado por golpe. Quem cai sai daquela luta (o dano dele continua contando). Se todos caírem, o chefe vence e volta em 1 min em outro lugar. Se a luta passar do tempo (`furia` em monsters.json), ele fica **furioso** e bate 4× mais forte: é isso que faz um grupo menor que o pedido não dar conta. **Prêmio:** todos que bateram ganham XP, zeny e a chance de drop; o **top 3 de dano ganha +50%** de chance nos drops próprios do chefe (`balance.json → chefeGrupo`). Depois da luta sobe a **tabela de dano**, que fica no menu **👑 Chefes** até ele voltar. O menu mostra todos os chefes: imagem, nível, região, mapa (botão "Ir ao mapa"), quantos jogadores pede, drops com chance, vivo/morto e a janela de volta.
- **Força dos chefes (pelo perfil da região):** quantos jogadores do perfil da região (equipamento da região + o que a região pede) cada chefe exige: **R1** Mini 2 · **R2** Mini 2, Boss 3 · **R3** Mini 3, Boss 5 · **R4** Mini 4, Boss 7 · **R5** Mini 7, Boss 10. É só a régua para calcular a força: um jogador mais forte (ex.: build completa da Região 5) vence sozinho um chefe das primeiras regiões. Meta da simulação (`npm run sim:regioes -- chefes`): com o mínimo pedido, 70–95% de vitórias; com 1 a menos, no máximo 35%; luta de 60–150 s (Mini) e 90–240 s (Boss).
- **1º Mini Boss: Berossauro** (Nv. 45), um dino de pelúcia que grita **"Bero Bero!"**. Drops: Retalho de Pelúcia (100%), Cauda de Pelúcia (incomum, 12%), Capuz do Berossauro (raro, cabeça, 4%). Teste com `npm run sim:chefe`: sem equipamento você perde; com equipamento comum de nível 35 vence em ~40–50 s.
- O **Berossauro é o mascote do jogo** e o elemento principal do logo (no lugar do slime).
- **Boss de verdade (futuro):** alguns mapas mais à frente terão Boss de verdade, para **farmar em grupo** e tentar o drop dele. Entra quando houver grupo/bots.
- Equipamentos comuns novos: faixa 25 (Mitrilo) e faixa 35 (Rúnico), e especiais de cada mapa.

## 3. Árvore de talentos e classes (Etapa 4)

- **Roda única** (`src/data/talentos.json`): centro + 6 linhas de 10 pontos (Guerreiro, Mago, Clérigo, Guardião, Caçador, Ladino) + 6 pontes de 3 pontos entre linhas vizinhas. Nos pontos 3 e 6 de cada linha há uma **habilidade ativa** (losango); o 10 é um **notável** (bônus grande).
- **1 ponto por Nível de Talento.** Só se aprende um ponto ligado a outro já aprendido (começa no centro).
- **Reconhecimento de classe:** principal com **8 pontos** numa linha; dual com **8 numa linha e 6 na linha vizinha** (a ponte entre elas é o caminho mais curto). Duais: Cavaleiro Arcano (Guerreiro+Mago), Druida (Mago+Clérigo), Paladino (Clérigo+Guardião), Mestre das Feras (Guardião+Caçador), Patrulheiro (Caçador+Ladino), Duelista (Ladino+Guerreiro). A tela mostra sempre a classe atual ou "Sem classe: junte 8 pontos numa linha".
- Qualquer classe usa qualquer arma; a arma da linha dá **+15%** de dano. Cada linha tem um tipo de dano (físico ou mágico) que decide qual ataque conta.
- **1º ponto de cada linha = habilidade ativa de área (2026-12-06):** Guerreiro **Corte Giratório**, Mago **Bola de Fogo**, Clérigo **Círculo Sagrado**, Guardião **Pisão Sísmico**, Caçador **Chuva de Flechas**, Ladino **Leque de Adagas**. Todas com recarga de 5 s e dano por alvo mais baixo (×0,8 a ×1,7), porque acertam o bando todo. O ponto de atributo que estava no 1º lugar foi para o 3º (Guerreiro, Mago), para o 6º (Caçador) ou juntou com o 2º (Clérigo, Guardião, Ladino). Os ícones das 3 novas são provisórios (cópias de outras habilidades) até chegar a arte.
- **Habilidades:** até 4 ativas, usadas sozinhas na luta (cura, golpe em área, buff, atordoar, crítico garantido etc.), com recarga.
- **Ascensão:** classe reconhecida libera uma mini-árvore de 4 pontos própria da classe; 1 ponto a cada 12 Níveis de Talento.
- **Roupas:** cada classe reconhecida libera a roupa dela (fica liberada para sempre; escolhe-se no painel).
- **Pena do Recomeço** (loja, 800 z) devolve 1 ponto (só pontos da ponta, para não deixar buracos). **Reset completo:** 150 z × Nível de Talento.
- **Equilíbrio (Etapa 5):** `npm run sim:classes` mede o dano por segundo das 12 classes nos níveis 20, 50 e 90 com o mesmo equipamento; meta ±10% da média. `npm run ajustar:classes` corrige o `multDano` de cada classe e o `ajusteInicio` (correção que some até o nível 50, para as principais ficarem parecidas no começo). Resultado: nível 20 entre −5% e +6%; nível 50 e 90 entre −10% e +9%.

## 4. Equipamento

- Espaços: **arma, mão secundária/escudo, cabeça, corpo, capa, botas, acessório 1, acessório 2.** Arma de duas mãos tira o escudo (e vice-versa).
- Raridades: **comum, incomum, raro, épico, lendário, mítico** (as mesmas das runas). O Lendário é 1 por faixa, cai de 1 em 60.000 monstros (3× mais raro que o Épico) e fica entre o Épico e o Mítico em força (status do comum ×2,45; Épico ×2,1; Mítico ×2,8).
- **Base fixa + sub-status sorteados:** cada item tem sempre os mesmos status base (`src/data/items.json`) e, ao cair, sorteia **sub-status** (comum 0–1, incomum 1–2, raro 2, épico 2–3, lendário 3, mítico 3–4). Cada sub-status tem uma **qualidade**: Fraco (50%), Bom (28%), Ótimo (15%), Excelente (5,5%) e **Lendário** (1,5%, valor ×1,25). O valor cresce com o nível do item e com a raridade (épico ×1,45, lendário ×1,58, mítico ×1,7). Itens da loja não têm sub-status. Sub-status roxo (Excelente) ou Lendário ao identificar mostram uma **revelação com suspense** (vela queimando mais tempo, brilho).
- Itens **raro ou melhor** caem **não identificados**: não dá para equipar até acender uma **Vela da Verdade** (loja: 120 z). A vela só revela *qual* item é. Não identificado vende por 60% do preço.
- Faixas de equipamento: nível **1, 8, 15, 25, 35, 45, 55, 65, 75, 85 e 95**. Monstros dropam itens da sua faixa (acima do Nv 40: a faixa mais alta até nível + 2). A tabela completa de itens e drops está em **ITENS.md** (gerada por `node scripts/doc-itens.cjs`).
- **Regra de progressão:** cada região pede um sistema a mais. R1: só os drops. R2: + atributos e talentos. R3: + refino (~+5). R4: + despertar (~+7 ✦2). R5: + runas (~+9 ✦4). Conferido por `npm run sim:regioes` (veja PLANO-5-REGIOES.md).
- **Mochila:** 60 espaços, só para equipamentos. Poções, velas, fragmentos e materiais ficam no **estoque** (sem limite).
- **Venda automática:** opção "nada / comuns / comuns e incomuns". Com a mochila cheia, o que cai é vendido sozinho de qualquer jeito.
- **Poder (⚡):** soma ponderada dos status (pesos em `balance.json → poder`). Serve só para comparar rapidamente.

### Drops (balance.json → loot)
- Por monstro, um equipamento da faixa: comum 2%, incomum 0,6%, raro 0,06%, épico 0,005%.
- **Pity:** cada monstro sem raro+ soma 1. Após 400, a chance de raro/épico sobe até ×6; aos 1.500, cai um raro garantido.
- **Fragmento Mítico:** 0,05% por monstro; 50 fragmentos = 1 item mítico aleatório (já identificado).
- Extras: Vela da Verdade 0,08%, Poção Pequena 1%. Cada monstro tem materiais próprios (30–35%), usados no refino (Etapa 3).
- Simulação (`npm run sim:loot`, 24 h no Prado): ~1 raro a cada 45 min, ~2 épicos por dia, mítico em ~3 dias.

### Poções
- Pequena 25% da vida (15 z), Média 45% (Nv. 8, 60 z), Grande 70% (Nv. 15, 200 z). A loja só vende poções a partir do nível delas.
- Poção automática: usa a melhor poção quando a vida fica abaixo do limite escolhido (padrão 35%), no máximo a cada 3 s.

### Mapas
- Prado das Flores (Nv. 1–8), Bosque Sussurrante (Nv. 8–15), Costa das Conchas (Nv. 15–25). Viagem livre pelo botão Mapa.

### Progresso offline
- Ao abrir, o jogo roda **o mesmo motor de luta** pelo tempo fora (mínimo 1 min, máximo **12 h**, eficiência 100%) e mostra um resumo. Tudo vale: XP, drops, pity, poções, venda automática e quedas.

## 5. Refino (até +20) (Etapa 3)

- Feito na **Forja do Armeiro** (NPC na Vila, ou botão 🔨 Forja no detalhe do item). Custa zeny (40 × 1,28^nível) e materiais da faixa do item ou maiores (2 + 1,2 por nível).
- Cada nível dá **+6%** em todos os status do item (base e sub-status).
- Chance: 95, 92, 88, 83, 77, 70, 63, 56, 50, 44, 39, 34, 30, 26, 23, 20, 17, 15, 13, 11% (do +1 ao +20). Cada falha seguida dá +2,5% (até +25%). **Trevo da Sorte** (loja, 300 z): +5%.
- **Ao falhar:** a partir do +8 há chance de **baixar 1 nível** (10% no +8, subindo até 25% no +15 em diante); senão nada acontece.
- A partir do +4, **3% de chance de quebrar** numa falha: o item fica "(quebrado)", sai do corpo e não pode ser usado, refinado, despertado nem vendido até um **Kit de Reparo** (loja, 1.500 z). Mantém refino e despertar.
- Simulação (`npm run sim:refino`): até +10 ~15 tentativas e ~8 mil zeny; até +15 ~40 tentativas e ~67 mil; até +20 ~130 tentativas, ~680 mil zeny e ~2,6 quebras.

## 6. Despertar (até ✦10) (Etapa 3)

- Na mesma Forja. Gasta **cópias do mesmo item** (identificadas, sem cadeado, as mais fracas primeiro): 1, 1, 1, 2, 2, 2, 3, 3, 4, 5.
- Chance: 100, 90, 80, 70, 60, 50, 40, 32, 25, 20%. Custo 150 × 1,45^nível zeny.
- **Falha:** perde as cópias e mantém o nível. **Selo de Proteção** (loja, 2.500 z) salva as cópias.
- Cada nível dá **+4%** em todos os status do item (soma com o refino).

## 7. Runas (no lugar de cartas)

- **Todo monstro** derruba a runa dele (ex.: "Runa Slime Rosa", "Runa Faraó Escaravelho"). Ela vai para o estoque.
- **Raridades:** Comum, Incomum, Raro, Épico, Lendário e Mítico. Quanto mais rara, menor a chance (de 1 em 500 a 1 em 20.000).
- A raridade de cada runa foi **sorteada**, sem olhar nível nem região: um monstro do começo pode ter uma Lendária e um da Região 5 uma Comum. Assim o jogador volta a mapas antigos atrás da runa da build dele, e um jogador de nível baixo com sorte pode achar algo valioso para vender ou guardar.
- O valor da runa **não depende do nível**: serve igual no Nv 1 e no 99. As runas comuns a lendárias só complementam a build (1 bônus pequeno).
- **Míticas:** só caem de Mini Boss e Boss (1% por vitória). São as mais fortes do jogo, com 3 a 4 bônus grandes.
- **Todo equipamento tem 2 encaixes.** A **Encantadora Runa**, na Capital, engata (custa zeny pela raridade). Tirar uma runa na Encantadora devolve ela ao estoque, para usar em outro item. Refino e despertar não mexem na runa.
- Lista completa em ITENS.md (seção 9). Números em `balance.json → runas`.

## 8. Aventuras: masmorra, Torre e Mítica+ (Etapas 6 e 7)

Botão 🏰 do menu (ou o Guarda Tomé, do Quadro de Caça, na Vila). Enquanto a aventura acontece, o farm do mapa espera.

- **Num mapa (Parte 11):** a masmorra e a Mítica+ acontecem na pintura da Toca do Berossauro: o grupo anda pelo caminho e cada onda aparece numa parada; o chefe fica na clareira do fim. A Torre é uma sala quadrada por andar, com todos os monstros de uma vez; depois da vitória: Próximo andar, Voltar ou a chave **Subir sozinho** (3 s). Derrota na Torre volta para a cidade. Números em `src/data/aventuras.json`; simulação em `npm run sim:aventuras`.

- **Masmorra Toca do Berossauro:** grupo de 3 (você + 2 bots de outras classes; um deles sempre acerta a fraqueza física do chefe), 3 ondas de monstros e o chefe **Berossauro Ancião**.
  - Fácil: monstros Nv. 12, pede Nv. 10 e 500 de Poder. Normal: Nv. 25, pede Nv. 22, 1.200 de Poder e Fácil vencida. Difícil: Nv. 38, pede Nv. 32, 2.200 de Poder e Normal vencida.
  - Simulação (jogador com equipamento comum +4): no nível mínimo vence ~50–90%; uns níveis acima, ~90–100%.
- **Chefe:**
  - **Barra de quebra (100)**: acertar a fraqueza física (Corte / Perfuração / Impacto, pela arma) tira 4 por golpe e 10 por habilidade; a fraqueza elemental (habilidade do elemento) tira mais. Barra vazia = **quebrado por 8 s**: não ataca e leva +50% de dano; se morrer quebrado, **dá um item a mais**.
  - **Golpe forte**: a cada ~14 s ele carrega 2,5 s; toque em **🛡️ DEFENDER!** a tempo e ele fica tonto. Se não, acerta o grupo todo (32% da vida).
  - **Orbe de inspiração**: aparece a cada ~18 s por 3,5 s; tocar dá +25% de dano ao grupo por 8 s.
- **Recompensa:** XP, zeny, materiais da faixa e baú com item puxado para a sua classe. A primeira vitória em cada dificuldade dá mais.
- **Torre sem Fim:** sozinho, 50 andares (monstros Nv. 3 + 1,2 por andar). A cada 5 andares, um chefe com fraquezas sorteadas. A cada 10 andares, um presente. O recorde fica salvo.
- **Mítica+:** a mesma masmorra em níveis +1, +2, … (monstros Nv. 40; cada nível ×1,09 de vida e ataque), com **5 minutos**. Vencer no tempo libera o próximo nível. O bônus do chefe quebrado diminui a cada nível. Pede Poder (2.600 + 250 por nível) e a Difícil vencida. Simulação: +1 ~83%, +5 ~54%, +10 ~13%.
- Loot geral: farm comum aleatório; masmorras puxam para a classe; pity + fragmentos míticos. Moeda provisória: **zeny**.

### Sets e arma divina
- **Sets** (src/data/sets.json, src/core/sets.ts): 4 peças (corpo, capa, botas e luvas; arma, mão secundária, cabeça e acessórios ficam de fora, pedido do criador em 2026-12-14). 2 e 4 peças diferentes vestidas ligam bônus que somam (o de 4 juntou o antigo de 4 com 80% do antigo de 6).
- **Raro** (Nv 40, masmorra Difícil, 15% por vitória): Sentinela (vida/defesa), Caçador de Bandos (área), Duelista (crítico/alvo único), Andarilho (velocidade). Bônus leves.
- **Épico** (Nv 70, masmorra Insana, 8%): Colosso, Tempestade, Carrasco, Vento Eterno. Fortes (+~45% de Poder).
- **Lendário** (Nv 90, masmorra Abissal, 4%; 70% de cair o da sua classe): um por classe, só ela veste. Com 2 e 4 peças muda as habilidades da classe (dano, recarga, área +1 quadro).
- **Masmorras**: Difícil agora é Nv 45 (pede 40); Insana Nv 80 (pede 70); Abissal Nv 98 (pede 90). Todas dão itens da faixa no baú, como antes.
- **Arma divina** (raridade acima do mítico, uma por tipo de arma): só cai da Mítica+ acima da +8, chance 0,002% × (chave − 8)², até 3%. Status enormes, +1 habilidade ativa (5) e +25% de dano em todas as habilidades. Simulação (npm run sim:sets): Poder 7.6k → 12.5k, Mítica+15 em 48 s em vez de 112 s.

## 9. Direção de arte

- Pixel art "HD" isométrica (2,5D), chibi, monstros fofos e arredondados, paleta quente e pastel.
- Iluminação moderna por cima do pixel: raios de luz, brilho (bloom), partículas, sombras suaves e um leve desfoque nas bordas da tela (tilt-shift).
- A arte é **provisória e gerada por código**. Cada imagem tem um nome (ex.: `char.body`, `deco.tree`) no arquivo `src/data/assets.json`. Para trocar por uma imagem de verdade, basta colocar o PNG em `public/assets/` e apontar o nome para ele (ver README).

### Personagem (estilo da referência, desenho próprio)

- **Arte final vem de imagens geradas por IA** (guia em `PACOTE-ARTE-IA.md`): 3/4 (2,5D), chibi, pixel HD, roupa de **aventureiro iniciante** (capa de viagem, couro, cinto com bolsas, botas). Uma imagem por sexo + penteado; o cabelo vem verde-limão e o jogo troca pela cor escolhida. O desenho por código abaixo é só o substituto enquanto a imagem não existe.

- Segue o **estilo** do Piparune Online (pixel HD chibi). **Não** copia os personagens, roupas ou penteados deles: o desenho é nosso.
- Pixel HD: o pixel do personagem tem **metade do tamanho** do pixel do cenário (~120 px de altura na imagem, ~62 no mundo).
- Proporção chibi: cabeça e cabelo ~40% da altura, pernas curtas, olhos grandes com brilho, bochecha corada, contorno escuro na cor do material (não preto).
- **Feminino:** cintura fina, quadril e busto marcados, ombros estreitos, queixo suave, cílios. Roupa: blusa com mangas bufantes, corpete com cordão, saia rodada com babado e anágua, meia até a coxa e bota curta.
- **Masculino:** ombros largos, laterais retas, maxilar marcado, sobrancelha grossa. Roupa: camisa de manga longa, colete de couro com lapela, lenço no pescoço, cinto largo, calça e bota alta.
- **Penteados exclusivos por sexo (6 cada):**
  - Feminino: Longo liso, Rabo de cavalo, Chanel, Maria-chiquinha, Coque, Ondulado.
  - Masculino: Curto, Espetado, Franja lateral, Médio, Rabo no ombro, Topete.
- Código: `src/render/heroArt.ts` (desenho em curvas → reduzido para a grade de pixels). A roupa é provisória: na Etapa 4 ela passa a vir da classe.

### Paleta base (provisória)

| Uso | Cor |
|---|---|
| Grama | `#8fcf6b` / clara `#b4e384` / escura `#6bb25a` |
| Caminho de terra | `#e8c896` |
| Flores | rosa `#ff9ec7`, amarelo `#ffe07a`, branco `#fff6e8`, lilás `#c7a7ff` |
| Sombras | roxo escuro `#3b2f5c`, transparente |
| Luz | creme quente `#fff1c9` |

---

## Histórico de decisões

- **2026-12-14 (pontos de atributo e sets):** pedido do criador: distribuição de pontos como no Ragnarok, para que a build seja uma escolha e não dê para ter tudo no máximo. Para manter o ritmo: FOR/INT dão 2,3 de ataque por ponto (era 2), VIT dá 20 de vida e 0,75 de defesa, AGI dá 1,8% de velocidade de ataque; os bots e perfis agora põem (em valor) 40% no atributo de dano, 20% no da classe, 25% em VIT, 10% em AGI e 5% em DES. Ataque dos bandos R3 ×2,25 e R4 ×2,35; chefes reajustados com scripts/ajustar-chefes.ts. sim:regioes tudo na meta; 99 em ~32 dias sem parar (antes 33). No mesmo dia entraram os sets, as masmorras Insana e Abissal e as armas divinas (seção 8).

- **2026-12-06 (Fases 2 a 4 do modo ARPG, aprovadas pelo criador de uma vez):** correria e spam, sub-atributos de ARPG e mapas maiores (seção 2.2). Rebalanceado de novo: ajustar:classes; ataque dos bandos R3 ×0,95 e R4 ×1,1; Lobo da Geada vida ×70; Guardião da Aurora ataque ×21,2. Tudo na meta em sim:regioes; 99 em ~19 dias de farm sem parar (antes 18) no sim:xp; drop por hora igual; aventuras um pouco mais fáceis (masmorra fácil no nível mínimo 63%). Ficou para depois: resistências que precisam ser "capadas" para passar de região (como no PoE) e mapas com pintura nova.
- **2026-12-06 (Fase 1 do modo ARPG):** pedido do criador: muitos monstros juntos, ataques em área que façam sentido e sensação de ARPG, sem deixar de ser idle. Entraram os **bandos** (seção 2.2), o **1º ponto de cada linha da roda virou habilidade de área** (seção 3) e a **câmera de longe**. Rebalanceado por simulação: `ajustar:classes` refez o dano das classes; Escorpião de Âmbar (vida ×75) e Golem de Obsidiana (×51,5) ficaram um pouco mais fortes; sim:regioes, sim:xp, sim:loot e sim:aventuras dentro da meta. Próximas fases: mais correria e spam (recargas curtas, personagem mais rápido), sub-atributos de ARPG (área, alvos, velocidade de movimento, penetração) e mapas maiores.

- **2026-12-05 (Etapas 3 a 7 de uma vez, com desenho provisório):** entraram refino até +20 e despertar até ✦10 (Forja do Armeiro), a roda de talentos com as 12 classes, habilidades, ascensão, roupas e reset, o balanceamento das classes por simulação, a masmorra com grupo de 3 e chefe com barra de quebra, a Torre sem Fim e a Mítica+. **Os itens deixaram de ser fixos:** agora têm sub-status sorteados com qualidade (pedido do jogador, como no Ragnarok que ele joga), com revelação com suspense para roxo e lendário. Também: identificar todos de uma vez, zoom da tela (+/− e roda do mouse), reset de atributos por zeny (30 × pontos^1,3), filtros na mochila (armas, armaduras, acessórios, consumíveis, materiais), vender até raros, e filtro por nível na loja. Toda a interface nova é provisória: a arte vem num briefing único (BRIEFING-PARTE-10.txt). Tiradas do mapa as gaivotas e os tufos de mato (destoavam).

- **2026-12-05 (cidade de verdade e piloto aprovado):** a caminhada de costas da F_0 foi aprovada. A **Vila do Amanhecer virou um lugar de verdade**: só se anda na praça, nas ruas e na ponte; prédios, fonte, postes, floreiras, portão e **NPCs são sólidos** (ninguém passa por cima). O clique acha um **caminho que desvia** de tudo, e WASD escorrega ao longo das paredes. O personagem **passa atrás** da fonte, dos postes, das floreiras e do arco do portão. O **portão leva ao Prado das Flores**. Tudo isso fica marcado no JSON da cidade (`cenario`), em frações da pintura. Chegou a **Parte 8 completa** (itens 1–70): F_0 e M_0 têm caminhada e pose parada de costas e as **poses de ataque com o punho vazio** — golpe de duas mãos (preparo, golpe, fim) e arco (puxada, soltura). O jogo põe a arma equipada na pega de cada pose (pegas medidas à mão em `PEGAS`, heroPack.ts), por trás dos punhos; espada grande e machado usam as poses de golpe, o arco usa as de arco. Os outros 10 personagens e as outras armas continuam com o braço móvel até a arte chegar.
- **2026-12-05 (mapas grandes, cidade e Parte 8 instalada):** os mapas viraram **mapas grandes** (3 a 4 telas de largura): a câmera segue o personagem e o **minimapa** (canto de cima à direita) mostra você, os monstros, os outros aventureiros e o covil do Mini Boss, com contagem para ele nascer. Cada tipo de monstro tem a sua **zona de caça**; o personagem caça o monstro livre mais perto de verdade. O Mini Boss nasce **um só, no covil, de tempos em tempos** (4 min nas Colinas). Entraram **4 aventureiros (bots)** por mapa que disputam monstros e o Mini Boss com você. Isso prepara o MMORPG: no online, os bots viram jogadores de verdade. Chegou a **Vila do Amanhecer**: na cidade o autoplay para, o jogador anda **clicando no chão ou com WASD/setas** e conversa com os 8 NPCs (a Loja saiu do menu e abre pela Tia Marta e pelo Armeiro; a Estalajadeira cura; o Cocheiro leva aos mapas). Arte da Parte 8 (itens 1–53) instalada: os 5 mapas refeitos e a cidade (convertidos para JPG, ~1,4 MB cada), 8 NPCs e 4 retratos, 16 emotes do Berossauro, peças de interface e a **caminhada de costas da F_0** (teste). Enquanto o "kit por região" não chega, o mapa grande é montado a partir da pintura: cantos e bordas da pintura nas bordas do mapa (esfumados, sem emenda) e o chão aberto misturado em pedaços sorteados, sem grade. **Monstros revidam logo** (0,35 s depois do começo da luta, antes era um ataque inteiro). Novo tipo de monstro **agressivo**: ataca quem entra no alcance dele (6 quadros). **Todo Boss é agressivo**; Mini Boss pode ser reativo ou agressivo (o Berossauro é reativo). Monstros agressivos entram nos próximos mapas.

- **2026-12-05 (jogabilidade e Parte 8 pedida):** apresentação de testes fica na Região 1 (mapas 1 a 5). **Chaves ON/OFF**: "Alocar automático" logo abaixo de SOR e "Auto-equipar" na Mochila (veste sempre o que dá mais ⚡ Poder, ao cair item ou subir de nível). **Cadeado** nos itens: item travado não é vendido nem pelo "vender tudo". **Vida embaixo do personagem** (com opção em Opções para esconder; mana entra quando existir). **Painel de mapa no canto de cima à direita**: mapa atual, setas para o anterior/próximo, abre o mapa do mundo, selo Fácil/Recomendado/Difícil pelo nível, **analisador de XP** (XP/h, tempo para o próximo nível, zera ao trocar de mapa e no botão Resetar), **ping** e **hora do servidor** (Brasília, para eventos com horário). **Coroa prata = Mini Boss, ouro = Boss** (futuro). O "desfoque nas bordas" vem desligado e mais fraco; parte do embaçado é a pintura pequena (1672×941), por isso os mapas novos vêm em 3344×1882. **Golpes revistos**: preparo que desacelera, golpe que acelera e passa do alvo, "travadinha" no acerto, arma com peso (atrasa e chicoteia) e tranco no corpo. Decidido que a **Primeira Cidade** (Vila do Amanhecer, sem monstros: lojas, Inn, quadro de caça, NPCs) abre a trilha e a Loja da Tia Marta sai do menu e vira NPC lá (com VIP, no futuro, abre de qualquer lugar). **Cada região tem que ser muito diferente** das outras (paleta, chão, formato da área aberta, monstros). Desenhar todas as combinações personagem × arma × chapéu × direção × ação daria ~20 mil imagens: o caminho escolhido é **pose com o punho vazio** (o jogo põe a arma e o chapéu certos em cada pose), começando por um piloto com F_0 e M_0 (costas, golpe de duas mãos e arco). Parte 8 pedida: revisão da interface com fotos de cada painel, 16 emotes novos, mapas da Região 1 refeitos e diferentes, a cidade e 8 NPCs, e o piloto do personagem.

- **2026-12-04 (Parte 6 piloto no jogo):** personagem com **braço móvel**: corpo sem o braço da frente + braço que gira no ombro, com a arma presa no punho. O corte sobe por trás da cabeça e desce na frente; a estocada vai reta; o arco fica em pé na mão; o cajado sobe e aponta. Por enquanto só a F_0, e só parada ou atacando: andando, usa os quadros de caminhada. **Itens de cabeça vestidos** (`public/assets/vestir/`): a frente vai na frente da cabeça e a parte de trás (`_tras`) atrás. Desenhados na F_0, ajustados à largura de cada cabeça e acompanhando a cabeça em cada passo. Sem a arte vestida, usa o ícone como antes. **Derrota:** cai (`_caindo`), fica no chão (`_caido`) com a arma ao lado, e ao reviver levanta (`_levantando`, 0,75 s). Por enquanto F_0 e M_0; os outros ainda deitam girando.
- **2026-12-04 (Parte 7 instalada):** os 12 personagens têm braço móvel e as poses de queda e de levantar. Os 9 itens de cabeça têm arte vestida. Corpo + braço refazem o desenho original sem diferença nenhuma.
- **2026-12-04 (Parte 7 pedida):** braço, queda e itens vestidos para todos. O braço agora vem recortado **no lugar** e o jogo acha sozinho o ombro (meio do topo do braço) e o punho (ponta mais longe do ombro), além do ângulo do braço na imagem. Só a F_0 usa pontos medidos à mão (`PIVOS` em heroPack.ts).

- **2026-12-04 (atributos e arte):** saiu o preset de atributos (era para renascer/ascensão, que não está nos planos agora). No lugar, a opção liga/desliga **Alocar automático**, que começa desligada. Instalada a Parte 4 completa: caminhada dos 12 personagens. O logo e a abertura desse zip eram os antigos, por isso continuam os da Parte 5. Pedido de arte da Parte 6 (piloto): braço do ataque, itens de cabeça vestidos, e poses de derrota e de levantar.

- **2026-12-04 (regiões e Mini Boss):** mundo em regiões de 5 mapas, com Mini Boss no 5º. Criados os mapas 4 (Pântano das Ninfeias) e 5 (Colinas de Algodão), 6 monstros, equipamentos de nível 25 e 35 e o Mini Boss Berossauro ("Bero Bero!"), que também vira o mascote e o centro do logo. Alcance de arco e cajado limitado a 3 quadros e sem vantagem no farm. Chegou a arte da Parte 4 (interface, logo, abertura e caminhada da F_0).

- **2026-12-04 (Etapa 3,5):** nome do jogo **Bero Bero Online**. Só arma, arma secundária e cabeça aparecem no personagem; a roupa muda só por visual (cash ou classe). Cada tipo de arma tem golpe próprio; arco e cajado atacam de longe. Chat com abas, barra de ícones, mapa do mundo em trilha, tela de abertura, câmera mais afastada. A interface desenhada (molduras, ícones, logo) e a caminhada vêm da IA de imagem (Parte 4). Chegaram as artes da Parte 3 (mapas do Bosque e da Costa, 6 monstros, ícones, M_4/M_5 sentados).

- **2026-12-04 (Etapa 2):** itens fixos estilo Ragnarok (sem status aleatório; mudou na Etapa 3, ver acima); mochila de 60 com venda automática; estoque separado para consumíveis e materiais; Vela da Verdade; pity e Fragmentos Míticos; poção automática; loja; 3 mapas; progresso offline de até 12 h; Poder. **Aviso para a Etapa 5:** com equipamento, o personagem sobe de nível mais rápido do que a curva previa (ex.: 2 h offline levaram do Nv. 4 ao 13). A curva será reajustada no balanceamento.

- **2026-12-04 (artes da IA, 2ª leva):** chegaram os 12 personagens (6 femininos e 6 masculinos), 10 poses sentadas e os 3 slimes. Todos no jogo. Slimes com ~metade da altura do personagem. Faltam só M_4_sentado e M_5_sentado (usam versão provisória).

- **2026-12-04 (artes da IA, 1ª leva):** chegaram a `F_0` (aventureira) e o mapa pintado `prado_costeiro`. O Prado das Flores passou a usar o **mapa pintado** (imagem inteira cobrindo a tela, câmera presa às bordas, personagem com ~15% da altura da tela). A ilha por código fica como reserva se a imagem faltar.

- **2026-12-04 (personagem, 2):** desenho por código reprovado (não parecia 2,5D nem aventureiro). Decidido: personagem vem de **imagens geradas por IA**; o jogo prepara as imagens sozinho.

- **2026-12-04 (personagem):** o boneco pixel simples foi trocado por um personagem chibi em pixel HD no estilo da referência (Piparune Online), com corpos, roupas e penteados diferentes para feminino e masculino.

- **2026-12-04 (Etapa 1):** aceitas as propostas: nível 99 em ~3–4 meses, atributo máximo 99, 5 pontos por nível, Nível de Talento até 50. Curvas de XP calculadas por simulação. Monstros rebalanceados após a simulação mostrar quedas demais.
- **2026-12-04:** removida a redução de ganho diário; offline 12 h; espaços e raridades aceitos; item de identificação próprio (não lupa); qualquer classe usa qualquer arma; refino com falha neutra e falha com -1; despertar mantém o nível ao falhar; reconhecimento de classe 12 / 8+8 com aviso visível; Nível de Base 1–99 e Nível de Talento separado e menor; **runas no lugar de cartas**.

- **2026-12-05 (mapas de verdade e barra):** os 5 mapas de farm passaram a usar a pintura inteira (escala 0,8) com cenário de verdade, como a Vila; o jogador pode andar (clique, WASD, minimapa) e o farm espera ele chegar. O Mini Boss só puxa o personagem de longe se o jogador não mexeu nele no último minuto. Objetos na frente ficam 50% transparentes com o personagem atrás. Barra de atalhos 1 a - (poções, equipamento, ações; habilidades com as classes), teclas trocáveis em Opções. Auto-ataque liga/desliga e filtro de monstros por mapa. Chat com tamanho ajustável. Barra de atalhos (com o auto-ataque) no meio, embaixo, com 6 espaços e segunda linha opcional (+/−); barra do menu pequena e unida, à direita. Cursor próprio (seta creme, contorno roxo escuro): espada em monstros, balão de fala em moradores, chave em baús (pronto para quando houver baús).
- **2026-12-05 (fechando a 3,5: mundo vivo):** revisão da 3,5. Corrigido: escudo e arma iam para a mesma mão em algumas direções (agora mão direita = arma, esquerda = escudo, medido na arte de frente e de costas); peças da Parte 8 que não estavam ligadas (ícones do painel de mapa, coroas, cadeados, chave ON/OFF). NPCs com vida por código (respiram, viram para o jogador, pulinho, gestos, frases soltas; o Pipo passeia). Poeira nos passos e no pouso dos monstros. Parte 9 pedida: ícones e cursores desenhados, "pontinhos nas mãos" (magenta = arma, ciano = escudo) para a arma acompanhar a mão em todo quadro, costas dos outros 10 personagens e dos itens de cabeça, tiras de vida dos NPCs e dos monstros, tufos de grama que dobram e bichinhos que voam. O código já recebe tudo isso sozinho.
- **2026-12-06 (arte pronta no site):** personagens, roupas de classe, monstros, peças da interface (inclusive o mapa-múndi) e o logo vêm **já recortados** em `public/assets/pronto/` (21 MB no lugar das imagens grandes). Gerados no `npm run dev` com `exportarArte()` no console (`src/render/exportarArte.ts`): é o mesmo código do jogo, então os pixels são os mesmos. Cada um tem a versão das imagens e do código que o fizeram; o build só usa os que batem e avisa quantos ficaram velhos (aí o jogo faz a partir das grandes, como antes). Medido na versão montada, sem cache: 1ª abertura de 18 s / 92 MB para 4,5 s / 13,5 MB.
- **2026-12-06 (carregamento mais rápido):** medido no site: a 1ª abertura levava ~2 min e baixava 221 MB. Três mudanças: (1) **arte dos monstros reduzida** para 2× a altura que o jogo mostra (`npm run arte`, `scripts/reduzir-arte.mjs`; fundo tirado com a mesma regra do jogo; originais em `arte-original/monstros/`): 359 MB → 32 MB, resultado no jogo igual ao de antes (conferido lado a lado); (2) **só os monstros do mapa** são carregados na abertura; os de outros mapas (masmorra, retratos no 👑 e no mapa do mundo) vêm quando aparecem; (3) **cache por imagem**: cada arte guardada no navegador tem a versão das imagens que ela usa (resumo por arquivo, calculado no build, e o endereço da imagem leva `?v=` com esse resumo). Mudou uma imagem, só ela é refeita; mexer em `monsters.json` não apaga mais o cache. Falta: os 12 personagens (~70 MB na 1ª visita, coordenadas medidas na imagem grande) e o mapa-múndi (10 MB).
- **2026-12-05 (carregamento mais leve, mesma arte):** a arte que o jogo recorta e reduz (personagens, roupas, monstros, ícones e molduras da interface, logo) fica guardada já pronta no navegador do jogador (IndexedDB, `src/render/cacheArte.ts`), com os mesmos pixels (conferido: 250 de 250 imagens idênticas). A versão da arte é um resumo das imagens e do código que as prepara, calculado no build: mudou algo, o cache antigo é apagado. Medido na versão montada, sem cache do navegador: tela de abertura de 30,4 s / 141 MB para 4,1 s / 4,4 MB a partir da 2ª visita (e em toda troca de mapa). A 1ª visita continua baixando as imagens grandes (~24 s / 122 MB no computador; mais na internet). Próximo passo possível: carregar só os personagens e monstros que aparecem.
- **2026-12-05 (Parte 11):** habilidades ativas vão sozinhas para a barra de atalhos (uso manual + "usar sozinha" ligável por habilidade) e cada uma tem animação própria. Masmorra/Mítica+ viraram um caminho no mapa com monstros surgindo nas paradas; a Torre virou uma sala quadrada por andar com "Subir sozinho". Arte em todos os pontos da roda de talentos. Roupa de classe vestida no personagem: a arte vem no boneco M_0 e o jogo troca a cabeça pela do personagem (cabelo comprido atrás do corpo de frente e por cima de costas). Emotes dentro do chat (ao lado do Enviar) e o novo painel Comunidade (amigos e conversa privada simulados) no menu da direita. Forja só no NPC da cidade; forja de qualquer lugar fica para o VIP. Alcance do arco 5,4 e do cajado 4,6.
- **2026-12-05 (Parte 10: telas das Etapas 3 a 7 no desenho da outra IA):** 66 artes do ChatGPT integradas (ícones de classe, habilidade, elemento e fraqueza, botões, cenas da forja/masmorra/torre/mítica, velas da revelação, 12 roupas de classe). Forja, Talentos, detalhe do item com sub-status coloridos, revelação, Aventuras e Arena refeitas seguindo `referencias-ui/proposta_*.png`. Na arena: moldura de madeira com a pintura do mapa, cartões do grupo à esquerda, painel do chefe com vida e Quebra, botão redondo DEFENDER!, orbe brilhante e registro com hora.

- **Galhos da roda, área e curva de XP (2026-12-08):**
  - **Galhos:** do 6º ponto de cada linha saem 2 galhos de 5 pontos.
    - **Bando:** Tamanho da área, Dano em área e 2 habilidades de área 3x3.
    - **Alvo único:** Dano em alvo único, penetração e 2 habilidades fortes num alvo só, para chefes.
    - São 24 habilidades novas, com ícones e animações emprestados por enquanto.
  - **Ativas:** o jogador escolhe quais 4 ficam ativas no painel de Talentos. Enquanto não escolhe, valem as 4 primeiras aprendidas.
  - **Tamanho da área (status novo):**
    - Cada habilidade de área tem um lado: 2 = 2x2, que acerta até 4 monstros.
    - O lado cresce com o Tamanho da área (+50% → 3x3 = 9 monstros; teto +100%).
    - Vem de sub-status, de runas (Lagartixa da Duna, Cometa Vivo, Estrelinha Viva) e dos talentos.
    - Área maior também puxa mais monstros de perto para a luta e aumenta o desenho do golpe.
  - **Velocidade de movimento:** só vem do atributo principal das botas, de sub-status, de runas (Coelho Floco, Potrinho Alado, Pinguim Patinador, Pássaro Brisa) e dos talentos.
  - **Curva de XP:** ficou exponencial (a 10,7 · b 2,3 · c 1,0566).
    - O sim:xp agora mede com o perfil equipado da região.
    - Resultado: 20 em ~2 h, 40 em ~8 h, 60 em ~2 dias, 80 em ~8 dias e 99 em ~34 dias de farm sem parar (~2 meses jogando 14 h/dia).
  - **Rebalanceamento:** com os perfis usando os galhos, os monstros das regiões 3–5 batem mais (ataque 2,2 / 2,5 / 4,0) e a vida e o ataque dos chefes foram ajustados.

- **Limpeza de status (2026-12-08):**
  - **Saíram do jogo:** Resistência elemental, Precisão, Esquiva e Roubo de vida. Agora todo golpe acerta.
  - **Conversão dos talentos:** roubo de vida → Vida, precisão → Dano em alvo único e esquiva → Velocidade de ataque.
  - **Conversão das runas:** precisão → Dano em alvo único e esquiva → Defesa.
  - **Saves antigos:** os sub-status de precisão e esquiva viram Dano em alvo único e Defesa.
  - **Atributos:** DES agora dá Dano em alvo único (+0,4% por ponto) e um pouco de velocidade de ataque; AGI dá velocidade de ataque.
  - **Dano em alvo único** virou sub-status.
  - **Luvas (encaixe novo):** 20 luvas, uma para cada bota, com Velocidade de ataque no atributo principal, mais defesa e DES. O ícone é provisório (🧤).
  - **Armas leves** com Velocidade de ataque: adaga, arco e espada de uma mão.
  - **Rebalanceamento:** chefes com mais vida; região 3 com ataque 2,35; região 1 com bandos a 0,6.
  - **Curva de XP:** a 10,4 · c 1,0598, dando 99 em ~33 dias de farm sem parar.
