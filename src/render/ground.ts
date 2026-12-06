/**
 * Desenha o chão inteiro do mapa numa imagem só (grama, caminho de terra e a
 * borda de "ilha flutuante"). Uma imagem única não tem emendas entre tiles e
 * pode ser trocada depois por um fundo pintado (chave "ground.<id>").
 */
import { Sprite, Texture } from 'pixi.js';
import { hash2, smoothNoise } from '../core/rng';
import { hex, pixelTexture } from './pixel';
import { TILE_H, TILE_W, toTile } from './iso';
import { fileOverride } from './assets';
import type { CenarioDef } from './cenario';

export interface MapDef {
  id: string;
  nome: string;
  largura: number;
  altura: number;
  semente: number;
  caminho: { amplitude: number; frequencia: number; largura: number };
  decoracao: Record<string, number>;
  slimes: number;
  nivelRecomendado: string;
  /** Uma frase sobre o mapa (aparece no Mapa do mundo). */
  descricao?: string;
  monstros: { id: string; peso: number }[];
  /** Mini Boss do mapa (o 5º mapa de cada região tem um). */
  miniBoss?: { id: string; chance: number };
  /**
   * Mapa PINTADO (opcional): uma imagem inteira no lugar da ilha por código.
   * escala = tamanho da imagem no mundo (0,65 = 65%); centro = ponto da imagem
   * (em fração de 0 a 1) que fica no meio da área onde se anda.
   */
  pintado?: {
    imagem: string;
    escala: number;
    centro: [number, number];
    /** Imagem usada enquanto a do mapa não existe, recolorida por matiz/brilho. */
    reserva?: string;
    matiz?: number;
    brilho?: number;
  };
  /** Ligado pelo jogo quando a imagem pintada foi carregada (não há caminho por código). */
  semCaminho?: boolean;
  /**
   * MAPA GRANDE (como num MMORPG: maior que a tela, a câmera acompanha).
   * largura/altura em unidades do mundo (a tela mostra ~750 x 560).
   * monstros = quantos ficam espalhados. zonas = centro (0..1) da caça de cada tipo.
   * covil = onde o Mini Boss aparece.
   */
  grande?: {
    largura: number;
    altura: number;
    monstros: number;
    zonas?: Record<string, [number, number]>;
    covil?: [number, number];
    /** Minutos de jogo entre um Mini Boss e outro. */
    intervaloChefe?: number;
  };
  /** Cidade: sem monstros, o jogador anda com clique ou WASD. */
  cidade?: boolean;
  /** Onde o jogador aparece ao chegar (fração da área). */
  entrada?: [number, number];
  /** Cidade de verdade: chão, obstáculos, frentes e saídas (frações da pintura). */
  cenario?: CenarioDef;
  npcs?: NpcDef[];
  /** Calculado pelo jogo (ver render/area.ts). */
  area?: import("./area").Area;
  /** Montado pelo jogo: o cenário de verdade (onde dá para pisar). */
  cen?: import("./cenario").Cenario;
}

export interface NpcDef {
  id: string;
  nome: string;
  /** O que acontece ao conversar. */
  papel: "loja" | "armas" | "inn" | "caca" | "bau" | "viagem" | "mestre" | "arena" | "runas" | "conversa";
  /** Posição na área (0..1). */
  pos: [number, number];
  fala: string;
  look: { sex: "M" | "F"; hairStyle: number; hairColor: string };
  /** Arte do NPC (figura inteira) e retrato do diálogo, se houver. */
  imagem?: string;
  retrato?: string;
  /** Frases soltas que o NPC fala sozinho num balãozinho (dá vida à cidade). */
  conversa?: string[];
  /** Passeia em volta do lugar dele (raio em quadradinhos). */
  passeia?: number;
  /** Placa/casa desenhada atrás (cidade provisória). */
  casa?: { icone: string; cor: string };
}

const GRASS = ['#5f9e50', '#6bb25a', '#7cc263', '#8fcf6b', '#a3da78', '#b8e588'];
const PATH = ['#c9a06e', '#dbb582', '#e8c896', '#f3dab0'];
const CLIFF_DEPTH = 16;

/** Distância (em tiles) até o meio do caminho de terra. */
export function pathDistance(map: MapDef, i: number, j: number): number {
  const c = map.caminho;
  const center = map.altura / 2 + c.amplitude * Math.sin(i * c.frequencia + map.semente);
  return Math.abs(j - center);
}

