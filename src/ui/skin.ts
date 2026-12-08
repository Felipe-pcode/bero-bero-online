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
 *   ic_*.png, coroa_*.png, cadeado_*.png   ícones pequenos (ver ICONES_UI); cada um
 *                       troca sozinho o emoji que estiver no lugar dele
 *   chave_on.png, chave_off.png   chave liga/desliga das opções
 *   chat_moldura.png (moldura do chat, miolo transparente), chat_aba.png /
 *   chat_aba_on.png (aba normal / escolhida), chat_texto.png (campo),
 *   chat_enviar.png (botão Enviar), chat_emote.png (quadradinho dos emotes)
 *
 * As molduras usam "9 fatias": os cantos ficam como estão e as bordas esticam,
 * então servem para painéis de qualquer tamanho.
 */
import { carregarImagem, tirarFundoERecortar } from '../render/heroPack';
import { TALENTOS } from '../core/talentos';
import { comCache } from '../render/cacheArte';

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

/**
 * Imagem da interface já recortada e reduzida, como arquivo pronto. Depois da
 * 1ª vez vem do navegador (src/render/cacheArte.ts), byte a byte igual, sem
 * baixar nem recortar a imagem grande de novo.
 */
function pronta(nome: string, lado: number, recortar = true, tipo = 'image/png', qualidade?: number): Promise<{ url: string; largura: number } | null> {
  return comCache(`ui:${nome}:${lado}:${recortar ? 1 : 0}:${tipo}:${qualidade ?? ''}`, [`ui/${nome}.`], async () => {
    const c = await preparar(nome, recortar);
    if (!c) return null;
    const r = reduzirPara(c, lado);
    const arquivo = await new Promise<Blob | null>((res) => r.toBlob(res, tipo, qualidade));
    return arquivo ? { arquivo, largura: r.width } : null;
  }).then((p) => (p ? { url: URL.createObjectURL(p.arquivo), largura: p.largura } : null));
}

const raiz = document.documentElement.style;
const corpo = document.body.classList;

/** Procura as imagens de interface e liga as que existirem. */
export async function carregarSkin(): Promise<void> {
  const moldura = async (nome: string, varCss: string, classe: string, lado: number) => {
    const p = await pronta(nome, lado);
    if (!p) return;
    raiz.setProperty(varCss, `url("${p.url}")`);
    raiz.setProperty(`${varCss}-corte`, String(Math.round(p.largura * 0.22)));
    corpo.add(classe);
  };
  await Promise.all([
    ligarIconesUi(),
    moldura('painel', '--skin-painel', 'skin-painel', 360),
    moldura('botao', '--skin-botao', 'skin-botao', 200),
    (async () => {
      const p = await pronta('moldura_perfil', 160);
      if (!p) return;
      raiz.setProperty('--skin-perfil', `url("${p.url}")`);
      corpo.add('skin-perfil');
    })(),
    (async () => {
      // Chat: a moldura liga o visual; as outras peças entram se existirem
      const pecas = ['chat_moldura', 'chat_aba', 'chat_aba_on', 'chat_texto', 'chat_enviar', 'chat_emote'];
      const ps = await Promise.all(pecas.map((n) => pronta(n, 1024, false)));
      if (!ps[0]) return;
      ps.forEach((p, k) => p && raiz.setProperty(`--skin-${pecas[k].replaceAll('_', '-')}`, `url("${p.url}")`));
      corpo.add('skin-chat');
    })(),
    (async () => {
      const p = await pronta('mapa_mundo', 1400, false, 'image/jpeg', 0.9);
      if (!p) return;
      raiz.setProperty('--skin-mapa', `url("${p.url}")`);
      corpo.add('skin-mapa');
    })(),
  ]);
}

/**
 * Ícones pequenos da interface. No HTML, cada um é escrito com uic(nome, emoji):
 * enquanto a imagem não existir aparece o emoji; quando assets/ui/<nome>.png
 * existir, a imagem entra no lugar sozinha (mesmo em telas já abertas).
 */
