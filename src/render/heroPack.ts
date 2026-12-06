/**
 * PERSONAGEM A PARTIR DE IMAGENS (geradas por IA ou desenhadas).
 *
 * Coloque os arquivos em public/assets/personagem/ com estes nomes:
 *   F_0.png … F_5.png   feminino, um arquivo por penteado (ordem de HAIR_F)
 *   M_0.png … M_5.png   masculino, um arquivo por penteado (ordem de HAIR_M)
 *   F_0_sentado.png …   (opcional) a mesma pessoa sentada
 *   F_0_corpo.png + F_0_braco.png   (opcional) sem o braço da frente + o braço
 *                       sozinho: o jogo gira o braço com a arma na mão
 *   F_0_caindo / _caido / _levantando.png   (opcional) derrota e levantar
 *   Essas imagens vêm na MESMA tela (1184 × 1328) e no mesmo lugar da figura
 *   em pé: o jogo usa a posição delas na tela para encaixar as peças.
 *
 * O jogo faz o resto sozinho:
 *   1. tira o fundo liso (branco ou de qualquer cor única);
 *   2. recorta o personagem e reduz para ~118 px de altura (pixel "HD");
 *   3. troca a cor do cabelo: o cabelo deve vir VERDE-LIMÃO na imagem e
 *      vira a cor que o jogador escolher na criação.
 *
 * Se uma imagem não existir, o jogo usa o desenho provisório por código.
 */
import { ART_H, FEET_Y, drawHeroPixel, POSES } from './heroArt';
import type { Look } from '../core/types';
import { comCache, endereco } from './cacheArte';

const PASTA = 'assets/personagem/';
/** Altura do personagem depois de reduzido (em pixels da imagem). */
const ALTURA = 118;

/** Recorte que lembra onde estava na imagem original. */
export type Recorte = HTMLCanvasElement & { origem?: { x: number; y: number } };

/**
 * Como levar um ponto da imagem original (tela de 1184 × 1328) para a figura
 * reduzida do jogo: mesma escala e mesmo lugar da figura em pé.
 */
interface Mapa {
  /** Escala (pixels do jogo por pixel da imagem original). */
  s: number;
  /** Centro da figura em pé (x) e linha do chão (y), na imagem original. */
  cx: number;
  chao: number;
  /** Largura do "palco" (figura em pé no meio, com espaço para poses deitadas). */
  palco: number;
}

/** Braço móvel: imagem, ponto de giro (ombro) e a pega da arma. Em pixels do jogo. */
export interface BracoArte {
  img: HTMLCanvasElement;
  /** Ombro dentro da imagem do braço (0..1). */
  ancora: { x: number; y: number };
  /** Ombro no corpo, a partir do pé (x a partir do meio). */
  ombro: { x: number; y: number };
  /** Pega da arma, a partir do ombro, na pose da imagem. */
  pega: { x: number; y: number };
  /** Ângulo do braço na imagem (0 = pendurado reto; positivo = para a frente). */
  incl: number;
}

interface Entrada {
  pe: HTMLCanvasElement;
  mapa?: Mapa;
  corpo?: HTMLCanvasElement;
  braco?: BracoArte;
  queda?: { caindo: HTMLCanvasElement; caido: HTMLCanvasElement; levantando: HTMLCanvasElement };
  sentado?: HTMLCanvasElement;
  /** Quadros de caminhada (opcionais): <nome>_andar_1.png … _andar_4.png */
  andar: HTMLCanvasElement[];
  /** Caminhada de costas (subindo na tela): <nome>_costas_andar.png, 4 poses lado a lado */
  costas: HTMLCanvasElement[];
  /** Parado de costas (<nome>_costas.png). */
  costasParado?: HTMLCanvasElement;
  /** Marcas das mãos em cada quadro (se a arte tiver). */
  maosAndar?: Maos[];
  maosCostas?: Maos[];
  maosCostasParado?: Maos;
  maosPe?: Maos;
  /** Poses de golpe com o punho vazio (o jogo põe a arma na pega). */
  golpe?: PoseComPega[];
  arco?: PoseComPega[];
}

/**
 * MARCAS DAS MÃOS: na arte nova, a IA pinta um pontinho MAGENTA (#FF00FF) no meio
 * do punho que segura a arma e um CIANO (#00FFFF) no punho do escudo. O jogo acha
 * os pontos, apaga (pinta com a cor em volta) e prende a arma e o escudo ali em
 * cada quadro. Em pixels do jogo, a partir dos pés (x a partir do meio).
 */
export interface Maos {
  arma?: { x: number; y: number };
  escudo?: { x: number; y: number };
}

/** Acha e apaga as marcas das mãos (coordenadas da própria imagem). */
export function acharMarcas(c: HTMLCanvasElement): Maos {
  const W = c.width;
  const H = c.height;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  const im = g.getImageData(0, 0, W, H);
  const d = im.data;
  const tipo = (k: number): 0 | 1 | 2 => {
    if (d[k + 3] < 120) return 0;
    const r = d[k], gg = d[k + 1], b = d[k + 2];
    if (r > 190 && gg < 110 && b > 190) return 1; // magenta: arma
    if (r < 110 && gg > 180 && b > 180 && Math.abs(gg - b) < 60) return 2; // ciano: escudo
    return 0;
  };
  const soma: [null, { x: number; y: number; n: number }, { x: number; y: number; n: number }] = [null, { x: 0, y: 0, n: 0 }, { x: 0, y: 0, n: 0 }];
  const marcados: number[] = [];
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const k = (y * W + x) * 4;
      const t = tipo(k);
      if (!t) continue;
      const s = soma[t]!;
      s.x += x;
      s.y += y;
      s.n++;
      marcados.push(k);
    }
  if (!marcados.length) return {};
  // Apaga: cada pixel marcado vira a média dos vizinhos não marcados (várias passadas)
  const marca = new Uint8Array(W * H);
  for (const k of marcados) marca[k / 4] = 1;
  for (let passo = 0; passo < 12; passo++) {
    let resta = 0;
    for (const k of marcados) {
      const p = k / 4;
      if (!marca[p]) continue;
      const x = p % W;
      const y = (p - x) / W;
      let r = 0, gg = 0, b = 0, n = 0;
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const xx = x + dx, yy = y + dy;
          if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
          const q = yy * W + xx;
          if (marca[q] || d[q * 4 + 3] < 120) continue;
          r += d[q * 4]; gg += d[q * 4 + 1]; b += d[q * 4 + 2]; n++;
        }
      if (n) {
        d[k] = r / n; d[k + 1] = gg / n; d[k + 2] = b / n;
        marca[p] = 0;
      } else resta++;
    }
    if (!resta) break;
  }
  g.putImageData(im, 0, 0);
  const m: Maos = {};
  if (soma[1].n > 3) m.arma = { x: soma[1].x / soma[1].n, y: soma[1].y / soma[1].n };
  if (soma[2].n > 3) m.escudo = { x: soma[2].x / soma[2].n, y: soma[2].y / soma[2].n };
  return m;
}

