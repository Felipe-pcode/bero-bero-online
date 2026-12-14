/**
 * Interface em HTML por cima do jogo: ficha do personagem, alvo atual,
 * registro de acontecimentos, barra de botões e painéis (Atributos, Emotes, Opções).
 * Só lê o estado e chama funções do core; não tem regra de jogo aqui.
 */
import { ATRIBUTOS, ENCAIXES, RARIDADES, type Atributo, type Bonus, type Encaixe, type ItemInst, type LinhaPlacar, type Personagem, type Raridade } from '../core/types';
import { alocarAutomatico, colocarPonto, custoResetAtributos, pontosGastos, resetarAtributos, custoPonto } from '../core/character';
import { B, bonusDoItem, bonusEquipado, multItem, pontosDePoder, statusDoJogador, xpParaProximo, xpTalentoParaProximo } from '../core/formulas';
import {
  ID_REPARO, ID_SELO, ID_TREVO, acharItem, chanceDescer, chanceDespertar, chanceQuebra, chanceRefino, copiasDisponiveis, custoDespertar,
  custoRefino, despertar, materiaisDisponiveis, motivoNaoDesperta, motivoNaoRefina, refinar, reparar,
} from '../core/refino';
import { renderTalentos, zoomInicialDaRoda } from './talentos';
import { HABILIDADE, bonusTalentos, LINHA } from '../core/talentos';
import { SETS, FAIXAS_SET, pecasVestidas, armaDivina, DIVINO } from '../core/sets';
import { textoBonus as textoBonusTalento } from './talentos';
import { renderAventuras, type AventurasCtx } from './aventuras';
import {
  ID_FRAGMENTO,
  ID_VELA,
  ITENS,
  NOME_ENCAIXE,
  NOME_RARIDADE,
  comprar,
  desequipar,
  equipar,
  autoEquipar,
  identificar,
  identificarTodos,
  melhorSub,
  QUALIDADE_SUB,
  itensDaLoja,
  juntarFragmentos,
  motivoNaoEquipa,
  nomeItem,
  precoVenda,
  rank,
  vender,
  venderAte,
  venderEstoque,
  tirarEstoque,
} from '../core/items';
import type { EventoDrop } from '../core/loot';
import { MONSTROS } from '../core/farm';
import { custoRuna, encaixesRuna, engatarRuna, motivoNaoEngata, runasNoEstoque, tirarRuna } from '../core/runas';
import { carregarIcones, icone } from './icones';
import { quandoChegarRetrato, retratoDoMonstro } from '../render/assets';
import { retratoDoHeroi } from '../render/heroPack';
import { iconesDaBarra, imagensUi, uic } from './skin';
import { BarraAtalhos } from './atalhos';
import { Rng } from '../core/rng';
import { renderComunidade, respostaDe, type Jogador } from './comunidade';
import { gravar, ler } from '../game/armazem';
import type { ResumoOffline } from '../core/offline';
import type { MapDef, NpcDef } from '../render/ground';
import type { Look } from '../core/types';
import { MAPAS_POR_REGIAO, REGIOES, REGIOES_FUTURAS, regiaoDoMapa, type RegiaoFutura } from '../game/maps';
import type { EstadoFarm } from '../core/farm';
import type { Atmosphere, FxToggles } from '../render/atmosphere';
import { EMOTES, imagemDoEmote, type EmoteId } from '../render/emotes';

/** Emoji de reserva de cada atributo (troca por assets/ui/attr_<atributo>.png quando existir). */
const ATTR_EMOJI: Record<Atributo, string> = { FOR: '✊', VIT: '❤️', AGI: '🪶', DES: '🎯', INT: '📘', SOR: '🍀' };
const ATTR_INFO: Record<Atributo, [string, string]> = {
  FOR: ['Força', 'Ataque físico'],
  VIT: ['Vitalidade', 'Vida e defesa'],
  AGI: ['Agilidade', 'Velocidade de ataque'],
  DES: ['Destreza', 'Dano em alvo único e um pouco de velocidade de ataque'],
  INT: ['Inteligência', 'Ataque mágico'],
  SOR: ['Sorte', 'Chance e dano crítico'],
};

export const FX_LABELS: Record<keyof FxToggles, string> = {
  raios: 'Raios de luz',
  bloom: 'Brilho',
  desfoque: 'Desfoque nas bordas',
  particulas: 'Partículas',
};

export interface HudCtx {
  personagem: Personagem;
  farm: EstadoFarm;
  atmo: Atmosphere;
  mapaNome: string;
  nivelRecomendado: string;
  onEmote: (id: EmoteId) => void;
  onSit: () => void;
  onSpeed: (x: number) => void;
  onReset: () => void;
  /** Abre a tela de aparência (sexo, penteado, cor do cabelo). */
  onAparencia: () => void;
  onChange: () => void; // algo mudou no personagem (para salvar)
  mapas: MapDef[];
  mapaAtual: string;
  onViajar: (id: string) => void;
  rng: Rng;
  /** Pontos do minimapa (frações 0..1 do mapa inteiro). */
  minimapa?: () => DadosMinimapa;
  /** Retrato pequeno do chão do mapa (fundo do minimapa). */
  fundoMinimapa?: () => HTMLCanvasElement | null;
  /** Largura / altura do mapa (para o minimapa ter a forma certa). */
  proporcaoMinimapa?: number;
  /** Pousada: recupera a vida. */
  onDescansar?: () => void;
  /** Poção usada pela barra de atalhos (para o efeito na tela). */
  onPocao?: (id: string, cura: number) => void;
  /** Clique no minimapa (frações 0..1 do mapa): o personagem vai até lá. */
  onMinimapa?: (fx: number, fy: number) => void;
  /** Masmorra, Torre sem Fim e Mítica+ (a tela de luta em grupo). */
  aventuras?: AventurasCtx;
}

type Ponto = { x: number; y: number };
export interface DadosMinimapa {
  jogador: Ponto;
  monstros: Ponto[];
  chefe: Ponto | null;
  /** Segundos até o chefe nascer (null: o mapa não tem, ou ele está vivo). */
  chefeEm: number | null;
  /** Boss ou Mini Boss (null: o mapa não tem chefe). */
  chefeTipo: 'mini' | 'boss' | null;
  /** Hora (ms) em que o chefe morreu, se está morto e houve registro. */
  chefeMorto: number | null;
  bots: Ponto[];
  npcs: Ponto[];
}

type Panel = 'atributos' | 'mochila' | 'loja' | 'mapa' | 'emotes' | 'comunidade' | 'opcoes' | 'forja' | 'talentos' | 'aventuras' | 'chefes' | null;

/** Botões da barra de baixo: painel, ícone provisório (emoji) e dica. */
const DOCK: [Exclude<Panel, null> | 'sentar', string, string][] = [
  ['atributos', '💪', 'Atributos'],
  ['mochila', '🎒', 'Mochila'],
  ['talentos', '🌀', 'Talentos e classe'],
  ['aventuras', '🏰', 'Masmorra, Torre e Mítica+'],
  ['mapa', '🗺️', 'Mapa'],
  ['chefes', '👑', 'Chefes: Mini Boss e Boss'],
  ['comunidade', '👥', 'Comunidade: amigos e conversa privada'],
  ['opcoes', '⚙️', 'Opções'],
];

type FiltroMochila = 'todos' | 'armas' | 'armaduras' | 'acessorios' | 'consumiveis' | 'materiais' | 'runas';
const FILTROS_MOCHILA: [FiltroMochila, string][] = [
  ['todos', 'Tudo'],
  ['armas', 'Armas'],
  ['armaduras', 'Armaduras'],
  ['acessorios', 'Acessórios'],
  ['consumiveis', 'Consumíveis'],
  ['materiais', 'Materiais'],
  ['runas', 'Runas'],
];

export type Canal = 'geral' | 'exp' | 'grupo' | 'guild' | 'mercado' | 'privado';
const CANAIS: Canal[] = ['geral', 'exp', 'grupo', 'guild', 'mercado', 'privado'];
const NOME_CANAL: Record<Canal, string> = { geral: 'Geral', exp: 'Exp', grupo: 'Grupo', guild: 'Guild', mercado: 'Mercado', privado: 'Privado' };
const AVISO_CANAL: Record<Canal, string> = {
  geral: '',
  exp: '',
  grupo: 'Você ainda não está em um grupo. Os grupos chegam com as dungeons (Etapa 6).',
  guild: 'Você ainda não está em uma guild. As guilds chegam quando o jogo tiver servidor.',
  mercado: 'O mercado entre jogadores chega quando o jogo tiver servidor.',
  privado: 'Abra a Comunidade (botão 👥, ao lado do chat) e toque em "Conversar" para falar com alguém.',
};

/** Nome e formato de cada bônus de item, na ordem em que aparecem. */
const BONUS_INFO: [keyof Bonus, string, (v: number) => string][] = [
  ['ataque', 'Ataque', (v) => `+${v}`],
  ['ataqueMagico', 'Ataque mágico', (v) => `+${v}`],
  ['defesa', 'Defesa', (v) => `+${v}`],
  ['defesaMagica', 'Defesa mágica', (v) => `+${v}`],
  ['hp', 'Vida', (v) => `+${v}`],
  ['chanceCritico', 'Chance de crítico', (v) => `+${(v * 100).toFixed(1).replace('.0', '')}%`],
  ['danoCritico', 'Dano crítico', (v) => `+${Math.round(v * 100)}%`],
  ['velMov', 'Velocidade de movimento', (v) => `+${(v * 100).toFixed(1).replace('.0', '')}%`],
  ['penetracao', 'Penetração de defesa', (v) => `${(v * 100).toFixed(1).replace('.0', '')}%`],
  ['danoArea', 'Dano em área', (v) => `+${(v * 100).toFixed(1).replace('.0', '')}%`],
  ['reducaoRecarga', 'Recarga das habilidades', (v) => `−${(v * 100).toFixed(1).replace('.0', '')}%`],
  ['respingo', 'Ataque normal em área', (v) => `${(v * 100).toFixed(1).replace('.0', '')}% no bando`],
  ['tamanhoArea', 'Tamanho da área', (v) => `+${(v * 100).toFixed(1).replace('.0', '')}%`],
  ['velAtaque', 'Velocidade de ataque', (v) => `+${(v * 100).toFixed(1).replace('.0', '')}%`],
  ['danoUnico', 'Dano em alvo único', (v) => `+${(v * 100).toFixed(1).replace('.0', '')}%`],
  ['FOR', 'FOR', (v) => `+${v}`],
  ['VIT', 'VIT', (v) => `+${v}`],
  ['AGI', 'AGI', (v) => `+${v}`],
  ['DES', 'DES', (v) => `+${v}`],
  ['INT', 'INT', (v) => `+${v}`],
  ['SOR', 'SOR', (v) => `+${v}`],
];

const ARMA_NOME: Record<string, string> = {
  espada2m: 'Espada de duas mãos',
  machado: 'Machado (duas mãos)',
  cajado: 'Cajado (duas mãos)',
  maca: 'Maça',
  espada1m: 'Espada de uma mão',
  arco: 'Arco (duas mãos)',
  adaga: 'Adaga',
};

const duracao = (seg: number) => {
  const h = Math.floor(seg / 3600);
  const m = Math.floor((seg % 3600) / 60);
  return h > 0 ? `${h} h ${m} min` : `${m} min`;
};

const fmt = (n: number) => Math.floor(n).toLocaleString('pt-BR');
const pct = (n: number) => `${(n * 100).toFixed(n < 0.1 ? 1 : 0)}%`;

/** Coroa: PRATA = Mini Boss, OURO = Boss (no futuro). */
export function coroa(tipo: 'prata' | 'ouro', titulo = tipo === 'prata' ? 'Mini Boss' : 'Boss'): string {
  return uic(`coroa_${tipo}`, coroaSvg(tipo, titulo), titulo);
}
function coroaSvg(tipo: 'prata' | 'ouro', titulo: string): string {
  const [a, b, c] = tipo === 'prata' ? ['#ffffff', '#c9d2e0', '#7d879a'] : ['#fff6b0', '#ffd84a', '#b07a12'];
  const g = `cg-${tipo}`;
  return `<svg class="coroa-svg ${tipo}" viewBox="0 0 24 18" role="img" aria-label="${titulo}"><title>${titulo}</title><defs><linearGradient id="${g}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset=".55" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient></defs><path d="M2 6 L7 10 L12 2 L17 10 L22 6 L20 15 H4 Z" fill="url(#${g})" stroke="#3b2f5c" stroke-width="1.3" stroke-linejoin="round"/><rect x="4" y="14" width="16" height="3" rx="1" fill="url(#${g})" stroke="#3b2f5c" stroke-width="1.2"/><circle cx="12" cy="10" r="1.6" fill="${tipo === 'prata' ? '#8fd0ff' : '#ff6f8f'}"/></svg>`;
}

/** "15 a 25" → [15, 25] */
function faixaNivel(txt: string): [number, number] {
  const n = txt.match(/\d+/g)?.map(Number) ?? [1, 1];
  return [n[0], n[1] ?? n[0]];
}

/** Fácil / Recomendado / Difícil para o nível do jogador. */
export function dificuldade(nivel: number, txt: string): { cls: string; nome: string } {
  const [min, max] = faixaNivel(txt);
  if (nivel < min - 1) return { cls: 'dificil', nome: 'Difícil' };
  if (nivel > max + 2) return { cls: 'facil', nome: 'Fácil' };
  return { cls: 'ok', nome: 'Recomendado' };
}

const HORA_SERVIDOR = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit', second: '2-digit' });
/** Hora e minuto no horário do servidor (Brasília), como o relógio do jogo. */
const HORA_MIN = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' });
const horaServidor = (ms: number) => HORA_MIN.format(new Date(ms));

/** Chavezinha liga/desliga (clicar muda). */
function chave(on: boolean, cls = ''): string {
  return `<button class="chave ${cls}${on ? ' on' : ''}" role="switch" aria-checked="${on}"><i></i><b>${on ? 'ON' : 'OFF'}</b></button>`;
}
function ligarChave(b: HTMLButtonElement, cb: (on: boolean) => void): void {
  b.addEventListener('click', () => {
    const on = !b.classList.contains('on');
    b.classList.toggle('on', on);
    b.setAttribute('aria-checked', String(on));
    b.querySelector('b')!.textContent = on ? 'ON' : 'OFF';
    cb(on);
  });
}

export class Hud {
  private root: HTMLElement;
  private open: Panel = null;
  private speed = 1;
  private el: Record<string, HTMLElement> = {};