export const ICONES_UI: Record<string, string> = {
  ic_xp: 'analisador de XP (pergaminho com seta subindo)',
  ic_ping: 'ping (barrinhas de sinal)',
  ic_relogio: 'hora do servidor (relógio de bolso)',
  ic_zeny: 'moeda zeny',
  ic_poder: 'Pontos de Poder',
  ic_mundo: 'botão do mapa do mundo, no minimapa',
  ic_auto: 'auto-ataque',
  ic_habilidade: 'habilidade (espaço vazio da barra)',
  ic_desconhecido: 'item não identificado',
  ic_loja: 'ver a loja (diálogo do NPC)',
  ic_armas: 'ver armas e escudos (diálogo do NPC)',
  ic_descansar: 'descansar na pousada',
  ic_viajar: 'viajar de carruagem',
  ic_quadro: 'quadro de caça',
  ic_cidade: 'a cidade no mapa do mundo',
  ic_fragmento: 'fragmento mítico / brilho',
  coroa_prata: 'coroa de prata (Mini Boss)',
  coroa_ouro: 'coroa de ouro (Boss)',
  cadeado_fechado: 'item travado',
  cadeado_aberto: 'item destravado',
  attr_for: 'Força (punho)',
  attr_vit: 'Vitalidade (coração)',
  attr_agi: 'Agilidade (pena)',
  attr_des: 'Destreza (alvo)',
  attr_int: 'Inteligência (livro)',
  attr_sor: 'Sorte (trevo)',
  silh_arma: 'espaço vazio: arma',
  silh_secundaria: 'espaço vazio: escudo / mão secundária',
  silh_cabeca: 'espaço vazio: cabeça',
  silh_corpo: 'espaço vazio: armadura',
  silh_capa: 'espaço vazio: capa',
  silh_botas: 'espaço vazio: botas',
  silh_luvas: 'espaço vazio: luvas',
  silh_acessorio: 'espaço vazio: acessório (anel)',
  // Etapas 3 a 7 (arte no BRIEFING-PARTE-10)
  classe_aprendiz: 'sem classe (Aprendiz)',
  ...Object.fromEntries([...TALENTOS.linhas, ...TALENTOS.duais].map((c) => [`classe_${c.id}`, `classe ${c.nome}`])),
  ...Object.fromEntries(TALENTOS.habilidades.map((h) => [`hab_${h.id}`, `habilidade ${h.nome}`])),
  btn_talentos: 'botão Talentos',
  btn_aventuras: 'botão Aventuras',
  ic_forja: 'Forja do Armeiro (bigorna e martelo)',
  ic_refino: 'refino (martelo com faísca)',
  ic_despertar: 'despertar (estrela de 4 pontas)',
  ic_masmorra: 'masmorra (entrada de toca)',
  ic_torre: 'Torre sem Fim',
  ic_mitica: 'Mítica+ (cristal)',
  ic_defender: 'botão Defender (escudo)',
  ic_orbe: 'orbe de inspiração',
  fq_corte: 'fraqueza Corte',
  fq_perfuracao: 'fraqueza Perfuração',
  fq_impacto: 'fraqueza Impacto',
  el_fogo: 'elemento Fogo',
  el_agua: 'elemento Água',
  el_terra: 'elemento Terra',
  el_vento: 'elemento Vento',
  el_sagrado: 'elemento Sagrado',
  el_sombrio: 'elemento Sombrio',
};

/** Ícone pequeno: <i> com o emoji de reserva, trocado pela imagem quando ela existir. */
export function uic(nome: string, reserva: string, titulo = ''): string {
  return `<i class="uic" data-uic="${nome}"${titulo ? ` title="${titulo}"` : ''}>${reserva}</i>`;
}

/** Procura os ícones pequenos e as chaves ON/OFF e liga os que existirem (por CSS). */
async function ligarIconesUi(): Promise<void> {
  const regras: string[] = [];
  await Promise.all(
    Object.keys(ICONES_UI).map(async (nome) => {
      const p = await pronta(nome, 96);
      if (!p) return;
      const url = p.url;
      imagensUi.set(nome, url);
      regras.push(`[data-uic="${nome}"]{background:url("${url}") center/contain no-repeat;color:transparent!important;text-indent:200%;}`);
      if (nome === 'ic_zeny') regras.push(`.status .zeny::before{background:url("${url}") center/contain no-repeat;border:0;border-radius:0;width:14px;height:14px;vertical-align:-2px;}`);
    }),
  );
  const [on, off] = await Promise.all([pronta('chave_on', 160), pronta('chave_off', 160)]);
  if (on && off) {
    const [uOn, uOff] = [on.url, off.url];
    regras.push(
      `.chave{background:url("${uOff}") center/100% 100% no-repeat!important;border:0!important;width:60px;height:30px;}`,
      `.chave.on{background-image:url("${uOn}")!important;}`,
      `.chave i,.chave b{display:none;}`,
      // As caixinhas de marcar dos painéis viram a mesma chave, menor
      `.sheet input[type=checkbox],.modal input[type=checkbox]{appearance:none;-webkit-appearance:none;width:40px;height:20px;flex:none;margin:0 8px 0 0;border:0;vertical-align:middle;background:url("${uOff}") center/100% 100% no-repeat;}`,
      `.sheet input[type=checkbox]:checked,.modal input[type=checkbox]:checked{background-image:url("${uOn}");}`,
    );
  }
  if (!regras.length) return;
  const st = document.createElement('style');
  st.id = 'icones-ui';
  st.textContent = regras.join('\n');
  document.head.appendChild(st);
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
        const p = await pronta(nome, 96);
        if (!p) return;
        src = p.url;
        imagensUi.set(nome, src);
      }
      el.innerHTML = `<img src="${src}" alt="">`;
    }),
  );
}
