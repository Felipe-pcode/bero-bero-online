/**
 * Ponto de entrada. Monta as camadas da cena, carrega (ou cria) o personagem
 * e liga o motor de luta (core) à parte visual (render) e à interface (ui).
 *
 * Camadas (de trás para frente):
 *   scene (recebe os filtros de luz/brilho/desfoque)
 *     back      céu e nuvens (presos à tela)
 *     world     o mapa, com zoom de pixel art
 *       ground    chão
 *       shadows   sombras suaves
 *       light     manchas de sol
 *       entities  árvores, personagem, slimes (ordenados pela altura na tela)
 *       air       vaga-lumes, faíscas, barras de vida
 *     pétalas   (adicionadas pela Atmosfera)
 *   overlay   névoa quente e vinheta (fora dos filtros)
 *   numbers   números de dano, nome e emotes (sempre nítidos)
 */
import { Application, ColorMatrixFilter, Container, Sprite } from 'pixi.js';
import { carregarPintura, loadAssets } from './render/assets';
import { buildGround, buildPaintedGround, isOnPath, type MapDef } from './render/ground';
import { toScreen } from './render/iso';
import { Slime, scatterDecor, updateSway } from './render/entities';
import { Hero } from './render/hero';
import { Atmosphere } from './render/atmosphere';
import { Effects } from './render/fx';
import { Emotes, carregarEmotes } from './render/emotes';
import { BattleView } from './render/battle';
import { Rng } from './core/rng';
import { migrarPontosRO, novoPersonagem, pontosDoNivel } from './core/character';
import { avancarFarm, largarLuta, MONSTROS, novoFarm } from './core/farm';
import { jogadoresDoChefe, novaLutaChefe } from './core/perfil';
import type { LinhaPlacar } from './core/types';
import { B, statusDoJogador } from './core/formulas';
import { Hud } from './ui/hud';
import { telaDeAparencia, telaDeCriacao } from './ui/creation';
import { apagar, carregar, salvar, type Save } from './game/save';
import { TODOS, mapaPorId, regiaoDoMapa } from './game/maps';
import { lugarDeNascer, limitar, pontoDaArea, prepararArea } from './render/area';
import { buildGroundGrande } from './render/groundGrande';
import { Cidade, type Npc } from './render/cidade';
import { Cenario } from './render/cenario';
import { Aventureiros } from './render/bots';
import { toTile } from './render/iso';
import { simularOffline, tempoOffline } from './core/offline';
import { garantirCampos } from './core/items';
import { apagarChave, gravar, ler } from './game/armazem';
import { carregarIcones } from './ui/icones';
import { abrirTitulo } from './ui/titulo';
import { carregarSkin } from './ui/skin';
import { FX_LABELS } from './ui/hud';
import { cursorNoMapa, ligarCursores, type Cursor } from './ui/cursores';
import { ligarDicas } from './ui/dica';

/** Depois de "Criar personagem" com save existente, a página recarrega direto na criação. */
const IR_PARA_CRIACAO = 'idle-mmorpg:ir-para-criacao';
/** Câmera de ARPG: quanto mais longe que a câmera antiga (1 = antiga, o personagem com ~11% da altura da tela). */
const CAMERA_ARPG = 0.62;
/** Trocando de mapa: mostra só a tela de carregamento (sem o menu) e entra direto no mapa. */
const VIAJANDO = 'idle-mmorpg:viajando';