  constructor(private ctx: HudCtx) {
    // Retrato de monstro que chegou depois (a arte é carregada só quando precisa): redesenha o painel aberto
    let espera = 0;
    quandoChegarRetrato(() => {
      clearTimeout(espera);
      espera = window.setTimeout(() => this.redesenhar(), 150);
    });
    if (ctx.aventuras)
      ctx.aventuras.barra = (usar, rec) => {
        this.habilidadeNaAventura = usar;
        this.recargasNaAventura = rec;
      };
    this.root = document.getElementById('hud')!;
    this.root.innerHTML = `
      <div class="panel status">
        <div class="perfil">
          <div class="retrato"><img alt="" src="${retratoDoHeroi(ctx.personagem.look)}"><i class="moldura"></i></div>
          <div class="perfil-dados">
            <div class="row1"><span class="nome"></span><span class="nv"></span></div>
            <div class="bar hp"><i></i><span></span></div>
          </div>
        </div>
        <div class="bar xp"><i></i><span></span></div>
        <div class="bar tal"><i></i><span></span></div>
        <div class="row2"><span class="zeny"></span><span class="poder"></span></div>
        <div class="row2"><span class="mapa"></span></div>
      </div>
      <div class="panel minimapa"></div>
      <div class="panel alvo hidden">
        <div class="alvo-nome"></div>
        <div class="bar mhp"><i></i></div>
      </div>
      <div class="banner hidden"></div>
      <div class="panel chat">
        <div class="abas">
          ${CANAIS.map((c) => `<button data-canal="${c}">${NOME_CANAL[c]}<i class="novo hidden"></i></button>`).join('')}
          <button class="min" aria-label="Minimizar o chat" data-dica="Minimizar">–</button>
        </div>
        <i class="chat-puxar" aria-label="Arraste para mudar o tamanho do chat" data-dica="Arraste para mudar o tamanho (dois cliques: volta ao normal)"></i>
        <div class="msgs"></div>
        <form class="enviar"><input maxlength="80" placeholder="Escreva no chat…" aria-label="Mensagem"><button>Enviar</button>
          <div class="dock chat-ic">
            <button type="button" data-p="emotes" data-dica="Emotes" aria-label="Emotes"><span class="dk-ic" data-ui="btn_emotes">😊</span></button>
          </div>
        </form>
      </div>
      <div class="panel barra barra-atalhos">
      <button class="sit at-sit" data-dica="Sentar" aria-label="Sentar"><span class="dk-ic" data-ui="btn_sentar">💤</span></button>
      <div class="auto-grupo${ctx.mapas.find((m) => m.id === ctx.mapaAtual)?.cidade ? ' hidden' : ''}">
        <button class="auto-at" data-dica="Auto-ataque (liga/desliga)" aria-label="Ligar ou desligar o auto-ataque"><span>${uic('ic_auto', '⚔️')}</span><b>AUTO</b></button>
        <button class="auto-cfg" data-dica="Quais monstros atacar neste mapa" aria-label="Escolher quais monstros atacar">▾</button>
      </div>
      <div class="atalhos-lugar"></div>
      </div>
      <div class="panel barra barra-menu">
      <div class="dock">
        ${DOCK.map(
          ([p, ic, dica]) =>
            `<button ${p === 'sentar' ? 'class="sit"' : `data-p="${p}"`} data-dica="${dica}" aria-label="${dica}"><span class="dk-ic" data-ui="btn_${p}">${ic}</span>${
              p === 'atributos' ? '<b class="badge hidden"></b>' : p === 'mochila' ? '<b class="badge bag hidden"></b>' : ''
            }</button>`,
        ).join('')}
      </div>
      </div>
      <div class="sheet hidden"></div>
      <div class="mundo hidden"></div>
      <div class="modal hidden"></div>
    `;
    const q = (s: string) => this.root.querySelector<HTMLElement>(s)!;
    this.el = {
      nome: q('.status .nome'),
      nv: q('.status .nv'),
      hp: q('.bar.hp'),
      xp: q('.bar.xp'),
      tal: q('.bar.tal'),
      zeny: q('.status .zeny'),
      poder: q('.status .poder'),
      mapa: q('.status .mapa'),
      alvo: q('.alvo'),
      alvoNome: q('.alvo-nome'),
      mhp: q('.bar.mhp'),
      banner: q('.banner'),
      chat: q('.chat'),
      msgs: q('.chat .msgs'),
      badge: q('.badge'),
      bag: q('.badge.bag'),
      modal: q('.modal'),
      sit: q('.sit'),
      sheet: q('.sheet'),
      mundo: q('.mundo'),
      mini: q('.minimapa'),
    };
    this.montarMiniMapa();
    this.el.mapa.textContent = `${ctx.mapaNome} · Nv. ${ctx.nivelRecomendado}`;

    this.root.querySelectorAll<HTMLButtonElement>('.dock button[data-p]').forEach((b) =>
      b.addEventListener('click', () => this.toggle(b.dataset.p as Panel)),
    );
    this.el.sit.addEventListener('click', () => ctx.onSit());
    this.ligarChat();
    this.barra = new BarraAtalhos({
      p: ctx.personagem,
      modal: this.el.modal,
      usarItem: (id) => this.usarPocao(id),
      equipar: (uid) => this.equiparRapido(uid),
      acao: (id) => {
        if (id === 'sentar') ctx.onSit();
        else if (id === 'auto') this.alternarAuto();
        else if (id.startsWith('painel:')) this.toggle(id.slice(7) as Panel);
        else if (id.startsWith('emote:')) ctx.onEmote(id.slice(6) as EmoteId);
      },
      mudou: () => ctx.onChange(),
      usarHabilidade: (id) => {
        if (this.habilidadeNaAventura?.(id)) return;
        this.ctx.farm.fila = id;
      },
      imagemUi: (n) => imagensUi.get(n),
    });
    this.root.querySelector('.atalhos-lugar')!.replaceWith(this.barra.el);
    // Barra de atalhos: no meio, embaixo da tela. Se o chat ou o menu estiverem
    // no caminho, chega para o lado; se não couber entre os dois, sobe e fica em cima do menu.
    const menu = this.root.querySelector<HTMLElement>('.barra-menu')!;
    const atalhos = this.root.querySelector<HTMLElement>('.barra-atalhos')!;
    const posicionar = () => {
      const W = window.innerWidth;
      const H = window.innerHeight;
      const rm = menu.getBoundingClientRect();
      this.root.style.setProperty('--menu-h', Math.round(H - rm.top + 4) + 'px');
      if (W <= 640) {
        this.el.chat.style.maxWidth = '';
        // Celular: as barras ocupam a largura toda (CSS); o chat fica em cima delas
        atalhos.style.left = '';
        atalhos.style.bottom = '';
      } else {
        const bw = atalhos.offsetWidth;
        const menuEsq = rm.left - 10;
        // Tela média: o chat fica um pouco mais estreito para a barra caber embaixo
        this.el.chat.style.maxWidth = Math.max(240, Math.round(menuEsq - bw - 80)) + 'px';
        const rc = this.el.chat.getBoundingClientRect();
        const chatDir = rc.right + 10;
        const x = Math.min(Math.max(W / 2 - bw / 2, chatDir), menuEsq - bw);
        if (x >= chatDir) {
          atalhos.style.left = `${Math.round(x)}px`;
          atalhos.style.bottom = '10px';
        } else {
          atalhos.style.left = `${Math.round(W - 10 - bw)}px`;
          atalhos.style.bottom = `${Math.round(H - rm.top + 6)}px`;
        }
      }
      const topo = Math.min(rm.top, atalhos.getBoundingClientRect().top);
      this.root.style.setProperty('--barras-h', Math.round(H - topo + 6) + 'px');
    };
    const obs = new ResizeObserver(posicionar);
    obs.observe(menu);
    obs.observe(atalhos);
    obs.observe(this.el.chat);
    window.addEventListener('resize', posicionar);
    posicionar();
    this.root.querySelector('.auto-at')!.addEventListener('click', () => this.alternarAuto());
    this.root.querySelector('.auto-cfg')!.addEventListener('click', () => this.configurarAuto());
    this.desenharAuto();
    void iconesDaBarra(this.root).then(() => this.barra.atualizar());
    // Clicar fora do cartão do mapa do mundo fecha
    this.el.mundo.addEventListener('click', (e) => e.target === this.el.mundo && this.toggle('mapa'));
    // ESC fecha a janela que estiver aberta: primeiro a janelinha (modal), depois o painel
    window.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      const foco = document.activeElement;
      if (foco instanceof HTMLInputElement || foco instanceof HTMLTextAreaElement) {
        foco.blur();
        return;
      }
      if (!this.el.modal.classList.contains('hidden')) {
        this.el.modal.classList.add('hidden');
        e.preventDefault();
        return;
      }
      if (this.open) {
        this.toggle(this.open);
        e.preventDefault();
      }
    });
    this.update();
  }

  // ------------------------------------------------------------ Mini mapa (canto de cima, à direita)

  private xpAnalise = { xp: 0, tempo: 0, abertos: false };
  private ping: number | null = null;

  /** XP ganho no mapa atual (para o analisador). */
  registrarXp(xp: number): void {
    this.xpAnalise.xp += xp;
  }

  /** Tempo de jogo passando (para o XP por hora). */
  tickXp(dt: number): void {
    this.xpAnalise.tempo += dt;
  }

  private montarMiniMapa(): void {
    const ctx = this.ctx;
    const lista = ctx.mapas;
    const k = Math.max(0, lista.findIndex((m) => m.id === ctx.mapaAtual));
    const m = lista[k];
    const reg = regiaoDoMapa(m.id);
    const nReg = reg.mapas.findIndex((x) => x.id === m.id) + 1;
    const ant = lista[k - 1];
    const prox = lista[k + 1];
    const cidade = !!m.cidade;
    const prop = Math.min(3, Math.max(1.5, ctx.proporcaoMinimapa ?? 2));
    this.el.mini.innerHTML = `
      <div class="mm-mapa" style="aspect-ratio:${prop}">
        <canvas class="mm-canvas"></canvas>
        <button class="mm-abrir" data-dica="Mapa do mundo" aria-label="Abrir o mapa do mundo">${uic('ic_mundo', '🗺️')}</button>
        <span class="mm-aviso hidden"></span>
      </div>
      <div class="mm-topo">
        <button class="mm-seta" data-ir="${ant?.id ?? ''}" ${ant ? '' : 'disabled'} data-dica="${ant ? `Voltar: ${ant.nome}` : 'Primeiro mapa'}" aria-label="Mapa anterior">◀</button>
        <button class="mm-centro" data-dica="Abrir o mapa do mundo" aria-label="Abrir o mapa do mundo">
          <span class="mm-txt"><b>${m.miniBoss ? `${coroa(MONSTROS[m.miniBoss.id]?.chefe === 'boss' ? 'ouro' : 'prata')} ` : ''}${m.nome}</b><small>${cidade ? 'Cidade · sem monstros' : `Região ${reg.numero} · Mapa ${nReg}/${MAPAS_POR_REGIAO} · Nv. ${m.nivelRecomendado}`}</small><em class="dif ${cidade ? 'hidden' : ''}"></em></span>
        </button>
        <button class="mm-seta" data-ir="${prox?.id ?? ''}" ${prox ? '' : 'disabled'} data-dica="${prox ? `Ir para: ${prox.nome}` : 'Em breve'}" aria-label="Próximo mapa">▶</button>
      </div>
      <div class="mm-icones">
        <button class="mm-ic mm-xp" data-dica="Analisador de XP (toque para ver)" aria-label="Analisador de XP"><span>${uic('ic_xp', '📈')}</span><b class="xph">0/h</b></button>
        <span class="mm-ic" data-dica="Ping (tempo de resposta do servidor)"><span>${uic('ic_ping', '📶')}</span><b class="ping">… ms</b></span>
        <span class="mm-ic" data-dica="Hora do servidor (Brasília): os eventos seguem este relógio"><span>${uic('ic_relogio', '🕒')}</span><b class="hora"></b></span>
      </div>
      <div class="mm-xp-card hidden">
        <div><span>XP neste mapa</span><b class="xp-total">0</b></div>
        <div><span>Tempo</span><b class="xp-tempo">0:00</b></div>
        <div><span>XP por hora</span><b class="xp-hora">—</b></div>
        <div><span>Próximo nível em</span><b class="xp-up">—</b></div>
        <button class="wide xp-reset">↺ Resetar</button>
        <p class="help">Zera sozinho quando você troca de mapa.</p>
      </div>`;
    const mini = this.el.mini;
    mini.querySelectorAll<HTMLButtonElement>('.mm-seta').forEach((b) =>
      b.addEventListener('click', () => {
        if (b.dataset.ir) ctx.onViajar(b.dataset.ir);
      }),
    );
    mini.querySelector('.mm-centro')!.addEventListener('click', () => this.toggle('mapa'));
    mini.querySelector('.mm-abrir')!.addEventListener('click', () => this.toggle('mapa'));
    // Clique no minimapa: o personagem anda até o lugar clicado
    const cv = mini.querySelector<HTMLCanvasElement>('.mm-canvas')!;
    cv.addEventListener('click', (e) => {
      const r = cv.getBoundingClientRect();
      if (!r.width || !r.height) return;
      ctx.onMinimapa?.((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
    });
    mini.querySelector('.mm-xp')!.addEventListener('click', () => {
      this.xpAnalise.abertos = !this.xpAnalise.abertos;
      mini.querySelector('.mm-xp-card')!.classList.toggle('hidden', !this.xpAnalise.abertos);
      mini.querySelector('.mm-xp')!.classList.toggle('on', this.xpAnalise.abertos);
    });
    mini.querySelector('.xp-reset')!.addEventListener('click', () => {
      this.xpAnalise.xp = 0;
      this.xpAnalise.tempo = 0;
      this.atualizarMiniMapa();
    });
    // Ping: mede quanto o servidor do jogo demora para responder
    const medir = async () => {
      const t0 = performance.now();
      try {
        await fetch(`${location.pathname}?ping=${Date.now()}`, { method: 'HEAD', cache: 'no-store' });
        this.ping = Math.round(performance.now() - t0);
      } catch {
        this.ping = null;
      }
    };
    void medir();
    setInterval(() => void medir(), 10000);
  }

  /** Minimapa: o chão em miniatura e os pontos (você, monstros, Mini Boss, aventureiros, moradores). */
  private desenharMinimapa(): void {
    const cv = this.el.mini.querySelector<HTMLCanvasElement>('.mm-canvas');
    const dados = this.ctx.minimapa?.();
    if (!cv || !dados) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = Math.round(cv.clientWidth * dpr);
    const H = Math.round(cv.clientHeight * dpr);
    if (!W || !H) return;
    if (cv.width !== W || cv.height !== H) {
      cv.width = W;
      cv.height = H;
    }
    const g = cv.getContext('2d')!;
    const fundo = this.ctx.fundoMinimapa?.();
    if (fundo) g.drawImage(fundo, 0, 0, W, H);
    else {
      g.fillStyle = '#a8d08a';
      g.fillRect(0, 0, W, H);
    }
    g.fillStyle = 'rgba(40, 30, 60, 0.12)';
    g.fillRect(0, 0, W, H);
    const ponto = (q: Ponto, r: number, cor: string, borda = '#3b2f5c') => {
      g.beginPath();
      g.arc(q.x * W, q.y * H, r * dpr, 0, Math.PI * 2);
      g.fillStyle = cor;
      g.fill();
      g.lineWidth = dpr;
      g.strokeStyle = borda;
      g.stroke();
    };
    dados.monstros.forEach((q) => ponto(q, 1.8, '#ff7a7a', 'rgba(90,30,40,.8)'));
    dados.npcs.forEach((q) => ponto(q, 3, '#ffd84a'));
    dados.bots.forEach((q) => ponto(q, 2.6, '#7cc4ff'));
    if (dados.chefe) {
      // Coroa piscando onde o chefe está: dourada (Boss) ou prateada (Mini Boss)
      const x = dados.chefe.x * W;
      const y = dados.chefe.y * H;
      const k = 1 + Math.abs(Math.sin(performance.now() / 300)) * 0.25;
      const u = 4.5 * dpr * k;
      g.beginPath();
      g.moveTo(x - u * 1.2, y + u * 0.6);
      g.lineTo(x - u * 1.2, y - u * 0.5);
      g.lineTo(x - u * 0.5, y);
      g.lineTo(x, y - u * 0.9);
      g.lineTo(x + u * 0.5, y);
      g.lineTo(x + u * 1.2, y - u * 0.5);
      g.lineTo(x + u * 1.2, y + u * 0.6);
      g.closePath();
      g.fillStyle = dados.chefeTipo === 'boss' ? '#ffc93a' : '#e6ebf3';
      g.fill();
      g.lineWidth = 1.4 * dpr;
      g.strokeStyle = '#3b2f5c';
      g.stroke();
    }
    ponto(dados.jogador, 3.6, '#ffffff', '#ff6fa8');
    const aviso = this.el.mini.querySelector<HTMLElement>('.mm-aviso')!;
    const nomeChefe = dados.chefeTipo === 'boss' ? 'Boss' : 'Mini Boss';
    const hora = horaServidor;
    let txt = '';
    if (dados.chefe) txt = `${nomeChefe} no mapa!`;
    else if (dados.chefeEm !== null && dados.chefeMorto !== null && dados.chefeTipo) {
      // Morto: a que horas e a janela em que volta (a hora exata é surpresa)
      const j = B.chefeVolta[dados.chefeTipo];
      txt = `${nomeChefe} morto às ${hora(dados.chefeMorto)} · volta entre ${hora(dados.chefeMorto + j.min * 60_000)} e ${hora(dados.chefeMorto + j.max * 60_000)}`;
    } else if (dados.chefeEm !== null && dados.chefeEm > 0) txt = `${nomeChefe} volta em ${Math.ceil(dados.chefeEm)} s`;
    aviso.textContent = txt;
    aviso.classList.toggle('hidden', !txt);
    aviso.classList.toggle('vivo', !!dados.chefe);
  }

  // ------------------------------------------------------------ Moradores (NPCs)

  /** Conversa com um morador da cidade. */
  abrirNpc(def: NpcDef, look: Look): void {
    const ctx = this.ctx;
    const acoes: [string, () => void][] = [];
    const fechar = () => this.el.modal.classList.add('hidden');
    if (def.papel === 'loja' || def.papel === 'armas') acoes.push([def.papel === 'loja' ? `${uic('ic_loja', '🧪')} Ver a loja` : `${uic('ic_armas', '⚔️')} Ver armas e escudos`, () => { fechar(); if (this.open !== 'loja') this.toggle('loja'); }]);
    if (def.papel === 'armas') acoes.push([`${uic('ic_forja', '🔨')} Refinar, despertar e consertar`, () => { fechar(); this.abrirForja(); }]);
    if (def.papel === 'mestre') {
      acoes.push([`🌀 Ver a roda de talentos`, () => { fechar(); this.abrir('talentos'); }]);
      acoes.push([`💪 Devolver os pontos de atributo (${fmt(custoResetAtributos(ctx.personagem))} z)`, () => { fechar(); this.abrir('atributos'); }]);
    }
    if (def.papel === 'runas') acoes.push([`🔮 Engatar runas nos equipamentos`, () => { fechar(); this.abrirRunas(); }]);
    if (def.papel === 'caca' || def.papel === 'arena') acoes.push([`🏰 Masmorra, Torre sem Fim e Mítica+`, () => { fechar(); this.abrir('aventuras'); }]);
    if (def.papel === 'inn')
      acoes.push([`${uic('ic_descansar', '🛏️')} Descansar (grátis)`, () => { ctx.onDescansar?.(); this.log(`Você descansou com ${def.nome}: vida cheia!`, 'info'); fechar(); }]);
    if (def.papel === 'viagem')
      ctx.mapas.filter((m) => m.id !== ctx.mapaAtual).forEach((m) => acoes.push([m.cidade ? `${uic('ic_cidade', '🏘️')} ${m.nome} (vila)` : `${uic('ic_viajar', '🐴')} ${m.nome} (Nv. ${m.nivelRecomendado})`, () => ctx.onViajar(m.id)]));
    if (def.papel === 'caca') acoes.push([`${uic('ic_quadro', '📜')} Ver o quadro de caça`, () => { this.log('Quadro de caça: os primeiros pedidos chegam em breve!', 'info'); fechar(); }]);
    acoes.push(['Tchau!', fechar]);
    this.el.modal.innerHTML = `
      <div class="modal-card npc-dialogo">
        <div class="npc-topo"><img alt="" class="${def.retrato || def.imagem ? 'arte' : ''}" src="${def.retrato ?? def.imagem ?? retratoDoHeroi(look)}"><div><h2>${def.nome}</h2><p>${def.fala}</p></div></div>
        <div class="npc-acoes">${acoes.map(([t], k) => `<button class="wide" data-k="${k}">${t}</button>`).join('')}</div>
      </div>`;
    this.el.modal.classList.remove('hidden');
    this.el.modal.querySelectorAll<HTMLButtonElement>('.npc-acoes button').forEach((b) => b.addEventListener('click', () => acoes[Number(b.dataset.k)][1]()));
  }

  private atualizarMiniMapa(): void {
    const mini = this.el.mini;
    const p = this.ctx.personagem;
    const m = this.ctx.mapas.find((x) => x.id === this.ctx.mapaAtual) ?? this.ctx.mapas[0];
    const d = dificuldade(p.nivel, m.nivelRecomendado);
    const dif = mini.querySelector<HTMLElement>('.dif')!;
    if (!m.cidade && dif.textContent !== d.nome) {
      dif.textContent = d.nome;
      dif.className = `dif ${d.cls}`;
    }
    this.desenharMinimapa();
    const { xp, tempo } = this.xpAnalise;
    const porHora = tempo > 5 ? (xp / tempo) * 3600 : 0;
    const curto = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(1).replace('.', ',')}M` : n >= 1e3 ? `${(n / 1e3).toFixed(1).replace('.', ',')}k` : String(Math.round(n)));
    const relogio = (s: number) => {
      const h = Math.floor(s / 3600);
      const mm = Math.floor((s % 3600) / 60);
      const ss = Math.floor(s % 60);
      return h ? `${h}h${String(mm).padStart(2, '0')}` : `${mm}:${String(ss).padStart(2, '0')}`;
    };
    mini.querySelector('.xph')!.textContent = porHora ? `${curto(porHora)}/h` : '—/h';
    mini.querySelector('.ping')!.textContent = this.ping === null ? '— ms' : `${this.ping} ms`;
    mini.querySelector('.ping')!.className = `ping ${this.ping === null ? '' : this.ping < 120 ? 'bom' : this.ping < 300 ? 'medio' : 'ruim'}`;
    mini.querySelector('.hora')!.textContent = HORA_SERVIDOR.format(new Date());
    if (this.xpAnalise.abertos) {
      mini.querySelector('.xp-total')!.textContent = fmt(xp);
      mini.querySelector('.xp-tempo')!.textContent = relogio(tempo);
      mini.querySelector('.xp-hora')!.textContent = porHora ? fmt(Math.round(porHora)) : '—';
      const falta = p.nivel >= B.nivelMaximo ? 0 : xpParaProximo(p.nivel) - p.xp;
      mini.querySelector('.xp-up')!.textContent = porHora && falta > 0 ? relogio((falta / porHora) * 3600) : '—';
    }
  }

  // ------------------------------------------------------------ Chat

  private canal: Canal = 'exp';
  private mensagens: Record<Canal, { msg: string; cls: string }[]> = { geral: [], exp: [], grupo: [], guild: [], mercado: [], privado: [] };
  /** Com quem é a conversa da aba Privado. */
  private conversaCom: Jogador | null = null;
  private rngChat = new Rng(Date.now() & 0xffff);

  private ligarChat(): void {
    const chat = this.el.chat;
    chat.querySelectorAll<HTMLButtonElement>('.abas button[data-canal]').forEach((b) =>
      b.addEventListener('click', () => {
        this.canal = b.dataset.canal as Canal;
        chat.classList.remove('mini');
        this.desenharChat();
      }),
    );
    chat.querySelector('.min')!.addEventListener('click', () => chat.classList.toggle('mini'));
    this.ligarTamanhoDoChat();
    const form = chat.querySelector('form')!;
    const input = form.querySelector('input')!;
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const t = input.value.trim();
      input.value = '';
      if (!t) return;
      // Na aba Exp não se conversa: a mensagem vai para a Geral
      const c: Canal = this.canal === 'exp' ? 'geral' : this.canal;
      if (c === 'geral') this.chat('geral', `${this.ctx.personagem.nome}: ${t}`, 'eu');
      else if (c === 'privado' && this.conversaCom) {
        const j = this.conversaCom;
        this.chat('privado', `[Para ${j.nome}] ${t}`, 'eu');
        window.setTimeout(() => this.chat('privado', `[${j.nome}] ${respostaDe(j, this.rngChat)}`, 'privado'), 1200 + Math.random() * 2500);
      } else this.chat(c, AVISO_CANAL[c], 'info');
      if (this.canal !== c) {
        this.canal = c;
        this.desenharChat();
      }
    });
    for (const c of ['grupo', 'guild', 'mercado', 'privado'] as Canal[]) this.mensagens[c].push({ msg: AVISO_CANAL[c], cls: 'info' });
    this.desenharChat();
  }

  /**
   * Tamanho do chat: arrasta o cantinho de cima à direita (para cima = mais
   * alto, para o lado = mais largo). Dois cliques voltam ao normal. Fica guardado.
   */
  private ligarTamanhoDoChat(): void {
    const chat = this.el.chat;
    const puxar = chat.querySelector<HTMLElement>('.chat-puxar')!;
    const CHAVE = 'bero:tamanho-chat';
    const aplicar = (w: number | null, h: number | null) => {
      if (w === null || h === null) {
        this.root.style.removeProperty('--chat-w');
        this.root.style.removeProperty('--chat-h');
        return;
      }
      // Não passa por baixo da barra de atalhos (no celular, a barra fica embaixo do chat)
      // Deixa lugar para a barra de atalhos entre o chat e o menu
      const menuR = this.root.querySelector<HTMLElement>('.barra-menu')?.getBoundingClientRect();
      const atW = this.root.querySelector<HTMLElement>('.barra-atalhos')?.offsetWidth ?? 0;
      const livre = window.innerWidth > 640 && menuR ? menuR.left - atW - 40 : window.innerWidth - 16;
      const maxW = Math.max(240, Math.min(760, livre));
      const maxH = Math.max(60, Math.min(520, window.innerHeight * 0.6));
      this.root.style.setProperty('--chat-w', `${Math.round(Math.min(maxW, Math.max(240, w)))}px`);
      this.root.style.setProperty('--chat-h', `${Math.round(Math.min(maxH, Math.max(48, h)))}px`);
    };
    try {
      const salvo = JSON.parse(ler('local', CHAVE) ?? 'null') as { w: number; h: number } | null;
      if (salvo) aplicar(salvo.w, salvo.h);
    } catch {
      /* tamanho guardado estragado: fica o normal */
    }
    puxar.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      puxar.setPointerCapture(e.pointerId);
      const msgs = this.el.msgs;
      const x0 = e.clientX;
      const y0 = e.clientY;
      const w0 = chat.offsetWidth;
      const h0 = msgs.offsetHeight;
      chat.classList.remove('mini');
      chat.classList.add('mudando');
      const mover = (ev: PointerEvent) => aplicar(w0 + ev.clientX - x0, h0 - (ev.clientY - y0));
      const soltar = () => {
        puxar.removeEventListener('pointermove', mover);
        puxar.removeEventListener('pointerup', soltar);
        puxar.removeEventListener('pointercancel', soltar);
        chat.classList.remove('mudando');
        gravar('local', CHAVE, JSON.stringify({ w: chat.offsetWidth, h: msgs.offsetHeight }));
        msgs.scrollTop = msgs.scrollHeight;
      };
      puxar.addEventListener('pointermove', mover);
      puxar.addEventListener('pointerup', soltar);
      puxar.addEventListener('pointercancel', soltar);
    });
    puxar.addEventListener('dblclick', () => {
      aplicar(null, null);
      gravar('local', CHAVE, 'null');
    });
  }

  /** Escreve uma mensagem num canal do chat. */
  chat(canal: Canal, msg: string, cls = ''): void {
    const lista = this.mensagens[canal];
    lista.push({ msg, cls });
    if (lista.length > 60) lista.shift();
    if (canal === this.canal) {
      const box = this.el.msgs;
      const noFim = box.scrollHeight - box.scrollTop - box.clientHeight < 30;
      box.appendChild(this.linhaChat(msg, cls));
      while (box.children.length > 60) box.firstChild!.remove();
      if (noFim) box.scrollTop = box.scrollHeight;
    } else this.el.chat.querySelector(`[data-canal="${canal}"] .novo`)?.classList.remove('hidden');
  }

  private linhaChat(msg: string, cls: string): HTMLElement {
    const line = document.createElement('div');
    line.className = cls;
    line.textContent = msg;
    return line;
  }

  private desenharChat(): void {
    const chat = this.el.chat;
    chat.querySelectorAll<HTMLButtonElement>('.abas button[data-canal]').forEach((b) => b.classList.toggle('on', b.dataset.canal === this.canal));
    chat.querySelector(`[data-canal="${this.canal}"] .novo`)?.classList.add('hidden');
    const box = this.el.msgs;
    box.replaceChildren(...this.mensagens[this.canal].map((m) => this.linhaChat(m.msg, m.cls)));
    box.scrollTop = box.scrollHeight;
  }

  /**
   * Registro do jogo: XP e níveis vão para a aba Exp; avisos, drops e
   * compras vão para a aba Geral. Níveis aparecem nas duas.
   */
  /** A aparência mudou: troca o retrato do quadro de perfil. */
  atualizarRetrato(): void {
    const img = this.root.querySelector<HTMLImageElement>('.retrato img');
    if (img) img.src = retratoDoHeroi(this.ctx.personagem.look);
  }

  log(msg: string, cls = ''): void {
    if (cls === '' || cls === 'up' || cls === 'tal') this.chat('exp', msg, cls);
    if (cls !== '') this.chat('geral', msg, cls);
  }

  private setBar(el: HTMLElement, frac: number, label?: string): void {
    (el.querySelector('i') as HTMLElement).style.width = `${Math.max(0, Math.min(1, frac)) * 100}%`;
    const span = el.querySelector('span');
    if (span && label !== undefined) span.textContent = label;
  }

  /** Atualiza números e barras (chamado várias vezes por segundo). */
  update(): void {
    this.barra.atualizar();
    const p = this.ctx.personagem;
    const f = this.ctx.farm;
    const s = statusDoJogador(p);
    this.barra.recargas((id) => {
      const h = HABILIDADE[id];
      if (!h) return null;
      const r = this.recargasNaAventura?.() ?? f.recargas ?? {};
      return { falta: r[id] ?? 0, total: h.recarga * (1 - s.reducaoRecarga) };
    });
    this.el.nome.textContent = p.nome;
    this.el.nv.textContent = `Nv. ${p.nivel} · Talento ${p.nivelTalento}`;
    this.setBar(this.el.hp, f.hp / s.hpMax, `Vida ${fmt(f.hp)} / ${fmt(s.hpMax)}`);
    const xpMax = p.nivel >= B.nivelMaximo ? 1 : xpParaProximo(p.nivel);
    this.setBar(this.el.xp, p.nivel >= B.nivelMaximo ? 1 : p.xp / xpMax, p.nivel >= B.nivelMaximo ? 'XP máxima' : `XP ${pct(p.xp / xpMax)}`);
    const tMax = p.nivelTalento >= B.nivelTalentoMaximo ? 1 : xpTalentoParaProximo(p.nivelTalento);
    this.setBar(
      this.el.tal,
      p.nivelTalento >= B.nivelTalentoMaximo ? 1 : p.xpTalento / tMax,
      p.nivelTalento >= B.nivelTalentoMaximo ? 'Talento máximo' : `Talento ${pct(p.xpTalento / tMax)}`,
    );
    this.el.zeny.textContent = `${fmt(p.zeny)} zeny`;
    const poder = `${fmt(pontosDePoder(p))} de Poder`;
    if (this.el.poder.dataset.v !== poder) {
      this.el.poder.dataset.v = poder;
      this.el.poder.innerHTML = `${uic('ic_poder', '⚡')} ${poder}`;
    }
    const nova = p.mochila.filter((i) => !i.identificado).length;
    this.el.bag.textContent = nova ? String(nova) : '';
    this.el.bag.classList.toggle('hidden', !nova);

    this.atualizarMiniMapa();

    // Alvo
    if (f.monstro) {
      this.el.alvo.classList.remove('hidden');
      const nomeAlvo = `${f.monstro.def.chefe ? `${coroa(f.monstro.def.chefe === 'boss' ? 'ouro' : 'prata')} ${f.monstro.def.chefe === 'boss' ? 'Boss' : 'Mini Boss'} · ` : ''}${f.monstro.def.nome} · Nv. ${f.monstro.def.nivel}`;
      if (this.el.alvoNome.dataset.t !== nomeAlvo) {
        this.el.alvoNome.dataset.t = nomeAlvo;
        this.el.alvoNome.innerHTML = nomeAlvo;
      }
      this.el.alvo.classList.toggle('chefe', !!f.monstro.def.chefe);
      this.setBar(this.el.mhp, f.monstro.hp / f.monstro.status.hpMax);
    } else this.el.alvo.classList.add('hidden');

    // Aviso de queda / sentado
    if (f.morto > 0) {
      this.el.banner.textContent = `Você caiu! Revivendo em ${Math.ceil(f.morto)} s…`;
      this.el.banner.classList.remove('hidden');
    } else if (f.sentado) {
      this.el.banner.textContent = 'Sentado: recuperando vida (o farm está pausado)';
      this.el.banner.classList.remove('hidden');
    } else this.el.banner.classList.add('hidden');

    const dicaSit = f.sentado ? 'Levantar' : 'Sentar';
    if (this.el.sit.dataset.dica !== dicaSit) {
      this.el.sit.dataset.dica = dicaSit;
      this.el.sit.setAttribute('aria-label', dicaSit);
      this.el.sit.classList.toggle('on', f.sentado);
    }
    this.el.badge.textContent = String(p.pontosLivres);
    this.el.badge.classList.toggle('hidden', p.pontosLivres <= 0);

    if (this.open === 'atributos') this.refreshAttrNumbers();
  }

  /** Redesenha o painel aberto (ex.: quando os ícones terminam de carregar). */
  redesenhar(): void {
    const aberto = this.open;
    this.open = null;
    if (aberto) this.toggle(aberto);
  }

  private toggle(panel: Panel): void {
    this.open = this.open === panel ? null : panel;
    this.cmpPop?.classList.remove('on');
    this.root.querySelectorAll<HTMLButtonElement>('.dock button[data-p]').forEach((b) => b.classList.toggle('on', b.dataset.p === this.open));
    this.el.sheet.classList.toggle('hidden', !this.open || this.open === 'mapa');
    this.el.mundo.classList.toggle('hidden', this.open !== 'mapa');
    // Com um painel aberto do lado direito, o minimapa recolhe (só nome, setas e ícones)
    this.root.classList.toggle('painel-aberto', !!this.open && this.open !== 'mapa');
    if (this.open !== 'mapa') {
      this.mapaVisto = null;
      this.regiaoFutura = null;
    }
    if (this.open === 'atributos') this.renderAtributos();
    if (this.open === 'emotes') this.renderEmotes();
    if (this.open === 'comunidade') this.renderComunidade();
    if (this.open === 'opcoes') this.renderOpcoes();
    if (this.open === 'mochila') this.renderMochila();
    if (this.open === 'loja') this.renderLoja();
    if (this.open === 'mapa') this.renderMapa();
    if (this.open === 'forja') this.renderForja();
    if (this.open === 'talentos') {
      zoomInicialDaRoda();
      this.renderTalentos();
    }
    if (this.open === 'aventuras') this.renderAventuras();
    if (this.open === 'chefes') this.renderChefes();
    this.el.sheet.classList.toggle('larga', this.open === 'talentos' || this.open === 'aventuras' || this.open === 'forja' || this.open === 'chefes');
    this.el.sheet.classList.toggle('tal-grande', this.open === 'talentos');
    this.el.sheet.classList.toggle('moch-larga', this.open === 'mochila');
    this.el.sheet.classList.toggle('op-larga', this.open === 'opcoes');
  }

  /** Abre um painel (se já não estiver aberto). */
  abrir(panel: Exclude<Panel, null>): void {
    if (this.open !== panel) this.toggle(panel);
  }

  private renderTalentos(): void {
    renderTalentos({
      p: this.ctx.personagem,
      sheet: this.el.sheet,
      header: (t) => this.sheetHeader(t),
      bindClose: () => this.bindClose(),
      log: (m, c) => this.log(m, c),
      onChange: () => this.ctx.onChange(),
      rerender: () => this.renderTalentos(),
    });
  }

  private renderAventuras(): void {
    renderAventuras({
      p: this.ctx.personagem,
      sheet: this.el.sheet,
      header: (t) => this.sheetHeader(t),
      bindClose: () => this.bindClose(),
      log: (m, c) => this.log(m, c),
      onChange: () => this.ctx.onChange(),
      rerender: () => this.renderAventuras(),
      fechar: () => this.toggle(this.open),
      aventuras: this.ctx.aventuras,
    });
  }

  private sheetHeader(title: string): string {
    return `<div class="sheet-head"><h2>${title}</h2><button class="close" aria-label="Fechar">×</button></div>`;
  }

  private bindClose(): void {
    this.el.sheet.querySelector('.close')!.addEventListener('click', () => this.toggle(this.open));
  }

  // ------------------------------------------------------------ Atributos

  private renderAtributos(): void {
    const p = this.ctx.personagem;
    this.el.sheet.innerHTML = `
      ${this.sheetHeader('Atributos')}
      <div class="free">Pontos livres: <b class="free-n"></b><span class="attr-legenda" data-dica="Número grande: seus pontos. Verde: o que vem dos equipamentos e dos talentos (já conta no status).">Verde = bônus de itens e talentos</span></div>
      <p class="help attr-regra">Cada ponto custa mais quanto mais alto o atributo: até 10 custa 1, de 11 a 20 custa 2... perto do 99 custa 10. Não dá para ter tudo no máximo: escolha onde focar.</p>
      <div class="attrs">
        ${ATRIBUTOS.map(
          (a) => `
          <div class="attr" data-a="${a}">
            <div class="attr-name">${uic(`attr_${a.toLowerCase()}`, ATTR_EMOJI[a])}<b>${a}</b> ${ATTR_INFO[a][0]}<small>${ATTR_INFO[a][1]}</small></div>
            <div class="attr-val"></div>
            <button class="plus" aria-label="Colocar ponto em ${a}">+</button>
          </div>`,
        ).join('')}
      </div>
      <div class="linha-chave" title="Ligado: ao subir de nível os pontos vão sozinhos (FOR 2 · VIT 1 · AGI 1 · DES 1; com cajado, INT no lugar de FOR). Desligado: você coloca no +.">
        <span>Alocar automático</span>${chave(p.autoAtributos, 'auto')}
      </div>
      <button class="wide reset-attr" ${pontosGastos(p) ? '' : 'disabled'}>Devolver todos os pontos (${fmt(custoResetAtributos(p))} zeny)</button>
      <p class="help">O preço sobe com os pontos que você já gastou (${pontosGastos(p)} agora).</p>
      <h3>Status</h3>
      <div class="derived"></div>
    `;
    this.bindClose();
    const sheet = this.el.sheet;
    sheet.querySelectorAll<HTMLElement>('.attr').forEach((row) => {
      row.querySelector('.plus')!.addEventListener('click', () => {
        if (colocarPonto(p, row.dataset.a as Atributo)) this.ctx.onChange();
        this.refreshAttrNumbers();
      });
    });
    sheet.querySelector('.reset-attr')?.addEventListener('click', () => {
      if (!confirm(`Devolver ${pontosGastos(p)} pontos de atributo por ${fmt(custoResetAtributos(p))} zeny?`)) return;
      const err = resetarAtributos(p);
      this.log(err ?? 'Pontos de atributo devolvidos. Distribua de novo!', err ? 'bad' : 'info');
      this.ctx.onChange();
      this.renderAtributos();
    });
    ligarChave(sheet.querySelector<HTMLButtonElement>('.chave.auto')!, (on) => {
      p.autoAtributos = on;
      if (p.autoAtributos) {
        const n = alocarAutomatico(p);
        if (n > 0) this.log(`Alocar automático: ${n} ponto(s) distribuídos.`, 'info');
      }
      this.ctx.onChange();
      this.refreshAttrNumbers();
    });
    this.refreshAttrNumbers();
  }

  private refreshAttrNumbers(): void {
    const p = this.ctx.personagem;
    const sheet = this.el.sheet;
    const freeN = sheet.querySelector('.free-n');
    if (!freeN) return;
    freeN.textContent = String(p.pontosLivres);
    // Bônus de equipamentos e talentos em cada atributo (aparece em verde ao lado dos pontos)
    const eq = bonusEquipado(p);
    const tal = bonusTalentos(p);
    sheet.querySelectorAll<HTMLElement>('.attr').forEach((row) => {
      const a = row.dataset.a as Atributo;
      const bonus = eq[a] + tal[a];
      row.querySelector('.attr-val')!.innerHTML = `${p.atributos[a]}<small class="attr-bonus${bonus ? '' : ' zero'}">${bonus < 0 ? '' : '+'}${bonus}</small>`;
      const custo = custoPonto(p.atributos[a]);
      const plus = row.querySelector('.plus') as HTMLButtonElement;
      const noMax = p.atributos[a] >= B.atributoMaximo;
      plus.innerHTML = noMax ? 'máx' : `+<small>${custo} pt${custo > 1 ? 's' : ''}</small>`;
      plus.title = noMax ? 'No máximo' : `Custa ${custo} ponto(s) para subir ${a} de ${p.atributos[a]} para ${p.atributos[a] + 1}`;
      plus.disabled = noMax || p.pontosLivres < custo;
    });
    const s = statusDoJogador(p);
    const t = B.tetos;
    const items: [string, string][] = [
      ['Vida', fmt(s.hpMax)],
      ['Ataque físico', fmt(s.ataqueFisico)],
      ['Ataque mágico', fmt(s.ataqueMagico)],
      ['Defesa', fmt(s.defesa)],
      ['Defesa mágica', fmt(s.defesaMagica)],
      ['Vel. de ataque', `${s.velAtaque.toFixed(2)}/s (teto ${t.velAtaque})`],
      ['Chance de crítico', `${pct(s.chanceCritico)} (teto ${pct(t.chanceCritico)})`],
      ['Dano crítico', `${pct(s.danoCritico)} (teto ${pct(t.danoCritico)})`],
      ['Vel. de movimento', `+${pct(s.velMov)} (teto ${pct(t.velMov)})`],
      ['Recarga', `−${pct(s.reducaoRecarga)} (teto ${pct(t.reducaoRecarga)})`],
      ['Penetração', `${pct(s.penetracao)} (teto ${pct(t.penetracao)})`],
      ['Dano em área', `+${pct(s.danoArea)}`],
      ['Ataque normal em área', `${pct(s.respingo)} (teto ${pct(t.respingo)})`],
      ['Tamanho da área', `+${pct(s.tamanhoArea)} (teto ${pct(t.tamanhoArea)})`],
      ['Dano em alvo único', `+${pct(s.danoUnico)}`],
    ];
    sheet.querySelector('.derived')!.innerHTML =
      items.map(([k, v]) => `<div><span>${k}</span><b>${v}</b></div>`).join('') +
      `<p class="help">Sem classe, o ataque básico usa o maior entre ataque físico e mágico.</p>`;
  }

  // ------------------------------------------------------------ Comunidade

  private renderComunidade(): void {
    renderComunidade({
      p: this.ctx.personagem,
      sheet: this.el.sheet,
      header: (t) => this.sheetHeader(t),
      bindClose: () => this.bindClose(),
      mudou: () => this.ctx.onChange(),
      log: (m, c) => this.log(m, c),
      conversar: (j) => {
        this.conversaCom = j;
        this.canal = 'privado';
        this.el.chat.classList.remove('mini');
        this.chat('privado', `Conversa com ${j.nome} (Nv. ${j.nivel}, ${j.classe}).`, 'info');
        this.desenharChat();
        this.el.chat.querySelector<HTMLInputElement>('form input')?.focus();
      },
    });
  }

  // ------------------------------------------------------------ Emotes

  private renderEmotes(): void {
    this.el.sheet.innerHTML = `
      ${this.sheetHeader('Emotes')}
      <div class="emotes">${EMOTES.map((e) => `<button data-e="${e.id}" title="${e.nome}"><img alt="" src="${imagemDoEmote(e.id)}" onerror="this.replaceWith(Object.assign(document.createElement('span'),{textContent:'${e.simbolo}'}))"><small>${e.nome}</small></button>`).join('')}</div>
    `;
    this.bindClose();
    this.el.sheet.querySelectorAll<HTMLButtonElement>('.emotes button').forEach((b) =>
      b.addEventListener('click', () => this.ctx.onEmote(b.dataset.e as EmoteId)),
    );
  }

  // ------------------------------------------------------------ Opções

  private renderOpcoes(): void {
    const atmo = this.ctx.atmo;
    this.el.sheet.innerHTML = `
      ${this.sheetHeader('Opções')}
      <div class="op-grade">
      <section class="op-cartao op-largo">
        <h3>Barra de atalhos <small>(${(this.ctx.personagem.atalhos ?? []).length} espaços)</small></h3>
        <p class="help">Clique na tecla para trocar a tecla; em "Trocar" para escolher o que fica no espaço. Na própria barra: botão direito troca.</p>
        ${this.barra.htmlOpcoes()}
      </section>
      <section class="op-cartao op-largo">
        <h3>Efeitos visuais</h3>
        <div class="op-fx">${(Object.keys(FX_LABELS) as (keyof FxToggles)[])
          .map((k) => `<label class="check"><input type="checkbox" data-fx="${k}" ${atmo.toggles[k] ? 'checked' : ''}/> ${FX_LABELS[k]}</label>`)
          .join('')}</div>
      </section>
      <section class="op-cartao">
        <h3>Tela</h3>
        <div class="linha-chave"><span>Mostrar a vida embaixo do personagem</span>${chave(this.ctx.personagem.opcoes.mostrarBarras, 'barras')}</div>
      </section>
      <section class="op-cartao">
        <h3>Velocidade do jogo <small>(só para testes)</small></h3>
        <div class="seg speed">${[1, 1.5, 2, 3, 5, 20, 100].map((x) => `<button data-x="${x}" class="${x === this.speed ? 'on' : ''}">${String(x).replace('.', ',')}×</button>`).join('')}</div>
        <p class="help">Acelera o farm para testar a evolução. Não vai existir no jogo final.</p>
      </section>
      <section class="op-cartao">
        <h3>Personagem</h3>
        <button class="wide aparencia">Aparência do personagem</button>
        <p class="help">Mude o sexo, o penteado e a cor do cabelo.</p>
      </section>
      <section class="op-cartao">
        <h3>Save</h3>
        <button class="wide danger reset">Apagar save e criar outro personagem</button>
      </section>
      </div>
    `;
    this.bindClose();
    const sheet = this.el.sheet;
    sheet.querySelectorAll<HTMLInputElement>('input[data-fx]').forEach((input) =>
      input.addEventListener('change', () => {
        atmo.toggles[input.dataset.fx as keyof FxToggles] = input.checked;
        atmo.applyFilters();
        this.ctx.onChange();
      }),
    );
    sheet.querySelectorAll<HTMLButtonElement>('.speed button').forEach((b) =>
      b.addEventListener('click', () => {
        this.speed = Number(b.dataset.x);
        this.ctx.onSpeed(this.speed);
        sheet.querySelectorAll('.speed button').forEach((x) => x.classList.toggle('on', x === b));
      }),
    );
    ligarChave(sheet.querySelector<HTMLButtonElement>('.chave.barras')!, (on) => {
      this.ctx.personagem.opcoes.mostrarBarras = on;
      this.ctx.onChange();
    });
    this.barra.ligarOpcoes(sheet, () => {
      const rolagem = sheet.scrollTop;
      this.renderOpcoes();
      sheet.scrollTop = rolagem;
    });
    sheet.querySelector('.aparencia')!.addEventListener('click', () => this.ctx.onAparencia());
    sheet.querySelector('.reset')!.addEventListener('click', () => {
      if (confirm('Apagar o personagem atual? Isso não pode ser desfeito.')) this.ctx.onReset();
    });
  }
  // ------------------------------------------------------------ Barra de atalhos

  private barra!: BarraAtalhos;
  /** Numa aventura (masmorra, torre): a barra usa a habilidade lá, não no farm. */
  habilidadeNaAventura: ((id: string) => boolean) | null = null;
  recargasNaAventura: (() => Record<string, number>) | null = null;

  // ------------------------------------------------------------ Auto-ataque

  private desenharAuto(): void {
    const on = this.ctx.personagem.opcoes.autoAtaque !== false;
    const b = this.root.querySelector<HTMLElement>('.auto-at')!;
    b.classList.toggle('on', on);
    b.querySelector('b')!.textContent = on ? 'AUTO' : 'OFF';
  }

  private alternarAuto(): void {
    const o = this.ctx.personagem.opcoes;
    o.autoAtaque = o.autoAtaque === false;
    this.desenharAuto();
    this.log(o.autoAtaque ? '⚔️ Auto-ataque ligado: o personagem caça sozinho.' : '✋ Auto-ataque desligado: clique num monstro para lutar com ele.', 'info');
    this.ctx.onChange();
  }

  /** Janela: quais monstros deste mapa o auto-ataque caça. */
  private configurarAuto(): void {
    const ctx = this.ctx;
    const o = ctx.personagem.opcoes;
    const mapa = ctx.mapas.find((m) => m.id === ctx.mapaAtual);
    if (!mapa) return;
    const ids = [...new Set([...mapa.monstros.map((m) => m.id), ...(mapa.miniBoss ? [mapa.miniBoss.id] : [])])].filter((id) => MONSTROS[id]);
    const fora = new Set(o.naoAtacar?.[mapa.id] ?? []);
    const m = this.el.modal;
    m.innerHTML = `
      <div class="modal-card auto-card">
        <h2>Auto-ataque em ${mapa.nome}</h2>
        <div class="linha-chave"><span>Auto-ataque</span>${chave(o.autoAtaque !== false, 'auto-liga')}</div>
        <p class="help">Marque os monstros que o personagem deve caçar sozinho. Os desmarcados ele deixa em paz (mas você ainda pode clicar neles para lutar).</p>
        <div class="auto-lista">${ids
          .map((id) => {
            const d = MONSTROS[id];
            return `<label class="check auto-mon"><input type="checkbox" data-mon="${id}" ${fora.has(id) ? '' : 'checked'}/> ${retratoDoMonstro(id) ? `<img alt="" src="${retratoDoMonstro(id)}">` : ""} <span>${d.chefe ? coroa('prata') + ' ' : ''}${d.nome} <small>Nv. ${d.nivel}</small></span></label>`;
          })
          .join('')}</div>
        <div class="linha-botoes"><button class="wide todos">Marcar todos</button><button class="wide ok">Pronto</button></div>
      </div>`;
    m.classList.remove('hidden');
    const salvar = () => {
      const lista = [...m.querySelectorAll<HTMLInputElement>('input[data-mon]')].filter((i) => !i.checked).map((i) => i.dataset.mon!);
      o.naoAtacar ??= {};
      if (lista.length) o.naoAtacar[mapa.id] = lista;
      else delete o.naoAtacar[mapa.id];
      ctx.onChange();
    };
    m.querySelectorAll<HTMLInputElement>('input[data-mon]').forEach((i) => i.addEventListener('change', salvar));
    ligarChave(m.querySelector<HTMLButtonElement>('.chave.auto-liga')!, (on) => {
      o.autoAtaque = on;
      this.desenharAuto();
      ctx.onChange();
    });
    m.querySelector('.todos')!.addEventListener('click', () => {
      m.querySelectorAll<HTMLInputElement>('input[data-mon]').forEach((i) => (i.checked = true));
      salvar();
    });
    const fechar = () => {
      m.classList.add('hidden');
      m.innerHTML = '';
    };
    m.querySelector('.ok')!.addEventListener('click', fechar);
  }

  /** Poção pela barra de atalhos (mesma espera da poção automática). */
  private usarPocao(id: string): void {
    const p = this.ctx.personagem;
    const f = this.ctx.farm;
    const d = ITENS[id];
    if (!d?.efeito?.curaPct) return;
    if (f.morto > 0) return;
    if (!((p.estoque[id] ?? 0) > 0)) return this.log(`Você não tem ${d.nome}.`, 'bad');
    const s = statusDoJogador(p);
    if (f.hp >= s.hpMax) return this.log('A vida já está cheia.', 'info');
    if (f.pocaoEspera > 0) return this.log(`Espere ${f.pocaoEspera.toFixed(1)} s para outra poção.`, 'info');
    if (!tirarEstoque(p, id)) return;
    const cura = Math.round(s.hpMax * d.efeito.curaPct);
    f.hp = Math.min(s.hpMax, f.hp + cura);
    f.pocaoEspera = B.pocao.intervalo;
    this.ctx.onPocao?.(id, cura);
    this.ctx.onChange();
    this.update();
  }

  /** Troca rápida de equipamento pela barra de atalhos. */
  private equiparRapido(uid: number): void {
    const p = this.ctx.personagem;
    const it = p.mochila.find((i) => i.uid === uid);
    if (!it) return; // já está vestido (ou não existe mais)
    const err = equipar(p, uid);
    if (err) return this.log(err, 'bad');
    this.log(`Vestiu ${nomeItem(it)}.`, 'info');
    this.ctx.onChange();
    if (this.open === 'mochila') this.renderMochila();
    this.update();
  }

  // ------------------------------------------------------------ Drops e offline

  /** Bônus em texto curto ("Ataque +19 · Vida +80"). */
  textoBonus(b: Bonus | undefined): string {
    return BONUS_INFO.filter(([k]) => (b?.[k] ?? 0) !== 0).map(([k, n, f]) => `${n} ${f(b![k]!)}`).join(' · ');
  }

  /** Caiu uma runa: registro sempre; banner da épica para cima. */
  onRuna(id: string): void {
    const d = ITENS[id];
    this.log(`🔮 ${d.nome} (${NOME_RARIDADE[d.raridade]}): ${this.textoBonus(d.bonus)}`, `r-${d.raridade}`);
    if (rank(d.raridade) >= rank('epico')) this.flash(`🔮 ${NOME_RARIDADE[d.raridade].toUpperCase()}! ${d.nome}`, d.raridade);
  }

  /** Avisos de item que caiu (no registro e, se for raro, no banner). */
  onDrop(ev: Extract<EventoDrop, { tipo: 'drop' }>): void {
    const d = ITENS[ev.item.id];
    const r = d.raridade;
    const ic = ev.item.identificado ? d.icone : '❓'; // não entrega o que é antes da vela
    if (!ev.guardado) {
      if (rank(r) >= rank('incomum')) this.log(`${ic} ${nomeItem(ev.item)} vendido sozinho: +${ev.vendidoPor} zeny`, 'info');
      return;
    }
    this.log(`${ic} Caiu: ${nomeItem(ev.item)}${ev.pity ? ' (garantido pela sorte acumulada)' : ''}`, `r-${r}`);
    if (rank(r) >= rank('raro')) this.flash(`${NOME_RARIDADE[r]}! ${ic} Abra a Mochila e use uma Vela da Verdade`, r);
    else if (ev.item.identificado && melhorSub(ev.item) >= 3) {
      const lend = melhorSub(ev.item) === 4;
      this.flash(`${lend ? '🌟 Roll LENDÁRIO' : '💜 Roll excelente'}! ${ic} ${nomeItem(ev.item)}`, lend ? 'mitico' : 'epico');
      this.log(`${lend ? '🌟' : '💜'} ${nomeItem(ev.item)} veio com sub-status ${lend ? 'lendário' : 'excelente'}!`, lend ? 'r-mitico' : 'r-epico');
    }
    if (this.open === 'mochila') this.renderMochila();
  }

  private flashT = 0;
  private flash(msg: string, r: Raridade): void {
    const el = this.el.banner;
    el.textContent = msg;
    el.className = `banner loot r-${r}`;
    window.clearTimeout(this.flashT);
    this.flashT = window.setTimeout(() => (el.className = 'banner hidden'), 4000);
  }

  // ------------------------------------------------------------ Chefes

  /** Tabela de dano (HTML), maior primeiro. */
  private tabelaPlacar(placar: LinhaPlacar[]): string {
    const total = placar.reduce((a, x) => a + x.dano, 0) || 1;
    const medalha = ['🥇', '🥈', '🥉'];
    return `<table class="placar">${placar
      .map(
        (x, k) => `<tr class="${x.voce ? 'voce' : ''}${k < 3 ? ' top' : ''}"><td class="pos">${medalha[k] ?? k + 1 + 'º'}</td><td class="quem">${x.nome}${x.voce ? ' <em>(você)</em>' : ''}<small>${x.classe}${x.caiu ? ' · caiu 💀' : ''}</small></td><td class="dano">${fmt(x.dano)}<i style="width:${Math.round((x.dano / total) * 100)}%"></i></td><td class="pct">${Math.round((x.dano / total) * 100)}%</td></tr>`,
      )
      .join('')}</table>`;
  }

  /** Depois da luta: a tabela de dano de quem participou. */
  mostrarPlacar(nomeChefe: string, tipo: 'mini' | 'boss', placar: LinhaPlacar[], posicao: number): void {
    const bonus = Math.round((B.chefeGrupo.bonusTop3 - 1) * 100);
    const sua =
      posicao < 0
        ? 'Você não bateu nele desta vez: sem prêmio. Fique no mapa quando ele nascer!'
        : posicao < 3
          ? `Você ficou em ${posicao + 1}º lugar: top 3 ganha +${bonus}% de chance nos drops dele!`
          : `Você ficou em ${posicao + 1}º lugar e ganhou a chance de drop.`;
    this.el.modal.innerHTML = `
      <div class="modal-card placar-card">
        <h2>${coroa(tipo === 'boss' ? 'ouro' : 'prata')} ${tipo === 'boss' ? 'Boss' : 'Mini Boss'} ${nomeChefe} derrotado!</h2>
        <p class="help">${sua}</p>
        ${this.tabelaPlacar(placar)}
        <p class="help">A tabela fica no menu 👑 Chefes até ele voltar.</p>
        <button class="wide ok">Fechar</button>
      </div>`;
    this.el.modal.classList.remove('hidden');
    this.el.modal.querySelector('.ok')!.addEventListener('click', () => this.el.modal.classList.add('hidden'));
    if (this.open === 'chefes') this.renderChefes();
  }

  /** Atualiza o menu de chefes se estiver aberto (o chefe nasceu ou morreu). */
  atualizarChefes(): void {
    if (this.open === 'chefes') this.renderChefes();
  }

  private chefeAberto: string | null = null;

  /** Menu de chefes: todos os Mini Boss e Boss, com loot, mapa, vivo/morto e a última luta. */
  private renderChefes(): void {
    const p = this.ctx.personagem;
    const hora = horaServidor;
    const lista = this.ctx.mapas
      .filter((m) => m.miniBoss && MONSTROS[m.miniBoss.id]?.chefe)
      .map((m) => ({ mapa: m, def: MONSTROS[m.miniBoss!.id] }))
      .sort((a, b) => a.def.nivel - b.def.nivel);
    const agora = Date.now();
    const cartoes = lista
      .map(({ mapa, def }) => {
        const reg = p.chefes?.[mapa.id];
        const tipo = def.chefe === 'boss' ? 'boss' : 'mini';
        const j = B.chefeVolta[tipo];
        const morto = !!reg && reg.volta > agora;
        const estado = morto
          ? `<b class="ch-morto">💀 Morto às ${hora(reg!.morto)}</b><small>Volta entre ${hora(reg!.morto + j.min * 60_000)} e ${hora(reg!.morto + j.max * 60_000)}</small>`
          : `<b class="ch-vivo">● Vivo</b><small>Volta ${j.min}–${j.max} min depois de morrer</small>`;
        const img = retratoDoMonstro(def.id);
        const aberto = this.chefeAberto === def.id;
        const drops = (def.drops ?? [])
          .filter((d) => ITENS[d.item])
          .map((d) => {
            const it = ITENS[d.item];
            const ch = d.chance * 100;
            return `<li class="r-${it.raridade}">${it.icone} ${it.nome} <small>${ch >= 1 ? ch.toFixed(0) : ch.toFixed(ch >= 0.1 ? 1 : 3)}%</small></li>`;
          })
          .join('');
        const placar = reg?.placar?.length && morto ? `<h4>Última luta</h4>${this.tabelaPlacar(reg.placar)}` : morto ? '<p class="help">Você não estava na última luta.</p>' : '';
        return `<article class="ch-card ${tipo}${morto ? ' morto' : ''}${aberto ? ' aberto' : ''}" data-ch="${def.id}">
          <header>
            <div class="ch-img">${img ? `<img alt="" src="${img}">` : '👾'}</div>
            <div class="ch-info">
              <h3>${coroa(tipo === 'boss' ? 'ouro' : 'prata')} ${def.nome} <small>Nv. ${def.nivel}</small></h3>
              <p>${tipo === 'boss' ? 'Boss' : 'Mini Boss'} · Região ${def.regiao ?? 1} · ${mapa.nome}</p>
              <p class="ch-grupo">👥 Pede ${def.jogadores ?? 1}+ jogadores da região</p>
            </div>
            <div class="ch-estado">${estado}</div>
          </header>
          <div class="ch-corpo">
            <h4>Drops <small>(top 3 de dano: +${Math.round((B.chefeGrupo.bonusTop3 - 1) * 100)}% de chance)</small></h4>
            <ul class="ch-drops">${drops}<li>🎁 + equipamentos da faixa do nível</li></ul>
            ${placar}
            <button class="ch-ir" data-ir="${mapa.id}" ${mapa.id === this.ctx.mapaAtual ? 'disabled' : ''}>${mapa.id === this.ctx.mapaAtual ? 'Você está neste mapa' : '🐴 Ir ao mapa'}</button>
          </div>
        </article>`;
      })
      .join('');
    this.el.sheet.innerHTML = `
      ${this.sheetHeader('👑 Chefes')}
      <p class="help">Quem estiver no mapa quando o chefe nascer pode lutar (não precisa de grupo). Todos que baterem têm chance de drop; o top 3 de dano ganha bônus. Toque num chefe para ver os drops.</p>
      <div class="ch-lista">${cartoes}</div>`;
    this.bindClose();
    this.el.sheet.querySelectorAll<HTMLElement>('.ch-card header').forEach((h) =>
      h.addEventListener('click', () => {
        const id = h.parentElement!.dataset.ch!;
        this.chefeAberto = this.chefeAberto === id ? null : id;
        this.renderChefes();
      }),
    );
    this.el.sheet.querySelectorAll<HTMLButtonElement>('.ch-ir').forEach((b) =>
      b.addEventListener('click', () => {
        this.toggle(this.open);
        this.ctx.onViajar(b.dataset.ir!);
      }),
    );
  }

  /** Janela "Enquanto você esteve fora". */
  mostrarOffline(r: ResumoOffline): void {
    const guard = RARIDADES.filter((x) => r.guardados[x]).map((x) => `<span class="r-${x}">${r.guardados[x]} ${NOME_RARIDADE[x].toLowerCase()}</span>`);
    const est = Object.entries(r.estoque).map(([id, q]) => `${ITENS[id].icone} ${q}× ${ITENS[id].nome}`);
    const limitado = r.ausente > r.segundos + 1;
    this.el.modal.innerHTML = `
      <div class="modal-card">
        <h2>Enquanto você esteve fora</h2>
        <p class="help">Você ficou fora por ${duracao(r.ausente)}.${limitado ? ` O farm conta até ${B.offline.horasMaximas} h.` : ''} Seu personagem farmou por ${duracao(r.segundos)}:</p>
        <div class="derived">
          <div><span>Monstros derrotados</span><b>${fmt(r.monstros)}</b></div>
          <div><span>XP ganha</span><b>${fmt(r.xp)}</b></div>
          ${r.niveis ? `<div><span>Níveis</span><b>+${r.niveis}</b></div>` : ''}
          ${r.niveisTalento ? `<div><span>Níveis de Talento</span><b>+${r.niveisTalento}</b></div>` : ''}
          <div><span>Zeny dos monstros</span><b>+${fmt(r.zeny)}</b></div>
          ${r.vendidos ? `<div><span>Vendidos sozinhos</span><b>${r.vendidos} (+${fmt(r.zenyVendas)} zeny)</b></div>` : ''}
          ${guard.length ? `<div><span>Guardados na mochila</span><b>${guard.join(', ')}</b></div>` : ''}
          ${r.melhor ? `<div><span>Melhor drop</span><b>${r.melhor}</b></div>` : ''}
          ${r.pocoes ? `<div><span>Poções usadas</span><b>${r.pocoes}</b></div>` : ''}
          ${r.quedas ? `<div><span>Quedas</span><b>${r.quedas}</b></div>` : ''}
        </div>
        ${est.length ? `<p class="help">${est.join(' · ')}</p>` : ''}
        <button class="wide ok">Continuar</button>
      </div>`;
    this.el.modal.classList.remove('hidden');
    this.el.modal.querySelector('.ok')!.addEventListener('click', () => this.el.modal.classList.add('hidden'));
  }

  // ------------------------------------------------------------ Mochila

  private selecionado: number | null = null;

  private iconeItem(it: ItemInst | undefined, extra = ''): string {
    if (!it) return `<div class="slot vazio ${extra}"></div>`;
    const d = ITENS[it.id];
    return `<button class="slot r-${d.raridade} ${it.identificado ? '' : 'nid'} ${this.selecionado === it.uid ? 'sel' : ''} ${extra}" data-uid="${it.uid}" title="${nomeItem(it)}${it.identificado && (it.subs ?? []).length ? ` · sub-status: ${(it.subs ?? []).map((s) => QUALIDADE_SUB[s.q]).join(', ')}` : ''}">
      <span>${it.identificado ? icone(it.id) : uic('ic_desconhecido', '❓')}</span>${it.refino ? `<i>+${it.refino}</i>` : ''}${it.identificado && (it.subs ?? []).length ? `<u class="q-bol">${(it.subs ?? []).map((s) => `<b class="qb${s.q}"></b>`).join('')}</u>` : ''}<em class="cad${it.travado ? ' on' : ''}" data-lock="${it.uid}" title="${it.travado ? 'Travado: não pode ser vendido. Toque para destravar.' : 'Toque para travar (não vende por engano)'}">${it.travado ? uic('cadeado_fechado', '🔒') : uic('cadeado_aberto', '🔓')}</em></button>`;
  }

  /** Janelinha ao passar o mouse num item: ele e o que está vestido no mesmo lugar, lado a lado. */
  private cmpPop: HTMLDivElement | null = null;
  private ligarComparar(sheet: HTMLElement): void {
    const p = this.ctx.personagem;
    if (!this.cmpPop) {
      this.cmpPop = document.createElement('div');
      this.cmpPop.className = 'cmp-pop';
      document.body.appendChild(this.cmpPop);
    }
    const pop = this.cmpPop;
    const esconder = () => pop.classList.remove('on');
    esconder();
    const semAcoes = (html: string) => html.replace(/<div class="acoes">[\s\S]*$/, '</div>');
    sheet.querySelectorAll<HTMLElement>('.slot[data-uid]').forEach((s) => {
      s.addEventListener('pointerenter', (e) => {
        if (e.pointerType === 'touch') return;
        const uid = Number(s.dataset.uid);
        const vestido = ENCAIXES.find((k) => p.equipado[k]?.uid === uid) ?? null;
        const it = vestido ? p.equipado[vestido] : p.mochila.find((i) => i.uid === uid);
        if (!it) return;
        const d = ITENS[it.id];
        const slot: Encaixe | undefined = d.encaixe === 'acessorio' ? 'acessorio1' : (d.encaixe as Encaixe);
        const atual = !vestido && it.identificado && slot ? p.equipado[slot] : undefined;
        pop.innerHTML = `<div class="cmp-col"><small class="cmp-rot">${vestido ? 'Vestido' : 'Este item'}</small>${semAcoes(this.detalhe(it, vestido))}</div>${
          atual ? `<div class="cmp-col"><small class="cmp-rot">Vestido agora</small>${semAcoes(this.detalhe(atual, slot!))}</div>` : ''
        }`;
        pop.classList.add('on');
        // Ao lado do item, sem sair da tela
        const r = s.getBoundingClientRect();
        const c = pop.getBoundingClientRect();
        let left = r.right + 12;
        if (left + c.width > innerWidth - 8) left = r.left - c.width - 12;
        left = Math.max(8, left);
        const top = Math.max(8, Math.min(innerHeight - c.height - 8, r.top + r.height / 2 - c.height / 2));
        pop.style.left = `${Math.round(left)}px`;
        pop.style.top = `${Math.round(top)}px`;
      });
      s.addEventListener('pointerleave', esconder);
      s.addEventListener('pointerdown', esconder);
    });
  }

  /** Quadro com a soma dos bônus de tudo que está vestido. */
  private totalBonusEquip(p: Personagem): string {
    const e = bonusEquipado(p);
    const linhas = BONUS_INFO.filter(([k]) => (e[k] ?? 0) > 0).map(([k, n, f]) => `<div><span>${n}</span><b>${f(e[k]!)}</b></div>`);
    return linhas.length ? `<div class="moch-total"><h4 class="serifa">Bônus totais dos equipamentos</h4><div class="moch-total-g">${linhas.join('')}</div></div>` : '';
  }

  /**
   * Arrastar para equipar: da lista até um espaço do personagem (os espaços certos
   * acendem em verde) e de um espaço vestido de volta para a lista (tira).
   */
  private ligarArrastar(sheet: HTMLElement, salvar: (msg?: string, cls?: string) => void): void {
    const p = this.ctx.personagem;
    const espacos = [...sheet.querySelectorAll<HTMLElement>('.equipados .eq[data-slot]')];
    const lista = sheet.querySelector<HTMLElement>('.moch-esq');
    const servem = (it: ItemInst): Encaixe[] => {
      const e = ITENS[it.id].encaixe;
      return !e ? [] : e === 'acessorio' ? ['acessorio1', 'acessorio2'] : [e as Encaixe];
    };
    let arrastando: { uid: number; vestido: Encaixe | null } | null = null;
    const limpar = () => {
      arrastando = null;
      sheet.querySelectorAll('.alvo-ok, .alvo-em, .arrastando').forEach((x) => x.classList.remove('alvo-ok', 'alvo-em', 'arrastando'));
    };
    sheet.querySelectorAll<HTMLElement>('.slot[data-uid]').forEach((s) => {
      const uid = Number(s.dataset.uid);
      const vestido = ENCAIXES.find((k) => p.equipado[k]?.uid === uid) ?? null;
      const it = vestido ? p.equipado[vestido] : p.mochila.find((i) => i.uid === uid);
      if (!it || (!vestido && !servem(it).length)) return;
      s.draggable = true;
      s.addEventListener('dragstart', (e) => {
        arrastando = { uid, vestido };
        e.dataTransfer?.setData('text/plain', String(uid));
        if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move';
        s.classList.add('arrastando');
        if (vestido) lista?.classList.add('alvo-ok');
        else for (const esp of espacos) if (servem(it).includes(esp.dataset.slot as Encaixe)) esp.classList.add('alvo-ok');
      });
      s.addEventListener('dragend', limpar);
    });
    for (const esp of espacos) {
      esp.addEventListener('dragover', (e) => {
        if (!arrastando || !esp.classList.contains('alvo-ok')) return;
        e.preventDefault();
        esp.classList.add('alvo-em');
      });
      esp.addEventListener('dragleave', () => esp.classList.remove('alvo-em'));
      esp.addEventListener('drop', (e) => {
        if (!arrastando || !esp.classList.contains('alvo-ok')) return;
        e.preventDefault();
        const { uid } = arrastando;
        limpar();
        const it = p.mochila.find((i) => i.uid === uid);
        if (!it) return;
        const err = equipar(p, uid, esp.dataset.slot as Encaixe);
        salvar(err ?? `Equipou ${nomeItem(it)}.`, err ? 'bad' : 'info');
      });
    }
    lista?.addEventListener('dragover', (e) => {
      if (!arrastando?.vestido) return;
      e.preventDefault();
      lista.classList.add('alvo-em');
    });
    lista?.addEventListener('dragleave', (e) => {
      if (!lista.contains(e.relatedTarget as Node)) lista.classList.remove('alvo-em');
    });
    lista?.addEventListener('drop', (e) => {
      if (!arrastando?.vestido) return;
      e.preventDefault();
      const slot = arrastando.vestido;
      limpar();
      const err = desequipar(p, slot);
      salvar(err ?? undefined, 'bad');
    });
  }

  /** Peças e bônus do set do item (e o poder da arma divina). */
  private blocoSet(id: string): string {
    const d = ITENS[id];
    if (d.raridade === 'divino')
      return `<h4 class="serifa det-sec r-divino">⚜️ Poder divino</h4><p class="help">Libera <b>+${DIVINO.ativasExtra} habilidade ativa</b> (5 no total) e todas as suas habilidades dão <b>+${Math.round(DIVINO.danoHabilidades * 100)}% de dano</b>.${armaDivina(this.ctx.personagem) ? ' <b class="ok">Ligado.</b>' : ''}</p>`;
    const s = d.set ? SETS[d.set] : undefined;
    if (!s) return '';
    const p = this.ctx.personagem;
    const n = pecasVestidas(p)[s.id] ?? 0;
    const vestidos = new Set(Object.values(p.equipado ?? {}).filter((x) => x && x.identificado && !x.quebrado).map((x) => x!.id));
    const pecas = s.pecas.map((pid) => `<span class="set-peca ${vestidos.has(pid) ? 'on' : ''}">${ITENS[pid].icone} ${ITENS[pid].nome}</span>`).join('');
    const faixas = FAIXAS_SET.map((f) => {
      const partes: string[] = [];
      const b = s.bonus[f];
      if (b && Object.keys(b).length) partes.push(textoBonusTalento(b));
      for (const [h, a] of Object.entries(s.habilidades?.[f] ?? {})) {
        const nome = HABILIDADE[h]?.nome ?? h;
        const efeitos = [a.dano ? `+${Math.round(a.dano * 100)}% de dano` : '', a.recarga ? `−${Math.round(a.recarga * 100)}% de recarga` : '', a.lado ? `área +${a.lado} quadro` : ''].filter(Boolean).join(', ');
        partes.push(`<b>${nome}</b>: ${efeitos}`);
      }
      return `<p class="set-faixa ${n >= f ? 'on' : ''}"><b>(${f})</b> ${partes.join(' · ')}</p>`;
    }).join('');
    return `<h4 class="serifa det-sec">🎽 <span class="r-${s.raridade}">${s.nome}</span> <small>(${n}/${s.pecas.length} vestidas${s.classe ? `, só ${LINHA[s.classe]?.nome ?? s.classe}` : ''})</small></h4><div class="set-pecas">${pecas}</div>${faixas}`;
  }

  private linhasBonus(b: Bonus | undefined, comparar?: Bonus): string {
    if (!b) return '';
    const chaves = new Set([...Object.keys(b), ...Object.keys(comparar ?? {})]) as Set<keyof Bonus>;
    return BONUS_INFO.filter(([k]) => chaves.has(k))
      .map(([k, nome, f]) => {
        const v = b[k] ?? 0;
        let delta = '';
        if (comparar) {
          const dlt = v - (comparar[k] ?? 0);
          if (Math.abs(dlt) > 1e-9) delta = ` <em class="${dlt > 0 ? 'up' : 'down'}">(${dlt > 0 ? '▲' : '▼'} ${f(Math.abs(dlt)).replace('+', '')})</em>`;
        }
        return `<div><span>${nome}</span><b>${v ? f(v) : '—'}${delta}</b></div>`;
      })
      .join('');
  }

  /** Painel de detalhe de um item (na mochila ou vestido). */
  private detalhe(it: ItemInst, vestido: Encaixe | null, compacto = false): string {
    const p = this.ctx.personagem;
    const d = ITENS[it.id];
    if (!it.identificado && compacto) {
      const velas = p.estoque[ID_VELA] ?? 0;
      return `<div class="detalhe compacto r-${d.raridade}">
        <div class="det-topo"><span class="ic">${uic('ic_desconhecido', '❓')}</span><div><h3 class="serifa">${nomeItem(it)}</h3><small>Não identificado · você tem ${velas} vela${velas === 1 ? '' : 's'}</small></div></div>
        <div class="acoes"><button class="acao identificar" ${velas ? '' : 'disabled'}>🕯️ Identificar</button>${this.botaoVender(it)}</div></div>`;
    }
    if (!it.identificado) {
      const velas = p.estoque[ID_VELA] ?? 0;
      return `<div class="detalhe r-${d.raridade}">
        <h3>${uic('ic_desconhecido', '❓')} ${nomeItem(it)}</h3>
        <p class="help">Um item ${NOME_RARIDADE[d.raridade].toLowerCase()} coberto de névoa. Acenda uma <b>Vela da Verdade</b> para descobrir o que é. (Você tem ${velas}.)</p>
        <div class="acoes">
          <button class="acao identificar" ${velas ? '' : 'disabled'}>🕯️ Identificar</button>
          ${this.botaoVender(it)}
        </div></div>`;
    }
    const slot: Encaixe | undefined = d.encaixe === 'acessorio' ? 'acessorio1' : (d.encaixe as Encaixe);
    const atual = !vestido && slot ? p.equipado[slot] : undefined;
    const subs = (it.subs ?? []).length ? this.linhasSubs(it) : '';
    const motivo = vestido ? null : motivoNaoEquipa(p, it);
    const tipo = d.arma ? ARMA_NOME[d.arma] : d.encaixe === 'acessorio' ? 'Acessório' : NOME_ENCAIXE[d.encaixe as Encaixe];
    if (compacto)
      return `<div class="detalhe compacto r-${d.raridade}">
        <div class="det-topo"><span class="ic">${icone(it.id)}</span><div><h3 class="serifa">${nomeItem(it)}</h3><small>${tipo} · Nível ${d.nivelMin ?? 1} · <span class="r-${d.raridade} rar">${NOME_RARIDADE[d.raridade]}</span>${vestido ? ' · vestido' : ''}</small></div></div>
        ${motivo ? `<p class="aviso">${motivo}</p>` : ''}
        <div class="acoes">
          ${vestido ? `<button class="acao btn-verde tirar">Tirar</button>` : `<button class="acao btn-verde equipar" ${motivo ? 'disabled' : ''}>Equipar</button>${this.botaoVender(it)}`}
          ${this.ctx.personagem.vip ? `<button class="acao forjar">${uic('ic_forja', '🔨')} Forja</button>` : ''}
          <button class="acao travar">${it.travado ? `${uic('cadeado_aberto', '🔓')} Destravar` : `${uic('cadeado_fechado', '🔒')} Travar`}</button>
        </div></div>`;
    return `<div class="detalhe r-${d.raridade}">
      <div class="det-topo"><div class="det-vitrine"><span class="ic">${icone(it.id)}</span><small class="r-${d.raridade} rar">${NOME_RARIDADE[d.raridade]}</small></div>
        <div><h3 class="serifa">${nomeItem(it)}</h3><small>${tipo} · Nível ${d.nivelMin ?? 1}</small></div></div>
      ${d.descricao ? `<p class="help">${d.descricao}</p>` : ''}
      <div class="derived">${this.linhasBonus(bonusDoItem(it), atual ? bonusDoItem(atual) : vestido ? undefined : {})}</div>
      ${subs ? `<h4 class="serifa det-sec">Sub-status <small>(já somados acima)</small></h4>${subs}` : ''}
      ${this.blocoSet(d.id)}
      <h4 class="serifa det-sec">🔮 Runas <small>(${it.runas?.length ?? 0}/${encaixesRuna(it)}, já somadas acima)</small></h4>${(it.runas ?? []).map((r) => `<p class="help"><span class="r-${ITENS[r].raridade}">${ITENS[r].nome}</span>: ${this.textoBonus(ITENS[r].bonus)}</p>`).join('') || '<p class="help">Encaixes vazios. A Encantadora Runa, na Capital, engata as runas que caem dos monstros.</p>'}
      ${it.refino || it.despertar ? `<p class="help">Refino +${it.refino} e despertar ✦${it.despertar}: status do item ×${multItem(it).toFixed(2)}.</p>` : ''}
      ${it.quebrado ? `<p class="aviso">Quebrado no refino: não conta até ser consertado na Forja (Kit de Reparo).</p>` : ''}
      ${atual ? `<p class="help">Comparando com o que está vestido: ${nomeItem(atual)}.</p>` : ''}
      ${motivo ? `<p class="aviso">${motivo}</p>` : ''}
      <div class="acoes">
        ${vestido ? `<button class="acao btn-verde tirar">Tirar</button>` : `<button class="acao btn-verde equipar" ${motivo ? 'disabled' : ''}>Equipar</button>${this.botaoVender(it)}`}
        ${this.ctx.personagem.vip ? `<button class="acao forjar">${uic('ic_forja', '🔨')} Forja</button>` : ''}
        <button class="acao travar">${it.travado ? `${uic('cadeado_aberto', '🔓')} Destravar` : `${uic('cadeado_fechado', '🔒')} Travar`}</button>
      </div></div>`;
  }

  /** Veste o que dá mais Poder (usado pela chave e quando cai item / sobe de nível). */
  autoEquiparAgora(): void {
    const p = this.ctx.personagem;
    const antes = pontosDePoder(p);
    const vestiu = autoEquipar(p);
    if (!vestiu.length) return;
    this.log(`⚡ Auto-equipar vestiu ${vestiu.map((i) => nomeItem(i)).join(', ')} (Poder ${fmt(antes)} → ${fmt(pontosDePoder(p))}).`, 'info');
    this.ctx.onChange();
    if (this.open === 'mochila') this.renderMochila();
  }

  private botaoVender(it: ItemInst): string {
    return it.travado ? `<button class="acao vender" disabled>${uic('cadeado_fechado', '🔒')} Travado</button>` : `<button class="acao vender">Vender (${precoVenda(it)} z)</button>`;
  }

  private filtroMochila: FiltroMochila = 'todos';
  /** Filtros finos da mochila: raridades marcadas, qualidade mínima de sub-status, bônus e só destravados. */
  private filtroFino = { aberto: false, raridades: [] as Raridade[], qualidade: -1, bonus: '' as '' | keyof Bonus, soDestravados: false };
  private filtroLoja = 'cons';

  /**
   * SUSPENSE da vela: a chama treme um pouco e revela os itens. Se veio
   * sub-status roxo (excelente) ou dourado (lendário), demora mais, a tela
   * brilha na cor e o cartão pula.
   */
  revelar(itens: ItemInst[]): void {
    if (!itens.length) return;
    const melhor = Math.max(...itens.map((i) => melhorSub(i)));
    const raro = melhor >= 3;
    const m = this.el.modal;
    const vela = `assets/ui/cenas/${melhor === 3 ? 'vela_excelente' : 'vela_lendaria'}.png`;
    m.innerHTML = `<div class="modal-card revelar ${raro ? `suspense q${melhor}` : ''}"><img class="vela" src="${vela}" alt="🕯️"><p>${raro ? 'Algo forte está se revelando…' : 'A vela está queimando…'}</p></div>`;
    m.classList.remove('hidden');
    // Vários itens: janela larga, em grade de 2 a 4 por linha (sem rolar para ver tudo)
    const n = itens.length;
    const cols = n <= 4 ? Math.min(n, n === 4 ? 2 : 3) : n % 4 === 0 || n > 9 ? 4 : 3;
    const cartoes = itens
      .map((it, k) => {
        const d = ITENS[it.id];
        const tipo = d.arma ? ARMA_NOME[d.arma] : d.encaixe === 'acessorio' ? 'Acessório' : NOME_ENCAIXE[d.encaixe as Encaixe];
        return `<div class="rev-card">
          ${n > 1 ? `<i class="rev-n">#${k + 1}</i>` : ''}${this.botaoTravaRev(it)}<div class="rev-topo"><span class="ic">${icone(it.id)}</span><div><b class="serifa">${nomeItem(it)}</b><small>${tipo} · <span class="r-${d.raridade} rar">${NOME_RARIDADE[d.raridade]}</span></small></div></div>
          ${(it.subs ?? []).length ? `<h4 class="serifa">Sub-status</h4>${this.linhasSubs(it)}` : '<small class="help">Sem sub-status.</small>'}
        </div>`;
      })
      .join('');
    window.setTimeout(() => {
      m.innerHTML = `<div class="modal-card revelar aberto ${n > 1 ? 'varios' : ''} ${raro ? `brilho q${melhor}` : ''}" style="--cols:${cols}">
        <img class="vela" src="${vela}" alt="">
        <h2 class="serifa ${raro ? `q${melhor}` : ''}">${raro ? (melhor === 4 ? 'ROLL LENDÁRIO!' : 'ROLL EXCELENTE!') : 'Revelado!'}</h2>
        ${n > 1 ? `<p class="rev-conta">${n} itens revelados</p>` : ''}
        <div class="rev-lista">${cartoes}</div>
        <button class="btn-verde fechar-rev">Guardar</button></div>`;
      m.querySelector('.fechar-rev')!.addEventListener('click', () => m.classList.add('hidden'));
      // Cadeado em cada item: trava direto daqui (não vende por engano)
      m.querySelectorAll<HTMLButtonElement>('.rev-trava').forEach((b) =>
        b.addEventListener('click', () => {
          const it = itens.find((i) => i.uid === Number(b.dataset.uid));
          if (!it) return;
          it.travado = !it.travado;
          // Troca só o desenho do botão (o mesmo botão continua ligado)
          const novo = document.createElement('div');
          novo.innerHTML = this.botaoTravaRev(it);
          const n = novo.firstElementChild as HTMLElement;
          b.className = n.className;
          b.innerHTML = n.innerHTML;
          b.dataset.dica = n.dataset.dica;
          b.setAttribute('aria-label', n.getAttribute('aria-label')!);
          this.ctx.onChange();
          if (this.open === 'mochila') this.renderMochila();
        }),
      );
    }, raro ? (melhor === 4 ? 2600 : 1900) : 700);
  }

  /** Cadeado de um item na janela de revelar. */
  private botaoTravaRev(it: ItemInst): string {
    return `<button class="rev-trava${it.travado ? ' on' : ''}" data-uid="${it.uid}" data-dica="${it.travado ? 'Travado: não pode ser vendido. Toque para destravar.' : 'Travar: não vende por engano'}" aria-label="${it.travado ? 'Destravar' : 'Travar'}">${it.travado ? uic('cadeado_fechado', '🔒') : uic('cadeado_aberto', '🔓')}</button>`;
  }

  /** Linhas de sub-status com a cor e o nome da qualidade (detalhe e revelação). */
  private linhasSubs(it: ItemInst): string {
    return `<div class="subs-linhas">${(it.subs ?? []).map((s) => {
      const info = BONUS_INFO.find(([k]) => k === s.k);
      return `<div class="sub q${s.q}"><span>${info ? info[1] : s.k} ${info ? info[2](s.v) : s.v}</span><b>${s.q === 4 ? '✦ ' : ''}${QUALIDADE_SUB[s.q]}</b></div>`;
    }).join('')}</div>`;
  }

  // ------------------------------------------------------------ Forja (refino, despertar, reparo)

  /** Item escolhido na forja e a aba. */
  private forjaSel: number | null = null;
  private forjaAba: 'refino' | 'despertar' | 'runas' = 'refino';
  /** Forja aberta pela Encantadora Runa (só a aba de runas). */
  private forjaRunas = false;

  /** Abre a Forja do Armeiro (refino e despertar). */
  abrirForja(): void {
    this.forjaRunas = false;
    if (this.forjaAba === 'runas') this.forjaAba = 'refino';
    if (this.open === 'forja') this.renderForja();
    else this.abrir('forja');
  }

  /** Abre a oficina de runas (Encantadora Runa, na Capital). */
  abrirRunas(): void {
    this.forjaRunas = true;
    this.forjaAba = 'runas';
    this.forjaMsg = '';
    if (this.open === 'forja') this.renderForja();
    else this.abrir('forja');
  }
  private forjaTrevo = false;
  private forjaSelo = false;
  private forjaMsg = '';

  private renderForja(): void {
    const p = this.ctx.personagem;
    const todos = [...ENCAIXES.map((k) => p.equipado[k]).filter((i): i is ItemInst => !!i), ...p.mochila.filter((i) => i.identificado)];
    if (this.forjaSel !== null && !acharItem(p, this.forjaSel)) this.forjaSel = null;
    this.forjaSel ??= todos[0]?.uid ?? null;
    const achado = this.forjaSel !== null ? acharItem(p, this.forjaSel) : null;
    const it = achado?.it;
    const pct = (v: number) => `${(v * 100).toFixed(v < 0.1 ? 1 : 0)}%`;
    let corpo = '<p class="help">Nenhum item identificado para forjar.</p>';
    if (it) {
      const d = ITENS[it.id];
      const tem = (id: string) => p.estoque[id] ?? 0;
      if (it.quebrado) {
        corpo = `<p class="aviso">Este item quebrou no refino. Ele não conta até ser consertado (mantém o +${it.refino} e o ✦${it.despertar}).</p>
          <button class="btn-verde wide consertar" ${tem(ID_REPARO) ? '' : 'disabled'}>🧰 Consertar com Kit de Reparo (você tem ${tem(ID_REPARO)})</button>`;
      } else if (this.forjaAba === 'runas') {
        const livres = encaixesRuna(it) - (it.runas?.length ?? 0);
        const minhas = runasNoEstoque(p);
        const enc = Array.from({ length: encaixesRuna(it) }, (_, k) => {
          const r = it.runas?.[k];
          return r
            ? `<div class="runa-enc r-${ITENS[r].raridade}"><span>🔮</span><b>${ITENS[r].nome}<br><small>${this.textoBonus(ITENS[r].bonus)}</small></b><button class="btn-claro tirar-runa" data-k="${k}">Tirar (volta ao estoque)</button></div>`
            : `<div class="runa-enc vazio"><span>◯</span><b>Encaixe vazio</b></div>`;
        }).join('');
        corpo = `<div class="runa-encaixes">${enc}</div>
          <h4 class="serifa det-sec">Suas runas</h4>
          <div class="runa-lista">${minhas.map(({ def: r, qtd }) => {
            const motivo = motivoNaoEngata(p, it, r.id);
            return `<div class="runa-item r-${r.raridade}"><span>🔮</span><div><b>${r.nome} <small>×${qtd}</small></b><small><span class="r-${r.raridade}">${NOME_RARIDADE[r.raridade]}</span> · ${this.textoBonus(r.bonus)}</small></div><button class="btn-verde engatar-runa" data-id="${r.id}" ${motivo ? `disabled title="${motivo}"` : ''}>Engatar · ${fmt(custoRuna(r.id))} z</button></div>`;
          }).join('') || '<p class="help">Você ainda não tem runas. Todo monstro derruba a runa dele (as raras são bem difíceis!).</p>'}</div>
          ${livres <= 0 ? '<p class="help">Os 2 encaixes estão ocupados. Tire uma runa (ela volta para o estoque) para colocar outra.</p>' : ''}`;
      } else if (this.forjaAba === 'refino') {
        const c = custoRefino(it);
        const ch = chanceRefino(it, this.forjaTrevo && tem(ID_TREVO) > 0);
        const motivo = motivoNaoRefina(p, it, this.forjaTrevo);
        corpo = it.refino >= B.refino.maximo ? '<p class="help">Refino no máximo!</p>' : `
          <div class="fj-chance"><b>+${it.refino} → +${it.refino + 1}</b><span>${pct(ch)} de chance</span></div><div class="fj-barra"><i style="width:${Math.round(ch * 100)}%"></i></div>${it.falhas ? `<small class="fj-nota">Inclui +${pct(Math.min(B.refino.bonusFalhaMax, it.falhas * B.refino.bonusPorFalha))} por ${it.falhas} falha${it.falhas > 1 ? 's' : ''} seguida${it.falhas > 1 ? 's' : ''}.</small>` : ''}
          <div class="derived">
            <div><span>Se falhar: quebra</span><b>${pct(chanceQuebra(it))}</b></div>
            <div><span>Se falhar: baixa 1 nível</span><b>${pct(chanceDescer(it))}</b></div>
            <div><span>Custo</span><b>${fmt(c.zeny)} z · ${c.materiais} materiais</b></div>
            <div><span>Materiais que servem (faixa do item ou acima)</span><b>${materiaisDisponiveis(p, it)}</b></div>
            <div><span>Depois: status do item</span><b>×${multItem({ refino: it.refino + 1, despertar: it.despertar }).toFixed(2)}</b></div>
          </div>
          ${motivo ? `<p class="aviso">${motivo}</p>` : ''}
          <div class="fj-acao"><label class="linha"><input type="checkbox" class="usar-trevo" ${this.forjaTrevo ? 'checked' : ''} ${tem(ID_TREVO) ? '' : 'disabled'}> Usar Trevo da Sorte (+${pct(B.refino.sorte)}) · tem ${tem(ID_TREVO)}</label><button class="btn-verde tentar-refino" ${motivo ? 'disabled' : ''}>${uic('ic_refino', '🔨')} Refinar</button></div>`;
      } else {
        const c = custoDespertar(it);
        const motivo = motivoNaoDesperta(p, it, this.forjaSelo);
        corpo = it.despertar >= B.despertar.maximo ? '<p class="help">Despertar no máximo!</p>' : `
          <div class="fj-chance"><b>✦${it.despertar} → ✦${it.despertar + 1}</b><span>${pct(chanceDespertar(it))} de chance</span></div><div class="fj-barra"><i style="width:${Math.round(chanceDespertar(it) * 100)}%"></i></div>
          <div class="derived">
            <div><span>Cópias de ${d.nome} gastas</span><b>${c.copias} (na mochila: ${copiasDisponiveis(p, it).length})</b></div>
            <div><span>Custo</span><b>${fmt(c.zeny)} z</b></div>
            <div><span>Se falhar</span><b>${this.forjaSelo ? 'as cópias ficam (Selo)' : 'perde as cópias'}</b></div>
            <div><span>Depois: status do item</span><b>×${multItem({ refino: it.refino, despertar: it.despertar + 1 }).toFixed(2)}</b></div>
          </div>
          <p class="help">As cópias são o MESMO item, identificado e sem cadeado, na mochila (os mais fracos são gastos primeiro).</p>
          ${motivo ? `<p class="aviso">${motivo}</p>` : ''}
          <div class="fj-acao"><label class="linha"><input type="checkbox" class="usar-selo" ${this.forjaSelo ? 'checked' : ''} ${tem(ID_SELO) ? '' : 'disabled'}> Usar Selo de Proteção · tem ${tem(ID_SELO)}</label><button class="btn-verde tentar-despertar" ${motivo ? 'disabled' : ''}>${uic('ic_despertar', '✦')} Despertar</button></div>`;
      }
      const tipo = d.arma ? ARMA_NOME[d.arma] : d.encaixe === 'acessorio' ? 'Acessório' : NOME_ENCAIXE[d.encaixe as Encaixe];
      corpo = `<div class="fj-lay">
        <div class="caixa fj-item">
          <div class="fj-cena r-${d.raridade}" style="background-image:url(assets/ui/cenas/forja_cena.png)"><span class="fj-ic">${icone(it.id)}</span><div class="fj-nome">${nomeItem(it)}</div></div>
          <p>${tipo} · ${achado!.vestido ? 'Vestido' : 'Na mochila'}</p><b class="fj-rar r-${d.raridade}">${NOME_RARIDADE[d.raridade]}</b>
        </div>
        <div class="caixa fj-painel">
          ${this.forjaRunas ? '' : `<div class="abas-forja"><button data-a="refino" class="${this.forjaAba === 'refino' ? 'btn-verde' : 'btn-claro'}">Refino (até +${B.refino.maximo})</button><button data-a="despertar" class="${this.forjaAba === 'despertar' ? 'btn-verde' : 'btn-claro'}">Despertar (até ✦${B.despertar.maximo})</button></div>`}
          ${this.forjaMsg ? `<div class="forja-msg">${this.forjaMsg}</div>` : ''}
          ${corpo}
        </div>
      </div>`;
    }
    this.el.sheet.innerHTML = `
      ${this.sheetHeader(this.forjaRunas ? `🔮 Oficina de Runas <span class="tal-livres">${fmt(p.zeny)} zeny</span>` : `${uic('ic_forja', '🔨')} Forja do Armeiro Bruno <span class="tal-livres">${fmt(p.zeny)} zeny</span>`)}
      ${corpo}
      <h3 class="fj-escolha">Escolha o item</h3>
      <div class="grade forja-grade">${todos.map((i) => this.iconeItem(i, i.uid === this.forjaSel ? 'sel' : '')).join('')}</div>
      <p class="help">${this.forjaRunas ? 'Cada equipamento tem 2 encaixes de runa. A runa não depende do nível: a de um monstro do começo continua boa no fim.' : 'Trevo, Selo e Kit de Reparo estão na loja da Tia Marta. Materiais caem dos monstros.'}</p>`;
    this.bindClose();
    const sh = this.el.sheet;
    const salvar = (msg: string, cls: string) => {
      this.forjaMsg = `<span class="${cls}">${msg}</span>`;
      this.log(msg, cls);
      this.ctx.onChange();
      this.renderForja();
    };
    sh.querySelectorAll<HTMLButtonElement>('.forja-grade .slot[data-uid]').forEach((b) =>
      b.addEventListener('click', () => {
        this.forjaSel = Number(b.dataset.uid);
        this.forjaMsg = '';
        this.renderForja();
      }),
    );
    sh.querySelectorAll<HTMLButtonElement>('.abas-forja button').forEach((b) =>
      b.addEventListener('click', () => {
        this.forjaAba = b.dataset.a as 'refino' | 'despertar';
        this.forjaMsg = '';
        this.renderForja();
      }),
    );
    sh.querySelector<HTMLInputElement>('.usar-trevo')?.addEventListener('change', (e) => {
      this.forjaTrevo = (e.target as HTMLInputElement).checked;
      this.renderForja();
    });
    sh.querySelector<HTMLInputElement>('.usar-selo')?.addEventListener('change', (e) => {
      this.forjaSelo = (e.target as HTMLInputElement).checked;
      this.renderForja();
    });
    sh.querySelectorAll<HTMLButtonElement>('.engatar-runa').forEach((b) =>
      b.addEventListener('click', () => {
        const id = b.dataset.id!;
        const err = engatarRuna(p, it!.uid, id);
        salvar(err ?? `🔮 ${ITENS[id].nome} engatada em ${ITENS[it!.id].nome}!`, err ? 'bad' : 'up');
      }),
    );
    sh.querySelectorAll<HTMLButtonElement>('.tirar-runa').forEach((b) =>
      b.addEventListener('click', () => {
        const nome = ITENS[it!.runas?.[Number(b.dataset.k)] ?? '']?.nome ?? 'A runa';
        const err = tirarRuna(p, it!.uid, Number(b.dataset.k));
        salvar(err ?? `${nome} voltou para o estoque.`, err ? 'bad' : 'info');
      }),
    );
    sh.querySelector('.consertar')?.addEventListener('click', () => {
      const err = reparar(p, it!.uid);
      salvar(err ?? `🧰 ${nomeItem(it!)} foi consertado!`, err ? 'bad' : 'info');
    });
    sh.querySelector('.tentar-refino')?.addEventListener('click', () => {
      const r = refinar(p, it!.uid, this.forjaTrevo, this.ctx.rng);
      if (!r.ok) return salvar(r.erro, 'bad');
      if (r.resultado === 'sucesso') {
        if (r.nivel >= 7) this.flash(`+${r.nivel}! 🔨 ${ITENS[it!.id].nome}`, r.nivel >= 10 ? 'mitico' : 'epico');
        salvar(`🔨 Sucesso! ${nomeItem(it!)}`, 'up');
      } else if (r.resultado === 'quebrou') salvar(`💥 O item QUEBROU! Conserte com um Kit de Reparo.`, 'bad');
      else if (r.resultado === 'desceu') salvar(`Falhou e baixou para +${r.nivel}.`, 'bad');
      else salvar(`Falhou (nada mudou). A próxima tentativa fica um pouco mais fácil.`, 'bad');
      if (this.forjaTrevo && !(p.estoque[ID_TREVO] > 0)) this.forjaTrevo = false;
    });
    sh.querySelector('.tentar-despertar')?.addEventListener('click', () => {
      const r = despertar(p, it!.uid, this.forjaSelo, this.ctx.rng);
      if (!r.ok) return salvar(r.erro, 'bad');
      if (r.sucesso) {
        this.flash(`✦${r.nivel} DESPERTOU! ${ITENS[it!.id].nome}`, r.nivel >= 5 ? 'mitico' : 'epico');
        salvar(`✦ Despertou! ${nomeItem(it!)}`, 'up');
      } else salvar(r.protegido ? 'Falhou, mas o Selo salvou as cópias.' : 'Falhou: as cópias se foram.', 'bad');
      if (this.forjaSelo && !(p.estoque[ID_SELO] > 0)) this.forjaSelo = false;
    });
  }

  private renderMochila(): void {
    const p = this.ctx.personagem;
    const sel = this.selecionado;
    const naMochila = p.mochila.find((i) => i.uid === sel);
    const vestidoSlot = ENCAIXES.find((k) => p.equipado[k]?.uid === sel) ?? null;
    const vestido = vestidoSlot ? p.equipado[vestidoSlot] : undefined;
    const frag = p.estoque[ID_FRAGMENTO] ?? 0;
    const filtro = this.filtroMochila;
    const grupoEquip = (id: string) => {
      const e = ITENS[id].encaixe;
      return e === 'arma' ? 'armas' : e === 'acessorio' ? 'acessorios' : 'armaduras';
    };
    const verEquip = filtro === 'todos' || filtro === 'armas' || filtro === 'armaduras' || filtro === 'acessorios';
    const verEstoque = filtro === 'todos' || filtro === 'consumiveis' || filtro === 'materiais' || filtro === 'runas';
    const TIPO_FILTRO: Record<string, string> = { consumiveis: 'consumivel', materiais: 'material', runas: 'runa' };
    const estoque = Object.entries(p.estoque)
      .filter(([id]) => ITENS[id] && (filtro === 'todos' || ITENS[id].tipo === TIPO_FILTRO[filtro]))
      .sort(([a], [b]) => ITENS[a].tipo.localeCompare(ITENS[b].tipo));
    const naoId = p.mochila.filter((i) => !i.identificado).length;
    const velas = p.estoque[ID_VELA] ?? 0;
    const ff = this.filtroFino;
    const passaFino = (it: ItemInst) => {
      if (ff.soDestravados && it.travado) return false;
      if (ff.raridades.length && !ff.raridades.includes(ITENS[it.id].raridade)) return false;
      if (ff.qualidade >= 0 && !(it.identificado && (it.subs ?? []).some((s) => s.q >= ff.qualidade))) return false;
      if (ff.bonus && !(it.identificado && (bonusDoItem(it)[ff.bonus] ?? 0) > 0)) return false;
      return true;
    };
    const qtdFinos = (ff.raridades.length ? 1 : 0) + (ff.qualidade >= 0 ? 1 : 0) + (ff.bonus ? 1 : 0);
    const ordem = [...p.mochila].filter((it) => (filtro === 'todos' || !verEquip || grupoEquip(it.id) === filtro) && passaFino(it)).sort((a, b) => rank(ITENS[b.id].raridade) - rank(ITENS[a.id].raridade) || (ITENS[b.id].nivelMin ?? 1) - (ITENS[a.id].nivelMin ?? 1));
    const rolagemEsq = this.el.sheet.querySelector('.moch-esq')?.scrollTop ?? 0;
    const rolagemDir = this.el.sheet.querySelector('.moch-dir')?.scrollTop ?? 0;
    this.el.sheet.innerHTML = `
      ${this.sheetHeader(`Mochila <small>${p.mochila.length}/${B.mochila.espacos}</small>`)}
      <div class="moch-lay"><div class="moch-dir">
      <div class="equipados">
        ${ENCAIXES.map((k) => `<div class="eq" data-slot="${k}"><small>${NOME_ENCAIXE[k]}</small>${p.equipado[k] ? this.iconeItem(p.equipado[k]) : `<div class="slot vazio">${uic(`silh_${k.replace(/d$/, '')}`, '')}</div>`}</div>`).join('')}
      </div>
      <div class="poder-linha">${uic('ic_poder', '⚡')} ${fmt(pontosDePoder(p))} de Poder</div>
      ${this.totalBonusEquip(p)}
      ${naMochila || vestido ? this.detalhe((naMochila ?? vestido)!, vestidoSlot, true) : '<p class="help moch-dica">Passe o mouse num item para comparar com o que está vestido. Toque nele para equipar, vender ou travar, ou arraste até um espaço acima para vestir (e de volta para a lista para tirar).</p>'}
      </div><div class="moch-esq">
      <div class="seg filtros">${FILTROS_MOCHILA.map(([k, n]) => `<button data-f="${k}" class="${k === filtro ? 'on' : ''}">${n}</button>`).join('')}</div>
      <div class="ff-linha"><button class="ff-abrir${ff.aberto ? ' on' : ''}">⚙️ Filtros${qtdFinos ? ` <b>${qtdFinos}</b>` : ''}</button>
        <label class="ff-dest"><input type="checkbox" class="ff-so" ${ff.soDestravados ? 'checked' : ''}> Só destravados</label>
        ${qtdFinos ? '<button class="ff-limpar">Limpar filtros</button>' : ''}</div>
      ${ff.aberto ? `<div class="ff-painel">
        <small>Raridade</small>
        <div class="ff-chips">${RARIDADES.map((r) => `<button data-rar="${r}" class="r-${r}${ff.raridades.includes(r) ? ' on' : ''}">${NOME_RARIDADE[r]}</button>`).join('')}</div>
        <small>Sub-status com qualidade</small>
        <div class="ff-chips">${[-1, 1, 2, 3, 4].map((q) => `<button data-q="${q}" class="${q >= 0 ? `qb-chip q${q}` : ''}${ff.qualidade === q ? ' on' : ''}">${q < 0 ? 'Qualquer' : `${QUALIDADE_SUB[q]}${q < 4 ? ' ou melhor' : ''}`}</button>`).join('')}</div>
        <small>Dá o bônus</small>
        <select class="ff-bonus"><option value="">Qualquer bônus</option>${BONUS_INFO.map(([k, n]) => `<option value="${k}" ${ff.bonus === k ? 'selected' : ''}>${n}</option>`).join('')}</select>
      </div>` : ''}
      ${naoId ? `<button class="wide ident-todos" ${velas ? '' : 'disabled'}>🕯️ Identificar todos (${Math.min(naoId, velas)} de ${naoId}, você tem ${velas} vela${velas === 1 ? '' : 's'})</button>` : ''}
      ${verEquip ? `<h3>Equipamentos</h3>
      <div class="grade">${ordem.map((it) => this.iconeItem(it)).join('') || '<p class="help">Nada aqui. Os itens caem dos monstros.</p>'}</div>` : ''}
      ${verEstoque ? `<h3>${filtro === 'consumiveis' ? 'Consumíveis' : filtro === 'materiais' ? 'Materiais' : filtro === 'runas' ? 'Runas <small>(engate com a Encantadora Runa, na Capital)</small>' : 'Consumíveis, materiais e runas'}</h3>
      <div class="estoque">${
        estoque
          .map(([id, q]) => {
            const d = ITENS[id];
            return `<div class="est r-${d.raridade}" title="${d.descricao ?? ''}"><span>${icone(id)}</span><b>${d.nome}</b><small>×${q}${d.tipo === 'runa' ? ` · ${this.textoBonus(d.bonus)}` : ''}</small>${(d.tipo === 'material' || d.tipo === 'runa') && d.venda > 0 ? `<button class="vend-est" data-id="${id}">Vender (${d.venda * q} z)</button>` : ''}</div>`;
          })
          .join('') || '<p class="help">Nada ainda.</p>'
      }</div>` : ''}
      ${frag ? `<button class="wide juntar" ${frag >= B.loot.fragmentosParaMitico ? '' : 'disabled'}>${uic('ic_fragmento', '✨')} Juntar ${B.loot.fragmentosParaMitico} fragmentos num item mítico (${frag}/${B.loot.fragmentosParaMitico})</button>` : ''}
      <h3>Automático</h3>
      <div class="linha-chave" title="Ligado: sempre veste os itens que dão MAIS Poder (quando cai item novo ou você sobe de nível). Desligado: você escolhe o que vestir.">
        <span>Auto-equipar (mais ⚡ Poder)</span>${chave(p.opcoes.autoEquipar, 'auto-eq')}
      </div>
      <label class="linha">Vender sozinho o que cair:
        <select class="venda-auto">
          <option value="">Nada (guarda tudo)</option>
          <option value="comum">Comuns</option>
          <option value="incomum">Comuns e incomuns</option>
          <option value="raro">Comuns, incomuns e raros</option>
        </select></label>
      <p class="help">Se a mochila encher, o que cair é vendido sozinho de qualquer jeito. Itens com ${uic('cadeado_fechado', '🔒')} nunca são vendidos.</p>
      <label class="linha">Usar poção quando a vida ficar abaixo de:
        <select class="pocao-auto">
          ${[0, 0.25, 0.35, 0.5, 0.7].map((v) => `<option value="${v}">${v ? `${v * 100}%` : 'Nunca'}</option>`).join('')}
        </select></label>
      <div class="seg vender-tudo"><button data-r="comum">Vender comuns</button><button data-r="incomum">Até incomuns</button><button data-r="raro">Até raros</button></div>
      </div></div>
    `;
    this.bindClose();
    const sheet = this.el.sheet;
    // Redesenhar (trocar o item escolhido) não pula a lista para o topo
    sheet.querySelector('.moch-esq')!.scrollTop = rolagemEsq;
    sheet.querySelector('.moch-dir')!.scrollTop = rolagemDir;
    const salvar = (msg?: string, cls = 'info') => {
      if (msg) this.log(msg, cls);
      this.ctx.onChange();
      this.renderMochila();
    };
    sheet.querySelectorAll<HTMLButtonElement>('.slot[data-uid]').forEach((b) =>
      b.addEventListener('click', () => {
        const uid = Number(b.dataset.uid);
        this.selecionado = this.selecionado === uid ? null : uid;
        this.renderMochila();
      }),
    );
    sheet.querySelectorAll<HTMLElement>('.cad[data-lock]').forEach((c) =>
      c.addEventListener('click', (e) => {
        e.stopPropagation();
        const uid = Number(c.dataset.lock);
        const alvo = [...p.mochila, ...Object.values(p.equipado)].find((i) => i?.uid === uid);
        if (alvo) alvo.travado = !alvo.travado;
        salvar();
      }),
    );
    ligarChave(sheet.querySelector<HTMLButtonElement>('.chave.auto-eq')!, (on) => {
      p.opcoes.autoEquipar = on;
      if (on) this.autoEquiparAgora();
      salvar();
    });
    const it = naMochila ?? vestido;
    sheet.querySelector('.travar')?.addEventListener('click', () => {
      it!.travado = !it!.travado;
      salvar();
    });
    sheet.querySelector('.identificar')?.addEventListener('click', () => {
      const err = identificar(p, it!.uid);
      if (err) return salvar(err, 'bad');
      salvar(`🕯️ A vela revelou: ${nomeItem(it!)}!`, `r-${ITENS[it!.id].raridade}`);
      this.revelar([it!]);
    });
    sheet.querySelector('.ident-todos')?.addEventListener('click', () => {
      const feitos = identificarTodos(p);
      if (!feitos.length) return salvar('Nenhum item foi identificado.', 'bad');
      salvar(`🕯️ ${feitos.length} item(ns) identificados.`);
      this.revelar(feitos);
    });
    sheet.querySelectorAll<HTMLButtonElement>('.filtros button').forEach((b) =>
      b.addEventListener('click', () => {
        this.filtroMochila = b.dataset.f as FiltroMochila;
        this.renderMochila();
      }),
    );
    // Filtros finos: raridade, qualidade dos sub-status, bônus, só destravados
    sheet.querySelector('.ff-abrir')?.addEventListener('click', () => {
      ff.aberto = !ff.aberto;
      this.renderMochila();
    });
    sheet.querySelector<HTMLInputElement>('.ff-so')?.addEventListener('change', (e) => {
      ff.soDestravados = (e.target as HTMLInputElement).checked;
      this.renderMochila();
    });
    sheet.querySelector('.ff-limpar')?.addEventListener('click', () => {
      Object.assign(ff, { raridades: [], qualidade: -1, bonus: '' });
      this.renderMochila();
    });
    sheet.querySelectorAll<HTMLButtonElement>('.ff-chips button[data-rar]').forEach((b) =>
      b.addEventListener('click', () => {
        const r = b.dataset.rar as Raridade;
        ff.raridades = ff.raridades.includes(r) ? ff.raridades.filter((x) => x !== r) : [...ff.raridades, r];
        this.renderMochila();
      }),
    );
    sheet.querySelectorAll<HTMLButtonElement>('.ff-chips button[data-q]').forEach((b) =>
      b.addEventListener('click', () => {
        ff.qualidade = Number(b.dataset.q);
        this.renderMochila();
      }),
    );
    sheet.querySelector<HTMLSelectElement>('.ff-bonus')?.addEventListener('change', (e) => {
      ff.bonus = (e.target as HTMLSelectElement).value as typeof ff.bonus;
      this.renderMochila();
    });
    this.ligarArrastar(sheet, salvar);
    this.ligarComparar(sheet);
    sheet.querySelector('.forjar')?.addEventListener('click', () => {
      this.forjaSel = it!.uid;
      this.abrirForja();
    });
    sheet.querySelector('.equipar')?.addEventListener('click', () => {
      const err = equipar(p, it!.uid);
      salvar(err ?? `Equipou ${nomeItem(it!)}.`, err ? 'bad' : 'info');
    });
    sheet.querySelector('.tirar')?.addEventListener('click', () => {
      const err = desequipar(p, vestidoSlot!);
      salvar(err ?? undefined, 'bad');
    });
    sheet.querySelector('.vender')?.addEventListener('click', () => {
      const z = vender(p, it!.uid);
      this.selecionado = null;
      salvar(`Vendeu ${nomeItem(it!)} por ${z} zeny.`);
    });
    sheet.querySelectorAll<HTMLButtonElement>('.vend-est').forEach((b) =>
      b.addEventListener('click', () => {
        const id = b.dataset.id!;
        const z = venderEstoque(p, id, p.estoque[id]);
        salvar(`Vendeu ${ITENS[id].nome}: +${z} zeny.`);
      }),
    );
    sheet.querySelector('.juntar')?.addEventListener('click', () => {
      const r = juntarFragmentos(p, this.ctx.rng);
      if (typeof r === 'string') salvar(r, 'bad');
      else {
        this.selecionado = r.uid;
        this.flash(`MÍTICO! ✨ ${nomeItem(r)}`, 'mitico');
        salvar(`✨ Os fragmentos formaram: ${nomeItem(r)}!`, 'r-mitico');
      }
    });
    const va = sheet.querySelector<HTMLSelectElement>('.venda-auto')!;
    va.value = p.opcoes.vendaAuto ?? '';
    va.addEventListener('change', () => {
      p.opcoes.vendaAuto = (va.value || null) as Raridade | null;
      this.ctx.onChange();
    });
    const pa = sheet.querySelector<HTMLSelectElement>('.pocao-auto')!;
    pa.value = String(p.opcoes.pocaoAuto);
    pa.addEventListener('change', () => {
      p.opcoes.pocaoAuto = Number(pa.value);
      this.ctx.onChange();
    });
    sheet.querySelectorAll<HTMLButtonElement>('.vender-tudo button').forEach((b) =>
      b.addEventListener('click', () => {
        const ate = b.dataset.r as Raridade;
        const qtd = p.mochila.filter((i) => !i.travado && rank(ITENS[i.id].raridade) <= rank(ate)).length;
        if (!qtd) return salvar('Nada para vender.');
        if (!confirm(`Vender ${qtd} item(ns) da mochila?`)) return;
        const r = venderAte(p, ate);
        this.selecionado = null;
        salvar(`Vendeu ${r.qtd} item(ns): +${r.zeny} zeny.`);
      }),
    );
  }

  // ------------------------------------------------------------ Loja

  private renderLoja(): void {
    const p = this.ctx.personagem;
    const itens = itensDaLoja();
    const linha = (id: string) => {
      const d = ITENS[id];
      const q = d.tipo === 'equip' ? 1 : 10;
      const travado = d.tipo !== 'equip' && (d.nivelMin ?? 1) > p.nivel;
      const bonus = d.bonus ? BONUS_INFO.filter(([k]) => d.bonus![k]).map(([k, n, f]) => `${n} ${f(d.bonus![k]!)}`).join(' · ') : d.descricao ?? '';
      const nv = d.nivelMin && d.nivelMin > 1 ? ` · Nv. ${d.nivelMin}` : '';
      return `<div class="loja-item r-${d.raridade}">
        <span class="ic">${icone(id)}</span>
        <div><b>${d.nome}</b><small>${d.arma ? ARMA_NOME[d.arma] : ''}${nv}${bonus ? ` — ${bonus}` : ''}</small></div>
        <div class="compras">
          <button data-id="${id}" data-q="1" ${p.zeny >= d.compra! && !travado ? '' : 'disabled'}>${fmt(d.compra!)} z</button>
          ${q > 1 ? `<button data-id="${id}" data-q="${q}" ${p.zeny >= d.compra! * q && !travado ? '' : 'disabled'}>×${q}</button>` : ''}
        </div></div>`;
    };
    const cons = itens.filter((d) => d.tipo !== 'equip');
    const equips = itens.filter((d) => d.tipo === 'equip');
    const faixas = [...new Set(equips.map((d) => d.nivelMin ?? 1))];
    const f = this.filtroLoja;
    this.el.sheet.innerHTML = `
      ${this.sheetHeader('Loja da Tia Marta')}
      <p class="help">Você tem <b>${fmt(p.zeny)} zeny</b>. Para vender, abra a Mochila e toque no item.</p>
      <div class="seg filtros"><button data-f="cons" class="${f === 'cons' ? 'on' : ''}">Consumíveis</button>${faixas.map((nv) => `<button data-f="${nv}" class="${f === String(nv) ? 'on' : ''}">Nv. ${nv}</button>`).join('')}<button data-f="todos" class="${f === 'todos' ? 'on' : ''}">Tudo</button></div>
      ${f === 'cons' || f === 'todos' ? `<h3>Consumíveis</h3>${cons.map((d) => linha(d.id)).join('')}` : ''}
      ${faixas.filter((nv) => f === 'todos' || f === String(nv)).map((nv) => `<h3>Equipamentos de nível ${nv}</h3>${equips.filter((d) => (d.nivelMin ?? 1) === nv).map((d) => linha(d.id)).join('')}`).join('')}
    `;
    this.bindClose();
    this.el.sheet.querySelectorAll<HTMLButtonElement>('.filtros button').forEach((b) =>
      b.addEventListener('click', () => {
        this.filtroLoja = b.dataset.f!;
        this.renderLoja();
      }),
    );
    this.el.sheet.querySelectorAll<HTMLButtonElement>('.compras button').forEach((b) =>
      b.addEventListener('click', () => {
        const id = b.dataset.id!;
        const q = Number(b.dataset.q);
        const err = comprar(p, id, q);
        this.log(err ?? `Comprou ${q > 1 ? `${q}× ` : ''}${ITENS[id].nome}.`, err ? 'bad' : 'info');
        this.ctx.onChange();
        const y = this.el.sheet.scrollTop;
        this.renderLoja();
        this.el.sheet.scrollTop = y;
      }),
    );
  }

  // ------------------------------------------------------------ Mapa

  /** Mapa escolhido na trilha (começa no mapa atual). */
  private mapaVisto: string | null = null;
  /** Região "em breve" que o jogador está olhando no mapa do mundo (null = uma região que já existe). */
  private regiaoFutura: number | null = null;

  /**
   * MAPA DO MUNDO: uma trilha ligando os mapas, um depois do outro. Tocar
   * num mapa mostra a pintura dele, os monstros, os drops e o nível indicado.
   */
  private renderMapa(): void {
    if (this.regiaoFutura != null) return this.renderRegiaoFutura(this.regiaoFutura);
    const p = this.ctx.personagem;
    const mapas = this.ctx.mapas;
    this.mapaVisto ??= this.ctx.mapaAtual;
    // A trilha mostra UMA região (5 mapas) e a vila dela.
    const regiao = regiaoDoMapa(this.mapaVisto);
    const nReg = REGIOES.length;
    const pontos = Array.from({ length: MAPAS_POR_REGIAO }, (_, k) => regiao.mapas[k]?.id ?? 'breve');
    const pos = pontos.map((_, k) => ({ x: 10 + (80 * k) / (pontos.length - 1), y: k % 2 ? 30 : 70 }));
    const caminho = pos.map((q, k) => (k ? `S ${q.x - (80 / (pontos.length - 1)) * 0.45} ${q.y} ${q.x} ${q.y}` : `M ${q.x} ${q.y}`)).join(' ');
    const fundo = (mm: MapDef) => {
      // Enquanto a pintura do mapa não chega, mostra a imagem reserva
      const urls = [mm.pintado?.imagem, mm.pintado?.reserva].filter(Boolean).map((u) => `url('${u}')`);
      return urls.length ? `style="background-image:${urls.join(',')}"` : '';
    };
    const no = (id: string, k: number) => {
      const { x, y } = pos[k];
      const mc = mapas.find((q) => q.id === id)?.miniBoss;
      const chefe = mc ? `<i class="coroa">${coroa(MONSTROS[mc.id]?.chefe === 'boss' ? 'ouro' : 'prata')}</i>` : '';
      if (id === 'breve') return `<div class="no breve" style="left:${x}%;top:${y}%"><span>?</span><b>Em breve</b>${chefe}</div>`;
      const mm = mapas.find((q) => q.id === id)!;
      return `<button class="no ${id === this.ctx.mapaAtual ? 'aqui' : ''} ${id === this.mapaVisto ? 'sel' : ''}" data-id="${id}" style="left:${x}%;top:${y}%">
          <span ${fundo(mm)}></span><b>${mm.nome}</b><small>Nv. ${mm.nivelRecomendado}</small><em class="dif ${dificuldade(p.nivel, mm.nivelRecomendado).cls}">${dificuldade(p.nivel, mm.nivelRecomendado).nome}</em>
          ${id === this.ctx.mapaAtual ? '<i class="voce">Você</i>' : ''}${chefe}
        </button>`;
    };
    const cabecalhoRegiao = `
      <div class="regiao">
        <button class="reg-seta" data-r="${regiao.numero - 2}" ${regiao.numero > 1 ? '' : 'disabled'} aria-label="Região anterior">◀</button>
        <div><b>Região ${regiao.numero} · ${regiao.nome}</b><small>Mapas ${(regiao.numero - 1) * MAPAS_POR_REGIAO + 1} a ${regiao.numero * MAPAS_POR_REGIAO}${regiao.mapas.some((q) => q.miniBoss && MONSTROS[q.miniBoss.id]?.chefe === 'boss') ? ' · Boss no fim do caminho' : ''}</small></div>
        <button class="reg-seta" data-r="${regiao.numero}" ${regiao.numero < nReg + REGIOES_FUTURAS.length ? '' : 'disabled'} aria-label="Próxima região">▶</button>
      </div>
      ${[regiao.cidade].map((c) => `<button class="no no-cidade ${c.id === this.ctx.mapaAtual ? 'aqui' : ''} ${c.id === this.mapaVisto ? 'sel' : ''}" data-id="${c.id}">${uic('ic_cidade', '🏘️')} <b>${c.nome}</b><small>${c.nivelRecomendado === 'Capital' ? 'Capital do reino: lojas, banco, arena e muito mais' : 'Vila: lojas, pousada e quadro de caça'} · o caminho começa aqui</small>${c.id === this.ctx.mapaAtual ? '<i class="voce">Você</i>' : ''}</button>`).join('')}
      ${regiao.numero === nReg && REGIOES_FUTURAS[0] ? `<p class="reg-breve">Depois daqui: <b>Região ${nReg + 1} · ${REGIOES_FUTURAS[0].nome}</b> — em breve (use a seta ▶ para espiar).</p>` : ''}`;
    const m = mapas.find((mm) => mm.id === this.mapaVisto) ?? mapas[0];
    const aqui = m.id === this.ctx.mapaAtual;
    const total = m.monstros.reduce((s, x) => s + x.peso, 0);
    const pct = (c: number) => (c >= 0.01 ? `${Math.round(c * 100)}%` : `${(c * 100).toFixed(2).replace('.', ',')}%`);
    const faixas = [...new Set(m.monstros.map((x) => MONSTROS[x.id].faixa))];
    const nivelFaixa = faixas.map((f) => B.loot.faixas[f - 1]).join(' e ');
    const linhaMob = (id: string, sub: string, cls = '') => {
      const d = MONSTROS[id];
      const img = retratoDoMonstro(id);
      const drops = d.drops
        .map((dr) => `<span class="dr r-${ITENS[dr.item].raridade}" title="${ITENS[dr.item].nome}">${icone(dr.item)}<small>${pct(dr.chance)}</small></span>`)
        .join('');
      return `<div class="mob ${cls}">
          <div class="mob-img">${img ? `<img src="${img}" alt="">` : ''}</div>
          <div><b>${d.nome}</b><small>Nv. ${d.nivel} · ${sub}</small>
          <div class="drops">${drops}</div></div>
        </div>`;
    };
    const chefe = m.miniBoss && MONSTROS[m.miniBoss.id];
    const ehBoss = chefe && chefe.chefe === 'boss';
    const blocoChefe = chefe
      ? `<h4>${coroa(ehBoss ? 'ouro' : 'prata')} ${ehBoss ? 'Boss' : 'Mini Boss'}</h4>
         ${linhaMob(chefe.id, ehBoss ? `mora no fim do caminho e ataca quem chegar perto (cerca de 1 a cada ${Math.round(1 / m.miniBoss!.chance)} monstros)` : `aparece de vez em quando (cerca de 1 a cada ${Math.round(1 / m.miniBoss!.chance)} monstros)`, 'mini-boss')}
         <p class="help">${chefe.fala ? `Na luta ele grita <b>"${chefe.fala}"</b>. ` : ''}É bem mais forte que os outros: vá bem equipado e com poções. Se você cair, ele vai embora e volta outra hora.</p>`
      : '';

    this.el.mundo.innerHTML = `
      <div class="mundo-card">
        <div class="sheet-head"><h2>Mapa do mundo</h2><button class="close" aria-label="Fechar">×</button></div>
        ${cabecalhoRegiao}
        <div class="trilha">
          <svg viewBox="0 0 100 100" preserveAspectRatio="none"><path d="${caminho}"/></svg>
          ${pontos.map(no).join('')}
        </div>
        <div class="mapa-detalhe">
          <div class="pintura" ${fundo(m)}>
            <span class="nivel">Nível ${m.nivelRecomendado}</span>
          </div>
          <div class="info">
            <h3>${m.nome}</h3>
            <p class="help">${m.descricao ?? ''} Você está no nível ${p.nivel}.</p>
            ${m.cidade ? `<h4>Moradores</h4><p class="help">${(m.npcs ?? []).map((n) => n.nome).join(' · ')}</p><p class="help">Sem monstros. Aqui você anda com clique ou WASD e conversa com os moradores.</p>` : ''}
            <h4 class="${m.cidade ? 'hidden' : ''}">Monstros</h4>
            <div class="mobs">
              ${m.monstros.map((x) => linhaMob(x.id, `aparece ${Math.round((x.peso / total) * 100)}% das vezes`)).join('')}
            </div>
            ${blocoChefe}
            <p class="help ${m.cidade ? 'hidden' : ''}">Todos os monstros daqui também derrubam <b>equipamentos de nível ${nivelFaixa}</b> (comuns a épicos), Fragmentos Míticos, Velas da Verdade e Poções.</p>
            ${aqui ? '<div class="tag">Você está aqui</div>' : `<button class="viajar" data-id="${m.id}">Viajar para ${m.nome}</button>`}
          </div>
        </div>
      </div>`;
    this.el.mundo.querySelector('.close')!.addEventListener('click', () => this.toggle('mapa'));
    this.el.mundo.querySelectorAll<HTMLButtonElement>('.no[data-id]').forEach((b) =>
      b.addEventListener('click', () => {
        this.mapaVisto = b.dataset.id!;
        this.renderMapa();
      }),
    );
    this.el.mundo.querySelectorAll<HTMLButtonElement>('.reg-seta').forEach((b) =>
      b.addEventListener('click', () => {
        const k = Number(b.dataset.r);
        if (k >= REGIOES.length) {
          this.regiaoFutura = k + 1;
          return this.renderMapa();
        }
        const r = REGIOES[k];
        if (!r) return;
        this.mapaVisto = (r.mapas.find((q) => q.id === this.ctx.mapaAtual) ?? r.mapas[0]).id;
        this.renderMapa();
      }),
    );
    this.el.mundo.querySelector<HTMLButtonElement>('.viajar')?.addEventListener('click', (e) => this.ctx.onViajar((e.currentTarget as HTMLElement).dataset.id!));
  }

  /** Uma região que ainda vai chegar: trilha com os nomes planejados, trancada. */
  private renderRegiaoFutura(numero: number): void {
    const r = REGIOES_FUTURAS.find((x) => x.numero === numero);
    if (!r) {
      this.regiaoFutura = null;
      return this.renderMapa();
    }
    const n = r.mapas.length;
    const pos = r.mapas.map((_, k) => ({ x: 10 + (80 * k) / (n - 1), y: k % 2 ? 30 : 70 }));
    const caminho = pos.map((q, k) => (k ? `S ${q.x - (80 / (n - 1)) * 0.45} ${q.y} ${q.x} ${q.y}` : `M ${q.x} ${q.y}`)).join(' ');
    const ultima = REGIOES_FUTURAS[REGIOES_FUTURAS.length - 1].numero;
    const no = (mm: RegiaoFutura['mapas'][number], k: number) => `<div class="no breve" style="left:${pos[k].x}%;top:${pos[k].y}%">
        <span>?</span><b>${mm.nome}</b><small>Nv. ${mm.niveis}</small>
        ${mm.boss ? `<i class="coroa">${coroa('ouro')}</i>` : mm.mini ? `<i class="coroa">${coroa('prata')}</i>` : ''}
      </div>`;
    this.el.mundo.innerHTML = `
      <div class="mundo-card">
        <div class="sheet-head"><h2>Mapa do mundo</h2><button class="close" aria-label="Fechar">×</button></div>
        <div class="regiao">
          <button class="reg-seta" data-r="${numero - 2}" aria-label="Região anterior">◀</button>
          <div><b>Região ${numero} · ${r.nome}</b><small>Níveis ${r.niveis} · Em breve</small></div>
          <button class="reg-seta" data-r="${numero}" ${numero < ultima ? '' : 'disabled'} aria-label="Próxima região">▶</button>
        </div>
        <div class="trilha futura">
          <svg viewBox="0 0 100 100" preserveAspectRatio="none"><path d="${caminho}"/></svg>
          ${r.mapas.map(no).join('')}
        </div>
        <div class="mapa-detalhe futura">
          <div class="info">
            <h3>${r.nome} <span class="tag-breve">Em breve</span></h3>
            <p class="help">${r.tema}</p>
            <h4>Vila</h4><p class="help">${uic('ic_cidade', '🏘️')} ${r.vila}</p>
            <h4>Caminho</h4>
            <ol class="fut-lista">${r.mapas.map((mm) => `<li><b>${mm.nome}</b> · Nv. ${mm.niveis}${mm.mini ? ` · ${coroa('prata')} Mini Boss: <b>${mm.mini}</b>` : ''}${mm.boss ? ` · ${coroa('ouro')} Boss: <b>${mm.boss}</b>` : ''}</li>`).join('')}</ol>
            <p class="help">Esta região ainda está sendo pintada. Continue subindo de nível: quando ela chegar, o caminho abre a partir do fim da região anterior.</p>
          </div>
        </div>
      </div>`;
    this.el.mundo.querySelector('.close')!.addEventListener('click', () => this.toggle('mapa'));
    this.el.mundo.querySelectorAll<HTMLButtonElement>('.reg-seta').forEach((b) =>
      b.addEventListener('click', () => {
        const k = Number(b.dataset.r);
        if (k >= REGIOES.length) this.regiaoFutura = k + 1;
        else {
          this.regiaoFutura = null;
          const rr = REGIOES[k];
          this.mapaVisto = (rr.mapas.find((q) => q.id === this.ctx.mapaAtual) ?? rr.mapas[0]).id;
        }
        this.renderMapa();
      }),
    );
  }
}
