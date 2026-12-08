# Bero Bero Online — Protótipo

**Jogar no navegador:** https://felipe-pcode.github.io/bero-bero-online/

Cada envio para a branch `main` do GitHub atualiza esse link sozinho em cerca de 1 minuto (fluxo em `.github/workflows/site.yml`). Cada pessoa tem o próprio save, guardado no navegador dela.

## Como rodar

1. Abra o PowerShell na pasta do projeto.
2. Só na primeira vez: `npm install`
3. Para jogar: `npm run dev`
4. Abra no navegador o endereço que aparecer (normalmente http://localhost:5173).
5. Para parar: aperte `Ctrl + C` no PowerShell.

Enquanto o `npm run dev` estiver rodando, qualquer mudança nos arquivos aparece sozinha no navegador.

## Simulações de balanceamento

- `npm run sim:xp` mostra quanto tempo leva cada nível usando o motor de luta real.
- `npm run ajustar:xp` calcula a curva de XP que bate com as metas de tempo (as metas ficam no topo de `scripts/ajustar-xp.ts`).
- `npm run sim:loot` farma 24 h em cada mapa e mostra quantos itens de cada raridade caíram.
- `npm run sim:chefe` coloca personagens de vários níveis para lutar contra o Mini Boss e mostra quantas vezes venceram.
- `npm run sim:classes` mede o dano por segundo das 12 classes nos níveis 20, 50 e 90 (meta: todas a ±10% da média).
- `npm run ajustar:classes` corrige sozinho a força de cada classe em `src/data/talentos.json` para chegar na meta.
- `npm run sim:refino` mostra quantas tentativas, zeny e materiais custam o +10, +15, +20 e o despertar.
- `npm run arte` reduz a arte nova dos monstros para o tamanho que o jogo usa (os originais grandes vão para `arte-original/`). Rode sempre que chegar imagem nova de monstro ou mudar a `alturaArte`.
- Arte pronta do site: com o `npm run dev` aberto, rode `await exportarArte()` no console do navegador. Faça isso quando mudar arte de personagem, roupa, monstro ou interface (o `npm run build` avisa quando há arte pronta desatualizada).
- `npm run sim:aventuras` faz grupos lutarem na masmorra (3 dificuldades), na Torre e na Mítica+ e mostra quantas vezes venceram.

## Novidades da Fase 1 do modo ARPG (2026-12-06)

- **Bandos de monstros:** os monstros andam em grupos de 3 a 7. Você luta com o grupo todo: todos te atacam, o ataque normal acerta um e as **habilidades de área acertam todos**. Cada monstro de grupo é mais fraco e vale menos, então o tempo para subir de nível continua parecido; quem usa área sobe mais rápido.
- **Habilidade de área no 1º ponto de cada linha da roda de talentos:** Corte Giratório, Bola de Fogo, Círculo Sagrado, Pisão Sísmico, Chuva de Flechas e Leque de Adagas.
- **Câmera mais de longe** nos mapas, para ver os bandos. A rodinha do mouse aproxima e afasta.
- **Fase 2 · correria e spam:** o personagem corre mais, as habilidades voltam na metade do tempo (as de área a cada 2,5 s) e aparece "x5 ABATES!" quando você limpa um bando.
- **Fase 3 · sub-atributos novos nos itens:** velocidade de movimento (botas já vêm com ela), penetração de defesa, dano em área, recarga das habilidades e ataque normal em área.
- **Fase 4 · mapas maiores:** os mapas de caça ficaram 30% maiores em cada lado, com uns 300 monstros e 6 aventureiros.
- **Velocidade de movimento:** personagem mais rápido desde o início, bota com velocidade de movimento como atributo principal, passivas de velocidade na roda e uma habilidade de movimento por classe (salto, teleporte, asas, investida, rolamento, passo sombrio).

## Novidades da Parte 11

- **Habilidades na barra de atalhos:** cada habilidade ativa aprendida na roda de talentos vai sozinha para o primeiro espaço livre da barra. Tocar nela usa na hora; o círculo escuro mostra a recarga. Ao tocar com o botão direito (ou segurar) no espaço, a caixinha **usar sozinha no combate automático** liga ou desliga o uso na luta automática (o "A" no canto). Cada habilidade tem a **animação própria** (giro, investida, bola de fogo, lança de gelo, chuva de flechas...).
- **Masmorra e Mítica+ num mapa:** o grupo anda pelo caminho da Toca do Berossauro. Os monstros aparecem conforme vocês avançam, até o chefe na clareira lá em cima. A Mítica+ usa o mesmo mapa, mais escuro.
- **Torre sem Fim:** cada andar é uma sala quadrada; todos os monstros aparecem de uma vez. Venceu: **Próximo andar** (o grupo sobe a escada) ou **Voltar**. A chave **Subir sozinho** (ON/OFF) sobe sozinha depois de 3 segundos. Caiu: volta para a cidade.
- **Arte em cada ponto da roda de talentos:** força, magia, crítico, vida, recarga... e as trilhas das classes duais. Tocar num ponto mostra o desenho grande.
- **Roupa da classe no personagem:** a roupa liberada pela classe (Talentos → Roupas) aparece no corpo do personagem, com o rosto e o cabelo dele. Os bots da masmorra usam a roupa da classe deles. As 12 classes já têm a roupa desenhada.
- **Comunidade (👥):** o botão de Emotes fica dentro do chat, ao lado do Enviar, e a Comunidade fica no menu da direita. Na Comunidade: amigos, quem está jogando agora, **+ Amigo** e **Conversar** (abre a aba **Privado** do chat). Ainda sem servidor: os outros jogadores são simulados.
- **Forja só no Armeiro Bruno, na Vila** (como a loja). Forjar de qualquer lugar vai ser vantagem do VIP (futuro).
- **Alcance:** arco 5,4 e cajado 4,6 (antes 4 e 3,6).

## Novidades das Etapas 3 a 7 (com a arte da Parte 10)

**Parte 10 (arte do ChatGPT) instalada:** forja, talentos, detalhe do item com sub-status, revelação, aventuras e arena foram refeitas no desenho da outra IA (modelos em `referencias-ui/proposta_*.png`). Ícones das 12 classes e habilidades, botões, elementos, fraquezas, cenas e as 12 roupas de classe já estão em `public/assets/`.

- **Forja do Armeiro** (Armeiro Bruno, na Vila): **Refino até +20** (pode falhar, baixar 1 nível ou até quebrar a partir do +4; Trevo da Sorte ajuda, Kit de Reparo conserta) e **Despertar até ✦10** (gasta cópias do mesmo item; Selo de Proteção salva as cópias). Trevo, Selo, Kit e Pena estão na loja da Tia Marta.
- **Sub-status nos itens:** cada item que cai sorteia de 0 a 4 status extras, com qualidade Fraco, Bom, Ótimo, **Excelente** (roxo) ou **Lendário** (dourado). Roxo e lendário ganham revelação com suspense ao identificar.
- **Identificar todos** de uma vez (se tiver velas), **filtros na mochila** (Armas, Armaduras, Acessórios, Consumíveis, Materiais) e **vender até raros**. Na loja, **filtro por nível**.
- **Zoom:** botões **+ / −** na esquerda da tela ou a roda do mouse em cima do mapa.
- **Reset de atributos** por zeny (Atributos → "Devolver todos os pontos"; o preço sobe com os pontos gastos). Também com a Mestra Odete, na Vila.
- **Talentos e classes** (botão 🌀): a roda com 6 linhas e 6 pontes. 8 pontos numa linha = classe (Guerreiro, Mago, Clérigo, Guardião, Caçador, Ladino); 8 + 6 em duas vizinhas = classe dual. Toque num ponto para ver o que dá e toque de novo para aprender. Losangos dão **habilidades** que o personagem usa sozinho na luta. Classe reconhecida libera **ascensão** e uma **roupa**.
- **Aventuras** (botão 🏰): **Masmorra Toca do Berossauro** (você + 2 bots, Fácil / Normal / Difícil), **Torre sem Fim** (50 andares, sozinho) e **Mítica+** (níveis cada vez mais fortes, 5 minutos). No chefe: acerte as **fraquezas** para quebrar a barra, toque em **🛡️ DEFENDER!** quando ele carregar o golpe forte e pegue o **✨ orbe** para +25% de dano.

## O que tem no jogo (Etapa 3,5)

- **Os 5 mapas de farm são lugares de verdade:** a pintura inteira é o mapa; árvores, pedras, cercas e água são sólidos. O farm é automático, mas você pode **clicar no chão**, usar **WASD / setas** ou **clicar no minimapa** para levar o personagem (ex.: até o Mini Boss, ou para longe dele); ao chegar, ele volta a caçar sozinho. Clique num monstro para lutar com ele.
- **Auto-ataque** (botão ⚔️ AUTO na barra de baixo): liga/desliga a caça automática. A setinha ▾ ao lado escolhe quais monstros do mapa ele caça.
- **Barra de atalhos** (no meio, embaixo): 6 espaços (teclas 1 a 6); o **+** pequeno ao lado mostra uma segunda linha (7, 8, 9, 0, - e =) e o **−** esconde. Leva poções, troca rápida de equipamento, sentar, abrir painéis e emotes. Botão direito num espaço troca o que tem nele; em **Opções → Barra de atalhos** dá para trocar também a tecla. As habilidades entram quando as classes chegarem.
- **Mundo com vida:** os NPCs da Vila respiram, olham em volta, viram para você quando chega perto, dão pulinhos e falam frases soltas num balãozinho; o Pipo passeia pela praça. Poeira nos passos (com a cor do chão de cada mapa) e quando os monstros pousam de um pulo.
- **Arma e escudo em mãos certas:** de frente e de costas, a arma fica na mão direita e o escudo na esquerda (antes, em algumas direções, os dois iam para a mesma mão).
- **Ícones desenhados:** XP/h, ping, relógio, coroas, cadeados e as chaves ON/OFF (também nas Opções) usam a arte da Parte 8. A Parte 9 trouxe o resto: moeda zeny, Poder, mapa do mundo, auto-ataque, atributos, silhuetas, cursores, NPCs que respiram, piscam e trabalham, monstros que agacham e pulam. (O mato no chão e os bichinhos voando foram tirados: destoavam dos mapas.)
- **Cursor do jogo:** seta creme no estilo do jogo (dourada em botões). Muda de forma em cima do que dá para clicar: **espada** num monstro (atacar), **balão de fala** num morador (conversar) e **chave** num baú (abrir; os baús ainda vão chegar aos mapas). Os desenhos ficam em `src/ui/cursores.ts`.
- **Chat com tamanho ajustável:** arraste o cantinho de cima à direita do chat (dois cliques voltam ao normal).
- **Objetos na frente ficam meio transparentes** quando o personagem passa atrás deles (fonte, postes, árvores).
- **Mapas grandes:** a câmera segue o personagem pelo mapa. O **minimapa** (canto de cima, à direita) mostra você, os monstros, os outros aventureiros e onde nasce o Mini Boss (com contagem). Outros 4 aventureiros caçam no mesmo mapa e disputam os monstros com você.
- **Vila do Amanhecer:** na cidade o farm para. Ande **clicando no chão** (o personagem desvia sozinho da fonte, dos postes e das pessoas) ou com **WASD / setas**, e clique num morador para conversar (loja, armas, pousada, cocheiro que leva aos mapas). Prédios, fonte, portão e moradores são sólidos e dá para passar atrás deles. O **portão** leva ao Prado das Flores.
- **F_0 e M_0** (piloto): andam e ficam parados **de costas**, e atacam com **poses desenhadas** com espada grande, machado e arco.
- **Emotes do Berossauro:** 16 expressões (botão 😊).
- **Tela de abertura:** Continuar, Criar personagem e Opções. Quem abre o jogo vê essa tela antes do mapa.
- **Menu** (embaixo, à direita): os 6 botões pequenos, cada um com a sua moldura, juntos numa faixa. Passe o mouse em cima para ver o nome de cada um.
- **Chat** (embaixo, à esquerda): abas Exp, Geral, Grupo, Guild e Mercado. Grupo, Guild e Mercado ainda são só a aba; funcionam quando o jogo for online.
- **Regiões e Mini Boss:** 5 mapas na Região 1. No 5º mapa (Colinas de Algodão) aparece, de vez em quando, o Mini Boss **Berossauro**.
- **Mapa do mundo:** trilha de mapa a mapa, uma região por vez. Clique num mapa para ver a pintura, o nível recomendado, os monstros e o que eles dropam. Botão **Viajar**.
- **Itens de cabeça vestidos** (elmo de caranguejo, chapéu de cogumelo, coroa do Slime Rei, capuz do Berossauro) e, na F_0, **braço que se mexe com a arma**. Ao cair, o personagem fica no chão e depois se levanta (F_0 e M_0).
- **Arma, escudo e chapéu aparecem no personagem.** Cada tipo de arma tem seu golpe: espadas e machados cortam, adaga e maça batem rápido, o arco atira flecha de longe e o cajado solta magia.
- **Painel de mapa** (canto de cima, à direita): mapa atual, setas para ir ao anterior ou ao próximo, dificuldade para o seu nível, analisador de XP (toque no 📈; tem Resetar), ping e hora do servidor.
- **Chaves ON/OFF:** Alocar automático (Atributos, abaixo de SOR) e Auto-equipar pelo Poder (Mochila). **Cadeado** em cada item para não vender por engano.
- **Vida embaixo do personagem** (dá para esconder em Opções).
- **Mochila:** equipar, comparar (setas ▲▼), identificar com Vela da Verdade, vender, venda automática, poção automática, juntar Fragmentos Míticos.
- **Loja:** poções, velas e equipamentos comuns.
- **Offline:** ao voltar, o jogo mostra o que o personagem farmou enquanto o jogo esteve fechado (até 12 h).

## Testar um mapa ou visual sem mexer no save (só no `npm run dev`)

- `http://localhost:5174/?mapa=vila_do_amanhecer` abre direto a cidade (troque pelo id de outro mapa).
- `&visual=F_0` usa outro visual só nesta sessão (ex.: `M_0`).
- `&grade=1` (na cidade) pinta de verde onde se anda e de vermelho o que é obstáculo.

## Começar de novo

No jogo: **Opções → Apagar save e criar outro personagem**. Em Opções também tem a **velocidade de teste** (1×, 5×, 20×, 100×) para ver a evolução mais rápido.

## Onde fica cada coisa

| Pasta | O que tem |
|---|---|
| `src/core/` | **Lógica do jogo**, sem nada de desenho. No futuro vai rodar no servidor. As fórmulas ficam em `src/core/formulas.ts`. |
| `src/data/balance.json` | **Números de balanceamento** (XP, atributos, tetos, força dos monstros). |
| `src/data/monsters.json` | Lista de monstros e o que cada um dropa. |
| `src/data/items.json` | Todos os itens (equipamentos, poções, materiais). |
| `src/data/maps/` | Os mapas. |
| `scripts/` | Simulações de balanceamento. |
| `src/game/` | Save no navegador. |
| `src/data/` | **Dados em JSON**: mapas, lista de imagens e, nas próximas etapas, monstros, itens, talentos etc. Mude os números aqui. |
| `src/render/` | Tudo que é visual: mapa, personagem, luz, partículas, números de dano. |
| `src/ui/` | Os painéis em HTML por cima do jogo. |
| `DESIGN.md` | Regras e números do jogo. |

## Arte com IA (personagem, monstros e cenário)

Envie **BRIEFING-PARA-A-IA.txt** para uma IA de imagem e diga "comece". Como salvar o que ela gerar: **[PACOTE-ARTE-IA.md](PACOTE-ARTE-IA.md)**. O jogo acha as imagens pelo nome, tira o fundo, reduz o tamanho e troca a cor do cabelo sozinho.

A arte é pedida em partes (`ARTE-PARTE-3.zip`, `ARTE-PARTE-4.zip`…). Cada parte tem seu briefing e as imagens de referência. Pastas usadas: `public/assets/personagem/` (inclui as caminhadas `<nome>_andar.png`), `mapas/`, `monstros/`, `icones/` e `ui/` (tela de abertura, logo, molduras e ícones da barra). Tudo é opcional: sem a imagem, o jogo usa o visual provisório.

## Como trocar a arte provisória por imagens de verdade

1. Coloque o PNG (fundo transparente) na pasta `public/assets/` (crie a pasta se não existir).
2. Em `src/data/assets.json`, troque `"procedural"` pelo caminho da imagem. Exemplo:
   `"deco.tree": ["assets/arvore1.png", "assets/arvore2.png"]`
3. Recarregue o jogo. Nada mais precisa mudar.

O ponto de apoio de cada imagem é o **meio da borda de baixo** (onde o objeto "pisa" no chão).
**Mapa pintado:** em `src/data/maps/<mapa>.json`, o campo `pintado` aponta para uma imagem inteira (ex.: `assets/mapas/prado_costeiro.png`). `escala` muda o tamanho do mapa em relação ao personagem; `centro` diz qual ponto da imagem (0 a 1) fica no meio da área de luta. Sem a imagem, o jogo volta para a ilha desenhada por código.
