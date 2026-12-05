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
import { Application, ColorMatrixFilter, Container } from 'pixi.js';
import { carregarPintura, loadAssets } from './render/assets';
import { buildGround, buildPaintedGround, isOnPath, type MapDef } from './render/ground';
import { toScreen } from './render/iso';
import { Slime, scatterDecor, updateSway } from './render/entities';
import { Hero } from './render/hero';
import { Atmosphere } from './render/atmosphere';
import { Effects } from './render/fx';
import { Emotes } from './render/emotes';
import { BattleView } from './render/battle';
import { Rng } from './core/rng';
import { novoPersonagem } from './core/character';
import { avancarFarm, MONSTROS, novoFarm } from './core/farm';
import { B, statusDoJogador } from './core/formulas';
import { Hud } from './ui/hud';
import { telaDeAparencia, telaDeCriacao } from './ui/creation';
import { apagar, carregar, salvar, type Save } from './game/save';
import { MAPAS, mapaPorId } from './game/maps';
import { simularOffline, tempoOffline } from './core/offline';
import { garantirCampos } from './core/items';
import { apagarChave, gravar, ler } from './game/armazem';
import { carregarIcones } from './ui/icones';
import { abrirTitulo } from './ui/titulo';
import { carregarSkin } from './ui/skin';
import { FX_LABELS } from './ui/hud';