/**
 * Âncoras das mãos que vieram com a arte (public/assets/personagem/ancoras-das-maos.json):
 * centro de cada ponto por quadro e as cores originais da luva embaixo dele.
 * Com isso o ponto some sem borrão e a mão fica no lugar exato.
 */
interface PontoAncora { x: number; y: number; raio: number; rgb_original: string }
interface AncoraArquivo { largura_quadro: number; altura: number; quadros: { arma?: PontoAncora; escudo?: PontoAncora }[] }
let ANCORAS: Record<string, AncoraArquivo> = {};

/** Tira os pontos da imagem devolvendo as cores da luva. Devolve as mãos de cada quadro (coordenadas do quadro). */
function limparComAncoras(img: HTMLImageElement, arquivo: string): { c: HTMLCanvasElement; maos: Maos[] } | null {
  const a = ANCORAS[arquivo];
  if (!a) return null;
  const c = document.createElement('canvas');
  c.width = img.width;
  c.height = img.height;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(img, 0, 0);
  const im = g.getImageData(0, 0, c.width, c.height);
  const d = im.data;
  const maos: Maos[] = a.quadros.map((q, n) => {
    const m: Maos = {};
    for (const lado of ['arma', 'escudo'] as const) {
      const p = q[lado];
      if (!p) continue;
      m[lado] = { x: p.x, y: p.y };
      const bin = atob(p.rgb_original);
      const cor = lado === 'arma' ? [255, 0, 255] : [0, 255, 255];
      let k = 0;
      const ox = n * a.largura_quadro;
      for (let y: number = p.y - p.raio; y <= p.y + p.raio; y++)
        for (let x: number = ox + p.x - p.raio; x <= ox + p.x + p.raio; x++) {
          if (x < 0 || y < 0 || x >= c.width || y >= c.height || k + 2 >= bin.length) continue;
          const i = (y * c.width + x) * 4;
          if (d[i] !== cor[0] || d[i + 1] !== cor[1] || d[i + 2] !== cor[2]) continue;
          d[i] = bin.charCodeAt(k++);
          d[i + 1] = bin.charCodeAt(k++);
          d[i + 2] = bin.charCodeAt(k++);
        }
    }
    return m;
  });
  g.putImageData(im, 0, 0);
  return { c, maos };
}

/** Mãos (coordenadas da imagem inteira/do quadro) levadas para dentro do recorte. */
function maosNoRecorte(m: Maos | undefined, r: Recorte): Maos {
  const o = r.origem ?? { x: 0, y: 0 };
  const f = (p?: { x: number; y: number }) => (p ? { x: p.x - o.x, y: p.y - o.y } : undefined);
  return { arma: f(m?.arma), escudo: f(m?.escudo) };
}

/** Leva as marcas (da imagem recortada) para pixels do jogo a partir dos pés, como reduzir() faz. */
function maosReduzidas(m: Maos, recorte: HTMLCanvasElement, alturaFinal: number, pe: number): Maos {
  const s = alturaFinal / recorte.height;
  const larg = Math.max(1, Math.round(recorte.width * s)) + 4;
  const f = (p?: { x: number; y: number }) => (p ? { x: 2 + p.x * s - larg / 2, y: pe - alturaFinal + p.y * s - FEET_Y } : undefined);
  return { arma: f(m.arma), escudo: f(m.escudo) };
}

/** Pose com o punho vazio e onde fica a pega da arma (pixels do jogo, a partir dos pés). */
export interface PoseComPega {
  img: HTMLCanvasElement;
  pega: { x: number; y: number };
}

/**
 * Pega da arma em cada pose, medida na imagem original (tela 1184 × 1328).
 * golpe: preparo, golpe, fim (duas mãos). arco: puxada, soltura (mão da frente).
 */
const PEGAS: Record<string, { golpe: [number, number][]; arco: [number, number][] }> = {
  F_0: { golpe: [[392, 410], [917, 551], [880, 870]], arco: [[902, 566], [902, 566]] },
  M_0: { golpe: [[405, 345], [880, 632], [780, 862]], arco: [[896, 540], [820, 540]] },
};
const pack = new Map<string, Entrada>();

export function carregarImagem(url: string): Promise<HTMLImageElement | null> {
  if (!url) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = endereco(url);
  });
}

/** Procura as 12 imagens (e as sentadas). As que faltarem são ignoradas. */
export async function carregarPacoteHeroi(): Promise<void> {
  try {
    const resp = await fetch(endereco(`${PASTA}ancoras-das-maos.json`));
    if (resp.ok) ANCORAS = await resp.json();
  } catch {
    /* sem âncoras: as marcas são achadas pela cor */
  }
  const tarefas: Promise<void>[] = [];
  for (const sexo of ['F', 'M'])
    for (let estilo = 0; estilo < 6; estilo++) {
      const nome = `${sexo}_${estilo}`;
      tarefas.push(
        comCache(`heroi:${nome}`, [`personagem/${nome}.`, `personagem/${nome}_`, 'personagem/ancoras-das-maos.json'], () => montarEntrada(nome, (pose) => `${PASTA}${nome}${pose ? '_' + pose : ''}.png`)).then((e) => {
          if (e) pack.set(nome, e);
        }),
      );
    }
  await Promise.all(tarefas);
}