async function start() {
  // A tela de abertura aparece já, enquanto o resto carrega
  const pularTitulo = ler('sessao', IR_PARA_CRIACAO) === '1';
  apagarChave('sessao', IR_PARA_CRIACAO);
  const destino = ler('sessao', VIAJANDO);
  apagarChave('sessao', VIAJANDO);
  const titulo = pularTitulo ? null : abrirTitulo(destino ? `Viajando para ${destino}…` : undefined);
  void carregarSkin(); // molduras e botões desenhados (se existirem)
  ligarCursores();
  ligarDicas();

  const app = new Application();
  await app.init({
    resizeTo: window,
    background: '#2a2140',
    antialias: false,
    autoDensity: true,
    resolution: Math.min(2, window.devicePixelRatio || 1),
  });
  document.getElementById('game')!.appendChild(app.canvas);
  // O save é lido antes de montar o mapa (o mapa salvo é o que aparece)
  let save: Save | null = carregar();
  // Só no modo de desenvolvimento: ?mapa=<id> abre outro mapa e ?visual=F_0 troca o visual (para testes, sem mexer no save)
  const teste = import.meta.env.DEV ? new URLSearchParams(location.search) : null;
  const map: MapDef = structuredClone(mapaPorId(teste?.get('mapa') ?? save?.mapa));
  // Só a arte dos monstros deste mapa (os outros vêm quando aparecem)
  // Só no npm run dev: exportarArte() no console grava a arte pronta do site (src/render/exportarArte.ts)
  if (import.meta.env.DEV) (window as unknown as { exportarArte: () => Promise<string> }).exportarArte = () => import('./render/exportarArte').then((x) => x.exportarArte());
  await Promise.all([loadAssets([...map.monstros.map((m) => m.id), ...(map.miniBoss ? [map.miniBoss.id] : [])]), carregarEmotes()]);
  prepararArea(map); // mapa grande: a câmera mostra parte por parte

  // --- Camadas
  const scene = new Container();
  const back = new Container();
  const world = new Container();
  const ground = new Container();
  const shadows = new Container();
  const light = new Container();
  const entities = new Container();
  const air = new Container();
  const overlay = new Container();
  const numbers = new Container();
  entities.sortableChildren = true;
  world.addChild(ground, shadows, light, entities, air);
  scene.addChild(back, world);
  app.stage.addChild(scene, overlay, numbers);
  scene.filterArea = app.screen;
  // Cidade e mapas com cenário de verdade recebem clique (o jogador anda pelo mapa)
  app.stage.eventMode = map.cidade || map.cenario ? 'static' : 'none';
  app.stage.hitArea = app.screen;

  // --- Mapa e atmosfera
  // Mapa pintado (imagem inteira) se existir; senão, a ilha desenhada por código
  let pintura = map.pintado ? await carregarPintura(map.pintado.imagem) : null;
  let recolorir = false;
  if (!pintura && map.pintado?.reserva) {
    pintura = await carregarPintura(map.pintado.reserva);
    recolorir = !!pintura;
  }
  let limites: { x: number; y: number; w: number; h: number } | null = null;
  let cenario: Cenario | null = null;
  let sway: ReturnType<typeof scatterDecor> = [];
  if (pintura && map.area && (map.cidade || map.cenario) && !recolorir) {
    // Arte própria: a pintura inteira é o mapa (prédios, fonte, árvores, água)
    map.semCaminho = true;
    const a = map.area;
    const sp = new Sprite(pintura);
    sp.anchor.set(0.5);
    sp.scale.set(map.pintado!.escala);
    sp.position.set((a.x0 + a.x1) / 2, (a.y0 + a.y1) / 2);
    ground.addChild(sp);
    limites = { x: sp.x - sp.width / 2, y: sp.y - sp.height / 2, w: sp.width, h: sp.height };
    // Cidade de verdade: chão onde se anda, obstáculos e pedaços que ficam na frente
    if (map.cenario) {
      cenario = new Cenario(map.cenario, limites);
      cenario.montarFrentes(pintura, entities);
      map.cen = cenario;
      Hero.cenario = cenario;
    }
  } else if (pintura && map.area) {
    map.semCaminho = true;
    const g = buildGroundGrande(map, pintura);
    if (recolorir) {
      const cm = new ColorMatrixFilter();
      cm.hue(map.pintado!.matiz ?? 0, false);
      cm.brightness(map.pintado!.brilho ?? 1, true);
      g.node.filters = [cm];
    }
    ground.addChild(g.node);
    limites = g.bounds;
  } else if (pintura) {
    map.semCaminho = true;
    const g = buildPaintedGround(map, pintura);
    if (recolorir) {
      // Arte provisória: o mapa reserva com outras cores, até a arte própria chegar
      const cm = new ColorMatrixFilter();
      cm.hue(map.pintado!.matiz ?? 0, false);
      cm.brightness(map.pintado!.brilho ?? 1, true);
      g.sprite.filters = [cm];
    }
    ground.addChild(g.sprite);
    limites = g.bounds;
  } else {
    ground.addChild(buildGround(map));
    sway = scatterDecor(map, entities, shadows);
  }
  const atmo = new Atmosphere(scene, back, light, air, overlay, { w: map.largura, h: map.altura }, (i, j) => toScreen(i, j));

  // Slimes espalhados (cada um representa um monstro da lista do mapa)
  const rng = new Rng(map.semente);
  const slimes: Slime[] = [];
  /** Bandos do mapa (modo ARPG): cada um com 3 a 7 monstros da mesma espécie, juntinhos. */
  const bandos: Slime[][] = [];
  const pesos = map.monstros.flatMap((m) => Array(m.peso).fill(m.id) as string[]);
  if (map.area && pesos.length) {
    // Mapa grande: muitos bandos, cada tipo perto da sua zona de caça
    for (let k = 0; k < (map.grande?.monstros ?? 0); k++) {
      const id = rng.pick(pesos);
      const c = lugarDeNascer(map, rng, id);
      const grupo: Slime[] = [];
      for (let n = rng.int(B.bando.min, B.bando.max); n > 0; n--) {
        const q = limitar(map, c.i + rng.range(-1.1, 1.1), c.j + rng.range(-1.1, 1.1), 0.8);
        const s = new Slime(q.i, q.j, id, MONSTROS[id].variante, 500 + slimes.length, shadows, entities, map);
        s.grupo = bandos.length;
        s.casa = { i: c.i, j: c.j };
        grupo.push(s);
        slimes.push(s);
      }
      bandos.push(grupo);
    }
  }
  // Mini Boss: um só, nasce no covil de tempos em tempos
  const chefe = map.area && map.miniBoss ? new Slime(1, 1, map.miniBoss.id, MONSTROS[map.miniBoss.id].variante, 999, shadows, entities, map) : null;
  if (chefe) slimes.push(chefe);
  for (let k = 0; k < (map.area ? 0 : map.slimes); k++) {
    const m = map.monstros[k % map.monstros.length];
    let i = 0;
    let j = 0;
    do {
      i = rng.range(1.5, map.largura - 1.5);
      j = rng.range(1.5, map.altura - 1.5);
    } while (isOnPath(map, i, j, -0.3));
    slimes.push(new Slime(i, j, m.id, MONSTROS[m.id].variante, 500 + k, shadows, entities, map));
  }

  // --- Câmera e zoom (zoom inteiro deixa os pixels nítidos)
  let zoom = 3;
  /** Zoom que cabe na tela (o mínimo) e quanto o jogador aproximou por cima dele (1 a 2,5). */
  let zoomBase = 3;
  let zoomExtra = 1;
  /** Quanto a rodinha deixa afastar (abaixo de 1 = mais longe que a câmera normal). */
  let zoomMin = 1;
  let camX = toScreen(map.largura / 2, map.altura / 2).x;
  let camY = toScreen(map.largura / 2, map.altura / 2).y;
  const onResize = () => {
    const w = app.screen.width;
    const h = app.screen.height;
    if (limites) {
      // Mapa pintado: câmera de ARPG, de longe (o personagem ocupa ~7% da
      // altura da tela, para ver o bando todo e os bandos em volta). A imagem
      // sempre cobre a tela inteira. A rodinha aproxima (até a câmera antiga, ~11%, e além).
      const cobrir = Math.max(w / limites.w, h / limites.h);
      const perto = (h * 0.11) / 62;
      zoomBase = Math.max(cobrir, perto * CAMERA_ARPG);
      zoomMin = Math.min(1, Math.max(cobrir, perto * 0.45) / zoomBase);
    } else zoomBase = Math.max(2, Math.min(5, Math.floor(Math.min(w, h * 1.3) / 300)));
    zoom = zoomBase * zoomExtra;
    world.scale.set(zoom);
    atmo.resize(w, h);
  };
  window.addEventListener('resize', onResize);
  onResize();
  // ZOOM: rodinha do mouse sobre o mapa (aproxima até 3,5×, afasta até cobrir a tela)
  let zoomAlvo = 1;
  const mudarZoom = (f: number) => (zoomAlvo = Math.max(zoomMin, Math.min(3.5, zoomAlvo * f)));
  app.canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    mudarZoom(e.deltaY < 0 ? 1.12 : 1 / 1.12);
  }, { passive: false });

  // Enquanto a tela de criação está aberta, o mapa fica animando atrás
  let hero: Hero | null = null;
  let time = 0;
  let onFrame: (dt: number) => void = () => {};
  app.ticker.add((ticker) => {
    const dt = Math.min(0.05, ticker.deltaMS / 1000);
    time += dt;
    onFrame(dt);
    updateSway(sway, time);
    if (hero) {
      // Trocou a roupa (na tela de talentos): veste no personagem
      if (!visualTeste && (hero.look.roupa ?? null) !== (p.roupa ?? null)) hero.setLook({ ...p.look, roupa: p.roupa ?? null });
      const t = hero.screenPos;
      const follow = 1 - Math.pow(0.02, dt);
      camX += (t.x - camX) * follow;
      camY += (t.y - 16 - camY) * follow;
    } else {
      camX += Math.sin(time * 0.2) * 0.1;
    }
    if (Math.abs(zoomAlvo - zoomExtra) > 0.001) {
      zoomExtra += (zoomAlvo - zoomExtra) * Math.min(1, dt * 10);
      zoom = zoomBase * zoomExtra;
      world.scale.set(zoom);
    }
    let wx = app.screen.width / 2 - camX * zoom;
    let wy = app.screen.height * 0.55 - camY * zoom;
    if (limites) {
      // Não deixa a câmera mostrar além da borda da imagem
      wx = Math.min(-limites.x * zoom, Math.max(app.screen.width - (limites.x + limites.w) * zoom, wx));
      wy = Math.min(-limites.y * zoom, Math.max(app.screen.height - (limites.y + limites.h) * zoom, wy));
    }
    world.position.set(Math.round(wx), Math.round(wy));
    atmo.update(ticker, camX, camY, zoom);
  });
  const idleSlimes = (dt: number) => slimes.forEach((s) => s.update(dt));
  onFrame = idleSlimes;

  // --- Tela de abertura: Continuar, Criar personagem ou Opções
  if (save && !save.opcoes.desfoqueRevisto) {
    // O desfoque nas bordas deixava o mapa embaçado: agora começa desligado
    save.opcoes.efeitos.desfoque = false;
    save.opcoes.desfoqueRevisto = true;
  }
  if (save) {
    Object.assign(atmo.toggles, save.opcoes.efeitos);
    atmo.applyFilters();
  }
  if (titulo && destino && save) {
    // Veio de uma viagem: nada de menu, entra direto no mapa
    titulo.fechar();
  } else if (titulo) {
    const sv = save;
    const escolha = await titulo.escolher(sv ? { nome: sv.personagem.nome, nivel: sv.personagem.nivel, mapa: map.nome } : null, {
      toggles: atmo.toggles,
      nomes: FX_LABELS,
      aoMudar: () => {
        atmo.applyFilters();
        if (sv) {
          sv.opcoes.efeitos = { ...atmo.toggles };
          salvar(sv);
        }
      },
    });
    if (escolha === 'criar' && save) {
      // O save é um só: apaga e recomeça a página direto na criação (no primeiro mapa)
      apagar();
      gravar('sessao', IR_PARA_CRIACAO, '1');
      location.reload();
      return;
    }
    titulo.fechar();
  }

  // --- Save: carrega ou cria personagem
  const eraNovo = !save;
  if (!save) {
    const { nome, look } = await telaDeCriacao();
    save = {
      versao: 1,
      personagem: novoPersonagem(nome, look),
      mapa: map.id,
      opcoes: { efeitos: { ...atmo.toggles }, desfoqueRevisto: true },
      ultimoAcesso: Date.now(),
    };
    salvar(save);
  }
  const S = save;
  const p = S.personagem;
  garantirCampos(p); // saves antigos ganham mochila, estoque etc.
  const migrouPontos = migrarPontosRO(p); // pontos de atributo agora custam mais a cada 10
  S.mapa = map.id;
  Object.assign(atmo.toggles, S.opcoes.efeitos);
  atmo.applyFilters();

  // --- Personagem, motor de luta e visual da luta
  // Mapa grande: entra pela esquerda (vindo do mapa anterior); na cidade, perto do portão
  const entrada = cenario && map.entrada ? ((t) => cenario.livreMaisPerto(t.i, t.j))(cenario.tileDe(map.entrada[0], map.entrada[1])) : map.area ? (map.cidade ? pontoDaArea(map, map.entrada?.[0] ?? 0.82, map.entrada?.[1] ?? 0.5) : pontoDaArea(map, 0.07, 0.5)) : { i: map.largura / 2, j: map.altura / 2 };
  const visualTeste = teste?.get('visual')?.split('_');
  const lookHeroi = visualTeste ? { ...p.look, sex: visualTeste[0] as 'F' | 'M', hairStyle: Number(visualTeste[1]) } : { ...p.look, roupa: p.roupa ?? null };
  hero = new Hero(entrada.i, entrada.j, lookHeroi, shadows, entities);
  camX = hero.screenPos.x;
  camY = hero.screenPos.y - 16;
  const farm = novoFarm({ id: map.id, monstros: map.monstros, miniBoss: map.miniBoss }, p);
  const farmRng = new Rng((Date.now() & 0x7fffffff) || 1);
  const fx = new Effects(numbers, air, shadows, world);
  // Poeira do chão com a cor de cada lugar (pedra da vila, terra do prado, areia da costa…)
  fx.corPoeira = ({ vila_do_amanhecer: 0xd8ccb4, prado: 0xdcd09c, bosque_sussurrante: 0xbdb88e, costa_das_conchas: 0xf2e0b4, pantano_das_ninfeias: 0xb0b090, colinas_de_algodao: 0xf6eaf2, oasis_de_ambar: 0xe8cfa0, dunas_douradas: 0xf0d090, oasis_das_palmeiras: 0xe8d4a0, canion_vermelho: 0xe0a070, ruinas_do_sol: 0xecd29a, templo_soterrado: 0xecd29a, aldeia_floco_de_neve: 0xeef2f8, trilha_nevada: 0xf4f8ff, bosque_de_pinheiros: 0xeef4fa, lago_congelado: 0xdcf0fa, caverna_cristal_gelo: 0xd8ecfa, cume_da_nevasca: 0xeceaf6, vila_brasa: 0xd8c0b8, campos_de_cinza: 0xc8c0c8, rio_de_lava: 0xd0b8b8, forjas_esquecidas: 0xc8b8c0, cratera_fumegante: 0xd0c8cc, coracao_do_vulcao: 0xd0b8c0, cidade_aurora: 0xf0e8f0, pontes_de_nuvem: 0xf4f4fc, jardins_suspensos: 0xe8f0d8, ruinas_estelares: 0xf0e4ec, bosque_de_cristal: 0xe8ecf8, trono_da_aurora: 0xf4e8f0 } as Record<string, number>)[map.id] ?? 0xe0d2b0;
  Slime.aoPousar = (x, y, forca) => fx.poeira(x, y, forca);
  /** Passos: uma nuvenzinha de poeira a cada passo de quem anda. */
  const passos = new Map<object, { x: number; y: number; d: number }>();
  const pisar = (quem: object, pos: { x: number; y: number }, andando: boolean) => {
    const a = passos.get(quem);
    if (!a || !andando) return void passos.set(quem, { x: pos.x, y: pos.y, d: a?.d ?? 0 });
    a.d += Math.hypot(pos.x - a.x, pos.y - a.y);
    if (a.d > 15) {
      a.d = 0;
      fx.poeira(pos.x, pos.y, 1, Math.sign(pos.x - a.x));
    }
    a.x = pos.x;
    a.y = pos.y;
  };
  const emotes = new Emotes(numbers);
  const battle = new BattleView(hero, slimes, fx, emotes, map, air, numbers, world, p.nome);
  battle.bandos = bandos;
  Hero.passoBase = B.jogador.velocidadeAndar;
  battle.tamArea = () => statusDoJogador(p).tamanhoArea;
  battle.velAndar = () => B.jogador.velocidadeAndar * (1 + statusDoJogador(p).velMov + (farm.velBuff?.pct ?? 0));
  const h = hero;
  if (map.area && !map.cidade) farm.escolher = battle.escolher; // caça o monstro mais perto de verdade
  battle.autoLigado = () => p.opcoes.autoAtaque !== false;
  battle.podeAtacar = (id) => !(p.opcoes.naoAtacar?.[map.id] ?? []).includes(id);
  // Chefe do mapa: volta na hora salva (por mapa); sem registro, já está no mapa
  const tipoChefe = map.miniBoss ? MONSTROS[map.miniBoss.id]?.chefe ?? 'mini' : 'mini';
  /** Tabela de dano da última luta (guardada junto com a hora da morte). */
  let ultimoPlacar: LinhaPlacar[] | undefined;
  battle.podeChefe = () => !farm.luta?.jogadorCaiu;
  battle.vidaChefe = () => (farm.luta ? Math.max(0, farm.luta.chefe.hp / farm.luta.chefe.status.hpMax) : null);
  if (chefe) {
    battle.configurarChefe(chefe, p.chefes?.[map.id]?.volta ?? 0);
    battle.aoMorrerChefe = () => {
      const j = B.chefeVolta[tipoChefe];
      const agora = Date.now();
      const volta = agora + (j.min + Math.random() * (j.max - j.min)) * 60_000;
      (p.chefes ??= {})[map.id] = { morto: agora, volta, placar: ultimoPlacar };
      ultimoPlacar = undefined;
      hud.atualizarChefes();
      battle.chefeVolta = volta;
      persist();
    };
  }
  if (map.cidade) await Cidade.carregarArte(map);
  const cidade = map.cidade ? new Cidade(map, ground, shadows, entities, numbers, world, !!pintura && !recolorir, cenario) : null;
  if (cenario && teste?.get('grade')) ground.addChild(cenario.desenhoDaGrade()); // só para testes: mostra onde se anda
  const bots = map.area && !map.cidade ? new Aventureiros(map, 6, shadows, entities, numbers, world, battle, slimes, fx) : null;

  // Minimapa: um retrato pequeno do chão + pontos (você, monstros, Mini Boss, aventureiros, moradores)
  let fundoMini: HTMLCanvasElement | null = null;
  if (limites) {
    try {
      fundoMini = app.renderer.extract.canvas({ target: ground, resolution: 300 / limites.w }) as HTMLCanvasElement;
    } catch {
      fundoMini = null;
    }
  }
  const naMoldura = (i: number, j: number) => {
    const q = toScreen(i, j);
    const L = limites ?? { x: -320, y: 0, w: 640, h: 320 };
    return { x: (q.x - L.x) / L.w, y: (q.y - L.y) / L.h };
  };
  const dadosMini = () => ({
    jogador: naMoldura(h.i, h.j),
    monstros: slimes.filter((s) => s.alive && s !== chefe).map((s) => naMoldura(s.i, s.j)),
    chefe: chefe && chefe.alive ? naMoldura(chefe.i, chefe.j) : null,
    chefeEm: chefe && !chefe.alive && map.miniBoss ? Math.max(0, battle.chefeT) : null,
    chefeTipo: map.miniBoss ? tipoChefe : null,
    chefeMorto: chefe && !chefe.alive ? p.chefes?.[map.id]?.morto ?? null : null,
    bots: bots ? bots.posicoes.map((b) => naMoldura(b.i, b.j)) : [],
    npcs: cidade ? cidade.npcs.map((n) => naMoldura(n.hero.i, n.hero.j)) : [],
  });

  let speed = 1;
  /** Clique no minimapa (frações do mapa): definido junto com os controles de andar. */
  let irParaFracao: (fx: number, fy: number) => void = () => {};
  function sentar(): void {
    farm.sentado = !farm.sentado;
    if (farm.sentado && farm.monstro) {
      // Levanta a mão da luta: o bando volta a passear
      battle.largar();
      largarLuta(farm);
      farm.proximo = 1;
    }
    h.sitting = farm.sentado;
    if (farm.sentado) h.walkTo(h.i, h.j);
  }
  const persist = () => salvar(S);
  const hud = new Hud({
    personagem: p,
    farm,
    atmo,
    mapaNome: map.nome,
    nivelRecomendado: map.nivelRecomendado,
    onEmote: (id) => emotes.show('jogador', id, battle.heroHead),
    onSit: () => sentar(),
    onMinimapa: (x, y) => irParaFracao(x, y),
    onPocao: (id, cura) => battle.onEvent({ tipo: 'pocao', id, cura }),
    onSpeed: (x) => (speed = x),
    onAparencia: () => {
      void telaDeAparencia(p.look).then((novo) => {
        if (!novo) return;
        p.look = novo;
        h.setLook({ ...novo, roupa: p.roupa ?? null });
        hud.atualizarRetrato();
        persist();
        hud.log('Aparência atualizada!', 'info');
      });
    },
    onReset: () => {
      apagar();
      window.removeEventListener('beforeunload', persist);
      location.reload();
    },
    onChange: () => {
      S.opcoes.efeitos = { ...atmo.toggles };
      persist();
    },
    aventuras: {
      rng: farmRng,
      pausar: (sim) => {
        farm.pausado = sim;
        if (sim) {
          battle.largar();
          largarLuta(farm);
          farm.proximo = 1;
        }
      },
      depois: () => {
        persist();
        hud.atualizarRetrato();
      },
      log: (msg, cls) => hud.log(msg, cls),
      palco: () => ({
        app,
        esconder: (sim) => {
          scene.visible = !sim;
          overlay.visible = !sim;
          numbers.visible = !sim;
          document.body.classList.toggle('em-aventura', sim);
        },
      }),
      voltarCidade: () => viajarPara(regiaoDoMapa(map.id).cidade.id),
    },
    mapas: TODOS,
    minimapa: dadosMini,
    fundoMinimapa: () => fundoMini,
    proporcaoMinimapa: limites ? limites.w / limites.h : 2,
    onDescansar: () => {
      farm.hp = statusDoJogador(p).hpMax;
    },
    mapaAtual: map.id,
    onViajar: (id) => viajarPara(id),
    rng: farmRng,
  });
  hud.log(map.cidade ? `Você está na ${map.nome}. Clique no chão ou use WASD para andar; clique num morador para conversar.` : `Bem-vindo(a), ${p.nome}! O farm é automático.`, 'info');
  if (migrouPontos) hud.log(`📜 Os pontos de atributo mudaram: agora cada ponto fica mais caro quanto mais alto o atributo. Seus ${p.pontosLivres} pontos foram devolvidos: abra Atributos e monte sua build!`, 'up');
  battle.aoSurgirChefe = (nome) => {
    // Todos que estão no mapa podem lutar: os aventureiros daqui e outros que chegam
    const def = MONSTROS[map.miniBoss!.id];
    const n = Math.max(0, jogadoresDoChefe(def) - 1 + farmRng.int(0, B.chefeGrupo.extras));
    const nomes = bots ? bots.formarGrupo(n) : Array.from({ length: n }, (_, k) => `Aventureiro ${k + 1}`);
    farm.luta = novaLutaChefe(def, nomes, farmRng);
    hud.atualizarChefes();
    hud.log(`👥 ${n} aventureiro(s) vão lutar contra ele. O ${tipoChefe === 'boss' ? 'Boss' : 'Mini Boss'} pede ${jogadoresDoChefe(def)}+ jogadores da região.`, 'info');
    hud.log(`⚠️ O ${tipoChefe === 'boss' ? 'Boss' : 'Mini Boss'} ${nome} apareceu em algum lugar do mapa! Procure a coroa no minimapa.`, 'tal');
    hud.chat('geral', `[Aviso] ${nome} apareceu em ${map.nome}!`, 'chefe');
  };
  if (bots) bots.aoAvisar = (msg) => hud.log(msg, 'bad');
  void carregarIcones(() => hud.redesenhar()); // ícones de item em segundo plano

  // --- Progresso offline: roda o farm pelo tempo em que o jogo ficou fechado
  if (!eraNovo && !map.cidade) {
    const t = tempoOffline(S.ultimoAcesso, Date.now());
    if (t.simular > 0) {
      const resumo = simularOffline(p, { id: map.id, monstros: map.monstros }, t.simular, t.ausente, farmRng); // chefes só ao vivo (têm hora para voltar)
      farm.hp = statusDoJogador(p).hpMax;
      persist();
      hud.mostrarOffline(resumo);
    }
  }

  let hudT = 0;
  function viajarPara(id: string): void {
    S.mapa = id;
    gravar('sessao', VIAJANDO, mapaPorId(id).nome);
    persist();
    window.removeEventListener('beforeunload', persist);
    location.reload();
  }
  // --- Andar: na cidade e nos mapas com cenário, o jogador anda com clique, WASD ou pelo minimapa
  const teclas = new Set<string>();
  let falarCom: Npc | null = null;
  let saindo = false;
  /** Segundos em que o farm automático espera (o jogador mandou andar). */
  let pausaAuto = 0;
  /** O jogador está levando o personagem (clique, minimapa ou teclas). */
  let aMao = false;
  const andaAMao = !!cidade || !!cenario;
  /** O jogador assumiu: larga a luta da vez e o farm espera ele chegar. */
  const assumir = (): boolean => {
    if (h.down) return false;
    if (cidade) return true;
    battle.ultimoComando = performance.now();
    pausaAuto = 2.5;
    aMao = true;
    if (farm.sentado) sentar();
    if (farm.monstro) {
      battle.largar();
      largarLuta(farm);
    }
    farm.proximo = Math.max(farm.proximo, 0.5);
    return true;
  };
  /** Monstro vivo embaixo do ponto (mundo), ou null. */
  const monstroEm = (x: number, y: number) => {
    let melhor: (typeof slimes)[number] | null = null;
    let md = Infinity;
    for (const s of slimes) {
      if (!s.alive) continue;
      const p = s.screenPos;
      const lx = Math.max(14, s.altura * 0.5);
      if (Math.abs(x - p.x) > lx || y < p.y - s.altura - 6 || y > p.y + 8) continue;
      const d = Math.hypot(x - p.x, y - (p.y - s.altura / 2));
      if (d < md) {
        md = d;
        melhor = s;
      }
    }
    return melhor;
  };
  /** Vai até (i, j), desviando do que houver no caminho. Mostra o anel onde vai parar. */
  function irPara(i: number, j: number, anel = true): void {
    if (!assumir()) return;
    const alvo = limitar(map, i, j, 0.6);
    h.walkTo(alvo.i, alvo.j, battle.velAndar());
    const fim = h.destino;
    if (anel) fx.ring(toScreen(fim.i, fim.j).x, toScreen(fim.i, fim.j).y);
  }
  irParaFracao = (fx0, fy0) => {
    const L = limites;
    if (!L || !andaAMao) return;
    const t = toTile(L.x + fx0 * L.w, L.y + fy0 * L.h);
    falarCom = null;
    irPara(t.i, t.j);
  };
  if (andaAMao) {
    const digitando = () => {
      const el = document.activeElement;
      return el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement;
    };
    const emAventura = () => document.body.classList.contains('em-aventura');
    window.addEventListener('keydown', (e) => {
      if (digitando() || emAventura()) return;
      const k = e.key.toLowerCase();
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
        teclas.add(k);
        falarCom = null;
        e.preventDefault();
      }
    });
    window.addEventListener('keyup', (e) => teclas.delete(e.key.toLowerCase()));
    window.addEventListener('blur', () => teclas.clear());
    app.stage.on('pointerdown', (e) => {
      if (emAventura()) return;
      const w = world.toLocal(e.global);
      const npc = cidade?.npcEm(w.x, w.y);
      if (npc) {
        falarCom = npc;
        // Para do lado do NPC que fica virado para o jogador (sem passar por cima dele)
        const a = npc.hero.screenPos;
        const b = h.screenPos;
        const d = Math.hypot(b.x - a.x, (b.y - a.y) * 2) || 1;
        const t = toTile(a.x + ((b.x - a.x) / d) * 24, a.y + ((b.y - a.y) * 2 / d) * 12);
        irPara(t.i, t.j, false);
        return;
      }
      falarCom = null;
      // Clicou num monstro: é ele o próximo alvo
      const s = cidade ? null : monstroEm(w.x, w.y);
      if (s) {
        if (!assumir()) return;
        aMao = false;
        pausaAuto = 0;
        battle.preferido = s;
        farm.proximo = 0.05;
        fx.ring(s.screenPos.x, s.screenPos.y);
        return;
      }
      const t = toTile(w.x, w.y);
      irPara(t.i, t.j);
    });
  }
  // Cursor em cima do mapa: espada no monstro, balão no morador (chave no baú, quando houver)
  const jogoEl = document.getElementById('game')!;
  app.renderer.events.cursorStyles.default = 'inherit';
  // Nome e nível do monstro embaixo do cursor ("vamos matar o Berossauro!")
  const mobDica = document.createElement('div');
  mobDica.className = 'mob-dica hidden';
  jogoEl.appendChild(mobDica);
  app.canvas.addEventListener('pointermove', (e) => {
    const r = app.canvas.getBoundingClientRect();
    const w = world.toLocal({ x: e.clientX - r.left, y: e.clientY - r.top });
    let c: Cursor = 'normal';
    const mob = cidade ? null : monstroEm(w.x, w.y);
    if (cidade?.npcEm(w.x, w.y)) c = 'falar';
    else if (mob) c = 'atacar';
    cursorNoMapa(jogoEl, c);
    const def = mob ? MONSTROS[mob.monsterId] : null;
    if (def) {
      const tipo = def.chefe === 'boss' ? 'Boss · ' : def.chefe === 'mini' ? 'Mini Boss · ' : '';
      mobDica.innerHTML = `<b>${def.nome}</b><small>${tipo}Nv. ${def.nivel}${def.agressivo ? ' · ⚔️ ataca sozinho' : ''}</small>`;
      mobDica.className = `mob-dica${def.chefe ? ' chefe' : ''}`;
      const jr = jogoEl.getBoundingClientRect();
      mobDica.style.left = `${e.clientX - jr.left + 18}px`;
      mobDica.style.top = `${e.clientY - jr.top + 14}px`;
    } else mobDica.classList.add('hidden');
  });
  app.canvas.addEventListener('pointerleave', () => { cursorNoMapa(jogoEl, 'normal'); mobDica.classList.add('hidden'); });
  const npcPerto = (): Npc | null => {
    if (!cidade) return null;
    let melhor: Npc | null = null;
    let md = 1.6;
    for (const n of cidade.npcs) {
      const d = Math.hypot(n.hero.i - h.i, n.hero.j - h.j);
      if (d < md) {
        md = d;
        melhor = n;
      }
    }
    return melhor;
  };
  /** WASD / setas: anda na direção da tela. Devolve se alguma tecla está apertada. */
  const andarComTeclas = (): boolean => {
    if (!andaAMao) return false;
    let dx = 0;
    let dy = 0;
    if (teclas.has('w') || teclas.has('arrowup')) dy -= 1;
    if (teclas.has('s') || teclas.has('arrowdown')) dy += 1;
    if (teclas.has('a') || teclas.has('arrowleft')) dx -= 1;
    if (teclas.has('d') || teclas.has('arrowright')) dx += 1;
    if (!dx && !dy) return false;
    if (!assumir()) return true;
    const d = Math.hypot(dx, dy);
    const q = h.screenPos;
    const t = toTile(q.x + (dx / d) * 40, q.y + (dy / d) * 40);
    const alvo = cenario ? t : limitar(map, t.i, t.j, 0.6);
    h.walkTo(alvo.i, alvo.j, battle.velAndar(), true);
    return true;
  };
  /** Depois de andar: se entrou em algo, escorrega ao longo da parede (só o x ou só o y), ou para. */
  const colidir = (antes: { x: number; y: number }, comTeclas: boolean) => {
    if (!cenario || cenario.livreTile(h.i, h.j)) return;
    const agora = h.screenPos;
    const tentativas = [
      { x: agora.x, y: antes.y },
      { x: antes.x, y: agora.y },
    ];
    const ok = tentativas.find((q) => cenario!.livre(q.x, q.y)) ?? (cenario.livre(antes.x, antes.y) ? antes : null);
    const t = ok ? toTile(ok.x, ok.y) : cenario.livreMaisPerto(h.i, h.j);
    h.i = t.i;
    h.j = t.j;
    if (ok === antes && !comTeclas) h.walkTo(h.i, h.j);
  };

  onFrame = (dt: number) => {
    const gdt = dt * speed;
    if (cidade) {
      const comTeclas = andarComTeclas();
      const perto = npcPerto();
      if (falarCom && !h.moving && perto === falarCom) {
        const n = falarCom;
        falarCom = null;
        h.sprite.scale.x = (n.hero.screenPos.x > h.screenPos.x ? 1 : -1) * Math.abs(h.sprite.scale.x);
        cidade.cumprimentar(n, h.screenPos.x);
        hud.abrirNpc(n.def, n.look);
      }
      cidade.update(dt, perto, h);
      h.setEquip({ arma: p.equipado.arma?.id, secundaria: p.equipado.secundaria?.id, cabeca: p.equipado.cabeca?.id });
      const antes = h.screenPos;
      h.update(dt);
      colidir(antes, comTeclas);
      pisar(h, h.screenPos, h.moving);
      cenario?.atualizarFrentes([h.screenPos, ...cidade.npcs.map((n) => n.hero.screenPos)], dt);
      const saida = cenario?.saidaEm(h.i, h.j);
      if (saida && !saindo) {
        saindo = true;
        hud.log(`Saindo pelo portão rumo a ${mapaPorId(saida).nome}…`, 'info');
        viajarPara(saida);
      }
      fx.update(dt);
      emotes.update(dt);
      battle.mostrarBarras = p.opcoes.mostrarBarras;
      battle.update(dt, farm.hp / statusDoJogador(p).hpMax, null);
      hudT -= dt;
      if (hudT <= 0) {
        hudT = 0.1;
        hud.update();
      }
      return;
    }
    // O jogador levando o personagem: o farm automático espera ele chegar (e um pouquinho mais)
    const comTeclas = andarComTeclas();
    if (aMao && !h.moving && !comTeclas) aMao = false;
    if (aMao || comTeclas) pausaAuto = Math.max(pausaAuto, 1.5);
    if (pausaAuto > 0) {
      pausaAuto -= dt;
      if (!farm.monstro) farm.proximo = Math.max(farm.proximo, 0.2);
    }
    // Mapa grande: a luta só começa quando o personagem chega no monstro
    if (battle.chegando) farm.aproximar = Math.max(farm.aproximar, 0.15);
    for (const ev of avancarFarm(farm, p, gdt, farmRng)) {
      if (ev.tipo === 'chefeVencido') ultimoPlacar = ev.placar;
      battle.onEvent(ev);
      if (ev.tipo === 'grupoGolpe' || ev.tipo === 'chefeBate' || ev.tipo === 'aliadoCaiu' || ev.tipo === 'chefeVencido' || ev.tipo === 'chefeVenceu') bots?.onEvento(ev);
      if (ev.tipo === 'chefeVencido') {
        const nomeT = `${ev.monstro.def.chefe === 'boss' ? 'Boss' : 'Mini Boss'} ${ev.monstro.def.nome}`;
        if (ev.posicao >= 0) {
          hud.registrarXp(ev.xp);
          hud.log(`🏆 ${nomeT} derrotado! Você ficou em ${ev.posicao + 1}º no dano: +${ev.xp} XP, +${ev.zeny} zeny${ev.posicao < 3 ? ' e bônus de drop (top 3)' : ''}.`, 'tal');
        } else hud.log(`${nomeT} foi derrotado por outros aventureiros. Você não bateu nele: sem prêmio.`, 'bad');
        const { placar, posicao } = ev;
        const tipo = ev.monstro.def.chefe === 'boss' ? 'boss' : 'mini';
        setTimeout(() => hud.mostrarPlacar(ev.monstro.def.nome, tipo, placar, posicao), 1400);
      }
      if (ev.tipo === 'chefeFuria') hud.log(`😡 ${ev.monstro.def.nome} ficou FURIOSO e bate muito mais forte! Acabem logo com ele!`, 'bad');
      if (ev.tipo === 'chefeVenceu') {
        hud.log(`Todos caíram! ${ev.monstro.def.nome} venceu e foi embora. Ele volta em ${B.chefeVolta.fugiuSeg} s, em outro lugar.`, 'bad');
        hud.atualizarChefes();
      }
      if (ev.tipo === 'derrotou') hud.registrarXp(ev.xp);
      if (ev.tipo === 'derrotou') hud.log(`${ev.monstro.def.nome} derrotado: +${ev.xp} XP, +${ev.zeny} zeny`);
      if (ev.tipo === 'nivel') hud.log(`Subiu para o nível ${ev.nivel}! +${pontosDoNivel(ev.nivel)} pontos de atributo`, 'up');
      if (ev.tipo === 'nivelTalento') hud.log(`Nível de Talento ${ev.nivel}! +${B.pontosTalentoPorNivel} ponto de talento`, 'tal');
      if (ev.tipo === 'surgiu' && ev.monstro.def.chefe) {
        hud.log(map.area ? `⚔️ Indo enfrentar o ${ev.monstro.def.chefe === 'boss' ? 'Boss' : 'Mini Boss'} ${ev.monstro.def.nome} (Nv. ${ev.monstro.def.nivel})!` : `⚠️ ${ev.monstro.def.chefe === 'boss' ? 'Boss' : 'Mini Boss'} apareceu: ${ev.monstro.def.nome} (Nv. ${ev.monstro.def.nivel})!`, 'tal');
        if (ev.monstro.def.fala) hud.chat('geral', `${ev.monstro.def.nome}: ${ev.monstro.def.fala}`, 'chefe');
      }
      if (ev.tipo === 'derrotou' && ev.monstro.def.chefe) hud.log(`🏆 Você venceu o ${ev.monstro.def.chefe === 'boss' ? 'Boss' : 'Mini Boss'} ${ev.monstro.def.nome}!`, 'tal');
      if (ev.tipo === 'chefeFugiu') hud.log(`${ev.monstro.def.nome} foi embora rindo. Ele volta outra hora…`, 'bad');
      if (ev.tipo === 'caiu') hud.log('Você caiu! Revivendo em instantes…', 'bad');
      if (ev.tipo === 'drop') hud.onDrop(ev);
      if (p.opcoes.autoEquipar && ((ev.tipo === 'drop' && ev.guardado) || ev.tipo === 'nivel')) hud.autoEquiparAgora();
      if (ev.tipo === 'estoque' && ev.id === 'fragmento_mitico') hud.log('✨ Fragmento Mítico!', 'tal');
      if (ev.tipo === 'estoque' && ev.id.startsWith('runa_')) hud.onRuna(ev.id);
    }
    h.setEquip({ arma: p.equipado.arma?.id, secundaria: p.equipado.secundaria?.id, cabeca: p.equipado.cabeca?.id });
    hud.tickXp(gdt);
    const antes = h.screenPos;
    h.update(gdt);
    colidir(antes, comTeclas);
    cenario?.atualizarFrentes([h.screenPos], dt);
    slimes.forEach((s) => s.update(gdt));
    bots?.update(gdt);
    pisar(h, h.screenPos, h.moving);
    for (const b of bots?.corpos ?? []) pisar(b, b.screenPos, b.moving);
    const s = statusDoJogador(p);
    const m = farm.monstro;
    battle.mostrarBarras = p.opcoes.mostrarBarras;
    battle.update(gdt, farm.hp / s.hpMax, m ? Math.max(0, m.hp / m.status.hpMax) : null);
    fx.update(dt);
    emotes.update(dt);
    hudT -= dt;
    if (hudT <= 0) {
      hudT = 0.1;
      hud.update();
    }
  };

  // Salva a cada 10 s e ao fechar/trocar de aba
  window.setInterval(persist, 10_000);
  window.addEventListener('beforeunload', persist);
  document.addEventListener('visibilitychange', () => document.hidden && persist());

  if (import.meta.env.DEV) Object.assign(window, { __jogo: { app, hero, slimes, world, farm, p, battle, map, cidade, setSpeed: (x: number) => (speed = x) } });
}

start();
