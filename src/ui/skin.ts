/**
 * VISUAL DA INTERFACE a partir de imagens (geradas por IA ou desenhadas).
 * Tudo é opcional: o que não existir continua com o visual feito em CSS.
 *
 * public/assets/ui/
 *   painel.png          moldura dos painéis (quadrada; borda enfeitada, miolo liso)
 *   botao.png           fundo dos botões (mesma ideia, menor)
 *   moldura_perfil.png  moldura redonda do retrato do personagem
 *   mapa_mundo.png      pergaminho de fundo do Mapa do mundo
 *   btn_atributos.png, btn_mochila.png, btn_loja.png, btn_mapa.png,
 *   btn_emotes.png, btn_sentar.png, btn_opcoes.png   ícones da barra de baixo
 *   (abertura.png e logo.png: ver titulo.ts)
 *
 * As molduras usam "9 fatias": os cantos ficam como estão e as bordas esticam,
 * então servem para painéis de qualquer tamanho.
 */
import { carregarImagem, tirarFundoERecortar } from '../render/heroPack';

const PASTA = 'assets/ui/';

async function preparar(nome: string, recortar = true): Promise<HTMLCanvasElement | null> {
  const img = await carregarImagem(`${PASTA}${nome}.png`);
  if (!img) return null;
  if (recortar) return tirarFundoERecortar(img, true);
  const c = document.createElement('canvas');
  c.width = img.width;
  c.height = img.height;
  c.getContext('2d')!.drawImage(img, 0, 0);
  return c;
}

/** Reduz para no máximo "lado" px (as molduras não precisam de 1024 px). */
function reduzirPara(c: HTMLCanvasElement, lado: number): HTMLCanvasElement {
  const k = Math.min(1, lado / Math.max(c.width, c.height));
  if (k >= 1) return c;
  const o = document.createElement('canvas');
  o.width = Math.round(c.width * k);
  o.height = Math.round(c.height * k);
  const ctx = o.getContext('2d')!;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(c, 0, 0, o.width, o.height);
  return o;
}

const raiz = document.documentElement.style;
const corpo = document.body.classList;

/** Procura as imagens de interface e liga as que existirem. */
export async function carregarSkin(): Promise<void> {
  const moldura = async (nome: string, varCss: string, classe: string, lado: number) => {
    const c = await preparar(nome);
    if (!c) return;
    const r = reduzirPara(c, lado);
    raiz.setProperty(varCss, `url("${r.toDataURL()}")`);
    raiz.setProperty(`${varCss}-corte`, String(Math.round(r.width * 0.22)));
    corpo.add(classe);
  };
  await Promise.all([
    moldura('painel', '--skin-painel', 'skin-painel', 360),
    moldura('botao', '--skin-botao', 'skin-botao', 200),
    (async () => {
      const c = await preparar('moldura_perfil');
      if (!c) return;
      raiz.setProperty('--skin-perfil', `url("${reduzirPara(c, 160).toDataURL()}")`);
      corpo.add('skin-perfil');
    })(),
    (async () => {
      const c = await preparar('mapa_mundo', false);
      if (!c) return;
      raiz.setProperty('--skin-mapa', `url("${reduzirPara(c, 1400).toDataURL('image/jpeg', 0.9)}")`);
      corpo.add('skin-mapa');
    })(),
  ]);
}

/** Imagens dos botões da barra já prontas (nome → imagem), para reaproveitar na barra de atalhos. */
export const imagensUi = new Map<string, string>();

/** Troca os emojis da barra de baixo pelas imagens btn_<nome>.png que existirem. */
export async function iconesDaBarra(raizHud: HTMLElement): Promise<void> {
  const alvos = [...raizHud.querySelectorAll<HTMLElement>('.dk-ic[data-ui]')];
  await Promise.all(
    alvos.map(async (el) => {
      const nome = el.dataset.ui!;
      let src = imagensUi.get(nome);
      if (!src) {
        const c = await preparar(nome);
        if (!c) return;
        src = reduzirPara(c, 96).toDataURL();
        imagensUi.set(nome, src);
      }
      el.innerHTML = `<img src="${src}" alt="">`;
    }),
  );
}