/**
 * Monta um personagem a partir dos arquivos. "arq(pose)" diz o arquivo de cada
 * pose ('' = em pé); devolve '' para pose que não existe (não busca nada).
 */
async function montarEntrada(nome: string, arq: (pose: string) => string): Promise<Entrada | null> {
  const pe = await carregarImagem(arq(''));
  if (!pe) return null;
  const sentado = await carregarImagem(arq('sentado'));
  const poses: HTMLCanvasElement[] = [];
  // Caminhada numa imagem só: 4 poses lado a lado (<nome>_andar.png)
  const tiraImg = await carregarImagem(arq('andar'));
  const limpaA = tiraImg ? limparComAncoras(tiraImg, `${nome}_andar.png`) : null;
  const tira = limpaA?.c ?? tiraImg;
  if (tira) {
    const w = Math.floor(tira.width / 4);
    for (let n = 0; n < 4; n++) {
      const c = document.createElement('canvas');
      c.width = w;
      c.height = tira.height;
      c.getContext('2d')!.drawImage(tira, n * w, 0, w, tira.height, 0, 0, w, tira.height);
      poses.push(tirarFundoERecortar(c));
    }
  }
  const marcasAndar = poses.map((r, k) => (limpaA ? maosNoRecorte(limpaA.maos[k], r) : acharMarcas(r)));
  // …ou uma imagem por pose (<nome>_andar_1.png … _andar_4.png)
  for (let n = 1; n <= 4 && !tira; n++) {
    const q = await carregarImagem(arq(`andar_${n}`));
    if (!q) break;
    poses.push(tirarFundoERecortar(q));
  }
  // Todas as poses na MESMA escala (um pé levantado não pode fazer a figura crescer)
  const hMax = Math.max(1, ...poses.map((r) => r.height));
  const andar = poses.map((r) => reduzir(r, Math.round((ALTURA * r.height) / hMax), ART_H, FEET_Y + 1));
  const maosAndar = poses.map((r, k) => maosReduzidas(marcasAndar[k] ?? {}, r, Math.round((ALTURA * r.height) / hMax), FEET_Y + 1));
  const peRecorte = tirarFundoERecortar(pe);
  // Caminhada de costas (opcional), mesma tira de 4 poses e mesma escala da de frente
  const tiraCImg = await carregarImagem(arq('costas_andar'));
  const limpaC = tiraCImg ? limparComAncoras(tiraCImg, `${nome}_costas_andar.png`) : null;
  const tiraC = limpaC?.c ?? tiraCImg;
  const posesC: HTMLCanvasElement[] = [];
  if (tiraC) {
    const w = Math.floor(tiraC.width / 4);
    for (let n = 0; n < 4; n++) {
      const c = document.createElement('canvas');
      c.width = w;
      c.height = tiraC.height;
      c.getContext('2d')!.drawImage(tiraC, n * w, 0, w, tiraC.height, 0, 0, w, tiraC.height);
      posesC.push(tirarFundoERecortar(c));
    }
  }
  const marcasC = posesC.map((r, k) => (limpaC ? maosNoRecorte(limpaC.maos[k], r) : acharMarcas(r)));
  const hMaxC = Math.max(1, ...posesC.map((r) => r.height));
  const costas = posesC.map((r) => reduzir(r, Math.round((ALTURA * r.height) / hMaxC), ART_H, FEET_Y + 1));
  const maosCostas = posesC.map((r, k) => maosReduzidas(marcasC[k], r, Math.round((ALTURA * r.height) / hMaxC), FEET_Y + 1));
  const marcasPe = acharMarcas(peRecorte);
  const e: Entrada = {
    pe: reduzir(peRecorte, ALTURA, ART_H, FEET_Y + 1),
    sentado: sentado ? prepararImagem(sentado, 0.72) : undefined,
    andar,
    costas,
    maosAndar,
    maosCostas,
    maosPe: maosReduzidas(marcasPe, peRecorte, ALTURA, FEET_Y + 1),
  };
  const mapa = mapaDe(peRecorte, pe.width);
  e.mapa = mapa;
  // Peças opcionais (mesma tela e lugar da figura em pé)
  const [corpo, braco, caindo, caido, levantando] = await Promise.all(
    ['corpo', 'braco', 'caindo', 'caido', 'levantando'].map((p) => carregarImagem(arq(p))),
  );
  if (corpo && braco) {
    e.corpo = noPalco(corpo, mapa);
    const r = tirarFundoERecortar(braco);
    const pivo = PIVOS[nome] ?? pivosAutomaticos(r);
    const o = r.origem ?? { x: 0, y: 0 };
    const img = reduzir(r, Math.max(2, Math.round(r.height * mapa.s)));
    e.braco = {
      img,
      ancora: { x: (2 + (pivo.ombroBraco.x - o.x) * mapa.s) / img.width, y: ((pivo.ombroBraco.y - o.y) * mapa.s) / img.height },
      ombro: { x: (pivo.ombroCorpo.x - mapa.cx) * mapa.s, y: (pivo.ombroCorpo.y - mapa.chao) * mapa.s },
      pega: { x: (pivo.pega.x - pivo.ombroBraco.x) * mapa.s, y: (pivo.pega.y - pivo.ombroBraco.y) * mapa.s },
      incl: Math.atan2(pivo.pega.x - pivo.ombroBraco.x, pivo.pega.y - pivo.ombroBraco.y),
    };
  }
  if (caindo && caido && levantando)
    e.queda = { caindo: noPalco(caindo, mapa), caido: noPalco(caido, mapa), levantando: noPalco(levantando, mapa) };
  // Parado de costas e poses de ataque com o punho vazio (opcionais)
  const nomesPose = ['costas', 'golpe1', 'golpe2', 'golpe3', 'arco1', 'arco2'];
  const [costasP, g1, g2, g3, a1, a2] = await Promise.all(nomesPose.map((p) => carregarImagem(arq(p))));
  if (costasP) {
    const maos: Maos = {};
    const limpaP = limparComAncoras(costasP, `${nome}_costas.png`);
    e.costasParado = noPalco(limpaP?.c ?? costasP, mapa, maos, limpaP?.maos[0]);
    e.maosCostasParado = maos;
  }
  const pg = PEGAS[nome];
  const pega = (p: [number, number]) => ({ x: (p[0] - mapa.cx) * mapa.s, y: (p[1] - mapa.chao) * mapa.s });
  if (g1 && g2 && g3 && pg) e.golpe = [g1, g2, g3].map((img, k) => ({ img: noPalco(img, mapa), pega: pega(pg.golpe[k]) }));
  if (a1 && a2 && pg) e.arco = [a1, a2].map((img, k) => ({ img: noPalco(img, mapa), pega: pega(pg.arco[k]) }));
  return e;
}

