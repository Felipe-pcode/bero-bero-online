/**
 * Registro de imagens. O jogo pede uma imagem pelo NOME (ex.: "deco.tree").
 * Se src/data/assets.json disser "procedural", a imagem é gerada por código.
 * Se apontar para PNGs, carrega os arquivos. A lógica do jogo nunca sabe
 * de onde a imagem veio, então trocar a arte não mexe em nada além disso.
 */
import { Assets, CanvasSource, Texture } from 'pixi.js';
import manifest from '../data/assets.json';
import * as art from './art';
import type { PixelCanvas } from './pixel';
import { upscale } from './heroArt';
import { carregarImagem, carregarPacoteHeroi, carregarVestido, medirCabeca, quadrosDoHeroi, reduzir, tirarFundoERecortar } from './heroPack';
import { comCache } from './cacheArte';
import { FEET_Y } from './heroArt';
import type { Look } from '../core/types';
import { MONSTROS } from '../core/farm';
import { ITENS, tipoDoItem } from '../core/items';

/** Tamanho do pixel do personagem no mundo: 0,5 = pixels com metade do tamanho dos do cenário ("pixel HD"). */
export const HERO_PIXEL = 0.5;

type Generator = (variant: number) => PixelCanvas;

/** Quantas variações cada arte procedural tem e como gerar cada uma. */
const PROCEDURAL: Record<string, { count: number; gen: Generator }> = {
  'deco.tree': { count: 6, gen: art.tree },
  'deco.bush': { count: 4, gen: art.bush },
  'deco.flower': { count: art.FLOWER_COLORS.length, gen: art.flower },
  'deco.tuft': { count: 4, gen: art.tuft },
  'deco.rock': { count: 3, gen: art.rock },
  'deco.mushroom': { count: 2, gen: art.mushroom },
  'mob.slime': { count: art.SLIME_COLORS.length, gen: art.slime },
  'fx.petal': { count: 2, gen: art.petal },
};

const cache = new Map<string, Texture[]>();

/**
 * Imagens de IA achadas SÓ PELO NOME do arquivo (sem editar nada):
 * public/assets/<arquivo>_1.png, _2.png … O jogo tira o fundo, recorta e
 * reduz para a altura indicada (em pixels do mundo; os pixels ficam com
 * metade do tamanho dos do chão, como o personagem).
 */
const POR_NOME: Record<string, { arquivo: string; altura: number; max: number }> = {
  'deco.tree': { arquivo: 'cenario/arvore', altura: 62, max: 6 },
  'deco.bush': { arquivo: 'cenario/arbusto', altura: 18, max: 4 },
  'deco.rock': { arquivo: 'cenario/pedra', altura: 11, max: 3 },
  'deco.mushroom': { arquivo: 'cenario/cogumelo', altura: 10, max: 2 },
  // Slime de IA: ~metade da altura do personagem (62)
  'mob.slime': { arquivo: 'monstros/slime', altura: 30, max: 3 },
};

function texturaHD(c: HTMLCanvasElement): Texture {
  return new Texture({ source: new CanvasSource({ resource: upscale(c, 4), resolution: 4 / HERO_PIXEL, scaleMode: 'linear' }) });
}

async function carregarPorNome(): Promise<void> {
  await Promise.all(
    Object.entries(POR_NOME).map(async ([key, o]) => {
      // Imagens já reduzidas (guardadas no navegador depois da 1ª vez: mesmos pixels)
      const prontas = await comCache(`nome:${key}`, [`${o.arquivo}_`], async () => {
        const lista: HTMLCanvasElement[] = [];
        for (let n = 1; n <= o.max; n++) {
          const img = await carregarImagem(`assets/${o.arquivo}_${n}.png`);
          if (!img) break;
          lista.push(reduzir(tirarFundoERecortar(img), Math.round(o.altura / HERO_PIXEL)));
        }
        return lista;
      }, String(o.altura));
      const achadas = prontas.map(texturaHD);
      if (key === 'mob.slime') SLIME_CANVAS.push(...prontas);
      if (achadas.length) cache.set(key, achadas);
    }),
  );
}
const SLIME_CANVAS: HTMLCanvasElement[] = [];
const MONSTRO_CANVAS = new Map<string, HTMLCanvasElement>();
const RETRATOS = new Map<string, string>();