/** Depois de "Criar personagem" com save existente, a página recarrega direto na criação. */
const IR_PARA_CRIACAO = 'idle-mmorpg:ir-para-criacao';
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

  const app = new Application();
  await app.init({
    resizeTo: window,
    background: '#2a2140',
    antialias: false,
    autoDensity: true,
    resolution: Math.min(2, window.devicePixelRatio || 1),
  });
  document.getElementById('game')!.appendChild(app.canvas);
  await loadAssets();

  // O save é lido antes de montar o mapa (o mapa salvo é o que aparece)
  let save: Save | null = carregar();
  const map: MapDef = structuredClone(mapaPorId(save?.mapa));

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
  // Nada no canvas recebe clique por enquanto (o farm é automático)
  app.stage.eventMode = 'none';

  // --- Mapa e atmosfera
  // Mapa pintado (imagem inteira) se existir; senão, a ilha desenhada por código
  let pintura = map.pintado ? await carregarPintura(map.pintado.imagem) : null;
  let recolorir = false;
  if (!pintura && map.pintado?.reserva) {
    pintura = await carregarPintura(map.pintado.reserva);
    recolorir = !!pintura;
  }
  let limites: { x: number; y: number; w: number; h: number } | null = null;
  let sway: ReturnType<typeof scatterDecor> = [];
  if (pintura) {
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
  for (let k = 0; k < map.slimes; k++) {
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
  let camX = toScreen(map.largura / 2, map.altura / 2).x;
  let camY = toScreen(map.largura / 2, map.altura / 2).y;
  const onResize = () => {
    const w = app.screen.width;
    const h = app.screen.height;
    if (limites) {
      // Mapa pintado: o personagem ocupa ~11% da altura da tela e a imagem
      // sempre cobre a tela inteira
      const cobrir = Math.max(w / limites.w, h / limites.h);
      zoom = Math.max(cobrir, (h * 0.11) / 62);
    } else zoom = Math.max(2, Math.min(5, Math.floor(Math.min(w, h * 1.3) / 300)));
    world.scale.set(zoom);
    atmo.resize(w, h);
  };
  window.addEventListener('resize', onResize);
  onResize();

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
      const t = hero.screenPos;
      const follow = 1 - Math.pow(0.02, dt);
      camX += (t.x - camX) * follow;
      camY += (t.y - 16 - camY) * follow;
    } else {
      camX += Math.sin(time * 0.2) * 0.1;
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
  S.mapa = map.id;
  Object.assign(atmo.toggles, S.opcoes.efeitos);
  atmo.applyFilters();

  // --- Personagem, motor de luta e visual da luta
  hero = new Hero(map.largura / 2, map.altura / 2, p.look, shadows, entities);
  const farm = novoFarm({ id: map.id, monstros: map.monstros, miniBoss: map.miniBoss }, p);
  const farmRng = new Rng((Date.now() & 0x7fffffff) || 1);
  const fx = new Effects(numbers, air, shadows, world);
  const emotes = new Emotes(numbers);
  const battle = new BattleView(hero, slimes, fx, emotes, map, air, numbers, world, p.nome);
  const h = hero;

  let speed = 1;
  const persist = () => salvar(S);
  const hud = new Hud({
    personagem: p,
    farm,
    atmo,
    mapaNome: map.nome,
    nivelRecomendado: map.nivelRecomendado,
    onEmote: (id) => emotes.show('jogador', id, battle.heroHead),
    onSit: () => {
      farm.sentado = !farm.sentado;
      if (farm.sentado && farm.monstro) {
        // Levanta a mão da luta: o monstro volta a passear
        if (battle.target) battle.target.frozen = false;
        battle.target = null;
        farm.monstro = null;
        farm.proximo = 1;
      }
      h.sitting = farm.sentado;
      if (farm.sentado) h.walkTo(h.i, h.j);
    },
    onSpeed: (x) => (speed = x),
    onAparencia: () => {
      void telaDeAparencia(p.look).then((novo) => {
        if (!novo) return;
        p.look = novo;
        h.setLook(novo);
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
    mapas: MAPAS,
    mapaAtual: map.id,
    onViajar: (id) => {
      S.mapa = id;
      gravar('sessao', VIAJANDO, mapaPorId(id).nome);
      persist();
      window.removeEventListener('beforeunload', persist);
      location.reload();
    },
    rng: farmRng,
  });
  hud.log(`Bem-vindo(a), ${p.nome}! O farm é automático.`, 'info');
  void carregarIcones(() => hud.redesenhar()); // ícones de item em segundo plano

  // --- Progresso offline: roda o farm pelo tempo em que o jogo ficou fechado
  if (!eraNovo) {
    const t = tempoOffline(S.ultimoAcesso, Date.now());
    if (t.simular > 0) {
      const resumo = simularOffline(p, { id: map.id, monstros: map.monstros, miniBoss: map.miniBoss }, t.simular, t.ausente, farmRng);
      farm.hp = statusDoJogador(p).hpMax;
      persist();
      hud.mostrarOffline(resumo);
    }
  }

  let hudT = 0;
  onFrame = (dt: number) => {
    const gdt = dt * speed;
    for (const ev of avancarFarm(farm, p, gdt, farmRng)) {
      battle.onEvent(ev);
      if (ev.tipo === 'derrotou') hud.registrarXp(ev.xp);
      if (ev.tipo === 'derrotou') hud.log(`${ev.monstro.def.nome} derrotado: +${ev.xp} XP, +${ev.zeny} zeny`);
      if (ev.tipo === 'nivel') hud.log(`Subiu para o nível ${ev.nivel}! +${B.pontosAtributoPorNivel} pontos de atributo`, 'up');
      if (ev.tipo === 'nivelTalento') hud.log(`Nível de Talento ${ev.nivel}! +${B.pontosTalentoPorNivel} ponto de talento`, 'tal');
      if (ev.tipo === 'surgiu' && ev.monstro.def.chefe) {
        hud.log(`⚠️ Mini Boss apareceu: ${ev.monstro.def.nome} (Nv. ${ev.monstro.def.nivel})!`, 'tal');
        if (ev.monstro.def.fala) hud.chat('geral', `${ev.monstro.def.nome}: ${ev.monstro.def.fala}`, 'chefe');
      }
      if (ev.tipo === 'derrotou' && ev.monstro.def.chefe) hud.log(`🏆 Você venceu o Mini Boss ${ev.monstro.def.nome}!`, 'tal');
      if (ev.tipo === 'chefeFugiu') hud.log(`${ev.monstro.def.nome} foi embora rindo. Ele volta outra hora…`, 'bad');
      if (ev.tipo === 'caiu') hud.log('Você caiu! Revivendo em instantes…', 'bad');
      if (ev.tipo === 'drop') hud.onDrop(ev);
      if (p.opcoes.autoEquipar && ((ev.tipo === 'drop' && ev.guardado) || ev.tipo === 'nivel')) hud.autoEquiparAgora();
      if (ev.tipo === 'estoque' && ev.id === 'fragmento_mitico') hud.log('✨ Fragmento Mítico!', 'tal');
    }
    h.setEquip({ arma: p.equipado.arma?.id, secundaria: p.equipado.secundaria?.id, cabeca: p.equipado.cabeca?.id });
    hud.tickXp(gdt);
    h.update(gdt);
    slimes.forEach((s) => s.update(gdt));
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

  if (import.meta.env.DEV) Object.assign(window, { __jogo: { app, hero, slimes, world, farm, p, setSpeed: (x: number) => (speed = x) } });
}

start();