type Pivos = { ombroCorpo: { x: number; y: number }; ombroBraco: { x: number; y: number }; pega: { x: number; y: number } };

/**
 * Pontos do braço na imagem original (pixels da tela 1184 × 1328), medidos à
 * mão na arte da F_0 (o braço dela veio pendurado reto, fora do lugar).
 * Os outros personagens têm o braço recortado NO LUGAR: os pontos são achados
 * sozinhos (pivosAutomaticos).
 */
const PIVOS: Record<string, Pivos> = {
  F_0: { ombroCorpo: { x: 536, y: 692 }, ombroBraco: { x: 594, y: 561 }, pega: { x: 591, y: 751 } },
};

/**
 * Braço recortado no lugar (mesma posição da figura em pé): o ombro é o meio
 * do topo do braço e a pega é o meio do punho (a ponta mais longe do ombro).
 * Como o braço está no lugar, o ombro no corpo é o mesmo ponto.
 */
export function pivosAutomaticos(r: Recorte): Pivos {
  const o = r.origem ?? { x: 0, y: 0 };
  const W = r.width;
  const H = r.height;
  const d = r.getContext('2d')!.getImageData(0, 0, W, H).data;
  const op = (x: number, y: number) => d[(y * W + x) * 4 + 3] > 120;
  // Ombro: meio das primeiras linhas do braço
  let sx = 0, sy = 0, n = 0;
  const topo = Math.max(1, Math.round(H * 0.08));
  for (let y = 0; y < topo; y++) for (let x = 0; x < W; x++) if (op(x, y)) { sx += x; sy += y; n++; }
  const ombro = n ? { x: sx / n, y: Math.min(sy / n, H * 0.05) } : { x: W / 2, y: 0 };
  // Punho: os pixels mais longe do ombro (último 15% da distância)
  let dMax = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (op(x, y)) dMax = Math.max(dMax, Math.hypot(x - ombro.x, y - ombro.y));
  let px = 0, py = 0, m = 0;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++)
      if (op(x, y) && Math.hypot(x - ombro.x, y - ombro.y) > dMax * 0.82) { px += x; py += y; m++; }
  // Centro do punho: um pouco antes da ponta, na direção do ombro
  const fim = m ? { x: px / m, y: py / m } : { x: W / 2, y: H };
  const pega = { x: fim.x + (ombro.x - fim.x) * 0.06, y: fim.y + (ombro.y - fim.y) * 0.06 };
  const p = { x: o.x + ombro.x, y: o.y + ombro.y };
  return { ombroCorpo: p, ombroBraco: p, pega: { x: o.x + pega.x, y: o.y + pega.y } };
}

function mapaDe(peRecorte: Recorte, larguraTela: number): Mapa {
  const o = peRecorte.origem ?? { x: 0, y: 0 };
  const s = ALTURA / peRecorte.height;
  const cx = o.x + peRecorte.width / 2;
  const meio = Math.max(cx, larguraTela - cx) * s;
  return { s, cx, chao: o.y + peRecorte.height, palco: 2 * Math.ceil(meio) + 4 };
}

/**
 * Põe uma pose (mesma tela da figura em pé) no "palco": mesma escala, figura
 * em pé no meio e o chão na linha dos pés. Assim todas as poses se encaixam.
 */
function noPalco(img: CanvasImageSource & { width: number; height: number }, m: Mapa, maos?: Maos, prontas?: Maos): HTMLCanvasElement {
  const r = tirarFundoERecortar(img);
  const marcas = prontas ? maosNoRecorte(prontas, r) : acharMarcas(r);
  const o = r.origem ?? { x: 0, y: 0 };
  const alt = Math.max(2, Math.round(r.height * m.s));
  const q = reduzir(r, alt);
  const c = document.createElement('canvas');
  c.width = m.palco;
  c.height = ART_H;
  const x = Math.round(m.palco / 2 + (o.x - m.cx) * m.s) - 2;
  const y = Math.round(FEET_Y + 1 + (o.y - m.chao) * m.s);
  c.getContext('2d')!.drawImage(q, x, y);
  if (maos) {
    const s = alt / r.height;
    const f = (p?: { x: number; y: number }) => (p ? { x: x + 2 + p.x * s - m.palco / 2, y: y + p.y * s - FEET_Y } : undefined);
    maos.arma = f(marcas.arma);
    maos.escudo = f(marcas.escudo);
  }
  return c;
}

/**
 * Item de cabeça VESTIDO (public/assets/vestir/<id>_vestido.png e, se houver,
 * <id>_vestido_tras.png): desenhado na mesma tela da F_0, no lugar da cabeça.
 * Devolve as imagens já reduzidas e onde ficam em relação à cabeça da F_0
 * (em pixels do jogo). null se não houver arte vestida para o item.
 */
export interface Vestido {
  frente: HTMLCanvasElement;
  tras?: HTMLCanvasElement;
  /** Canto de cima à esquerda, a partir do centro/topo da cabeça da F_0. */
  dx: number;
  dy: number;
  /** Largura da cabeça da F_0 (para ajustar a outras cabeças). */
  larguraRef: number;
  /** Visto DE COSTAS (<id>_vestido_costas.png, na tela da F_0_costas), se houver. */
  costas?: { img: HTMLCanvasElement; dx: number; dy: number; larguraRef: number };
}
const VESTIDOS = new Map<string, Promise<Vestido | null>>();

