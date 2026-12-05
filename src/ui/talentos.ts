/**
 * PAINEL DE TALENTOS: a roda (SVG), a classe reconhecida, a ascensão, as
 * habilidades e as roupas. Desenho provisório: a arte final vem depois.
 */
import type { Personagem } from '../core/types';
import { uic } from './skin';
import {
  HABILIDADE, LINHA, NO, TALENTOS, aprender, aprenderAscensao, aprendidos, ascensaoAtiva, classeDe, custoReset, habilidadesDe,
  nomeRoupa, podeAprender, podeRemover, pontosAscensaoTotal, pontosPorLinha, removerComPena, resetarTalentos, type BonusTalento,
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
};

export function textoBonus(b: BonusTalento): string {
  return (Object.keys(b) as (keyof BonusTalento)[])
    .filter((k) => b[k])
    .map((k) => `${NOME_BONUS[k][0]} ${NOME_BONUS[k][1](b[k]!)}`)
    .join(' · ');
}

let selecionado: string | null = null;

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
      const r = n.id === 'centro' ? 6 : n.notavel || n.habilidade ? 5 : 3.6;
      const cor = corDoNo(n.id);
      const cls = `no ${ok ? 'tem' : pode ? 'pode' : 'longe'} ${selecionado === n.id ? 'sel' : ''} ${n.habilidade ? 'hab' : ''}`;
      const forma = n.habilidade
        ? `<rect x="${n.x - r}" y="${n.y - r}" width="${r * 2}" height="${r * 2}" rx="1.5" transform="rotate(45 ${n.x} ${n.y})" fill="${ok ? cor : '#3b2f5c'}" stroke="${cor}"/>`
        : `<circle cx="${n.x}" cy="${n.y}" r="${r}" fill="${ok ? cor : '#3b2f5c'}" stroke="${cor}"/>`;
      return `<g class="${cls}" data-no="${n.id}">${forma}</g>`;
    })
    .join('');
  // Rótulos das linhas na borda
  const rotulos = TALENTOS.linhas
    .map((l, k) => {
      const a = ((-90 + 60 * k) * Math.PI) / 180;
      return `<text x="${Math.cos(a) * 112}" y="${Math.sin(a) * 112 + 2}" fill="${l.cor}">${l.icone} ${l.nome}</text>`;
    })
    .join('');
  const sel = selecionado ? NO[selecionado] : null;
  let detalhe = '<p class="help">Toque num ponto da roda para ver o que ele dá. Losangos são habilidades ativas; pontos grandes são notáveis.</p>';
  if (sel && sel.id !== 'centro') {
    const ok = tem.has(sel.id);
    const err = ok ? null : podeAprender(p, sel.id);
    const hab = sel.habilidade ? HABILIDADE[sel.habilidade] : null;
    detalhe = `<div class="tal-detalhe">
      <b style="color:${corDoNo(sel.id)}">${sel.nome}</b>
      ${hab ? `<p>Habilidade ativa: ${hab.desc} Recarga ${hab.recarga} s.${hab.mult ? ` Dano ×${hab.mult}${hab.golpes ? ` em ${hab.golpes} golpes` : ''}.` : ''}</p>` : ''}
      ${textoBonus(sel.bonus) ? `<p>${textoBonus(sel.bonus)}</p>` : ''}
      ${ok
        ? `<button class="acao tirar-pena" ${podeRemover(p, sel.id) ? '' : 'disabled'}>🪶 Tirar com Pena do Recomeço (${p.estoque['pena_do_recomeco'] ?? 0})</button>`
        : `<button class="acao aprender" ${err ? 'disabled' : ''}>Aprender (1 ponto)</button>${err ? `<small class="aviso">${err}</small>` : ''}`}
    </div>`;
  }
  const asc = TALENTOS.ascensao[classe.id] ?? [];
  const ascTem = ascensaoAtiva(p);
  const ascTotal = pontosAscensaoTotal(p);
  const habs = habilidadesDe(p);
  c.sheet.innerHTML = `
    ${c.header('Talentos e classe')}
    <div class="tal-topo">
      <div class="tal-classe"><span>${uic(`classe_${classe.id}`, classe.icone)}</span><div><b>${classe.nome}</b><small>${classe.tipo === 'principal' ? 'Classe principal' : classe.tipo === 'dual' ? 'Classe dual' : `Sem classe: junte ${TALENTOS.regras.principalMinimo} pontos numa linha`}</small></div></div>
      <div class="tal-pontos"><b>${livres}</b><small>ponto${livres === 1 ? '' : 's'} livre${livres === 1 ? '' : 's'}</small></div>
    </div>
    <div class="tal-barras">${TALENTOS.linhas.map((l) => `<div title="${l.nome}"><i style="width:${Math.min(100, (pts[l.id] / 12) * 100)}%;background:${l.cor}"></i><span>${uic(`classe_${l.id}`, l.icone)} ${pts[l.id]}</span></div>`).join('')}</div>
    <svg class="roda" viewBox="-125 -125 250 250">${linhas.join('')}${nos}${rotulos}</svg>
    ${detalhe}
    <h3>Habilidades ativas <small>(usadas sozinhas na luta, até ${TALENTOS.regras.maxHabilidadesAtivas})</small></h3>
    <div class="tal-habs">${habs.map((h) => `<div>${uic(`hab_${h.id}`, '◆')}<b>${h.nome}</b><small>${h.desc} · ${h.recarga} s</small></div>`).join('') || '<p class="help">Nenhuma ainda. Os losangos da roda dão habilidades.</p>'}</div>
    <h3>Ascensão ${classe.tipo !== 'nenhuma' ? `de ${classe.nome}` : ''} <small>${ascTem.length}/${ascTotal} (1 ponto a cada ${TALENTOS.regras.ascensaoACadaNiveis} Níveis de Talento)</small></h3>
    ${classe.tipo === 'nenhuma' ? '<p class="help">Abre quando a classe for reconhecida.</p>' : `<div class="tal-asc">${asc
      .map((n, k) => {
        const ok = ascTem.some((x) => x.id === n.id);
        const pode = !ok && ascTem.length < ascTotal && (k === 0 || ascTem.some((x) => x.id === asc[k - 1].id));
        return `<button class="asc ${ok ? 'tem' : ''}" data-asc="${n.id}" ${pode ? '' : 'disabled'}><b>${n.nome}</b><small>${textoBonus(n.bonus)}</small></button>`;
      })
      .join('')}</div>`}
    <h3>Roupas</h3>
    ${(p.roupas ?? []).length ? `<label class="linha">Vestir: <select class="roupa"><option value="">Aventureiro (padrão)</option>${(p.roupas ?? []).map((r) => `<option value="${r}" ${p.roupa === r ? 'selected' : ''}>${nomeRoupa(r)}</option>`).join('')}</select></label><p class="help">A arte de cada roupa chega no próximo briefing.</p>` : '<p class="help">Cada classe reconhecida libera uma roupa.</p>'}
    <button class="wide reset-tal">Devolver todos os pontos (${custoReset(p)} zeny)</button>
  `;
  c.bindClose();
  const sh = c.sheet;
  const salvar = (msg: string | null, ok: string, cls = 'info') => {
    c.log(msg ?? ok, msg ? 'bad' : cls);
    c.onChange();
    c.rerender();
  };
  sh.querySelectorAll<SVGGElement>('.roda .no').forEach((g) =>
    g.addEventListener('click', () => {
      const id = g.dataset.no!;
      // Toque duplo num ponto que pode ser aprendido: aprende direto
      if (selecionado === id && !tem.has(id) && !podeAprender(p, id)) {
        const antes = classeDe(p).id;
        const err = aprender(p, id);
        const depois = classeDe(p);
        salvar(err, depois.id !== antes && depois.tipo !== 'nenhuma' ? `🌀 Classe reconhecida: ${depois.nome}! Roupa liberada.` : `Aprendeu ${NO[id].nome}.`, depois.id !== antes ? 'up' : 'info');
        return;
      }
      selecionado = id;
      c.rerender();
    }),
  );
  sh.querySelector('.aprender')?.addEventListener('click', () => {
    const antes = classeDe(p).id;
    const err = aprender(p, selecionado!);
    const depois = classeDe(p);
    salvar(err, depois.id !== antes && depois.tipo !== 'nenhuma' ? `🌀 Classe reconhecida: ${depois.nome}! Roupa liberada.` : `Aprendeu ${NO[selecionado!].nome}.`, depois.id !== antes ? 'up' : 'info');
  });
  sh.querySelector('.tirar-pena')?.addEventListener('click', () => {
    const err = removerComPena(p, selecionado!);
    salvar(err, 'A pena devolveu 1 ponto de talento.');
  });
  sh.querySelectorAll<HTMLButtonElement>('.asc[data-asc]').forEach((b) =>
    b.addEventListener('click', () => salvar(aprenderAscensao(p, b.dataset.asc!), 'Ascensão aprendida!', 'up')),
  );
  sh.querySelector<HTMLSelectElement>('.roupa')?.addEventListener('change', (e) => {
    p.roupa = (e.target as HTMLSelectElement).value || null;
    c.onChange();
  });
  sh.querySelector('.reset-tal')?.addEventListener('click', () => {
    if (!confirm(`Devolver todos os talentos por ${custoReset(p)} zeny?`)) return;
    selecionado = null;
    salvar(resetarTalentos(p), 'Talentos devolvidos. Escolha um novo caminho!');
  });
}
