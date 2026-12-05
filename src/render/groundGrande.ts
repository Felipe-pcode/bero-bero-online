/**
 * CHÃO DO MAPA GRANDE (provisório, até chegar o "kit" de arte da região).
 *
 * Usa a pintura atual do mapa como um "9 pedaços": os cantos ficam como estão,
 * as bordas (árvores, água, arbustos) se repetem ao longo do mapa e o miolo
 * (o chão aberto) se repete como textura. As emendas de dentro são esfumadas.
 * Resultado: um mapa várias vezes maior que a tela, com a cara da pintura.
 */
import { Container, Sprite, Texture, TilingSprite } from 'pixi.js';
import type { MapDef } from './ground';

/** Retângulo em pixels da pintura. */
type Corte = [number, number, number, number];

function recortar(img: CanvasImageSource, [x, y, w, h]: Corte): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.round(w);
  c.height = Math.round(h);
  c.getContext('2d')!.drawImage(img, x, y, w, h, 0, 0, c.width, c.height);
  return c;
}

/** Repete espelhado (o fim de uma cópia encosta no começo da outra sem emenda). */
function espelhado(src: HTMLCanvasElement, horiz: boolean, vert: boolean): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = src.width * (horiz ? 2 : 1);
  c.height = src.height * (vert ? 2 : 1);
  const g = c.getContext('2d')!;
  for (let a = 0; a < (horiz ? 2 : 1); a++) {
    for (let b = 0; b < (vert ? 2 : 1); b++) {
      g.save();
      g.translate(a ? c.width : 0, b ? c.height : 0);
      g.scale(a ? -1 : 1, b ? -1 : 1);
      g.drawImage(src, 0, 0);
      g.restore();
    }
  }
  return c;
}