export function carregarVestido(id: string): Promise<Vestido | null> {
  let p = VESTIDOS.get(id);
  if (!p) {
    p = (async () => {
      const ref = pack.get('F_0');
      if (!ref?.mapa) return null;
      const [fr, tr] = await Promise.all([carregarImagem(`assets/vestir/${id}_vestido.png`), carregarImagem(`assets/vestir/${id}_vestido_tras.png`)]);
      if (!fr) return null;
      const m = ref.mapa;
      const cab = medirCabeca(ref.pe);
      // Tudo no palco da F_0 e depois recortado junto (frente e trás com o mesmo canto)
      const palcoF = noPalco(fr, m);
      const palcoT = tr ? noPalco(tr, m) : null;
      let x0 = palcoF.width, y0 = palcoF.height, x1 = -1, y1 = -1;
      for (const c of [palcoF, palcoT]) {
        if (!c) continue;
        const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
        for (let y = 0; y < c.height; y++)
          for (let x = 0; x < c.width; x++)
            if (d[(y * c.width + x) * 4 + 3] > 0) {
              if (x < x0) x0 = x;
              if (x > x1) x1 = x;
              if (y < y0) y0 = y;
              if (y > y1) y1 = y;
            }
      }
      if (x1 < 0) return null;
      const corta = (c: HTMLCanvasElement) => {
        const o = document.createElement('canvas');
        o.width = x1 - x0 + 1;
        o.height = y1 - y0 + 1;
        o.getContext('2d')!.drawImage(c, -x0, -y0);
        return o;
      };
      // Cabeça da F_0 medida na figura em pé (largura ART da imagem "pe")
      const centroNoPalco = cab.centro - ref.pe.width / 2 + palcoF.width / 2;
      // De costas: desenhado na tela da F_0_costas (cabeça medida na pose de costas)
      let costas: Vestido['costas'];
      const ic = ref.costasParado ? await carregarImagem(`assets/vestir/${id}_vestido_costas.png`) : null;
      if (ic && ref.costasParado) {
        const pc = noPalco(ic, m);
        const cabC = medirCabeca(ref.costasParado);
        const d = pc.getContext('2d')!.getImageData(0, 0, pc.width, pc.height).data;
        let a0 = pc.width, b0 = pc.height, a1 = -1, b1 = -1;
        for (let y = 0; y < pc.height; y++)
          for (let x = 0; x < pc.width; x++)
            if (d[(y * pc.width + x) * 4 + 3] > 0) {
              if (x < a0) a0 = x;
              if (x > a1) a1 = x;
              if (y < b0) b0 = y;
              if (y > b1) b1 = y;
            }
        if (a1 >= 0) {
          const o = document.createElement('canvas');
          o.width = a1 - a0 + 1;
          o.height = b1 - b0 + 1;
          o.getContext('2d')!.drawImage(pc, -a0, -b0);
          costas = { img: o, dx: a0 - cabC.centro, dy: b0 - cabC.topo, larguraRef: cabC.largura };
        }
      }
      return { frente: corta(palcoF), tras: palcoT ? corta(palcoT) : undefined, dx: x0 - centroNoPalco, dy: y0 - cab.topo, larguraRef: cab.largura, costas };
    })();
    VESTIDOS.set(id, p);
  }
  return p;
}

export function temImagem(look: Look): boolean {
  return pack.has(`${look.sex}_${look.hairStyle}`);
}

// ------------------------------------------------------------------ preparo

/**
 * Tira o fundo liso (a partir das bordas) e recorta a figura. Com "buracos",
 * também tira o fundo preso dentro da figura (itens e monstros).
 */
export function tirarFundoERecortar(img: CanvasImageSource & { width: number; height: number }, buracos = false): Recorte {
  const W = img.width;
  const H = img.height;
  const src = document.createElement('canvas');
  src.width = W;
  src.height = H;
  const sctx = src.getContext('2d', { willReadFrequently: true })!;
  sctx.drawImage(img, 0, 0);
  const data = sctx.getImageData(0, 0, W, H);
  const d = data.data;

  // 1. Fundo: se os cantos já são transparentes, não mexe; senão apaga a cor
  //    do fundo a partir das bordas (só o que está ligado à borda).
  const cantos = [0, W - 1, (H - 1) * W, H * W - 1];
  const jaTransparente = cantos.every((k) => d[k * 4 + 3] < 20);
  if (!jaTransparente) {
    let r = 0;
    let g = 0;
    let b = 0;
    for (const k of cantos) {
      r += d[k * 4] / 4;
      g += d[k * 4 + 1] / 4;
      b += d[k * 4 + 2] / 4;
    }
    const perto = (k: number, tol: number) => {
      const dr = d[k * 4] - r;
      const dg = d[k * 4 + 1] - g;
      const db = d[k * 4 + 2] - b;
      return dr * dr + dg * dg + db * db < tol * tol;
    };
    const visto = new Uint8Array(W * H);
    const pilha: number[] = [];
    for (let x = 0; x < W; x++) pilha.push(x, (H - 1) * W + x);
    for (let y = 0; y < H; y++) pilha.push(y * W, y * W + W - 1);
    while (pilha.length) {
      const k = pilha.pop()!;
      if (visto[k]) continue;
      visto[k] = 1;
      if (!perto(k, 48)) continue;
      d[k * 4 + 3] = 0;
      const x = k % W;
      if (x > 0) pilha.push(k - 1);
      if (x < W - 1) pilha.push(k + 1);
      if (k >= W) pilha.push(k - W);
      if (k < W * (H - 1)) pilha.push(k + W);
    }
    // 1b. Buracos: fundo preso dentro da figura (ex.: entre o arco e a corda).
    //     Só áreas grandes da cor do fundo; brilhos pequenos ficam.
    if (buracos) {
      const minimo = W * H * 0.0012;
      const grupo: number[] = [];
      for (let k0 = 0; k0 < W * H; k0++) {
        if (visto[k0] || !perto(k0, 30)) continue;
        grupo.length = 0;
        pilha.push(k0);
        visto[k0] = 1;
        while (pilha.length) {
          const k = pilha.pop()!;
          grupo.push(k);
          const x = k % W;
          for (const n of [x > 0 ? k - 1 : -1, x < W - 1 ? k + 1 : -1, k >= W ? k - W : -1, k < W * (H - 1) ? k + W : -1]) {
            if (n < 0 || visto[n] || !perto(n, 30)) continue;
            visto[n] = 1;
            pilha.push(n);
          }
        }
        if (grupo.length > minimo) for (const k of grupo) d[k * 4 + 3] = 0;
      }
    }
    // Franja clarinha que sobra em volta da figura
    for (let k = 0; k < W * H; k++) {
      if (d[k * 4 + 3] === 0 || !perto(k, 90)) continue;
      const x = k % W;
      const vizinhoVazio = (x > 0 && d[(k - 1) * 4 + 3] === 0) || (x < W - 1 && d[(k + 1) * 4 + 3] === 0) || (k >= W && d[(k - W) * 4 + 3] === 0) || (k < W * (H - 1) && d[(k + W) * 4 + 3] === 0);
      if (vizinhoVazio) d[k * 4 + 3] = 1; // marca; vira 0 abaixo
    }
    for (let k = 0; k < W * H; k++) if (d[k * 4 + 3] === 1) d[k * 4 + 3] = 0;
    sctx.putImageData(data, 0, 0);
  }

  // 2. Recorte: caixa em volta do que sobrou
  let x0 = W;
  let y0 = H;
  let x1 = -1;
  let y1 = -1;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++)
      if (d[(y * W + x) * 4 + 3] > 40) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
  if (x1 < 0) return src;
  const bw = x1 - x0 + 1;
  const bh = y1 - y0 + 1;
  const recorte: Recorte = document.createElement('canvas');
  recorte.origem = { x: x0, y: y0 };
  recorte.width = bw;
  recorte.height = bh;
  recorte.getContext('2d')!.drawImage(src, x0, y0, bw, bh, 0, 0, bw, bh);
  return recorte;
}

