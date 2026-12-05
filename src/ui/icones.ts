/**
 * ÍCONES DOS ITENS a partir de imagens (geradas por IA ou desenhadas).
 *
 * O jogo procura, nesta ordem:
 *   1. public/assets/icones/<id do item>.png     (ex.: espada_aurora.png)
 *   2. public/assets/icones/tipo_<tipo>.png      (ícone geral do tipo, ex.: tipo_machado.png)
 *   3. o emoji do item em items.json (provisório)
 *
 * As imagens são carregadas em segundo plano depois que o jogo abre: tira o
 * fundo branco, recorta e reduz para um quadradinho. Quando terminam,
 * "aoCarregar" é chamado para redesenhar os painéis.
 */
import { ITENS, tipoDoItem } from '../core/items';
import { carregarImagem, tirarFundoERecortar } from '../render/heroPack';

const PASTA = 'assets/icones/';
const LADO = 96; // tamanho do ícone pronto (px); a tela mostra menor, fica nítido

const prontos = new Map<string, string>(); // nome do arquivo → imagem pronta (data URL)

function quadrado(c: HTMLCanvasElement): string {
  const out = document.createElement('canvas');
  out.width = out.height = LADO;
  const ctx = out.getContext('2d')!;
  ctx.imageSmoothingQuality = 'high';
  const k = (LADO * 0.92) / Math.max(c.width, c.height);
  const w = c.width * k;
  const h = c.height * k;
  ctx.drawImage(c, (LADO - w) / 2, (LADO - h) / 2, w, h);
  return out.toDataURL();
}

async function carregarUm(nome: string): Promise<void> {
  if (prontos.has(nome)) return;
  const img = await carregarImagem(`${PASTA}${nome}.png`);
  if (!img) return;
  prontos.set(nome, quadrado(tirarFundoERecortar(img, true)));
}

/** Procura todos os ícones em segundo plano (um por vez, sem travar o jogo). */
export async function carregarIcones(aoCarregar: () => void): Promise<void> {
  const nomes = new Set<string>();
  for (const d of Object.values(ITENS)) {
    nomes.add(d.id);
    const t = tipoDoItem(d);
    if (t) nomes.add(`tipo_${t}`);
  }
  for (const n of nomes) {
    await carregarUm(n);
    await new Promise((r) => setTimeout(r, 0));
  }
  if (prontos.size) aoCarregar();
}

/** HTML do ícone: a imagem, se existir; senão o emoji. */
export function icone(id: string): string {
  const d = ITENS[id];
  const t = tipoDoItem(d);
  const src = prontos.get(id) ?? (t ? prontos.get(`tipo_${t}`) : undefined);
  return src ? `<img class="icn" src="${src}" alt="">` : d.icone;
}