/** Some aos poucos no lado de dentro (lado: para onde fica o miolo do mapa). */
function esfumar(c: HTMLCanvasElement, lado: 'baixo' | 'cima' | 'esquerda' | 'direita', fração: number): HTMLCanvasElement {
  const g = c.getContext('2d')!;
  const w = c.width;
  const h = c.height;
  let grad: CanvasGradient;
  if (lado === 'baixo') grad = g.createLinearGradient(0, h * (1 - fração), 0, h);
  else if (lado === 'cima') grad = g.createLinearGradient(0, h * fração, 0, 0);
  else if (lado === 'direita') grad = g.createLinearGradient(w * (1 - fração), 0, w, 0);
  else grad = g.createLinearGradient(w * fração, 0, 0, 0);
  grad.addColorStop(0, 'rgba(0,0,0,1)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.globalCompositeOperation = 'destination-in';
  g.fillStyle = grad;
  g.fillRect(0, 0, w, h);
  return c;
}

/** Folga transparente no lado de dentro: a repetição da textura não puxa uma linha do outro lado. */
function folga(c: HTMLCanvasElement, lado: 'baixo' | 'cima' | 'esquerda' | 'direita', px = 4): HTMLCanvasElement {
  const n = document.createElement('canvas');
  const vert = lado === 'baixo' || lado === 'cima';
  n.width = c.width + (vert ? 0 : px);
  n.height = c.height + (vert ? px : 0);
  n.getContext('2d')!.drawImage(c, lado === 'esquerda' ? px : 0, lado === 'cima' ? px : 0);
  return n;
}

/**
 * Chão aberto sem grade: carimba pedaços do miolo da pintura em lugares
 * sorteados, cada um com a borda esfumada (redonda), numa tela que se repete
 * sem emenda (o carimbo que passa da borda continua do outro lado).
 */
function chaoMisturado(img: CanvasImageSource, area: Corte, W: number, H: number, semente: number): HTMLCanvasElement {
  let r = semente || 1;
  const rnd = () => ((r = (r * 16807) % 2147483647) - 1) / 2147483646;
  const c = document.createElement('canvas');
  c.width = Math.round(W);
  c.height = Math.round(H);
  const g = c.getContext('2d')!;
  // Fundo: a cor média do miolo
  const m = document.createElement('canvas');
  m.width = m.height = 1;
  const mg = m.getContext('2d')!;
  mg.drawImage(img, area[0], area[1], area[2], area[3], 0, 0, 1, 1);
  const [cr, cg, cb] = mg.getImageData(0, 0, 1, 1).data;
  g.fillStyle = `rgb(${cr},${cg},${cb})`;
  g.fillRect(0, 0, c.width, c.height);
  // Carimbo com borda redonda esfumada
  const T = Math.round(Math.min(area[2], area[3]) * 0.9);
  const carimbo = document.createElement('canvas');
  carimbo.width = carimbo.height = T;
  const cg2 = carimbo.getContext('2d')!;
  const n = Math.ceil(((W * H) / (T * T)) * 5);
  for (let k = 0; k < n; k++) {
    cg2.globalCompositeOperation = 'source-over';
    cg2.clearRect(0, 0, T, T);
    const sx = area[0] + rnd() * (area[2] - T);
    const sy = area[1] + rnd() * (area[3] - T);
    cg2.drawImage(img, sx, sy, T, T, 0, 0, T, T);
    const grad = cg2.createRadialGradient(T / 2, T / 2, T * 0.18, T / 2, T / 2, T / 2);
    grad.addColorStop(0, 'rgba(0,0,0,1)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    cg2.globalCompositeOperation = 'destination-in';
    cg2.fillStyle = grad;
    cg2.fillRect(0, 0, T, T);
    const x = rnd() * c.width - T / 2;
    const y = rnd() * c.height - T / 2;
    for (const dx of [0, -c.width, c.width])
      for (const dy of [0, -c.height, c.height]) {
        if (x + dx > c.width || x + dx + T < 0 || y + dy > c.height || y + dy + T < 0) continue;
        g.drawImage(carimbo, x + dx, y + dy);
      }
  }
  return c;
}

function textura(c: HTMLCanvasElement): Texture {
  return Texture.from(c);
}

/**
 * Monta o chão. Devolve o container e os limites da câmera (em coordenadas do mundo).
 */
export function buildGroundGrande(map: MapDef, pintura: Texture): { node: Container; bounds: { x: number; y: number; w: number; h: number } } {
  const img = pintura.source.resource as CanvasImageSource;
  const PW = pintura.width;
  const PH = pintura.height;
  const s = map.pintado?.escala ?? 0.65;
  const a = map.area!;
  // Larguras das bordas da pintura (em pixels da pintura)
  const L = PW * 0.2;
  const R = PW * 0.2;
  const T = PH * 0.25;
  const Bt = PH * 0.24;
  // Moldura do mundo: a área onde se anda + as bordas (só uma parte delas entra na área)
  const F = {
    x0: a.x0 - L * s * 0.8,
    x1: a.x1 + R * s * 0.8,
    y0: a.y0 - T * s * 0.82,
    y1: a.y1 + Bt * s * 0.62,
  };
  const FW = F.x1 - F.x0;
  const FH = F.y1 - F.y0;
  const node = new Container();

  // 1. Miolo: o chão aberto, misturado sem grade (pedaços sorteados de borda macia)
  const miolo = textura(chaoMisturado(img, [PW * 0.3, PH * 0.34, PW * 0.4, PH * 0.32], PW * 0.9, PH * 0.9, map.semente * 7919 + 13));
  const base = new TilingSprite({ texture: miolo, width: FW / s, height: FH / s });
  base.scale.set(s);
  base.position.set(F.x0, F.y0);
  node.addChild(base);

  // 2. Bordas repetidas ao longo do mapa (esfumadas do lado de dentro)
  const tira = (corte: Corte, horiz: boolean, lado: 'baixo' | 'cima' | 'esquerda' | 'direita', w: number, h: number, x: number, y: number) => {
    // Esfuma ANTES de espelhar e só espelha ao longo da borda (assim o lado de dentro some de verdade)
    const pad = 4;
    const c = folga(esfumar(recortar(img, corte), lado, 0.55), lado, pad);
    const t = textura(espelhado(c, horiz, !horiz));
    const sp = new TilingSprite({ texture: t, width: horiz ? w : w + pad, height: horiz ? h + pad : h });
    sp.scale.set(s);
    sp.position.set(x - (lado === 'esquerda' ? pad * s : 0), y - (lado === 'cima' ? pad * s : 0));
    node.addChild(sp);
  };
  tira([L, 0, PW - L - R, T], true, 'baixo', FW / s, T, F.x0, F.y0);
  tira([L, PH - Bt, PW - L - R, Bt], true, 'cima', FW / s, Bt, F.x0, F.y1 - Bt * s);
  tira([0, T, L, PH - T - Bt], false, 'direita', L, FH / s, F.x0, F.y0);
  tira([PW - R, T, R, PH - T - Bt], false, 'esquerda', R, FH / s, F.x1 - R * s, F.y0);

  // 3. Cantos, como estão na pintura
  // Cantos: esfumados nos dois lados de dentro, para se misturarem às bordas e ao miolo
  const canto = (corte: Corte, x: number, y: number, lh: 'esquerda' | 'direita', lv: 'cima' | 'baixo') => {
    const sp = new Sprite(textura(esfumar(esfumar(recortar(img, corte), lh, 0.4), lv, 0.4)));
    sp.scale.set(s);
    sp.position.set(x, y);
    node.addChild(sp);
  };
  canto([0, 0, L, T], F.x0, F.y0, 'direita', 'baixo');
  canto([PW - R, 0, R, T], F.x1 - R * s, F.y0, 'esquerda', 'baixo');
  canto([0, PH - Bt, L, Bt], F.x0, F.y1 - Bt * s, 'direita', 'cima');
  canto([PW - R, PH - Bt, R, Bt], F.x1 - R * s, F.y1 - Bt * s, 'esquerda', 'cima');

  return { node, bounds: { x: F.x0, y: F.y0, w: FW, h: FH } };
}
