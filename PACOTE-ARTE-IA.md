# Como gerar a arte do jogo com IA

## O que enviar para a IA

Envie o arquivo **`BRIEFING-PARA-A-IA.txt`** para a IA de imagem (ChatGPT, Gemini etc.) e escreva:

> comece

O arquivo já explica tudo para ela: o jogo, o estilo (2,5D isométrico, chibi, pixel HD, aventureiros), as regras técnicas e a lista completa do que desenhar. Ela vai:

- gerar **uma imagem por vez**;
- escrever embaixo de cada uma o **nome do arquivo** e a **pasta** onde salvar;
- falar com você em português.

| Para… | Responda |
|---|---|
| seguir para a próxima imagem | **próxima** |
| corrigir a imagem atual | diga o que mudar ("cabelo mais volumoso", "capa mais longa"…) |
| pular para uma imagem específica | o nome dela (ex.: **slime_2**) |

**Dica:** faça tudo na **mesma conversa**, para os desenhos combinarem entre si. Se a conversa ficar longa e a IA começar a mudar o estilo, abra outra, envie o arquivo de novo junto com uma imagem que você já aprovou e diga "continue do item N com o mesmo estilo desta imagem".

**Sobre as fotos do Piparune:** elas não entram no pacote. Dadas como base, a IA copiaria os personagens e o desenho de outro jogo, e o nosso precisa de arte própria. O estilo que buscamos está descrito em palavras no arquivo, e a IA entende bem essa descrição.

## Onde salvar o que a IA gerar

Salve cada imagem com o nome exato que a IA indicar, nestas pastas do projeto:

```
public/assets/
  personagem/   F_0.png … F_5.png, M_0.png … M_5.png  (e os _sentado, opcionais)
  monstros/     slime_1.png  slime_2.png  slime_3.png
  cenario/      arvore_1 … arvore_6, arbusto_1 … arbusto_4, pedra_1 … pedra_3, cogumelo_1, cogumelo_2
```

Se a IA entregar a imagem em JPG ou WEBP, salve com o nome terminando em `.png` (pelo "Salvar como" de qualquer programa de imagem).

**Você não precisa editar nenhum código.** Recarregue o jogo e ele faz o resto:

- tira o fundo branco;
- reduz para o tamanho do jogo;
- troca a cor do cabelo pela que o jogador escolher.

O que ainda não existir continua com a arte provisória, então dá para ir trazendo aos poucos. Comece por `F_0`, `M_0` e `slime_1`.

Para ver o personagem novo: **Opções → Apagar save e criar outro personagem**.

## Se algo sair errado

| Problema | O que pedir para a IA |
|---|---|
| Parte da roupa mudou de cor junto com o cabelo | *"remove all green from the outfit"* |
| Ficou um contorno branco em volta | *"plain pure white background, perfectly flat"* |
| Sumiu um pedaço branco do objeto | Peça essa parte em creme ou rosa, não em branco. |
| A figura saiu cortada | *"fully visible, with empty white space around it"* |
| Não parece pixel art | *"HD pixel art, visible clean pixels, not a painting"* |
| Tamanho estranho no jogo | Me avise: é um número fácil de ajustar. |

## Parte 3: mapas novos, monstros e ícones

Use o pacote **`ARTE-PARTE-3.zip`**. Ele tem o **`BRIEFING-PARTE-3.txt`** e as 5 imagens de referência que a IA precisa ver: `F_0`, `M_4`, `M_5`, `slime_1` e `prado_costeiro`.

1. Abra uma conversa nova na IA de imagem.
2. Envie o `.txt` e as 5 imagens juntos.
3. Escreva **comece**.

São 69 imagens, em 4 lotes. Não precisa fazer tudo de uma vez: ao fim de cada lote, peça **zip**, copie para o jogo e veja como ficou.

| Lote | O que tem | Imagens |
|---|---|---|
| A | mapas do Bosque e da Costa, 6 monstros, 2 poses sentadas | 1–10 |
| B | ícones gerais por tipo (espada, arco, anel…) | 11–24 |
| C | ícones dos itens especiais (incomuns a míticos) | 25–55 |
| D | ícones de poções, vela e materiais | 56–69 |

Onde cada arquivo vai:

