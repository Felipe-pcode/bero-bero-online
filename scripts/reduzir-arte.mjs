/**
 * REDUZ A ARTE DOS MONSTROS para o tamanho que o jogo usa.
 * Rode com:  npm run arte
 *
 * As imagens que vêm da IA são enormes (o Dragão de Magma tinha 2.759 px de
 * altura e aparece com 270). O jogo baixava tudo e reduzia no navegador.
 * Este script faz o trabalho pesado UMA vez, aqui:
 *   1. imagem grande nova em public/assets/monstros/ → vai para
 *      arte-original/monstros/ (o original fica guardado, fora do site);
 *   2. de cada original sai a versão do site: fundo tirado (a mesma regra de
 *      tirarFundoERecortar em src/render/heroPack.ts), recortada e reduzida
 *      para 2× a altura que o jogo mostra (folga para ficar nítida).
 * O jogo continua recortando e reduzindo, só que de uma imagem pequena.
 * Rode de novo sempre que chegar arte nova de monstro ou mudar "alturaArte".
 */
import sharp from 'sharp';
import { readFileSync, readdirSync, existsSync, mkdirSync, copyFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const SITE = 'public/assets/monstros';
const ORIGINAL = 'arte-original/monstros';
const HERO_PIXEL = 0.5;
/** Altura do slime de IA (src/render/assets.ts → POR_NOME['mob.slime']). */
const ALTURA_SLIME = 30;
/** Altura do retrato nos painéis (src/render/assets.ts → painel). */
const PAINEL = 96;
const FOLGA = 2;

const MONSTROS = JSON.parse(readFileSync('src/data/monsters.json', 'utf8')).lista;
const POR_ID = Object.fromEntries(MONSTROS.map((m) => [m.id, m]));

/** O que o jogo faz com o arquivo: altura final (px) da figura e se tira "buracos" do fundo. */
function alvo(arquivo) {
  const nome = arquivo.replace(/\.png$/, '');
  if (/^slime_\d+$/.test(nome)) return { altura: Math.round(ALTURA_SLIME / HERO_PIXEL), buracos: false, quadros: 1 };
  if (nome.endsWith('_anim')) {
    const m = POR_ID[nome.slice(0, -5)];
    if (!m) return null;
    return { altura: Math.round((m.alturaArte ?? ALTURA_SLIME) / HERO_PIXEL), buracos: true, quadros: 4 };
  }
  const m = POR_ID[nome];
  if (!m?.alturaArte) return null;
  return { altura: Math.max(Math.round(m.alturaArte / HERO_PIXEL), PAINEL), buracos: true, quadros: 1 };
}

/** Mesma regra de tirarFundoERecortar (heroPack.ts): apaga o fundo ligado à borda. RGBA, muda no lugar. */
function tirarFundo(d, W, H, buracos) {
  const cantos = [0, W - 1, (H - 1) * W, H * W - 1];
  if (cantos.every((k) => d[k * 4 + 3] < 20)) return;
  let r = 0, g = 0, b = 0;
  for (const k of cantos) {
    r += d[k * 4] / 4;
    g += d[k * 4 + 1] / 4;
    b += d[k * 4 + 2] / 4;
  }
  const perto = (k, tol) => {
    const dr = d[k * 4] - r, dg = d[k * 4 + 1] - g, db = d[k * 4 + 2] - b;
    return dr * dr + dg * dg + db * db < tol * tol;
  };
  const visto = new Uint8Array(W * H);
  const pilha = [];
  for (let x = 0; x < W; x++) pilha.push(x, (H - 1) * W + x);
  for (let y = 0; y < H; y++) pilha.push(y * W, y * W + W - 1);
  while (pilha.length) {
    const k = pilha.pop();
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
  if (buracos) {
    const minimo = W * H * 0.0012;
    const grupo = [];
    for (let k0 = 0; k0 < W * H; k0++) {
      if (visto[k0] || !perto(k0, 30)) continue;
      grupo.length = 0;
      pilha.push(k0);
      visto[k0] = 1;
      while (pilha.length) {
        const k = pilha.pop();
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
  for (let k = 0; k < W * H; k++) {
    if (d[k * 4 + 3] === 0 || !perto(k, 90)) continue;
    const x = k % W;
    const vazio = (x > 0 && d[(k - 1) * 4 + 3] === 0) || (x < W - 1 && d[(k + 1) * 4 + 3] === 0) || (k >= W && d[(k - W) * 4 + 3] === 0) || (k < W * (H - 1) && d[(k + W) * 4 + 3] === 0);
    if (vazio) d[k * 4 + 3] = 1;
  }
  for (let k = 0; k < W * H; k++) if (d[k * 4 + 3] === 1) d[k * 4 + 3] = 0;
}

/** Caixa em volta do que é visível (alfa > 40), como no jogo. */
function caixa(d, W, H) {
  let x0 = W, y0 = H, x1 = -1, y1 = -1;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++)
      if (d[(y * W + x) * 4 + 3] > 40) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
  return x1 < 0 ? { x: 0, y: 0, w: W, h: H } : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

/** Um quadro: tira o fundo, recorta. Devolve os pixels do recorte. */
function quadro(src, W, H, x0, w, buracos) {
  const d = Buffer.alloc(w * H * 4);
  for (let y = 0; y < H; y++) src.copy(d, y * w * 4, (y * W + x0) * 4, (y * W + x0 + w) * 4);
  tirarFundo(d, w, H, buracos);
  const c = caixa(d, w, H);
  const out = Buffer.alloc(c.w * c.h * 4);
  for (let y = 0; y < c.h; y++) d.copy(out, y * c.w * 4, ((c.y + y) * w + c.x) * 4, ((c.y + y) * w + c.x + c.w) * 4);
  return { d: out, w: c.w, h: c.h };
}

const reduzirQuadro = (q, f) => {
  const w = Math.max(1, Math.round(q.w * f));
  const h = Math.max(1, Math.round(q.h * f));
  return sharp(q.d, { raw: { width: q.w, height: q.h, channels: 4 } })
    .resize(w, h, { kernel: 'lanczos3', fit: 'fill' })
    .raw()
    .toBuffer()
    .then((d) => ({ d, w, h }));
};

/** Gera a versão do site a partir do original. */
async function preparar(caminho, a) {
  const { data, info } = await sharp(readFileSync(caminho)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height;
  const wq = Math.floor(W / a.quadros);
  const qs = Array.from({ length: a.quadros }, (_, n) => quadro(data, W, H, n * wq, wq, a.buracos));
  // Mesma escala em todos os quadros: o primeiro fica com FOLGA × a altura do jogo
  const f = Math.min(1, (a.altura * FOLGA) / qs[0].h);
  const rs = await Promise.all(qs.map((q) => reduzirQuadro(q, f)));
  // Cada quadro numa casa do mesmo tamanho, com borda transparente (cantos vazios)
  const cw = Math.max(...rs.map((r) => r.w)) + 4;
  const ch = Math.max(...rs.map((r) => r.h)) + 4;
  const tela = Buffer.alloc(cw * a.quadros * ch * 4);
  rs.forEach((r, n) => {
    const ox = n * cw + Math.floor((cw - r.w) / 2);
    const oy = ch - 2 - r.h;
    for (let y = 0; y < r.h; y++) r.d.copy(tela, ((oy + y) * cw * a.quadros + ox) * 4, y * r.w * 4, (y + 1) * r.w * 4);
  });
  return sharp(tela, { raw: { width: cw * a.quadros, height: ch, channels: 4 } }).png({ compressionLevel: 9, adaptiveFiltering: true }).toBuffer();
}

/** É um original (ainda não reduzido)? Fundo nos cantos ou bem maior que o tamanho do site. */
async function ehOriginal(caminho, a) {
  const { data, info } = await sharp(readFileSync(caminho)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height;
  const cantos = [0, W - 1, (H - 1) * W, H * W - 1];
  if (!cantos.every((k) => data[k * 4 + 3] < 20)) return true;
  return H > a.altura * FOLGA * 1.5 + 8;
}

sharp.cache(false);
/** Copia e apaga (no Windows o servidor do jogo às vezes segura o arquivo e o "rename" falha). */
function mover(de, para) {
  copyFileSync(de, para);
  for (let n = 0; ; n++) {
    try {
      unlinkSync(de);
      return;
    } catch (e) {
      if (n > 50) throw e;
      const fim = Date.now() + 100;
      while (Date.now() < fim);
    }
  }
}
mkdirSync(ORIGINAL, { recursive: true });
let movidos = 0;
for (const arq of readdirSync(SITE).filter((n) => n.endsWith('.png'))) {
  const a = alvo(arq);
  if (!a) continue;
  if (await ehOriginal(join(SITE, arq), a)) {
    mover(join(SITE, arq), join(ORIGINAL, arq));
    movidos++;
  }
}
let antes = 0, depois = 0, feitos = 0, iguais = 0;
const semUso = [];
for (const arq of readdirSync(ORIGINAL).filter((n) => n.endsWith('.png')).sort()) {
  const a = alvo(arq);
  if (!a) {
    semUso.push(arq);
    continue;
  }
  const png = await preparar(join(ORIGINAL, arq), a);
  const destino = join(SITE, arq);
  antes += readFileSync(join(ORIGINAL, arq)).length;
  depois += png.length;
  if (existsSync(destino) && readFileSync(destino).equals(png)) {
    iguais++;
    continue;
  }
  writeFileSync(destino, png);
  feitos++;
}
const mb = (n) => (n / 1e6).toFixed(1) + ' MB';
console.log(`${movidos} original(is) guardado(s) em ${ORIGINAL}. ${feitos} imagem(ns) do site refeita(s), ${iguais} já em dia.`);
console.log(`Monstros: ${mb(antes)} nos originais → ${mb(depois)} no site.`);
if (semUso.length) console.log('Sem monstro com esse nome (ficaram de fora):', semUso.join(', '));