/** Reduz um recorte para a altura pedida (em pixels), com pixels nítidos. */
export function reduzir(recorte: HTMLCanvasElement, alturaFinal: number, alturaTela = alturaFinal + 1, pe = alturaFinal): HTMLCanvasElement {
  const bw = recorte.width;
  const bh = recorte.height;
  const s = alturaFinal / bh;
  let atual = recorte;
  while (atual.width * 0.5 > bw * s && atual.height * 0.5 > alturaFinal) {
    const meio = document.createElement('canvas');
    meio.width = Math.round(atual.width / 2);
    meio.height = Math.round(atual.height / 2);
    const m = meio.getContext('2d')!;
    m.imageSmoothingQuality = 'high';
    m.drawImage(atual, 0, 0, meio.width, meio.height);
    atual = meio;
  }
  const out = document.createElement('canvas');
  const ow = Math.max(1, Math.round(bw * s));
  out.width = ow + 4;
  out.height = alturaTela;
  const octx = out.getContext('2d', { willReadFrequently: true })!;
  octx.imageSmoothingQuality = 'high';
  octx.drawImage(atual, 2, pe - alturaFinal, ow, alturaFinal);

  // Cada pixel fica totalmente opaco ou transparente (visual de pixel art)
  const od = octx.getImageData(0, 0, out.width, out.height);
  for (let k = 3; k < od.data.length; k += 4) od.data[k] = od.data[k] >= 120 ? 255 : 0;
  octx.putImageData(od, 0, 0);
  return out;
}

/** Personagem: os pés ficam na mesma linha do desenho provisório (FEET_Y). */
export function prepararImagem(img: CanvasImageSource & { width: number; height: number }, escala = 1): HTMLCanvasElement {
  return reduzir(tirarFundoERecortar(img), Math.round(ALTURA * escala), ART_H, FEET_Y + 1);
}

// ------------------------------------------------------------------ cor do cabelo

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const dd = max - min;
  const s = l > 0.5 ? dd / (2 - max - min) : dd / (max + min);
  let h = max === r ? (g - b) / dd + (g < b ? 6 : 0) : max === g ? (b - r) / dd + 2 : (r - g) / dd + 4;
  return [h * 60, s, l];
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    const a = s * Math.min(l, 1 - l);
    return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))));
  };
  return [f(0), f(8), f(4)];
}

/** Pinta os pixels verdes (cabelo) com a cor escolhida, mantendo luz e sombra. */
export function pintarCabelo(base: HTMLCanvasElement, cor: string): HTMLCanvasElement {
  const out = document.createElement('canvas');
  out.width = base.width;
  out.height = base.height;
  const ctx = out.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(base, 0, 0);
  const img = ctx.getImageData(0, 0, out.width, out.height);
  const d = img.data;
  const n = parseInt(cor.slice(1), 16);
  const [th, ts, tl] = rgbToHsl((n >> 16) & 255, (n >> 8) & 255, n & 255);
  for (let k = 0; k < d.length; k += 4) {
    if (d[k + 3] === 0) continue;
    const [h, s, l] = rgbToHsl(d[k], d[k + 1], d[k + 2]);
    // Verde do cabelo: do verde-amarelado (48) ao verde-azulado (165). O dourado (fivela, olhos) fica abaixo de 45.
    if (h < 48 || h > 165 || s < 0.16 || l < 0.08) continue;
    // Clareia/escurece em volta da cor escolhida conforme a luz original
    const nl = Math.max(0.05, Math.min(0.97, tl + (l - 0.55) * 1.05));
    const [r, g, b] = hslToRgb(th, Math.min(1, ts * 0.9 + 0.05), nl);
    d[k] = r;
    d[k + 1] = g;
    d[k + 2] = b;
  }
  ctx.putImageData(img, 0, 0);
  return out;
}

// ------------------------------------------------------------------ roupa da classe

/**
 * ROUPA DA CLASSE (public/assets/classes/<classe>_<pose>.png): a roupa vem
 * desenhada no boneco M_0 (frente, andar, costas, costas_andar, corpo, braco).
 * O jogo troca a cabeça do boneco pela do personagem: o cabelo e o rosto
 * continuam os dele, o corpo passa a ser o da roupa.
 */
const POSES_ROUPA = ['andar', 'costas', 'costas_andar', 'corpo', 'braco'];
const ROUPAS = new Map<string, Promise<Entrada | null>>();
const ROUPA_PRONTA = new Map<string, Entrada | null>();

