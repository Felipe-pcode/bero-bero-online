/**
 * PAINEL DE TALENTOS (desenho da Parte 10): a roda num painel estrelado à
 * esquerda; à direita a classe, as barras das linhas, o ponto escolhido, as
 * habilidades, a ascensão, as roupas e o reset.
 */
import type { Personagem } from '../core/types';
import { uic } from './skin';
import { carregarRoupa, corpoDoHeroi, roupaCarregada } from '../render/heroPack';
import {
  HABILIDADE, LINHA, NO, TALENTOS, aprender, aprenderAscensao, aprendidos, ascensaoAtiva, ativasEscolhidas, classeDe, custoReset, habilidadesAprendidas, habilidadesDe, sincronizarAtalhos, trocarAtiva,
  nomeRoupa, podeAprender, podeRemover, pontosAscensaoTotal, pontosPorLinha, removerComPena, resetarTalentos, type BonusTalento, type NoTalento,
} from '../core/talentos';

export interface PainelCtx {
  p: Personagem;
  sheet: HTMLElement;
  header: (titulo: string) => string;
  bindClose: () => void;
  log: (msg: string, cls?: string) => void;
  onChange: () => void;
  rerender: () => void;
}

const NOME_BONUS: Record<keyof BonusTalento, [string, (v: number) => string]> = {
  FOR: ['FOR', (v) => `+${v}`], VIT: ['VIT', (v) => `+${v}`], AGI: ['AGI', (v) => `+${v}`], DES: ['DES', (v) => `+${v}`], INT: ['INT', (v) => `+${v}`], SOR: ['SOR', (v) => `+${v}`],
  ataquePct: ['Ataque', (v) => `+${Math.round(v * 100)}%`],
  magicoPct: ['Ataque mágico', (v) => `+${Math.round(v * 100)}%`],
  hpPct: ['Vida', (v) => `+${Math.round(v * 100)}%`],
  defesaPct: ['Defesa', (v) => `+${Math.round(v * 100)}%`],
  defesaMagicaPct: ['Defesa mágica', (v) => `+${Math.round(v * 100)}%`],
  velAtaquePct: ['Velocidade de ataque', (v) => `+${Math.round(v * 100)}%`],
  chanceCritico: ['Chance de crítico', (v) => `+${(v * 100).toFixed(1)}%`],
  danoCritico: ['Dano crítico', (v) => `+${Math.round(v * 100)}%`],
  reducaoRecarga: ['Recarga das habilidades', (v) => `−${Math.round(v * 100)}%`],
  rouboVida: ['Roubo de vida', (v) => `${(v * 100).toFixed(1)}%`],
  danoPorVida: ['Ataque extra pela vida máxima', (v) => `+${(v * 100).toFixed(1)}% da vida`],
  precisao: ['Precisão', (v) => `+${v}`],
  esquiva: ['Esquiva', (v) => `+${v}`],
  velMov: ['Velocidade de movimento', (v) => `+${Math.round(v * 100)}%`],
  penetracao: ['Penetração de defesa', (v) => `${Math.round(v * 100)}%`],
  danoArea: ['Dano em área', (v) => `+${Math.round(v * 100)}%`],
  respingo: ['Ataque normal em área', (v) => `${Math.round(v * 100)}% no bando`],
  tamanhoArea: ['Tamanho da área', (v) => `+${Math.round(v * 100)}%`],
  danoUnico: ['Dano em alvo único', (v) => `+${Math.round(v * 100)}%`],
};

/**
 * Arte de cada ponto da roda (Parte 11, public/assets/talentos/tn_*.png):
 * o desenho mostra o que o ponto dá (força, magia, crítico, vida...).
 * Losangos usam o ícone da habilidade. Sem a arte, fica só a bolinha colorida.
 */