```
public/assets/
  mapas/       bosque_sussurrante.png  costa_das_conchas.png
  monstros/    cogumelo_saltitante.png  raposa_do_musgo.png  slime_musgo.png
               caranguejo_ermitao.png  agua_viva_bolha.png  slime_coral.png
  personagem/  M_4_sentado.png  M_5_sentado.png
  icones/      tipo_*.png e um arquivo por item (nomes no briefing)
```

O jogo já está pronto para receber esses arquivos. Basta colocar na pasta e recarregar:

- o mapa novo substitui o mapa recolorido;
- o monstro novo substitui o slime pintado;
- o ícone substitui o emoji.

Um ícone `tipo_` vale para todos os itens daquele tipo que ainda não têm ícone próprio.

## Parte 4: interface, tela de abertura e caminhada

Use o pacote **`ARTE-PARTE-4.zip`**. Ele tem o **`BRIEFING-PARTE-4.txt`** e 4 imagens de referência: `F_0`, `M_0`, `prado_costeiro` e `tipo_espada2m`.

1. Abra uma conversa nova na IA de imagem.
2. Envie o `.txt` e as 4 imagens juntos.
3. Escreva **comece**.

São 25 imagens, em 3 lotes:

| Lote | O que tem | Imagens |
|---|---|---|
| A | tela de abertura, logo "Bero Bero Online", molduras dos painéis e botões, moldura do retrato, pergaminho do mapa do mundo, 7 ícones da barra de baixo | 1–13 |
| B | **teste** da caminhada: só a `F_0_andar` | 14 |
| C | caminhada de todos os outros personagens | 15–25 |

**Importante no lote B:** coloque a `F_0_andar.png` no jogo, crie uma personagem feminina com o primeiro penteado e veja se ela anda direito. Só peça o lote C depois que a caminhada estiver boa. Se ficar estranha, me mande um print.

Onde cada arquivo vai:

```
public/assets/
  ui/          abertura.png  logo.png  painel.png  botao.png
               moldura_perfil.png  mapa_mundo.png  btn_*.png
  personagem/  F_0_andar.png  M_0_andar.png ... (um por personagem)
```

Tudo é opcional: o que faltar continua com o visual atual. Basta colocar na pasta e recarregar.

**Situação:** Parte 4 **completa e instalada**: os lotes A, B e C, com a caminhada dos 12 personagens. O logo e a tela de abertura que vieram nesse zip são os antigos; ficam valendo os da Parte 5, com o Berossauro.

## Parte 5: mapas 4 e 5, Mini Boss, novo logo e ícones

Use o pacote **`ARTE-PARTE-5.zip`**. Ele tem o **`BRIEFING-PARTE-5.txt`** e 8 imagens de referência:

- `F_0`, `prado_costeiro`, `slime_1`, `tipo_espada2m` e `chapeu_de_cogumelo`;
- o logo e a tela de abertura atuais;
- `referencia_berossauro`, a foto do dino que você escolheu.

Abra uma conversa nova, envie tudo junto e escreva **comece**.

| Lote | O que tem | Imagens |
|---|---|---|
| A | mapas Pântano das Ninfeias e Colinas de Algodão, 6 monstros e o **Mini Boss Berossauro** | 1–9 |
| B | **novo logo** com o Berossauro no lugar do slime, e a tela de abertura com ele ao fundo | 10–11 |
| C | ícones dos itens novos e dos drops do Mini Boss | 12–30 |

Depois do Berossauro (imagem 9), a IA para e pergunta se você quer mudar algo nele. Ele precisa estar aprovado antes, porque o logo usa o desenho dele.

```
public/assets/
  mapas/     pantano_das_ninfeias.png  colinas_de_algodao.png
  monstros/  sapo_ninfeia  libelula_vitral  slime_lodo  carneiro_algodao
             abelha_pelucia  slime_nuvem  berossauro   (.png)
  ui/        logo.png  abertura.png   (substituem os atuais)
  icones/    um arquivo por item (nomes no briefing)
```

## Parte 6 (teste piloto): braço do ataque, itens de cabeça vestidos, derrota e levantar

