# Plano: o jogo do nível 1 ao 99 em 5 regiões

Pedido do criador do jogo (2026-12-05). Este é o plano para a versão que vai ao público.
Plano aprovado pelo criador em 2026-12-05 (temas, curva, e o Berossauro segue como Mini Boss da Região 1).

## 1. Regras gerais

- O nível máximo é o **99**, e o caminho do 1 ao 99 é feito só por estas 5 regiões.
- São **5 regiões com 5 mapas cada** (25 mapas de caça). Cada região tem um tema completamente diferente.
- Os 5 mapas de uma região parecem **ligados, como um caminho**:
  - a saída de um mapa é a entrada do próximo, com o mesmo chão e a mesma vegetação na borda;
  - a trilha continua de um mapa para o outro;
  - o caminho termina no **Boss**, no mapa 5.
- **Bosses:**
  - a Região 1 **não tem Boss**;
  - as Regiões 2 a 5 têm **um Boss**, no fim do mapa 5 (covil no fim da trilha).
- **Mini Boss:** um por região, nas Regiões 2 a 5, cada um num mapa diferente.
  - Proposta: R2 no mapa 3, R3 no mapa 2, R4 no mapa 4 e R5 no mapa 3.
  - O Berossauro continua como Mini Boss da Região 1 (Colinas de Algodão)? Ele é o mascote do jogo.
- **Vilas:**
  - cada região tem uma **Vila**;
  - todas as vilas têm NPCs com **as mesmas funções**, mas **nomes e aparência diferentes**;
  - a Região 5 tem a **Capital**: maior, com mais NPCs e funções que só existem lá.
- **Mapas:**
  - todos os mapas seguem o padrão atual: mapa grande pintado, com textura, onde o personagem anda de verdade;
  - **Masmorra, Torre e Mítica+** passam a ser assim também (hoje são cenas fixas).
- **Subir de região:** cada região pede um sistema a mais do jogador.
  - **Região 1:** só os equipamentos que caem (pontos de atributo espalhados, sem talentos).
  - **Região 2:** + atributos certos para a arma e os talentos.
  - **Região 3:** + refino (por volta de +5 nos itens).
  - **Região 4:** + despertar (por volta de +7 e ✦2).
  - **Região 5:** + runas (por volta de +9, ✦4 e 2 runas em cada item).
  - A força dos monstros de cada região fica em `balance.json → regioes`: R1 ataque ×0,75 e vida ×0,9; R2 ×1; R3 ataque ×1,6 e vida ×1,2; R4 ataque ×1,95 e vida ×1,15; R5 ataque ×3,2 e vida ×1,2. Não vale nas aventuras, que têm os próprios multiplicadores.
  - Conferido por `npm run sim:regioes` (6 classes, sem poção, 1 hora cada). O perfil da região farma com no máximo 1 queda por hora. O perfil da região anterior, no primeiro mapa da próxima, cai 3 vezes ou mais por hora (as classes de defesa e cura aguentam mais; guerreiro, mago e caçador caem). Os chefes são lutas em grupo: cada um pede N jogadores com o perfil da região dele (R1 Mini 2 · R2 Mini 2, Boss 3 · R3 Mini 3, Boss 5 · R4 Mini 4, Boss 7 · R5 Mini 7, Boss 10); com o mínimo o grupo vence ~80%, com 1 a menos quase nunca (fúria do chefe). Ver DESIGN.md.
- **Monstros:**
  - quem ataca **de longe** solta um projétil que voa até o personagem (cor pelo elemento);
  - quem ataca **de perto** anda até encostar e só então bate (pulinho de ataque);
  - **já está feito** nos mapas de caça;
  - nas Masmorras/Torre entra junto com os mapas andáveis.

## 2. Níveis por região e por mapa

| Região | Níveis | Mapa 1 | Mapa 2 | Mapa 3 | Mapa 4 | Mapa 5 |
|---|---|---|---|---|---|---|
| 1 | 1–20 | 1–4 | 4–8 | 8–12 | 12–16 | 16–20 |
| 2 | 20–40 | 20–24 | 24–28 | 28–32 | 32–36 | 36–40 + Boss 42 |
| 3 | 40–60 | 40–44 | 44–48 | 48–52 | 52–56 | 56–60 + Boss 62 |
| 4 | 60–80 | 60–64 | 64–68 | 68–72 | 72–76 | 76–80 + Boss 82 |
| 5 | 80–99 | 80–84 | 84–88 | 88–92 | 92–96 | 96–99 + Boss 99 |

