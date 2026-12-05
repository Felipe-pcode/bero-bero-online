/**
 * Tela de criação de personagem: sexo, cabelo, cor do cabelo e nome.
 * (Sem classe e sem atributos: isso vem jogando.)
 */
import { HAIR_F, HAIR_M, ART_W, ART_H } from '../render/heroArt';
import { quadrosDoHeroi } from '../render/heroPack';
import type { Look } from '../core/types';

export const HAIR_COLORS = ['#f29bb6', '#7a5a3c', '#ffd25a', '#3b3b4f', '#9ad0f5', '#b48be8', '#e86a5a', '#f4efe4'];

export function telaDeCriacao(): Promise<{ nome: string; look: Look }> {
  return abrirTela(null) as Promise<{ nome: string; look: Look }>;
}

/**
 * APARÊNCIA: a mesma tela, para mudar sexo, penteado e cor do cabelo de um
 * personagem que já existe (o nome não muda). Devolve null se cancelar.
 */
export function telaDeAparencia(atual: Look): Promise<Look | null> {
  return abrirTela(atual).then((r) => r?.look ?? null);
}

function abrirTela(atual: Look | null): Promise<{ nome: string; look: Look } | null> {
  const editar = !!atual;
  return new Promise((resolve) => {
    const look: Look = atual
      ? { ...atual }
      : {
          sex: 'F',
          hairStyle: 0,
          hairColor: HAIR_COLORS[0],
          eyeColor: '#7a5ad0',
          skin: '#ffd9bf',
          outfit: '#7fa8dc',
        };

    const root = document.createElement('div');
    root.className = editar ? 'creation editar' : 'creation';
    root.innerHTML = `
      <div class="creation-card">
        <h1>${editar ? 'Aparência do personagem' : 'Novo personagem'}</h1>
        <div class="creation-body">
          <div class="preview-box"><canvas class="preview" width="${ART_W}" height="${ART_H}"></canvas></div>
          <div class="options">
            <div class="opt-label">Sexo</div>
            <div class="seg" data-k="sex">
              <button data-v="F">Feminino</button><button data-v="M">Masculino</button>
            </div>
            <div class="opt-label">Cabelo</div>
            <div class="seg hair" data-k="hairStyle"></div>
            <div class="opt-label">Cor do cabelo</div>
            <div class="swatches">
              ${HAIR_COLORS.map((c) => `<button class="swatch" data-c="${c}" style="background:${c}" aria-label="cor ${c}"></button>`).join('')}
            </div>
            ${editar ? '<div class="hint">A roupa muda com a classe e com visuais. Aqui você muda o sexo, o penteado e a cor do cabelo.</div>' : `<div class="opt-label">Nome</div>
            <input class="name" maxlength="16" placeholder="De 3 a 16 letras" />
            <div class="hint">Classe e atributos não se escolhem aqui: vêm da forma como você joga.</div>`}
          </div>
        </div>
        ${editar ? '<div class="creation-acoes"><button class="cancelar">Cancelar</button><button class="start">Salvar aparência</button></div>' : '<button class="start" disabled>Começar aventura</button>'}
      </div>`;
    document.body.appendChild(root);

    const canvas = root.querySelector<HTMLCanvasElement>('.preview')!;
    const ctx = canvas.getContext('2d')!;
    const nameInput = root.querySelector<HTMLInputElement>('.name') ?? document.createElement('input');
    const start = root.querySelector<HTMLButtonElement>('.start')!;

    // Os quadros só são redesenhados quando a aparência muda
    let frame = 0;
    let frames: HTMLCanvasElement[] = [];
    let lastKey = '';
    const draw = () => {
      const key = JSON.stringify(look);
      if (key !== lastKey) {
        lastKey = key;
        const q = quadrosDoHeroi(look);
        frames = [q.parado];
        canvas.width = frames[0].width;
        canvas.height = frames[0].height;
      }
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(frames[frame], 0, 0);
    };
    // Cada sexo tem a sua própria lista de penteados
    const hairSeg = root.querySelector<HTMLDivElement>('.seg.hair')!;
    const buildHair = () => {
      const list = look.sex === 'F' ? HAIR_F : HAIR_M;
      hairSeg.innerHTML = list.map((n, i) => `<button data-v="${i}">${n}</button>`).join('');
    };
    buildHair();
    const anim = window.setInterval(() => {
      frame = (frame + 1) % frames.length;
      draw();
    }, 160);

    const refresh = () => {
      root.querySelectorAll<HTMLDivElement>('.seg').forEach((seg) => {
        const k = seg.dataset.k as 'sex' | 'hairStyle';
        seg.querySelectorAll<HTMLButtonElement>('button').forEach((b) => b.classList.toggle('on', String(look[k]) === b.dataset.v));
      });
      root.querySelectorAll<HTMLButtonElement>('.swatch').forEach((b) => b.classList.toggle('on', b.dataset.c === look.hairColor));
      const ok = editar || nameInput.value.trim().length >= 3;
      start.disabled = !ok;
      draw();
    };

    root.querySelectorAll<HTMLDivElement>('.seg').forEach((seg) => {
      seg.addEventListener('click', (e) => {
        const b = (e.target as HTMLElement).closest('button');
        if (!b) return;
        if (seg.dataset.k === 'sex') {
          if (look.sex !== b.dataset.v) {
            look.sex = b.dataset.v as 'M' | 'F';
            look.hairStyle = 0;
            buildHair();
          }
        }
        else look.hairStyle = Number(b.dataset.v);
        refresh();
      });
    });
    root.querySelectorAll<HTMLButtonElement>('.swatch').forEach((b) =>
      b.addEventListener('click', () => {
        look.hairColor = b.dataset.c!;
        refresh();
      }),
    );
    nameInput.addEventListener('input', refresh);
    nameInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !start.disabled) start.click();
    });
    root.querySelector('.cancelar')?.addEventListener('click', () => {
      window.clearInterval(anim);
      root.remove();
      resolve(null);
    });
    start.addEventListener('click', () => {
      window.clearInterval(anim);
      root.remove();
      resolve({ nome: nameInput.value.trim(), look: { ...look } });
    });
    refresh();
    if (!editar) nameInput.focus();
  });
}
