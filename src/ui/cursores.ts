/**
 * CURSORES DO JOGO, desenhados aqui mesmo (no estilo da interface: contorno roxo
 * escuro, creme, rosa e dourado).
 *
 *  normal   seta creme              (andar, olhar)
 *  mao      seta dourada            (botões e coisas da interface)
 *  atacar   espada                  (em cima de um monstro)
 *  falar    balão de fala           (em cima de um morador)
 *  abrir    chave                   (em cima de um baú)
 *
 * Imagens desenhadas: public/assets/ui/cursor_<nome>.png (quadrada, fundo branco).
 * Se existir, o jogo tira o fundo, reduz para 32 x 32 e usa no lugar do desenho
 * daqui (o ponto que "clica" continua o mesmo: veja "ponto").
 */
import { carregarImagem, tirarFundoERecortar } from '../render/heroPack';
const TINTA = '#3b2f5c';

const svg = (corpo: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><g stroke="${TINTA}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">${corpo}</g></svg>`;

const seta = (cor: string, brilho: string) =>
  svg(`<path d="M4 3 L4 24 L9.5 19.5 L13.5 28 L18 26 L14 17.5 L21.5 17.5 Z" fill="${cor}"/>
    <path d="M6.5 7.5 L6.5 17" stroke="${brilho}" stroke-width="1.6" fill="none"/>`);

/** Desenho de cada cursor e o ponto que "clica" (x, y). */
const CURSORES: Record<string, { desenho: string; ponto: [number, number]; reserva: string }> = {
  normal: { desenho: seta('#fff6e6', '#ffffff'), ponto: [4, 3], reserva: 'default' },
  mao: { desenho: seta('#ffd86a', '#fff3b8'), ponto: [4, 3], reserva: 'pointer' },
  atacar: {
    desenho: svg(`
      <path d="M3 3 L7.5 3.5 L21 17 L17 21 L3.5 7.5 Z" fill="#e8eef7"/>
      <path d="M6 6 L18 18" stroke="#ffffff" stroke-width="1.4" fill="none"/>
      <path d="M14.5 23.5 L23.5 14.5 L26 17 L17 26 Z" fill="#ffc44d"/>
      <path d="M21 21 L26.5 26.5" stroke-width="4.5"/>
      <path d="M21 21 L26.5 26.5" stroke="#9a5a34" stroke-width="2.2"/>
      <circle cx="27.5" cy="27.5" r="2.6" fill="#ff8fb8"/>`),
    ponto: [3, 3],
    reserva: 'crosshair',
  },
  falar: {
    desenho: svg(`
      <path d="M5 4 H27 Q30 4 30 7 V19 Q30 22 27 22 H14 L8 28 L9.5 22 H5 Q2 22 2 19 V7 Q2 4 5 4 Z" fill="#fffaf2"/>
      <circle cx="10" cy="13" r="1.3" fill="${TINTA}" stroke="none"/>
      <circle cx="16" cy="13" r="1.3" fill="${TINTA}" stroke="none"/>
      <circle cx="22" cy="13" r="1.3" fill="${TINTA}" stroke="none"/>
      <path d="M24.5 6.5 Q27.5 6.5 27.5 9.5" stroke="#ff9ec7" stroke-width="1.6" fill="none"/>`),
    ponto: [8, 28],
    reserva: 'pointer',
  },
  abrir: {
    desenho: svg(`
      <circle cx="10" cy="10" r="7" fill="#ffd86a"/>
      <circle cx="10" cy="10" r="2.6" fill="#fff6e6"/>
      <path d="M15 15 L28 28" stroke-width="5.5"/>
      <path d="M15 15 L28 28" stroke="#ffd86a" stroke-width="3"/>
      <path d="M22 22 L19.5 24.5 M25.5 25.5 L23 28" stroke-width="2.6"/>
      <path d="M7 7.5 Q8 6 9.5 6" stroke="#fff3b8" stroke-width="1.4" fill="none"/>`),
    ponto: [5, 5],
    reserva: 'pointer',
  },
};

export type Cursor = keyof typeof CURSORES;

/** Valor de CSS do cursor (com a reserva do navegador, se a imagem falhar). */
function css(nome: string): string {
  const c = CURSORES[nome];
  const url = `data:image/svg+xml,${encodeURIComponent(c.desenho.replace(/\s+/g, ' '))}`;
  return `url("${url}") ${c.ponto[0]} ${c.ponto[1]}, ${c.reserva}`;
}

/** Liga os cursores do jogo (variáveis de CSS usadas em style.css). */
export function ligarCursores(): void {
  const raiz = document.documentElement.style;
  for (const nome of Object.keys(CURSORES)) raiz.setProperty(`--cur-${nome}`, css(nome));
  void cursoresDesenhados();
}

/**
 * Troca pelos cursores desenhados que existirem. A figura é encaixada no
 * quadrado de 32 x 32 pelo canto que "clica" (ponta da seta, da espada ou da
 * chave: em cima à esquerda; balão: a pontinha, embaixo à esquerda).
 */
async function cursoresDesenhados(): Promise<void> {
  const raiz = document.documentElement.style;
  await Promise.all(
    Object.keys(CURSORES).map(async (nome) => {
      const img = await carregarImagem(`assets/ui/cursor_${nome}.png`);
      if (!img) return;
      const fig = tirarFundoERecortar(img, true);
      const c = document.createElement('canvas');
      c.width = c.height = 32;
      const g = c.getContext('2d')!;
      g.imageSmoothingQuality = 'high';
      const k = Math.min(30 / fig.width, 30 / fig.height);
      const w = Math.round(fig.width * k);
      const h = Math.round(fig.height * k);
      const embaixo = nome === 'falar';
      const x = 1;
      const y = embaixo ? 31 - h : 1;
      g.drawImage(fig, x, y, w, h);
      const ponto: [number, number] = embaixo ? [3, 30] : [2, 2];
      const r = CURSORES[nome].reserva;
      raiz.setProperty(`--cur-${nome}`, `url("${c.toDataURL()}") ${ponto[0]} ${ponto[1]}, ${r}`);
    }),
  );
}

let atual = '';
/** Troca o cursor em cima do mapa (monstro, morador, baú ou normal). */
export function cursorNoMapa(el: HTMLElement, nome: Cursor): void {
  if (nome === atual) return;
  atual = nome;
  el.style.cursor = `var(--cur-${nome})`;
}