export function isOnPath(map: MapDef, i: number, j: number, margin = 0): boolean {
  if (map.semCaminho) return false;
  return pathDistance(map, i, j) < map.caminho.largura + margin;
}

/**
 * Chão PINTADO: a imagem inteira, posicionada para que o ponto "centro" caia
 * no meio da área onde se anda. Devolve também os limites (para a câmera).
 */
export function buildPaintedGround(map: MapDef, texture: Texture): { sprite: Sprite; bounds: { x: number; y: number; w: number; h: number } } {
  const p = map.pintado!;
  const s = new Sprite(texture);
  const w = texture.width * p.escala;
  const h = texture.height * p.escala;
  s.width = w;
  s.height = h;
  // Meio do losango onde se anda, em coordenadas do mundo
  const mid = { x: (map.largura - map.altura) * (TILE_W / 4), y: (map.largura + map.altura) * (TILE_H / 4) };
  s.position.set(mid.x - p.centro[0] * w, mid.y - p.centro[1] * h);
  return { sprite: s, bounds: { x: s.x, y: s.y, w, h } };
}

/** Cria o sprite do chão. Posição (0,0) do sprite = canto de cima do tile (0,0). */
export function buildGround(map: MapDef): Sprite {
  const W = map.largura;
  const H = map.altura;
  const originX = H * (TILE_W / 2);
  const cw = (W + H) * (TILE_W / 2);
  const ch = (W + H) * (TILE_H / 2) + CLIFF_DEPTH;

  let texture: Texture | undefined = fileOverride(`ground.${map.id}`);
  if (!texture) {
    const cv = document.createElement('canvas');
    cv.width = cw;
    cv.height = ch;
    const ctx = cv.getContext('2d')!;
    const img = ctx.createImageData(cw, ch);
    const inside = (px: number, py: number) => {
      const { i, j } = toTile(px - originX + 0.5, py + 0.5);
      return i >= 0 && j >= 0 && i < W && j < H ? { i, j } : null;
    };
    const put = (px: number, py: number, c: string) => {
      const [r, g, b] = hex(c);
      const k = (py * cw + px) * 4;
      img.data[k] = r;
      img.data[k + 1] = g;
      img.data[k + 2] = b;
      img.data[k + 3] = 255;
    };

    for (let py = 0; py < ch; py++) {
      for (let px = 0; px < cw; px++) {
        const t = inside(px, py);
        const fine = hash2(px, py, map.semente);
        if (t) {
          const d = pathDistance(map, t.i, t.j) + (smoothNoise(t.i * 3, t.j * 3, 2) - 0.5) * 0.5;
          const w = map.caminho.largura;
          if (d < w) {
            // Caminho de terra, mais claro no meio
            let k = d < w * 0.45 ? 2 : 1;
            if (fine < 0.07) k = 3;
            else if (fine > 0.93) k = 0;
            put(px, py, PATH[k]);
          } else if (d < w + 0.18 && fine < 0.6) {
            put(px, py, fine < 0.2 ? PATH[0] : GRASS[1]);
          } else {
            // Grama com manchas suaves de claro/escuro
            const n = smoothNoise(t.i * 0.55, t.j * 0.55, map.semente) * 0.7 + smoothNoise(t.i * 2, t.j * 2, 9) * 0.3;
            let k = n < 0.3 ? 1 : n < 0.45 ? 2 : n < 0.62 ? 3 : 4;
            if (fine < 0.06) k = Math.min(5, k + 1);
            else if (fine > 0.95) k = Math.max(0, k - 2);
            put(px, py, GRASS[k]);
          }
        } else {
          // Borda de ilha flutuante: camadas de terra abaixo do chão
          for (let d = 1; d <= CLIFF_DEPTH; d++) {
            if (py - d >= 0 && inside(px, py - d)) {
              const c =
                d <= 2
                  ? '#4f8c48'
                  : d === CLIFF_DEPTH
                    ? '#5a3a30'
                    : d % 5 === 0 || fine < 0.08
                      ? '#8a5e44'
                      : d < 8
                        ? '#b98a62'
                        : '#a07250';
              put(px, py, c);
              break;
            }
          }
        }
      }
    }
    ctx.putImageData(img, 0, 0);
    texture = pixelTexture(cv);
  }

  const sprite = new Sprite(texture);
  sprite.x = -originX;
  return sprite;
}