/**
 * Imagem do monstro para os painéis em HTML (data URL), já com a cor
 * provisória quando ele ainda usa o slime pintado. null se não houver imagem.
 */
export function retratoDoMonstro(id: string): string | null {
  const pronto = RETRATOS.get(id);
  if (pronto) return pronto;
  const m = MONSTROS[id];
  if (!m) return null;
  if (m.alturaArte && !PRONTOS.has(id)) {
    // Arte ainda não carregada (é carregada só quando precisa): busca e avisa
    void garantirMonstros([id]).then(() => aoCarregarRetrato?.());
    return null;
  }
  const propria = MONSTRO_CANVAS.get(id);
  const base = propria ?? SLIME_CANVAS[m.variante % Math.max(1, SLIME_CANVAS.length)];
  if (!base) return null;
  const c = document.createElement('canvas');
  c.width = base.width;
  c.height = base.height;
  const ctx = c.getContext('2d')!;
  ctx.drawImage(base, 0, 0);
  if (!propria && m.tinta) {
    // Mesma conta do "tint" da tela: multiplica pela cor, mantendo o recorte
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = m.tinta;
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.globalCompositeOperation = 'destination-in';
    ctx.drawImage(base, 0, 0);
  }
  const url = c.toDataURL();
  RETRATOS.set(id, url);
  return url;
}
/**
 * Monstros com arte própria: public/assets/monstros/<id do monstro>.png
 * (ex.: cogumelo_saltitante.png). Só para monstros com "alturaArte" em
 * monsters.json. Se o arquivo não existir, o monstro usa o slime pintado.
 */
const MONSTRO_ARTE = new Map<string, Texture>();
/**
 * Poses do monstro (opcional): public/assets/monstros/<id>_anim.png, 4 poses lado
 * a lado: parado, agachado (antes e depois do pulo), no ar, machucado.
 */
const MONSTRO_ANIM = new Map<string, Texture[]>();
/** Monstros cuja arte já foi buscada (com ou sem arte própria). */
const PRONTOS = new Set<string>();
const BUSCANDO = new Map<string, Promise<void>>();
/** Chamado quando chega a arte de um monstro que um painel pediu (para redesenhar o painel). */
let aoCarregarRetrato: (() => void) | null = null;
export function quandoChegarRetrato(f: () => void): void {
  aoCarregarRetrato = f;
}

/** A arte do monstro já foi buscada? */
export function monstroPronto(id: string): boolean {
  return PRONTOS.has(id);
}

/**
 * Busca a arte dos monstros pedidos (só os que faltam). A arte é carregada só
 * quando precisa: os do mapa atual na abertura, os outros quando aparecem.
 */
export function garantirMonstros(ids: string[]): Promise<void> {
  return Promise.all(
    [...new Set(ids)].map((id) => {
      let p = BUSCANDO.get(id);
      if (!p) {
        const m = MONSTROS[id];
        p = m ? carregarMonstro(m).catch(() => undefined).then(() => void PRONTOS.add(id)) : Promise.resolve(void PRONTOS.add(id));
        BUSCANDO.set(id, p);
      }
      return p;
    }),
  ).then(() => undefined);
}

async function carregarMonstro(m: (typeof MONSTROS)[string]): Promise<void> {
  // Imagens já reduzidas (guardadas no navegador depois da 1ª vez: mesmos pixels)
  const pronto = await comCache(`monstro:${m.id}`, [`monstros/${m.id}.`, `monstros/${m.id}_anim.`], () => prepararMonstro(m), String(m.alturaArte ?? ''));
  if (!pronto) return;
  if (pronto.arte) MONSTRO_ARTE.set(m.id, texturaHD(pronto.arte));
  if (pronto.painel) MONSTRO_CANVAS.set(m.id, pronto.painel);
  if (pronto.anim) MONSTRO_ANIM.set(m.id, pronto.anim.map(texturaHD));
}