const ICONE_BONUS: [string, string][] = [
  ['FOR+hpPct', 'vida_for'], ['INT+defesaMagicaPct', 'defmag_int'], ['INT+hpPct', 'vida_int'], ['VIT+ataquePct', 'ataque_vit'],
  ['DES+precisao', 'precisao_des'], ['AGI+esquiva', 'esquiva_agi'],
  ['FOR', 'for'], ['INT', 'int'], ['VIT', 'vit'], ['DES', 'des'], ['AGI', 'agi'],
  ['ataquePct', 'ataque'], ['magicoPct', 'ataque_magico'], ['danoCritico', 'dano_critico'], ['reducaoRecarga', 'recarga'],
  ['rouboVida', 'roubo_vida'], ['hpPct', 'vida'], ['defesaPct', 'defesa'], ['chanceCritico', 'chance_critico'], ['velAtaquePct', 'vel_ataque'],
];
const semAcento = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
export function iconeDoNo(n: NoTalento): string | null {
  if (n.id === 'centro') return 'assets/talentos/tn_origem.png';
  if (n.habilidade) return `assets/ui/hab_${n.habilidade}.png`;
  if (n.ponte) return `assets/talentos/tn_trilha_${n.ponte}.png`;
  if (n.notavel) return `assets/talentos/tn_${semAcento(n.nome)}.png`;
  const chaves = Object.keys(n.bonus).sort().join('+');
  // Ponto com dois bônus sem arte própria: usa a arte do atributo
  const achou = ICONE_BONUS.find(([k]) => k.split('+').sort().join('+') === chaves) ?? ICONE_BONUS.find(([k]) => !k.includes('+') && chaves.split('+').includes(k));
  return achou ? `assets/talentos/tn_${achou[1]}.png` : null;
}

export function textoBonus(b: BonusTalento): string {
  return (Object.keys(b) as (keyof BonusTalento)[])
    .filter((k) => b[k])
    .map((k) => `${NOME_BONUS[k][0]} ${NOME_BONUS[k][1](b[k]!)}`)
    .join(' · ');
}

let selecionado: string | null = null;
/** Zoom da roda (1 = inteira) e o centro da vista; fica igual ao redesenhar. */
const vista = { s: 1, x: 0, y: 0 };
const RAIO_VISTA = 126;
/** Zoom ao abrir a tela: o miolo da roda, com os ícones grandes. */
const ZOOM_INICIAL = 1.9;
/** Ao abrir a tela: começa aproximada no meio da roda (redesenhar mantém o zoom do jogador). */
export function zoomInicialDaRoda(): void {
  Object.assign(vista, { s: ZOOM_INICIAL, x: 0, y: 0 });
}
const viewBox = () => {
  const r = RAIO_VISTA / vista.s;
  return `${(vista.x - r).toFixed(2)} ${(vista.y - r).toFixed(2)} ${(2 * r).toFixed(2)} ${(2 * r).toFixed(2)}`;
};
/** Não deixa a vista sair da roda. */
const prender = () => {
  vista.s = Math.min(4, Math.max(1, vista.s));
  const lim = RAIO_VISTA - RAIO_VISTA / vista.s;
  vista.x = Math.min(lim, Math.max(-lim, vista.x));
  vista.y = Math.min(lim, Math.max(-lim, vista.y));
};
let aba: 'nada' | 'asc' | 'roupas' = 'nada';

/** Prévia do SEU personagem com a roupa (null = a roupa de aventureiro, a de sempre). */
function previaRoupa(p: Personagem, roupa: string | null, redesenhar: () => void): string {
  if (roupa && !roupaCarregada(roupa)) {
    // Enquanto a roupa carrega, mostra a arte dela; quando chegar, redesenha com o personagem
    void carregarRoupa(roupa).then((ok) => ok && redesenhar());
    return `assets/roupas/F_0_roupa_${roupa}.png`;
  }
  return corpoDoHeroi({ ...p.look, roupa });
}

function corDoNo(id: string): string {
  const n = NO[id];
  if (n.linha) return LINHA[n.linha].cor;
  if (n.lado) return LINHA[n.lado].cor;
  if (n.ponte) {
    const d = TALENTOS.duais.find((x) => x.id === n.ponte)!;
    return LINHA[d.de[0]].cor;
  }
  return '#f4e2b8';
}

/** "Ponto 3 · Mago" ou "Trilha · Cavaleiro Arcano". */
function ondeFica(id: string): string {
  const n = NO[id];
  if (n.ramo) return `${n.ramo === 'area' ? 'Galho do bando' : 'Galho do alvo único'} · ponto ${id.slice(-1)} · ${LINHA[n.linha!].nome}`;
  if (n.linha) return `Ponto ${id.split('_').pop()} · ${LINHA[n.linha].nome}`;
  if (n.ponte) return `Trilha ${id.split('_').pop()}/3 · ${TALENTOS.duais.find((d) => d.id === n.ponte)!.nome}`;
  return 'Centro da roda';
}