Use o pacote **`ARTE-PARTE-6.zip`**. Ele tem o **`BRIEFING-PARTE-6.txt`** e 8 imagens de referência: `F_0`, `F_0_andar`, `M_0`, `tipo_espada2m` e os ícones de 4 itens de cabeça. Se quiser, mande junto o print que mostra a arma e o elmo "colados".

Abra uma conversa nova, envie tudo junto e escreva **comece**.

| Lote | O que tem | Imagens |
|---|---|---|
| A | `F_0` sem o braço da frente + o braço sozinho (o jogo gira o braço com a arma na mão) | 1–3 |
| B | derrota e levantar: caindo, no chão, levantando. Poses diferentes para feminino (`F_0`) e masculino (`M_0`) | 4–9 |
| C | 4 itens de cabeça vestidos: prévia na `F_0` + o item recortado | 10–16 |

```
public/assets/
  personagem/  F_0_corpo  F_0_braco  F_0_caindo  F_0_caido  F_0_levantando
               M_0_caindo  M_0_caido  M_0_levantando   (.png)
  vestir/      <item>_vestido.png  (e capuz_do_berossauro_vestido_tras.png)
  previas/     só para conferir; o jogo não usa
```

**Situação:** piloto **instalado e funcionando** no jogo: braço móvel da `F_0`, queda e levantar da `F_0` e do `M_0`, e os 4 itens vestidos (servem em todos os personagens). As prévias ficam em `public/assets/previas/` só para conferência.

Era um **teste**: se ficar bom no jogo, a próxima parte pede o mesmo para os outros 11 personagens e os 9 itens de cabeça. As 57 armas e os 8 escudos **não** precisam de imagem nova: o jogo coloca o ícone na mão do braço.

## Parte 7: braço, queda e itens de cabeça para todos

Use o pacote **`ARTE-PARTE-7.zip`**. Ele tem o **`BRIEFING-PARTE-7.txt`** e 24 imagens de referência:

- os 12 personagens em pé;
- os exemplos aprovados do piloto: corpo sem braço, poses de queda da `F_0` e do `M_0`, e um item vestido;
- os ícones de estilo.

Abra uma conversa nova, envie tudo junto e escreva **comece**. São 67 imagens em 4 lotes:

| Lote | O que tem | Imagens |
|---|---|---|
| A | corpo sem o braço da frente + o braço, dos outros 11 personagens | 1–22 |
| B | queda, no chão e levantando das meninas F_1 a F_5 | 23–37 |
| C | queda, no chão e levantando dos meninos M_1 a M_5 | 38–52 |
| D | ícone, prévia e versão vestida dos outros 5 itens de cabeça | 53–67 |

**Diferença do piloto:** agora o braço é recortado **no lugar**, sem mover e sem endireitar. Assim o jogo acha sozinho o ombro e o punho de cada personagem, e o braço parado fica igual ao desenho original. A `F_0` continua como está.

**Situação:** Parte 7 **completa e instalada** (67 imagens), testada no jogo.

## Parte 8: interface, emotes, mapas refeitos, a cidade e o piloto do personagem

Use o pacote **`ARTE-PARTE-8.zip`**. Ele tem o **`BRIEFING-PARTE-8.txt`**, as **fotos de cada painel do jogo** (`fotos-ui/`), os 5 mapas atuais, a trilha do mapa do mundo, a moldura e o botão aprovados, a F_0 e o M_0 com as peças, alguns ícones e o Berossauro.

Abra uma conversa nova, envie tudo junto e escreva **comece**. Primeiro ela escreve a **revisão da interface** (o que melhorar em cada painel) e depois faz 70 imagens em 5 lotes:

| Lote | O que tem | Imagens |
|---|---|---|
| A | moldura do painel de mapa, mini ícones (XP, ping, relógio), coroas prata e ouro, cadeado, chave ON/OFF e 7 propostas de tela | 1–17 |
| B | 16 emotes novos com a cara do jogo | 18–33 |
| C | a cidade Vila do Amanhecer, os 5 mapas da Região 1 refeitos (bem diferentes entre si, maiores para não embaçar) e a trilha nova | 34–40 |
| D | 8 NPCs da cidade e 4 retratos para a caixa de diálogo | 41–52 |
| E | piloto do personagem (F_0 e M_0): de costas andando, golpe de duas mãos em 3 poses e arco em 2 poses, com o punho vazio | 53–70 |