/** Carrega a roupa da classe (uma vez). Resolve true se ela existir. */
export function carregarRoupa(classe: string): Promise<boolean> {
  let p = ROUPAS.get(classe);
  if (!p) {
    p = comCache(`roupa:${classe}`, [`classes/${classe}_`, 'personagem/ancoras-das-maos.json'], () =>
      montarEntrada(`roupa_${classe}`, (pose) =>
        pose === '' ? `assets/classes/${classe}_frente.png` : POSES_ROUPA.includes(pose) ? `assets/classes/${classe}_${pose}.png` : '',
      ),
    ).catch(() => null);
    p.then((e) => ROUPA_PRONTA.set(classe, e));
    ROUPAS.set(classe, p);
  }
  return p.then((e) => !!e);
}

/** A roupa já foi carregada (com ou sem arte)? */
export function roupaCarregada(classe: string): boolean {
  return ROUPA_PRONTA.has(classe);
}

/** Pixel do cabelo (verde-limão, antes de pintar): mesma regra de pintarCabelo. */
function ehCabelo(r: number, g: number, b: number): boolean {
  const [h, s, l] = rgbToHsl(r, g, b);
  return h >= 48 && h <= 165 && s >= 0.16 && l >= 0.08;
}

/** Pescoço: a linha mais estreita (sem contar o cabelo) entre o queixo e os ombros. */
function medirPescoco(c: HTMLCanvasElement): number {
  const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
  let topo = -1;
  let base = c.height - 1;
  const larg: number[] = [];
  for (let y = 0; y < c.height; y++) {
    let a = -1;
    let b = -1;
    let qualquer = false;
    for (let x = 0; x < c.width; x++) {
      const k = (y * c.width + x) * 4;
      if (d[k + 3] < 120) continue;
      qualquer = true;
      if (ehCabelo(d[k], d[k + 1], d[k + 2])) continue;
      if (a < 0) a = x;
      b = x;
    }
    if (qualquer && topo < 0) topo = y;
    if (qualquer) base = y;
    larg.push(a < 0 ? 0 : b - a + 1);
  }
  const H = base - topo;
  let melhor = topo + Math.round(H * 0.36);
  let menor = Infinity;
  for (let y = topo + Math.round(H * 0.26); y <= topo + Math.round(H * 0.46); y++)
    if (larg[y] > 0 && larg[y] < menor) {
      menor = larg[y];
      melhor = y;
    }
  return melhor - topo;
}


/**
 * Junta o corpo da roupa (abaixo do pescoço) com a cabeça do personagem.
 * De frente, o cabelo comprido fica atrás do corpo; de costas, por cima.
 */
function trocarCabeca(roupa: HTMLCanvasElement, pessoa: HTMLCanvasElement, pescR: number, pescP: number, costas: boolean): HTMLCanvasElement {
  const cabR = medirCabeca(roupa);
  const cabP = medirCabeca(pessoa);
  const corteR = cabR.topo + pescR;
  const corteP = cabP.topo + pescP;
  // Leva a cabeça do personagem para o lugar da cabeça do boneco
  const dx = Math.round(cabR.centro - cabP.centro);
  const dy = corteR - corteP;
  const out = document.createElement('canvas');
  out.width = roupa.width;
  out.height = roupa.height;
  const ctx = out.getContext('2d', { willReadFrequently: true })!;
  // Só o cabelo do personagem abaixo do pescoço (cabelo comprido)
  const so = (fonte: HTMLCanvasElement, y0: number, y1: number, filtro?: (r: number, g: number, b: number) => boolean) => {
    const c = document.createElement('canvas');
    c.width = fonte.width;
    c.height = fonte.height;
    const cc = c.getContext('2d', { willReadFrequently: true })!;
    cc.drawImage(fonte, 0, 0);
    const img = cc.getImageData(0, 0, c.width, c.height);
    const d = img.data;
    for (let y = 0; y < c.height; y++)
      for (let x = 0; x < c.width; x++) {
        const k = (y * c.width + x) * 4;
        if (y < y0 || y > y1 || (filtro && !filtro(d[k], d[k + 1], d[k + 2]))) d[k + 3] = 0;
      }
    cc.putImageData(img, 0, 0);
    return c;
  };
  const cabeloBaixo = so(pessoa, corteP + 1, pessoa.height, ehCabelo);
  const corpo = so(roupa, corteR + 1, roupa.height);
  const cabeca = so(pessoa, 0, corteP);
  if (!costas) ctx.drawImage(cabeloBaixo, dx, dy);
  ctx.drawImage(corpo, 0, 0);
  ctx.drawImage(cabeca, dx, dy);
  if (costas) ctx.drawImage(cabeloBaixo, dx, dy);
  return out;
}

const VESTIDAS = new Map<string, Entrada>();

/** O personagem (entrada "base") com a roupa da classe. null se a roupa não tiver arte (ou ainda não carregou). */
function vestirRoupa(chave: string, base: Entrada, classe: string): Entrada | null {
  const r = ROUPA_PRONTA.get(classe);
  if (!r) {
    if (!ROUPAS.has(classe)) void carregarRoupa(classe);
    return null;
  }
  const id = `${chave}|${classe}`;
  const pronta = VESTIDAS.get(id);
  if (pronta) return pronta;
  const pescR = medirPescoco(r.pe);
  const pescP = medirPescoco(base.pe);
  const frente = (roupa: HTMLCanvasElement, pessoa: HTMLCanvasElement) => trocarCabeca(roupa, pessoa, pescR, pescP, false);
  const tras = (roupa: HTMLCanvasElement, pessoa: HTMLCanvasElement) => trocarCabeca(roupa, pessoa, pescR, pescP, true);
  // Cabeça de costas: a da caminhada de costas do personagem (ou a de frente, se não tiver)
  const pessoaCostas = base.costasParado ?? base.costas[0] ?? base.pe;
  const pe = frente(r.pe, base.pe);
  const e: Entrada = {
    pe,
    mapa: r.mapa,
    andar: r.andar.length ? r.andar.map((q, k) => frente(q, base.andar[k] ?? base.pe)) : [],
    costas: r.costas.map((q, k) => tras(q, base.costas[k] ?? pessoaCostas)),
    costasParado: r.costasParado ? tras(r.costasParado, pessoaCostas) : undefined,
    maosAndar: r.maosAndar,
    maosCostas: r.maosCostas,
    maosCostasParado: r.maosCostasParado,
    maosPe: r.maosPe,
    // Sem arte da roupa sentada/caindo: a figura de pé achatada e as quedas do personagem
    sentado: undefined,
    queda: base.queda,
    corpo: r.corpo && r.braco ? frente(r.corpo, base.corpo ?? base.pe) : undefined,
    braco: r.corpo && r.braco ? r.braco : undefined,
  };
  VESTIDAS.set(id, e);
  return e;
}

