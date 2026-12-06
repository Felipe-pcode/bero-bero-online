/**
 * TELA DE ABERTURA: a primeira coisa que aparece, já durante o carregamento.
 *
 *   Continuar          (só se existir personagem salvo)
 *   Criar personagem   (se já existir um, pede confirmação: o save é um só)
 *   Opções             (efeitos visuais e tela cheia)
 *
 * Arte opcional (o jogo procura sozinho):
 *   public/assets/ui/abertura.png   pintura de fundo
 *   public/assets/ui/logo.png       logotipo com o nome do jogo
 */
import { carregarImagem, tirarFundoERecortar } from '../render/heroPack';
import { comCache } from '../render/cacheArte';
import type { FxToggles } from '../render/atmosphere';

export const NOME_DO_JOGO = 'Bero Bero Online';

export interface InfoSave {
  nome: string;
  nivel: number;
  mapa: string;
}

export interface Titulo {
  /** Mostra os botões (o jogo terminou de carregar) e espera a escolha. */
  escolher(save: InfoSave | null, fx: { toggles: FxToggles; nomes: Record<keyof FxToggles, string>; aoMudar: () => void }): Promise<'continuar' | 'criar'>;
  fechar(): void;
}

/** "aviso" troca o texto de carregamento (ex.: "Viajando para…"). */
export function abrirTitulo(aviso = 'Carregando o mundo…'): Titulo {
  const root = document.createElement('div');
  root.className = 'titulo';
  root.innerHTML = `
    <div class="titulo-card">
      <div class="logo"><span class="logo-texto">${NOME_DO_JOGO}</span></div>
      <div class="titulo-menu"><p class="carregando">${aviso}</p></div>
    </div>
    <p class="titulo-rodape">Protótipo · as artes e os números ainda vão mudar</p>`;
  document.body.appendChild(root);

  // Arte de fundo e logo, se existirem
  void carregarImagem('assets/ui/abertura.png').then((img) => {
    if (img) root.style.backgroundImage = `url("${img.src}")`;
  });
  // Tira o fundo branco do logo (a IA entrega com fundo branco). Pronto, fica guardado no navegador (mesmos bytes).
  void comCache('titulo:logo', ['ui/logo.'], async () => {
    const img = await carregarImagem('assets/ui/logo.png');
    return img ? await new Promise<Blob | null>((r) => tirarFundoERecortar(img, true).toBlob(r)) : null;
  }).then((b) => {
    if (b) root.querySelector(".logo")!.innerHTML = `<img src="${URL.createObjectURL(b)}" alt="${NOME_DO_JOGO}">`;
  });

  const menu = root.querySelector<HTMLElement>('.titulo-menu')!;

  return {
    escolher(save, fx) {
      return new Promise((resolve) => {
        const principal = () => {
          menu.innerHTML = `
            ${save ? `<button class="tb continuar">Continuar<small>${save.nome} · Nv. ${save.nivel}</small></button>` : ''}
            <button class="tb criar">Criar personagem</button>
            <button class="tb opcoes">Opções</button>`;
          menu.querySelector('.continuar')?.addEventListener('click', () => resolve('continuar'));
          menu.querySelector('.criar')!.addEventListener('click', () => (save ? confirmar() : resolve('criar')));
          menu.querySelector('.opcoes')!.addEventListener('click', opcoes);
          menu.querySelector<HTMLButtonElement>('.tb')?.focus();
        };
        const confirmar = () => {
          menu.innerHTML = `
            <p class="aviso">Já existe um personagem: <b>${save!.nome}</b> (Nv. ${save!.nivel}).<br>Criar outro <b>apaga ${save!.nome} para sempre</b>.</p>
            <button class="tb perigo sim">Apagar e criar outro</button>
            <button class="tb voltar">Voltar</button>`;
          menu.querySelector('.sim')!.addEventListener('click', () => resolve('criar'));
          menu.querySelector('.voltar')!.addEventListener('click', principal);
        };
        const opcoes = () => {
          menu.innerHTML = `
            <h3>Efeitos visuais</h3>
            ${(Object.keys(fx.nomes) as (keyof FxToggles)[])
              .map((k) => `<label class="check"><input type="checkbox" data-fx="${k}" ${fx.toggles[k] ? 'checked' : ''}/> ${fx.nomes[k]}</label>`)
              .join('')}
            <button class="tb cheia">Tela cheia</button>
            <button class="tb voltar">Voltar</button>`;
          menu.querySelectorAll<HTMLInputElement>('input[data-fx]').forEach((i) =>
            i.addEventListener('change', () => {
              fx.toggles[i.dataset.fx as keyof FxToggles] = i.checked;
              fx.aoMudar();
            }),
          );
          menu.querySelector('.cheia')!.addEventListener('click', () => {
            if (document.fullscreenElement) void document.exitFullscreen();
            else void document.documentElement.requestFullscreen?.();
          });
          menu.querySelector('.voltar')!.addEventListener('click', principal);
        };
        root.classList.add('pronto');
        principal();
      });
    },
    fechar() {
      root.classList.add('saindo');
      setTimeout(() => root.remove(), 400);
    },
  };
}