- Cada mapa tem **3 tipos de monstro** (o mais fraco, o do meio e o mais forte da faixa).
- O Mini Boss fica ~3 níveis acima do mapa dele.
- **Mudança na Região 1:** hoje ela vai até o nível 45 (Colinas 35–45). No plano novo ela vai até o 20. Os monstros dela serão renivelados **junto com a chegada da Região 2**, para nunca faltar mapa para quem já passou do 20.

### Curva de nível (quanto custa subir)

Medido com o jogo de hoje: um monstro do mesmo nível leva cerca de 3 s para morrer.

| Curva | Região 1 | Região 2 | Região 3 | Região 4 | Região 5 | Total 1–99 |
|---|---|---|---|---|---|---|
| Atual | 1,3 h | 7,7 h | 28 h | 88 h | 237 h | ~362 h |
| **Proposta** | 1,1 h | 5 h | 14 h | 34 h | 70 h | ~124 h |

- A proposta continua **ficando mais difícil a cada nível**: cada região leva 2 a 4 vezes mais tempo que a anterior.
- Mas o 99 fica alcançável. Na curva atual, a Região 5 sozinha levaria ~240 horas de farm.
- Em números: `balance.json → xp.c` passa de 1,044 para 1,03.
- Usar a curva proposta?

## 3. Monstros agressivos por região

| Região | Agressivos | Como fica |
|---|---|---|
| 1 | nenhum | todos reativos (só lutam quando você ataca) |
| 2 | poucos (~15%) | 1 tipo agressivo só nos mapas 3, 4 e 5 |
| 3 | ~40% | 1 tipo agressivo por mapa, desde o mapa 1 |
| 4 | ~70% | 2 dos 3 tipos agressivos em cada mapa |
| 5 | todos | tudo agressivo |

Bosses são sempre agressivos. Os Mini Bosses alternam entre reativos e agressivos.

## 4. Temas (proposta)

1. **Região 1 · Litoral Florido** (já existe):
   - mapas: Prado das Flores, Costa das Conchas, Bosque Sussurrante, Pântano das Ninfeias, Colinas de Algodão;
   - vila: **Vila do Amanhecer**.
2. **Região 2 · Deserto de Âmbar** (areia dourada, cânions, oásis, ruínas de templo):
   - mapas: Dunas Douradas → Oásis das Palmeiras → Cânion Vermelho → Ruínas do Sol → Templo Soterrado;
   - Boss: **Faraó Escaravelho**; Mini Boss: **Escorpião de Âmbar**;
   - vila: **Oásis de Âmbar**.
3. **Região 3 · Picos Gelados** (neve, pinheiros, lagos congelados, cavernas de gelo):
   - mapas: Trilha Nevada → Bosque de Pinheiros → Lago Congelado → Caverna de Cristal de Gelo → Cume da Nevasca;
   - Boss: **Yeti Ancião**; Mini Boss: **Lobo da Geada**;
   - vila: **Aldeia Floco de Neve**.
4. **Região 4 · Terras Vulcânicas** (rocha escura, rios de lava, cinzas, forjas antigas):
   - mapas: Campos de Cinza → Rio de Lava → Forjas Esquecidas → Cratera Fumegante → Coração do Vulcão;
   - Boss: **Dragão de Magma**; Mini Boss: **Golem de Obsidiana**;
   - vila: **Vila Brasa**.
5. **Região 5 · Reino Celestial** (ilhas flutuantes, cristais, ruínas brancas e douradas, céu de aurora):
   - mapas: Pontes de Nuvem → Jardins Suspensos → Ruínas Estelares → Bosque de Cristal → Trono da Aurora;
   - Boss final: **Guardião da Aurora**; Mini Boss: **Quimera Estelar**;
   - **Capital: Cidade Aurora**.

## 5. Vilas e Capital

**Funções de toda vila:**
- Loja de poções e consumíveis (a Tia Marta);
- Armeiro (armas e armaduras);
- Estalajadeira (cura grátis);
- Cocheiro (viagem entre mapas e vilas já visitadas);
- Ferreiro (Forja: refino, despertar e reparo);
- Quadro de Caça (missões);
- Guia (dicas da região).

Cada vila tem os mesmos 7–8 NPCs com nomes, roupas e retratos próprios, e uma pintura no tema da região.

**Só na Capital (Cidade Aurora):**
- **Banco / Armazém:** guarda itens fora da mochila;
- **Mercado / Leilão:** comércio entre jogadores, quando houver servidor;
- **Casa das Guildas;**
- **Arena** (já existe; na Capital vira um prédio);
- **Mestre das Classes:** troca e reconhecimento de classe;
- **Estilista:** aparência, cabelo e cor;
- **Encantador de Runas:** prepara para as Runas;
- **Torre do Relógio:** eventos do servidor;
- **Teleportadora:** viaja para qualquer vila.

## 6. Arte necessária (por região nova)