/** Recorta e reduz a arte de um monstro (parado, painel e as 4 poses). null se faltar a imagem. */
async function prepararMonstro(m: (typeof MONSTROS)[string]): Promise<{ arte?: HTMLCanvasElement; painel?: HTMLCanvasElement; anim?: HTMLCanvasElement[] } | null> {
        const r: { arte?: HTMLCanvasElement; painel?: HTMLCanvasElement; anim?: HTMLCanvasElement[] } = {};
        // Slimes do começo (sem "alturaArte") usam os slime_N.png: só as poses são deles
        if (m.alturaArte) {
          const img = await carregarImagem(`assets/monstros/${m.id}.png`);
          if (!img) return null;
          // Para o painel, uma versão um pouco maior (fica nítida no HTML)
          const recorte = tirarFundoERecortar(img, true);
          r.arte = reduzir(recorte, Math.round(m.alturaArte / HERO_PIXEL));
          r.painel = reduzir(recorte, 96);
        }
        const tira = await carregarImagem(`assets/monstros/${m.id}_anim.png`);
        if (tira) {
          const w = Math.floor(tira.width / 4);
          const partes = [0, 1, 2, 3].map((n) => {
            const c = document.createElement('canvas');
            c.width = w;
            c.height = tira.height;
            c.getContext('2d')!.drawImage(tira, n * w, 0, w, tira.height, 0, 0, w, tira.height);
            return tirarFundoERecortar(c, true);
          });
          // Mesma escala em todas: o primeiro quadro tem a altura do monstro
          const alt = (m.alturaArte ?? POR_NOME['mob.slime'].altura) / HERO_PIXEL;
          r.anim = partes.map((p) => reduzir(p, Math.max(2, Math.round((alt * p.height) / partes[0].height))));
        }
        return r;
}

/** Poses desenhadas do monstro (parado, agachado, no ar, machucado), se existirem. */
export function posesDoMonstro(id: string): Texture[] | undefined {
  return MONSTRO_ANIM.get(id);
}

/** A arte própria do monstro, se ela existir. */
export function arteDoMonstro(id: string): Texture | undefined {
  return MONSTRO_ARTE.get(id);
}

const files = manifest as unknown as Record<string, string | string[]>;

/**
 * Carrega as imagens da abertura: personagens, slimes e a arte dos monstros
 * pedidos (os do mapa atual). Os outros monstros vêm depois (garantirMonstros).
 */
export async function loadAssets(monstros: string[] = []): Promise<void> {
  await Promise.all([carregarPacoteHeroi(), carregarPorNome(), garantirMonstros(monstros)]);
  for (const [key, value] of Object.entries(files)) {
    if (key.startsWith('_') || value === 'procedural') continue;
    const list = Array.isArray(value) ? value : [value];
    const textures: Texture[] = [];
    for (const path of list) {
      const t = await Assets.load<Texture>(path);
      t.source.scaleMode = 'nearest';
      textures.push(t);
    }
    cache.set(key, textures);
  }
}

/** Todas as variações de uma imagem. */
export function textures(key: string): Texture[] {
  let list = cache.get(key);
  if (!list) {
    const p = PROCEDURAL[key];
    if (!p) throw new Error(`Imagem desconhecida: ${key}`);
    list = Array.from({ length: p.count }, (_, i) => p.gen(i).toTexture());
    cache.set(key, list);
  }
  return list;
}

/** Uma variação específica (o número dá a volta se passar do total). */
export function tex(key: string, variant = 0): Texture {
  const list = textures(key);
  return list[((variant % list.length) + list.length) % list.length];
}

/** Carrega uma imagem inteira (mapa pintado). Devolve null se não existir. */
export async function carregarPintura(caminho: string): Promise<Texture | null> {
  const img = await carregarImagem(caminho);
  if (!img) return null;
  return new Texture({ source: new CanvasSource({ resource: imagemParaCanvas(img), scaleMode: 'linear', autoGenerateMipmaps: true }) });
}

function imagemParaCanvas(img: HTMLImageElement): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = img.width;
  c.height = img.height;
  c.getContext('2d')!.drawImage(img, 0, 0);
  return c;
}