**Testes no meio:** a imagem 53 (F_0 de costas andando) e a 61 (prévia do golpe) param para você testar no jogo antes de seguir.

**Por que "punho vazio":** desenhar cada personagem com cada arma, cada chapéu, cada direção e cada ação daria uns 20 mil desenhos. Com a pose de punho vazio, o jogo coloca a arma e o chapéu certos em cada pose: um conjunto de poses serve para as 57 armas e os 9 chapéus.

**Situação:** completa (itens 1–70) e no jogo. Mapas refeitos e cidade em JPG, 8 NPCs e 4 retratos, 16 emotes, peças de interface, e F_0/M_0 de costas (andando e parados) com as poses de golpe e de arco. As propostas de tela e a revisão da interface ficaram em `referencias-ui/`, para refazer os painéis depois.

## Parte 9: um mundo que parece vivo

> **Entregue e instalada (5/12/2026).** As 134 artes estão em `public/assets`. As mãos usam `public/assets/personagem/ancoras-das-maos.json`: o jogo apaga os pontinhos devolvendo a cor original da luva e prende a arma e o escudo no ponto exato. Os mapas em PNG (10 MB cada) não foram usados; o jogo continua com os JPG. As propostas de tela (`proposta_*.png`) estão em `referencias-ui/` para quando os painéis forem refeitos. O lote E (mato e bichos voadores) foi **retirado do jogo** depois: destoava dos mapas e as gaivotas piscavam rápido demais.

Use o pacote **`ARTE-PARTE-9.zip`**. Ele tem o **`BRIEFING-PARTE-9.txt`** e duas pastas:

- **`1-enviar-junto`**: 9 imagens. Envie junto com o `.txt` logo no começo.
- **`2-enviar-quando-pedir`**: todo o resto (personagens, NPCs, monstros, mapas). São muitas imagens para mandar de uma vez, então a IA vai pedir cada arquivo na hora em que precisar ("Me envie o arquivo personagem/F_1_andar.png"). É só mandar esse.

Abra uma conversa nova, envie o `.txt` e as 9 imagens, e escreva **comece**. São 134 imagens em 5 lotes:

| Lote | O que tem | Imagens |
|---|---|---|
| A | todos os ícones que ainda eram emoji ou desenho meu (moeda zeny, Poder, mapa do mundo, auto-ataque, item não identificado, botões do NPC, atributos, silhuetas dos espaços vazios), o balão de conversa do NPC e os **5 cursores** | 1–34 |
| B | **arma e escudo de verdade nas mãos**: pontinhos nas mãos das caminhadas, costas dos outros 10 personagens e os 9 itens de cabeça vistos de costas | 35–79 |
| C | **NPCs com vida**: respirar, piscar e um gesto do trabalho de cada um; o Pipo andando; 4 retratos que faltavam | 80–92 |
| D | **monstros com vida**: parado, agachado, no ar e machucado, para os 16 | 93–108 |
| E | **grama que dobra** quando alguém passa e **bichinhos que voam** (borboletas, vagalume, gaivota, libélula, abelha…), por mapa | 109–134 |

**Testes no meio:** a IA para nas imagens 35 (caminhada da F_0 com os pontinhos), 80 (ferreiro com vida), 93 (slime com poses) e 109 (primeiro tufo de grama) para você testar no jogo antes de seguir.

**O truque dos pontinhos:** em cada pose, a IA pinta um ponto **magenta** no punho da arma e um **ciano** no punho do escudo. O jogo acha os pontos, apaga e prende a arma e o escudo ali em todo quadro. Assim eles acompanham a mão quando o personagem anda, e um conjunto de poses serve para as 57 armas e os 8 escudos. Nas imagens que já existem, a IA **não redesenha**: só acrescenta os pontos.

**O jogo já está pronto para receber tudo:** basta colocar na pasta e recarregar. O que faltar continua como está hoje.

**Depois (Parte 10):** poses de ataque para os outros 10 personagens e para as outras armas (espada de uma mão, maça, adaga, cajado, defesa com escudo), água e luz animadas por cima dos mapas (cachoeira, ondas, fonte), o "kit por região" e os painéis redesenhados a partir das propostas da Parte 8.