Para cada região nova:
- **5 mapas grandes** pintados (2675 × 1506 como os atuais), com as bordas casando de um mapa para o outro;
- **1 vila** pintada + **7–8 NPCs** (corpo inteiro) e **4 retratos**;
- **15 monstros** com as 4 poses (parado, pulo/ataque, apanhando, derrotado);
- **1 Mini Boss** e **1 Boss**, maiores;
- ícones dos itens novos da faixa de nível.

E também:
- a Capital (maior) com os NPCs extras;
- pisos para Masmorra, Torre e Mítica+ andáveis (pisos de pedra, salas e corredores).

É muita arte. Por isso a ideia é pedir **uma região por vez** à IA de arte, sem estourar o limite dela.

## 7. Ordem de entrega (cada etapa vai ao ar jogável)

1. ✅ **Feito agora:** projétil dos monstros de longe e investida dos de perto.
2. **Etapa A (só código):**
   - ✅ curva de nível nova (xp.c = 1,03);
   - ✅ regiões 2 a 5 no mapa do mundo, como "Em breve";
   - Boss do mapa 5 no fim da trilha;
   - % de agressivos por região;
   - ✅ Masmorra/Torre/Mítica+ andáveis (clique/WASD; parado, segue o grupo) com projétil e investida dos monstros;
   - o Boss no fim do mapa 5 e os agressivos entram junto com a Região 2 (precisam dos mapas novos).
3. **Etapa B, Região 2:**
   - ✅ briefing de arte enviado (Parte 12) e arte recebida (chat, 5 mapas, vila, 8 moradores, 17 monstros);
   - ✅ montar os 5 mapas, a vila Oásis de Âmbar, os monstros (Nv 21–40), o Mini Boss (Escorpião de Âmbar, Nv 35, Cânion) e o Boss (Faraó Escaravelho, Nv 42, Templo);
   - ✅ agressivos da Região 2: Raposinha Feneco (mapa 3), Múmia de Pelúcia (mapa 4), Gato Esfinge (mapa 5);
   - ✅ renivelar a Região 1 para 1–20 (Berossauro Nv 23). Os itens do Berossauro (Capuz e Cauda de Pelúcia) passaram para o Nv 20, com status de nível 20.
4. **Etapa C, Região 3:**
   - ✅ arte recebida num ZIP só (Parte 13): 5 mapas, vila, 8 moradores, 17 monstros;
   - ✅ montar os 5 mapas, a Aldeia Floco de Neve, os monstros (Nv 41–60), o Mini Boss (Lobo da Geada, Nv 51, Bosque de Pinheiros) e o Boss (Yeti Ancião, Nv 62, Cume da Nevasca);
   - ✅ agressivos da Região 3: Coelho Floco, Ouriço da Geada, Foca Bolinha, Morcego de Cristal, Mamute de Pelúcia (1 por mapa);
   - ✅ equipamentos do 45 ao 95 (Etapa F, abaixo).
5. **Etapa D, Região 4:**
   - ✅ arte recebida num ZIP só (Parte 14): 5 mapas, vila, 8 moradores, 17 monstros;
   - ✅ montar os 5 mapas, a Vila Brasa, os monstros (Nv 61–80), o Mini Boss (Golem de Obsidiana, Nv 79, Cratera Fumegante) e o Boss (Dragão de Magma, Nv 82, Coração do Vulcão);
   - ✅ agressivos da Região 4: 2 dos 3 tipos em cada mapa (10 de 15).
6. **Etapa E, Região 5 + Capital:**
   - ✅ arte recebida em 2 ZIPs (Parte 15): 5 mapas, a Capital, 15 moradores, 17 monstros;
   - ✅ montar os 5 mapas, a Cidade Aurora, os monstros (Nv 81–99, todos agressivos), o Mini Boss (Quimera Estelar, Nv 95, Ruínas Estelares) e o Boss final (Guardião da Aurora, Nv 99, Trono da Aurora);
   - ✅ moradores só da Capital: Leiloeiro (mercado), Mestra das Guildas, Campeão da Arena (abre Masmorra/Torre/Mítica+), Mestre das Classes, Estilista, Encantadora de Runas, Relojoeiro;
   - ✅ runas (Encantadora Runa): todo monstro derruba a sua, 2 encaixes por item;
   - falta: as outras funções da Capital (mercado/leilão, guildas, classes, estilista, banco, eventos).
7. **Etapa F, itens do 1 ao 99:** ✅ 11 faixas (1 a 95), cada uma com 14 comuns (loja), 4 incomuns, 3 raros e 2 épicos, todos com um monstro dono; míticos novos nos níveis 40, 70 e 95; Poção Enorme e Elixir da Aurora. Tabela em ITENS.md.