// ------------------------------------------------------------------ quadros

function deslocado(base: HTMLCanvasElement, dy: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = base.width;
  c.height = base.height;
  c.getContext('2d')!.drawImage(base, 0, dy);
  return c;
}

/** Sem imagem de sentado: a figura em pé, achatada um pouco (provisório). */
function sentadoFalso(base: HTMLCanvasElement): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = base.width;
  c.height = base.height;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  const h = Math.round(base.height * 0.84);
  ctx.drawImage(base, 0, 0, base.width, base.height, 0, base.height - h, base.width, h);
  return c;
}

/**
 * Quadros do personagem: parado, caminhada (pode ser vazia: aí o jogo anima a
 * figura parada com um balanço) e sentado.
 */
export interface QuadrosHeroi {
  parado: HTMLCanvasElement;
  andar: HTMLCanvasElement[];
  /** Caminhada de costas (vazia se não houver arte). */
  costas: HTMLCanvasElement[];
  costasParado?: HTMLCanvasElement;
  /** Marcas das mãos (pixels do jogo, a partir dos pés), quando a arte tiver. */
  maosAndar?: Maos[];
  maosCostas?: Maos[];
  maosCostasParado?: Maos;
  maosPe?: Maos;
  golpe?: PoseComPega[];
  arco?: PoseComPega[];
  sentado: HTMLCanvasElement;
  /** Corpo sem o braço da frente + o braço (só quem tem a arte). */
  corpo?: HTMLCanvasElement;
  braco?: BracoArte;
  queda?: { caindo: HTMLCanvasElement; caido: HTMLCanvasElement; levantando: HTMLCanvasElement };
}

/** Quadros a partir das imagens. null se não houver imagem para esse sexo + penteado. */
export function quadrosDaImagem(look: Look): QuadrosHeroi | null {
  const base = pack.get(`${look.sex}_${look.hairStyle}`);
  if (!base) return null;
  const e = (look.roupa && vestirRoupa(`${look.sex}_${look.hairStyle}`, base, look.roupa)) || base;
  const pe = pintarCabelo(e.pe, look.hairColor);
  const sentado = e.sentado ? pintarCabelo(e.sentado, look.hairColor) : sentadoFalso(pe);
  const cor = (c: HTMLCanvasElement) => pintarCabelo(c, look.hairColor);
  return {
    parado: pe,
    andar: e.andar.map(cor),
    costas: e.costas.map(cor),
    costasParado: e.costasParado ? cor(e.costasParado) : undefined,
    maosAndar: e.maosAndar,
    maosCostas: e.maosCostas,
    maosCostasParado: e.maosCostasParado,
    maosPe: e.maosPe,
    golpe: e.golpe?.map((p) => ({ img: cor(p.img), pega: p.pega })),
    arco: e.arco?.map((p) => ({ img: cor(p.img), pega: p.pega })),
    sentado,
    corpo: e.corpo ? cor(e.corpo) : undefined,
    braco: e.braco ? { ...e.braco, img: cor(e.braco.img) } : undefined,
    queda: e.queda ? { caindo: cor(e.queda.caindo), caido: cor(e.queda.caido), levantando: cor(e.queda.levantando) } : undefined,
  };
}

/** Quadros do personagem: das imagens, se existirem; senão, do desenho provisório. */
export function quadrosDoHeroi(look: Look): QuadrosHeroi {
  const q = quadrosDaImagem(look);
  if (q) return q;
  const poses = POSES.map((pose) => drawHeroPixel(look, pose));
  return { parado: poses[0], andar: poses.slice(0, 4), costas: [], sentado: poses[4] };
}

/**
 * Onde fica a cabeça na figura parada (em pixels da imagem): topo do cabelo,
 * centro e largura. Serve para pôr chapéus e elmos no lugar certo em cada
 * penteado.
 */
export function medirCabeca(c: HTMLCanvasElement): { topo: number; centro: number; largura: number } {
  const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
  const opaco = (x: number, y: number) => d[(y * c.width + x) * 4 + 3] > 120;
  let topo = 0;
  achar: for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (opaco(x, y)) { topo = y; break achar; }
  // Largura da cabeça (com o cabelo) um pouco abaixo do topo
  const faixa = (y: number) => {
    let a = -1, b = -1;
    for (let x = 0; x < c.width; x++) if (opaco(x, y)) { if (a < 0) a = x; b = x; }
    return [a, b];
  };
  let esq = c.width, dir = 0;
  for (let y = topo + 6; y < Math.min(c.height, topo + 22); y++) {
    const [a, b] = faixa(y);
    if (a >= 0) { esq = Math.min(esq, a); dir = Math.max(dir, b); }
  }
  return { topo, centro: (esq + dir) / 2, largura: Math.max(10, dir - esq) };
}

/** Rosto do personagem (para o quadro de perfil), como data URL nítida. */
export function retratoDoHeroi(look: Look): string {
  const base = quadrosDoHeroi(look).parado;
  const m = medirCabeca(base);
  const lado = Math.round(m.largura * 1.25);
  const x0 = Math.round(m.centro - lado / 2);
  const y0 = Math.max(0, m.topo - 2);
  const k = 4;
  const c = document.createElement('canvas');
  c.width = c.height = lado * k;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(base, x0, y0, lado, lado, 0, 0, lado * k, lado * k);
  return c.toDataURL();
}

const CORPOS = new Map<string, string>();
/** Corpo inteiro do personagem parado (para a arena), como data URL nítida. */
export function corpoDoHeroi(look: Look): string {
  const chave = JSON.stringify(look);
  const pronto = CORPOS.get(chave);
  if (pronto) return pronto;
  const url = quadrosDoHeroi(look).parado.toDataURL();
  CORPOS.set(chave, url);
  return url;
}