/** Estrelinhas fixas do fundo (sempre as mesmas). */
const ESTRELAS = Array.from({ length: 70 }, (_, k) => {
  const a = Math.sin(k * 12.9898) * 43758.5453;
  const b = Math.sin(k * 78.233) * 12543.123;
  const x = ((a - Math.floor(a)) * 2 - 1) * 122;
  const y = ((b - Math.floor(b)) * 2 - 1) * 122;
  return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${k % 7 === 0 ? 0.9 : 0.5}" class="estrela"/>`;
}).join('');

export function renderTalentos(c: PainelCtx): void {
  const { p } = c;
  const tem = aprendidos(p);
  const classe = classeDe(p);
  const pts = pontosPorLinha(p);
  const livres = p.pontosTalento ?? 0;
  // Ligações (cada par uma vez)
  const linhas: string[] = [];
  for (const n of TALENTOS.nos)
    for (const l of n.liga)
      if (n.id < l) {
        const m = NO[l];
        const ativo = tem.has(n.id) && tem.has(l);
        linhas.push(`<line x1="${n.x}" y1="${n.y}" x2="${m.x}" y2="${m.y}" class="${ativo ? 'ativa' : ''}" ${ativo ? `stroke="${corDoNo(n.id === 'centro' ? l : n.id)}"` : ''}/>`);
      }
  const nos = TALENTOS.nos
    .map((n) => {
      const ok = tem.has(n.id);
      const pode = !ok && !podeAprender(p, n.id);
      const cor = corDoNo(n.id);
      const cls = `no ${ok ? 'tem' : pode ? 'pode' : 'longe'} ${selecionado === n.id ? 'sel' : ''}`;
      let forma: string;
      const ic = iconeDoNo(n);
      const tam = n.id === 'centro' ? 12 : n.notavel ? 12 : n.habilidade ? 10 : n.ponte ? 7.6 : 8.4;
      const img = ic ? `<image href="${ic}" x="${n.x - tam / 2}" y="${n.y - tam / 2}" width="${tam}" height="${tam}" class="no-ic" onerror="this.remove()"/>` : '';
      if (n.id === 'centro') {
        forma = `<circle cx="0" cy="0" r="8" fill="#c98a3e" stroke="#f6d48a" stroke-width="1.6"/><rect x="-4" y="-4" width="8" height="8" transform="rotate(45)" fill="#ffe7a8"/>`;
      } else if (n.habilidade) {
        const r = 4.4;
        forma = `<rect x="${n.x - r}" y="${n.y - r}" width="${r * 2}" height="${r * 2}" transform="rotate(45 ${n.x} ${n.y})" fill="${ok ? cor : '#2a2540'}" stroke="${ok ? '#fff3d6' : cor}"/>`;
      } else {
        const r = n.notavel ? 5.6 : n.ponte ? 3.4 : 3.8;
        forma = `<circle cx="${n.x}" cy="${n.y}" r="${r}" fill="${ok ? cor : '#2a2540'}" stroke="${n.ponte && !ok ? '#bfa67a' : cor}"/>`;
      }
      const halo = selecionado === n.id ? `<circle cx="${n.x}" cy="${n.y}" r="7.5" class="halo"/>` : '';
      return `<g class="${cls}" data-no="${n.id}">${halo}${forma}${img}</g>`;
    })
    .join('');
  // Rótulos das linhas, além da ponta
  const rotulos = TALENTOS.linhas
    .map((l, k) => {
      const a = ((-90 + 60 * k) * Math.PI) / 180;
      const r = 113;
      return `<text x="${(Math.cos(a) * r).toFixed(1)}" y="${(Math.sin(a) * r + 3).toFixed(1)}" fill="${l.cor}">${l.nome}</text>`;
    })
    .join('');
  const aneis = [30, 55, 80, 100].map((r) => `<circle cx="0" cy="0" r="${r}" class="anel"/>`).join('');

  // ------- Coluna da direita
  const sel = selecionado && selecionado !== 'centro' ? NO[selecionado] : null;
  let detalhe = `<div class="tal-ponto vazio"><p class="help">Toque num ponto da roda para ver o que ele dá. Losangos são habilidades ativas; os pontos grandes nas pontas são notáveis. Toque duas vezes para aprender.</p></div>`;
  if (sel) {
    const ok = tem.has(sel.id);
    const err = ok ? null : podeAprender(p, sel.id);
    const hab = sel.habilidade ? HABILIDADE[sel.habilidade] : null;
    const efeito = [
      hab ? `${hab.desc} Recarga ${hab.recarga} s.${hab.mult ? ` Dano ×${hab.mult}${hab.golpes ? ` em ${hab.golpes} golpes` : ''}.` : ''}` : '',
      textoBonus(sel.bonus),
    ].filter(Boolean).join(' · ');
    detalhe = `<div class="tal-ponto">
      <div class="tal-ponto-topo">
        ${hab ? uic(`hab_${hab.id}`, '◆') : iconeDoNo(sel) ? `<img class="tal-ic" src="${iconeDoNo(sel)}" alt="" onerror="this.remove()">` : ''}
        <div><h3 style="--c:${corDoNo(sel.id)}">${hab ? hab.nome : sel.nome}</h3><small>${ondeFica(sel.id)}${hab ? (hab.mobilidade ? ' · movimento (fora do limite de ativas)' : ' · habilidade ativa') : sel.notavel ? ' · notável' : ''}</small></div>
        ${ok
          ? `<button class="btn-claro tirar-pena" ${podeRemover(p, sel.id) ? '' : 'disabled'} title="Devolve o ponto (só da ponta do caminho)">🪶 Tirar (${p.estoque['pena_do_recomeco'] ?? 0})</button>`
          : `<button class="btn-verde aprender" ${err ? 'disabled' : ''}>Aprender</button>`}
      </div>
      ${efeito ? `<p>${efeito}</p>` : ''}
      ${!ok && err ? `<small class="aviso">${err}</small>` : ''}
    </div>`;
  }
  const asc = TALENTOS.ascensao[classe.id] ?? [];
  const ascTem = ascensaoAtiva(p);
  const ascTotal = pontosAscensaoTotal(p);
  const todasHabs = habilidadesAprendidas(p);
  const ativas = ativasEscolhidas(p);
  const mob = habilidadesDe(p).find((h) => h.mobilidade);
  const nomeTipo = classe.tipo === 'principal' ? 'Classe principal' : classe.tipo === 'dual' ? 'Classe dual' : null;
  const roupas = p.roupas ?? [];
  let extra = '';
  if (aba === 'asc')
    extra = classe.tipo === 'nenhuma'
      ? '<p class="help">A ascensão abre quando a classe for reconhecida.</p>'
      : `<p class="help">1 ponto a cada ${TALENTOS.regras.ascensaoACadaNiveis} Níveis de Talento, na ordem.</p><div class="tal-asc">${asc
          .map((n, k) => {
            const ok = ascTem.some((x) => x.id === n.id);
            const pode = !ok && ascTem.length < ascTotal && (k === 0 || ascTem.some((x) => x.id === asc[k - 1].id));
            return `<button class="asc ${ok ? 'tem' : ''}" data-asc="${n.id}" ${pode ? '' : 'disabled'}><b>${n.nome}</b><small>${textoBonus(n.bonus)}</small></button>`;
          })
          .join('')}</div>`;
  if (aba === 'roupas')
    extra = roupas.length
      ? `<div class="tal-roupas">
          <button class="roupa-op ${!p.roupa ? 'on' : ''}" data-roupa=""><img class="roupa-img" src="${previaRoupa(p, null, c.rerender)}" alt=""><small>Aventureiro</small></button>
          ${roupas.map((r) => `<button class="roupa-op ${p.roupa === r ? 'on' : ''}" data-roupa="${r}"><img class="roupa-img" src="${previaRoupa(p, r, c.rerender)}" alt=""><small>${nomeRoupa(r).replace('Roupa de ', '')}</small></button>`).join('')}
        </div><p class="help">Cada prévia mostra o seu personagem com a roupa.</p>`
      : '<p class="help">Cada classe reconhecida libera a roupa dela.</p>';

  c.sheet.innerHTML = `
    ${c.header(`${uic('btn_talentos', '🌀')} Talentos e classe <span class="tal-livres">${livres} ponto${livres === 1 ? '' : 's'} livre${livres === 1 ? '' : 's'}</span>`)}
    <div class="tal-lay">
      <div class="tal-roda-box">
        <svg class="roda" viewBox="${viewBox()}">${ESTRELAS}${aneis}${linhas.join('')}${nos}${rotulos}</svg>
        <div class="roda-zoom"><button data-z="0" aria-label="Ver a roda inteira" data-dica="Ver a roda inteira">⟲</button></div>
      </div>
      <div class="tal-lado">
        <div class="tal-classe">
          <span class="emblema">${uic(`classe_${classe.id}`, classe.icone)}</span>
          <div><h3>${nomeTipo ? `${classe.nome} — ${nomeTipo}` : 'Aprendiz'}</h3>${nomeTipo ? '' : `<small>Sem classe: junte ${TALENTOS.regras.principalMinimo} pontos numa linha</small>`}</div>
        </div>
        <div class="tal-barras">${TALENTOS.linhas.map((l) => `<div><span>${l.nome}</span><i><b style="width:${Math.min(100, (pts[l.id] / 10) * 100)}%;background:${l.cor}"></b></i></div>`).join('')}</div>
        ${detalhe}
        <h3 class="tal-sec">Habilidades ativas</h3>
        <div class="tal-habs">${todasHabs.length ? `<p class="help">Ativas ${ativas.length}/${TALENTOS.regras.maxHabilidadesAtivas}: toque para ligar ou desligar.</p>` : ''}${todasHabs.map((h) => `<button class="hab ${ativas.includes(h.id) ? 'on' : ''}" data-ativa="${h.id}">${uic(`hab_${h.id}`, '◆')}<span>${h.nome}<small>${h.area ? `área ${h.lado ?? 2}x${h.lado ?? 2}` : h.mult > 0 ? 'alvo único' : 'apoio'}</small></span><b>${ativas.includes(h.id) ? 'ativa' : 'desligada'} · ${h.recarga} s</b></button>`).join('')}${mob ? `<div class="hab on">${uic(`hab_${mob.id}`, '◆')}<span>${mob.nome}<small>movimento (sempre ligada)</small></span><b>${mob.recarga} s</b></div>` : ''}${!todasHabs.length && !mob ? '<p class="help">Nenhuma ainda. Os losangos da roda dão habilidades.</p>' : ''}</div>
        <div class="tal-botoes">
          <button class="btn-claro aba ${aba === 'asc' ? 'on' : ''}" data-aba="asc">Ascensão ${ascTem.length}/${ascTotal}</button>
          <button class="btn-claro aba ${aba === 'roupas' ? 'on' : ''}" data-aba="roupas">Roupas</button>
        </div>
        ${extra}
        <button class="btn-claro wide reset-tal">Devolver todos os pontos (${custoReset(p).toLocaleString('pt-BR')} zeny)</button>
      </div>
    </div>
  `;
  c.bindClose();
  const sh = c.sheet;
  const salvar = (msg: string | null, ok: string, cls = 'info') => {
    c.log(msg ?? ok, msg ? 'bad' : cls);
    c.onChange();
    c.rerender();
  };
  const aprenderSel = (id: string) => {
    const antes = classeDe(p).id;
    const err = aprender(p, id);
    const depois = classeDe(p);
    salvar(err, depois.id !== antes && depois.tipo !== 'nenhuma' ? `🌀 Classe reconhecida: ${depois.nome}! Roupa liberada.` : `Aprendeu ${NO[id].nome}.`, depois.id !== antes ? 'up' : 'info');
  };
  // Zoom: rodinha do mouse (aproxima onde o mouse está), botão ⟲ e arrastar para andar pela roda
  const svg = sh.querySelector<SVGSVGElement>('.roda')!;
  const ponto = (cx: number, cy: number) => {
    const r = svg.getBoundingClientRect();
    const lado = (2 * RAIO_VISTA) / vista.s;
    return { x: vista.x - lado / 2 + ((cx - r.left) / r.width) * lado, y: vista.y - lado / 2 + ((cy - r.top) / r.height) * lado };
  };
  const zoom = (k: number, cx?: number, cy?: number) => {
    const antes = cx !== undefined ? ponto(cx, cy!) : { x: vista.x, y: vista.y };
    vista.s = k === 0 ? 1 : vista.s * k;
    prender();
    if (cx !== undefined) {
      // O ponto embaixo do mouse continua embaixo do mouse
      const depois = ponto(cx, cy!);
      vista.x += antes.x - depois.x;
      vista.y += antes.y - depois.y;
      prender();
    }
    svg.setAttribute('viewBox', viewBox());
  };
  svg.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      zoom(e.deltaY < 0 ? 1.18 : 1 / 1.18, e.clientX, e.clientY);
    },
    { passive: false },
  );
  sh.querySelectorAll<HTMLButtonElement>('.roda-zoom button').forEach((b) => b.addEventListener('click', () => zoom(Number(b.dataset.z))));
  let arrasto: { x: number; y: number; vx: number; vy: number; andou: boolean } | null = null;
  let acabouDeArrastar = false;
  svg.addEventListener('pointerdown', (e) => {
    if (vista.s <= 1) return;
    arrasto = { x: e.clientX, y: e.clientY, vx: vista.x, vy: vista.y, andou: false };
  });
  svg.addEventListener('pointermove', (e) => {
    if (!arrasto) return;
    const dx = e.clientX - arrasto.x;
    const dy = e.clientY - arrasto.y;
    if (!arrasto.andou && Math.hypot(dx, dy) < 5) return;
    if (!arrasto.andou) svg.setPointerCapture(e.pointerId);
    arrasto.andou = true;
    const k = (2 * RAIO_VISTA) / vista.s / svg.getBoundingClientRect().width;
    vista.x = arrasto.vx - dx * k;
    vista.y = arrasto.vy - dy * k;
    prender();
    svg.setAttribute('viewBox', viewBox());
  });
  const soltar = () => {
    acabouDeArrastar = !!arrasto?.andou;
    arrasto = null;
  };
  svg.addEventListener('pointerup', soltar);
  svg.addEventListener('pointercancel', soltar);
  svg.classList.toggle('com-zoom', vista.s > 1);
  sh.querySelectorAll<SVGGElement>('.roda .no').forEach((g) =>
    g.addEventListener('click', () => {
      // Soltar depois de arrastar a roda não conta como toque no ponto
      if (acabouDeArrastar) {
        acabouDeArrastar = false;
        return;
      }
      const id = g.dataset.no!;
      // Toque duplo num ponto que pode ser aprendido: aprende direto
      if (selecionado === id && !tem.has(id) && !podeAprender(p, id)) return aprenderSel(id);
      selecionado = id;
      c.rerender();
    }),
  );
  sh.querySelector('.aprender')?.addEventListener('click', () => aprenderSel(selecionado!));
  sh.querySelector('.tirar-pena')?.addEventListener('click', () => salvar(removerComPena(p, selecionado!), 'A pena devolveu 1 ponto de talento.'));
  sh.querySelectorAll<HTMLButtonElement>('.aba').forEach((b) =>
    b.addEventListener('click', () => {
      aba = aba === b.dataset.aba ? 'nada' : (b.dataset.aba as typeof aba);
      c.rerender();
    }),
  );
  sh.querySelectorAll<HTMLButtonElement>('[data-ativa]').forEach((b) =>
    b.addEventListener('click', () => {
      const erro = trocarAtiva(c.p, b.dataset.ativa!);
      if (erro) c.log(erro, "bad");
      sincronizarAtalhos(c.p);
      c.onChange();
      c.rerender();
    }),
  );
  sh.querySelectorAll<HTMLButtonElement>('.asc[data-asc]').forEach((b) =>
    b.addEventListener('click', () => salvar(aprenderAscensao(p, b.dataset.asc!), 'Ascensão aprendida!', 'up')),
  );
  sh.querySelectorAll<HTMLButtonElement>('.roupa-op').forEach((b) =>
    b.addEventListener('click', () => {
      p.roupa = b.dataset.roupa || null;
      c.onChange();
      c.rerender();
    }),
  );
  sh.querySelector('.reset-tal')?.addEventListener('click', () => {
    if (!confirm(`Devolver todos os talentos por ${custoReset(p).toLocaleString('pt-BR')} zeny?`)) return;
    selecionado = null;
    salvar(resetarTalentos(p), 'Talentos devolvidos. Escolha um novo caminho!');
  });
}