/** A imagem de arquivo que substitui uma arte, se houver. */
export function fileOverride(key: string): Texture | undefined {
  return cache.get(key)?.[0];
}

const EQUIP_TEX = new Map<string, Promise<Texture | null>>();

/**
 * Imagem de um equipamento para usar NO PERSONAGEM (arma, escudo, chapéu).
 * Usa o mesmo desenho do ícone (public/assets/icones/<id>.png ou o ícone
 * geral do tipo). "tamanho" é o lado maior em unidades do mundo; com
 * "porLargura", é a largura (chapéus).
 */
export function texturaDoEquip(id: string, tamanho: number, porLargura = false, semTeto = false): Promise<Texture | null> {
  const chave = `${id}:${tamanho}:${porLargura}:${semTeto}`;
  let p = EQUIP_TEX.get(chave);
  if (!p) {
    p = (async () => {
      const d = ITENS[id];
      if (!d) return null;
      const t = tipoDoItem(d);
      const img = (await carregarImagem(`assets/icones/${id}.png`)) ?? (t ? await carregarImagem(`assets/icones/tipo_${t}.png`) : null);
      if (!img) return null;
      const recorte = tirarFundoERecortar(img, true);
      const lado = tamanho / HERO_PIXEL;
      // Chapéus: pela largura, mas sem ficar mais altos que 70% da largura (coroas altas)
      const altura = porLargura ? Math.min((lado * recorte.height) / recorte.width, semTeto ? Infinity : lado * 0.7) : (lado * recorte.height) / Math.max(recorte.width, recorte.height);
      return texturaHD(reduzir(recorte, Math.max(4, Math.round(altura))));
    })();
    EQUIP_TEX.set(chave, p);
  }
  return p;
}

/** Item de cabeça VESTIDO (arte própria), em unidades do mundo. */
export interface VestidoTex {
  frente: Texture;
  tras?: Texture;
  /** Versão de costas (com a medida da cabeça de costas). */
  costas?: { tex: Texture; dx: number; dy: number; larguraRef: number };
  /** Canto de cima à esquerda, a partir do centro/topo da cabeça de referência. */
  dx: number;
  dy: number;
  larguraRef: number;
}
const VESTIDO_TEX = new Map<string, Promise<VestidoTex | null>>();

/** Arte vestida do item de cabeça (public/assets/vestir/), ou null se não houver. */
export function texturaVestido(id: string): Promise<VestidoTex | null> {
  let p = VESTIDO_TEX.get(id);
  if (!p) {
    p = carregarVestido(id).then((v) =>
      v
        ? {
            frente: texturaHD(v.frente),
            tras: v.tras ? texturaHD(v.tras) : undefined,
            dx: v.dx * HERO_PIXEL,
            dy: v.dy * HERO_PIXEL,
            larguraRef: v.larguraRef * HERO_PIXEL,
            costas: v.costas
              ? { tex: texturaHD(v.costas.img), dx: v.costas.dx * HERO_PIXEL, dy: v.costas.dy * HERO_PIXEL, larguraRef: v.costas.larguraRef * HERO_PIXEL }
              : undefined,
          }
        : null,
    );
    VESTIDO_TEX.set(id, p);
  }
  return p;
}

export interface CabecaMedida {
  topo: number;
  centro: number;
  largura: number;
}

export interface PoseTex {
  tex: Texture;
  pega: { x: number; y: number };
  cabeca: CabecaMedida;
}

export interface MaosMundo {
  arma?: { x: number; y: number };
  escudo?: { x: number; y: number };
}
const maosMundo = (m?: { arma?: { x: number; y: number }; escudo?: { x: number; y: number } }): MaosMundo | undefined => {
  if (!m || (!m.arma && !m.escudo)) return undefined;
  const f = (p?: { x: number; y: number }) => (p ? { x: p.x * HERO_PIXEL, y: p.y * HERO_PIXEL } : undefined);
  return { arma: f(m.arma), escudo: f(m.escudo) };
};

export interface TexturasHeroi {
  parado: Texture;
  andar: Texture[];
  /** Caminhada de costas (vazia se não houver arte). */
  costas: Texture[];
  cabecaCostas: CabecaMedida[];
  costasParado?: Texture;
  cabecaCostasParado?: CabecaMedida;
  /** Onde ficam a mão da arma e a do escudo em cada quadro (unidades do mundo, a partir dos pés), se a arte marcar. */
  maosAndar: (MaosMundo | undefined)[];
  maosCostas: (MaosMundo | undefined)[];
  maosCostasParado?: MaosMundo;
  maosParado?: MaosMundo;
  /** Poses de ataque (punho vazio) e a pega da arma em cada uma (unidades do mundo, a partir dos pés). */
  poseGolpe?: PoseTex[];
  poseArco?: PoseTex[];
  sentado: Texture;
  /** Cabeça na figura parada, em unidades do mundo a partir dos pés. */
  cabeca: CabecaMedida;
  /** Cabeça em cada quadro da caminhada e sentado (o chapéu acompanha). */
  cabecaAndar: CabecaMedida[];
  cabecaSentado: CabecaMedida;
  /** Corpo sem o braço da frente e o braço móvel (em unidades do mundo). */
  rig?: {
    corpo: Texture;
    braco: Texture;
    ancora: { x: number; y: number };
    ombro: { x: number; y: number };
    pega: { x: number; y: number };
    incl: number;
  };
  queda?: { caindo: Texture; caido: Texture; levantando: Texture };
}

/** Medida da cabeça em unidades do mundo, a partir dos pés (x a partir do meio). */
function cabecaEmMundo(c: HTMLCanvasElement): CabecaMedida {
  const m = medirCabeca(c);
  return { topo: (m.topo - FEET_Y) * HERO_PIXEL, centro: (m.centro - c.width / 2) * HERO_PIXEL, largura: m.largura * HERO_PIXEL };
}

/** Quadros do personagem (parado, caminhada, sentado) e a medida da cabeça. */
export function heroFrames(look: Look): TexturasHeroi {
  const q = quadrosDoHeroi(look);
  const b = q.braco;
  // Amplia 4× sem borrar e depois mostra em escala: pixels nítidos em qualquer zoom
  return {
    parado: texturaHD(q.parado),
    andar: q.andar.map(texturaHD),
    costas: q.costas.map(texturaHD),
    cabecaCostas: q.costas.map(cabecaEmMundo),
    costasParado: q.costasParado ? texturaHD(q.costasParado) : undefined,
    cabecaCostasParado: q.costasParado ? cabecaEmMundo(q.costasParado) : undefined,
    maosAndar: (q.maosAndar ?? []).map(maosMundo),
    maosCostas: (q.maosCostas ?? []).map(maosMundo),
    maosCostasParado: maosMundo(q.maosCostasParado),
    maosParado: maosMundo(q.maosPe),
    poseGolpe: q.golpe?.map((p) => ({ tex: texturaHD(p.img), pega: { x: p.pega.x * HERO_PIXEL, y: p.pega.y * HERO_PIXEL }, cabeca: cabecaEmMundo(p.img) })),
    poseArco: q.arco?.map((p) => ({ tex: texturaHD(p.img), pega: { x: p.pega.x * HERO_PIXEL, y: p.pega.y * HERO_PIXEL }, cabeca: cabecaEmMundo(p.img) })),
    sentado: texturaHD(q.sentado),
    cabeca: cabecaEmMundo(q.parado),
    cabecaAndar: q.andar.map(cabecaEmMundo),
    cabecaSentado: cabecaEmMundo(q.sentado),
    rig:
      q.corpo && b
        ? {
            corpo: texturaHD(q.corpo),
            braco: texturaHD(b.img),
            ancora: b.ancora,
            ombro: { x: b.ombro.x * HERO_PIXEL, y: b.ombro.y * HERO_PIXEL },
            pega: { x: b.pega.x * HERO_PIXEL, y: b.pega.y * HERO_PIXEL },
            incl: b.incl,
          }
        : undefined,
    queda: q.queda ? { caindo: texturaHD(q.queda.caindo), caido: texturaHD(q.queda.caido), levantando: texturaHD(q.queda.levantando) } : undefined,
  };
}
