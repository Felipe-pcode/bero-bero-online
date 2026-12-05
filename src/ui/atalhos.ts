/**
 * BARRA DE ATALHOS: 6 espaços (teclas 1 a 6) e, se o jogador quiser (botão +),
 * uma segunda linha com mais 6 (7, 8, 9, 0, - e =).
 *
 * Cada espaço guarda uma coisa:
 *  - poção (ou outro consumível): usa na hora
 *  - equipamento: veste na hora (troca rápida de arma, escudo...)
 *  - ação: sentar, abrir um painel, mandar um emote
 *  - habilidade: entra sozinha quando é aprendida nos Talentos; ela é usada
 *    sozinha na luta quando fica pronta, ou só quando o jogador aperta (manual)
 *
 * Para mudar: clique com o botão direito num espaço (ou clique num espaço
 * vazio), ou vá em Opções → Barra de atalhos (lá também dá para trocar a tecla).
 */
import { ITENS, nomeItem, POR_LINHA, TECLAS_ATALHO } from '../core/items';
import { uic } from './skin';
import type { Atalho, ItemInst, Personagem } from '../core/types';
import { EMOTES, imagemDoEmote } from '../render/emotes';
import { icone } from './icones';
import { HABILIDADE, habilidadesDe } from '../core/talentos';

/** Dica curta de uma habilidade na barra: "Bola de Fogo · área · dano ×2.4 · recarga 7 s". */
function dicaDaHabilidade(id: string): string {
  const h = HABILIDADE[id];
  const partes = [h.nome];
  if (h.area) partes.push('área');
  if (h.mult) partes.push(`dano ×${h.mult}${h.golpes ? ` em ${h.golpes} golpes` : ''}`);
  if (h.cura) partes.push(`cura ${Math.round(h.cura * 100)}% da vida`);
  if (h.buff?.defesaPct) partes.push(`+${Math.round(h.buff.defesaPct * 100)}% de defesa por ${h.buff.dur} s`);
  if (h.atordoa) partes.push(`atordoa ${h.atordoa} s`);
  if (h.critico) partes.push('sempre crítico');
  partes.push(`recarga ${h.recarga} s`);
  return partes.join(' · ');
}

/** Ações que cabem na barra: id, ícone (emoji ou imagem da barra), nome. */
export const ACOES: { id: string; ic: string; ui?: string; nome: string }[] = [
  { id: 'sentar', ic: '💤', ui: 'btn_sentar', nome: 'Sentar / levantar' },
  { id: 'auto', ic: '⚔️', ui: 'ic_auto', nome: 'Auto-ataque (liga/desliga)' },
  { id: 'painel:mochila', ic: '🎒', ui: 'btn_mochila', nome: 'Abrir a Mochila' },
  { id: 'painel:atributos', ic: '💪', ui: 'btn_atributos', nome: 'Abrir os Atributos' },
  { id: 'painel:mapa', ic: '🗺️', ui: 'btn_mapa', nome: 'Abrir o Mapa' },
  { id: 'painel:emotes', ic: '😊', ui: 'btn_emotes', nome: 'Abrir os Emotes' },
  { id: 'painel:opcoes', ic: '⚙️', ui: 'btn_opcoes', nome: 'Abrir as Opções' },
  ...EMOTES.map((e) => ({ id: `emote:${e.id}`, ic: e.simbolo, nome: `Emote: ${e.nome}` })),
];

/** Teclas que já andam com o personagem (não podem virar atalho). */
const PROIBIDAS = new Set(['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'enter', 'escape', 'tab', ' ']);

export interface AtalhosCtx {
  p: Personagem;
  /** Onde aparece a janela de escolha. */
  modal: HTMLElement;
  usarItem: (id: string) => void;
  equipar: (uid: number) => void;
  acao: (id: string) => void;
  /** Algo mudou (para salvar). */
  mudou: () => void;
  /** Pede para usar a habilidade agora (sai no próximo golpe, se estiver pronta). */
  usarHabilidade: (id: string) => void;
  /** Imagem pronta de um botão da barra (btn_mochila...), se existir. */
  imagemUi: (nome: string) => string | undefined;
}

const nomeTecla = (k: string) => (k.length === 1 ? k.toUpperCase() : k.replace('arrow', '').slice(0, 3));

export class BarraAtalhos {
  readonly el: HTMLElement;
  private grade: HTMLElement;
  private assinatura = '';

  /** Quantos espaços aparecem (uma ou duas linhas). */
  private get visiveis(): number {
    return POR_LINHA * (this.ctx.p.linhasAtalho === 2 ? 2 : 1);
  }

  constructor(private ctx: AtalhosCtx) {
    this.el = document.createElement('div');
    this.el.className = 'atalhos-caixa';
    this.el.innerHTML = `<div class="atalhos"></div><div class="at-linhas"><button class="at-mais" data-dica="Mais uma linha de atalhos" aria-label="Mostrar a segunda linha de atalhos">+</button><button class="at-menos" data-dica="Esconder a segunda linha" aria-label="Esconder a segunda linha de atalhos">−</button></div>`;
    this.grade = this.el.querySelector('.atalhos')!;
    const linhas = (n: number) => {
      this.ctx.p.linhasAtalho = n;
      this.ctx.mudou();
      this.atualizar();
    };
    this.el.querySelector('.at-mais')!.addEventListener('click', () => linhas(2));
    this.el.querySelector('.at-menos')!.addEventListener('click', () => linhas(1));
    this.el.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('[data-k]');
      if (!b) return;
      const k = Number(b.dataset.k);
      if (this.ctx.p.atalhos![k]) this.usar(k);
      else this.escolher(k);
    });
    this.el.addEventListener('contextmenu', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('[data-k]');
      if (!b) return;
      e.preventDefault();
      this.escolher(Number(b.dataset.k));
    });
    window.addEventListener('keydown', (e) => {
      if (e.repeat || e.ctrlKey || e.altKey || e.metaKey) return;
      const el = document.activeElement;
      if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement) return;
      if (this.esperandoTecla !== null) return;
      const k = (this.ctx.p.teclasAtalho ?? TECLAS_ATALHO).indexOf(e.key.toLowerCase());
      if (k < 0 || k >= this.visiveis) return;
      e.preventDefault();
      this.usar(k);
      const b = this.el.querySelector<HTMLElement>(`[data-k="${k}"]`);
      b?.classList.add('apertado');
      setTimeout(() => b?.classList.remove('apertado'), 140);
    });
    this.atualizar();
  }

  /** Usa o que está no espaço k. */
  usar(k: number): void {
    const a = this.ctx.p.atalhos?.[k];
    if (!a) return;
    if (a.tipo === 'item') this.ctx.usarItem(a.id);
    else if (a.tipo === 'equip') this.ctx.equipar(a.uid);
    else if (a.tipo === 'acao') this.ctx.acao(a.id);
    else if (a.tipo === 'habilidade') this.ctx.usarHabilidade(a.id);
  }

  /**
   * Recarga das habilidades na barra (chamado várias vezes por segundo):
   * "falta" = segundos que faltam, "total" = recarga cheia. Só mexe no
   * sombreado, sem redesenhar a barra.
   */
  recargas(falta: (id: string) => { falta: number; total: number } | null): void {
    this.grade.querySelectorAll<HTMLElement>('[data-hab]').forEach((b) => {
      const r = falta(b.dataset.hab!);
      const f = r && r.falta > 0 ? Math.min(1, r.falta / r.total) : 0;
      b.style.setProperty('--cd', String(f));
      const t = b.querySelector<HTMLElement>('.at-cd-t');
      if (t) t.textContent = r && r.falta > 0.05 ? (r.falta >= 10 ? String(Math.ceil(r.falta)) : r.falta.toFixed(1)) : '';
      b.classList.toggle('pronta', !f);
    });
  }

  /** Item de verdade do atalho de equipamento (na mochila ou vestido). */
  private itemDoUid(uid: number): { it: ItemInst; vestido: boolean } | null {
    const p = this.ctx.p;
    const m = p.mochila.find((i) => i.uid === uid);
    if (m) return { it: m, vestido: false };
    const v = Object.values(p.equipado).find((i) => i?.uid === uid);
    return v ? { it: v, vestido: true } : null;
  }

  /** Ícone, nome e número (quantidade) de um atalho. */
  private visual(a: Atalho | null): { ic: string; nome: string; dica?: string; n?: number; apagado?: boolean; vestido?: boolean; hab?: string; manual?: boolean } {
    if (!a) return { ic: '', nome: 'Vazio: clique para escolher' };
    if (a.tipo === 'item') {
      const d = ITENS[a.id];
      if (!d) return { ic: '❔', nome: 'Item desconhecido' };
      const n = this.ctx.p.estoque[a.id] ?? 0;
      const cura = d.efeito?.curaPct;
      const oQueFaz = cura ? `recupera ${Math.round(cura * 100)}% da vida` : (d.descricao ?? '');
      return { ic: icone(a.id), nome: d.nome, dica: oQueFaz ? `${d.nome} · ${oQueFaz}` : d.nome, n, apagado: n <= 0 };
    }
    if (a.tipo === 'equip') {
      const r = this.itemDoUid(a.uid);
      if (!r) return { ic: '❔', nome: 'Equipamento que não está mais com você', apagado: true };
      return { ic: r.it.identificado ? icone(r.it.id) : uic('ic_desconhecido', '❓'), nome: nomeItem(r.it), dica: `${nomeItem(r.it)} · ${r.vestido ? 'vestido (aperte para tirar)' : 'aperte para vestir'}`, vestido: r.vestido };
    }
    if (a.tipo === 'acao') {
      const ac = ACOES.find((x) => x.id === a.id);
      if (!ac) return { ic: '❔', nome: 'Ação' };
      const em = a.id.startsWith('emote:') ? a.id.slice(6) : null;
      const img = em ? imagemDoEmote(em) : ac.ui ? this.ctx.imagemUi(ac.ui) : undefined;
      return { ic: img ? `<img class="icn" src="${img}" alt="" onerror="this.replaceWith('${ac.ic}')">` : ac.ic, nome: ac.nome };
    }
    const h = HABILIDADE[a.id];
    if (!h) return { ic: uic('ic_habilidade', '✨'), nome: 'Habilidade' };
    const manual = (this.ctx.p.habManual ?? []).includes(h.id);
    return { ic: uic(`hab_${h.id}`, '✨'), nome: h.nome, dica: dicaDaHabilidade(h.id), hab: h.id, manual };
  }

  /** Redesenha só se algo mudou (chamado várias vezes por segundo). */
  atualizar(): void {
    const p = this.ctx.p;
    const teclas = p.teclasAtalho ?? TECLAS_ATALHO;
    const vis = (p.atalhos ?? []).slice(0, this.visiveis).map((a) => this.visual(a));
    const ass = JSON.stringify([teclas, vis]);
    if (ass === this.assinatura) return;
    this.assinatura = ass;
    const duas = this.visiveis > POR_LINHA;
    this.el.classList.toggle('duas', duas);
    this.el.querySelector<HTMLButtonElement>('.at-mais')!.disabled = duas;
    this.el.querySelector<HTMLButtonElement>('.at-menos')!.disabled = !duas;
    this.grade.innerHTML = vis
      .map(
        (v, k) =>
          `<button class="atalho${v.apagado ? ' apagado' : ''}${v.vestido ? ' vestido' : ''}${v.hab ? ' hab' : ''}${p.atalhos![k] ? '' : ' vazio'}" data-k="${k}"${v.hab ? ` data-hab="${v.hab}"` : ''} data-dica="${(v.dica ?? v.nome).replace(/"/g, '')}" aria-label="Atalho ${nomeTecla(teclas[k])}: ${v.nome.replace(/"/g, '')}">
            <span class="at-ic">${v.ic}</span><kbd>${nomeTecla(teclas[k])}</kbd>${v.n !== undefined ? `<b class="at-n">${v.n}</b>` : ''}${v.vestido ? '<em class="at-e">E</em>' : ''}${v.hab ? `<i class="at-cd"></i><b class="at-cd-t"></b>${v.manual ? '' : '<em class="at-auto">A</em>'}` : ''}
          </button>`,
      )
      .join('');
  }

  // ---------------------------------------------------------------- Escolher o que vai no espaço

  /** Abre a janela para escolher o que fica no espaço k. */
  escolher(k: number): void {
    const p = this.ctx.p;
    const teclas = p.teclasAtalho ?? TECLAS_ATALHO;
    const consumiveis = Object.values(ITENS).filter((d) => d.tipo === 'consumivel' && d.efeito);
    const equips: ItemInst[] = [...Object.values(p.equipado).filter((i): i is ItemInst => !!i), ...p.mochila];
    const opc = (dado: string, ic: string, nome: string, extra = '') => `<button class="op" data-op='${dado}' title="${nome.replace(/"/g, '')}"><span class="at-ic">${ic}</span><small>${nome}</small>${extra}</button>`;
    const habs = habilidadesDe(p);
    const m = this.ctx.modal;
    m.innerHTML = `
      <div class="modal-card escolha-atalho">
        <h2>Atalho da tecla ${nomeTecla(teclas[k])}</h2>
        <h3>Poções</h3>
        <div class="ops">${consumiveis.map((d) => opc(JSON.stringify({ tipo: 'item', id: d.id }), icone(d.id), d.nome, `<b class="at-n">${p.estoque[d.id] ?? 0}</b>`)).join('')}</div>
        <h3>Equipamentos <span class="help">(troca rápida: aperte a tecla e ele é vestido)</span></h3>
        <div class="ops">${equips.length ? equips.map((it) => opc(JSON.stringify({ tipo: 'equip', uid: it.uid }), it.identificado ? icone(it.id) : uic('ic_desconhecido', '❓'), nomeItem(it))).join('') : '<p class="help">Nenhum equipamento.</p>'}</div>
        <h3>Ações</h3>
        <div class="ops">${ACOES.map((a) => opc(JSON.stringify({ tipo: 'acao', id: a.id }), this.visual({ tipo: 'acao', id: a.id }).ic, a.nome)).join('')}</div>
        <h3>Habilidades <span class="help">(A = usada sozinha na luta; sem o A, só quando você aperta)</span></h3>
        ${habs.length ? `<div class="ops">${habs.map((h) => opc(JSON.stringify({ tipo: 'habilidade', id: h.id }), uic(`hab_${h.id}`, '✨'), h.nome)).join('')}</div>
        <div class="hab-modos">${habs.map((h) => `<label><input type="checkbox" data-auto="${h.id}" ${(p.habManual ?? []).includes(h.id) ? '' : 'checked'}> ${h.nome}: usar sozinha no combate automático</label>`).join('')}</div>` : '<p class="help">Aprenda um losango nos Talentos para ganhar habilidades.</p>'}
        <div class="linha-botoes"><button class="wide limpar">Deixar vazio</button><button class="wide fechar">Fechar</button></div>
      </div>`;
    m.classList.remove('hidden');
    const fechar = () => {
      m.classList.add('hidden');
      m.innerHTML = '';
    };
    m.querySelectorAll<HTMLButtonElement>('.op').forEach((b) =>
      b.addEventListener('click', () => {
        p.atalhos![k] = JSON.parse(b.dataset.op!) as Atalho;
        this.ctx.mudou();
        this.atualizar();
        fechar();
      }),
    );
    m.querySelectorAll<HTMLInputElement>('[data-auto]').forEach((c) =>
      c.addEventListener('change', () => {
        const id = c.dataset.auto!;
        p.habManual = (p.habManual ?? []).filter((x) => x !== id);
        if (!c.checked) p.habManual.push(id);
        this.ctx.mudou();
        this.atualizar();
      }),
    );
    m.querySelector('.limpar')!.addEventListener('click', () => {
      p.atalhos![k] = null;
      this.ctx.mudou();
      this.atualizar();
      fechar();
    });
    m.querySelector('.fechar')!.addEventListener('click', fechar);
    m.addEventListener('click', (e) => e.target === m && fechar(), { once: true });
  }

  // ---------------------------------------------------------------- Opções: trocar o conteúdo e a tecla

  private esperandoTecla: number | null = null;

  /** Seção "Barra de atalhos" do painel de Opções. */
  htmlOpcoes(): string {
    const p = this.ctx.p;
    const teclas = p.teclasAtalho ?? TECLAS_ATALHO;
    return `<div class="op-atalhos">${(p.atalhos ?? [])
      .map((a, k) => {
        const v = this.visual(a);
        return `<div class="op-at"><button class="tecla" data-tecla="${k}" title="Trocar a tecla">${nomeTecla(teclas[k])}</button><span class="at-ic">${v.ic}</span><span class="op-nome">${a ? v.nome : '—'}</span><button class="trocar" data-trocar="${k}">Trocar</button></div>`;
      })
      .join('')}</div>
      <div class="linha-botoes"><button class="wide teclas-padrao">Teclas padrão</button></div>`;
  }

  /** Liga os botões da seção de Opções (redesenha chamando "redesenhar"). */
  ligarOpcoes(raiz: HTMLElement, redesenhar: () => void): void {
    const p = this.ctx.p;
    raiz.querySelectorAll<HTMLButtonElement>('[data-trocar]').forEach((b) =>
      b.addEventListener('click', () => {
        this.escolher(Number(b.dataset.trocar));
        // Quando a janela fechar, a lista das Opções mostra o novo atalho
        const obs = new MutationObserver(() => {
          if (this.ctx.modal.classList.contains('hidden')) {
            obs.disconnect();
            redesenhar();
          }
        });
        obs.observe(this.ctx.modal, { attributes: true, attributeFilter: ['class'] });
      }),
    );
    raiz.querySelectorAll<HTMLButtonElement>('[data-tecla]').forEach((b) =>
      b.addEventListener('click', () => {
        const k = Number(b.dataset.tecla);
        this.esperandoTecla = k;
        b.textContent = '…';
        b.classList.add('esperando');
        const ouvir = (e: KeyboardEvent) => {
          e.preventDefault();
          e.stopPropagation();
          window.removeEventListener('keydown', ouvir, true);
          this.esperandoTecla = null;
          const t = e.key.toLowerCase();
          if (t !== 'escape' && !PROIBIDAS.has(t)) {
            const lista = [...(p.teclasAtalho ?? TECLAS_ATALHO)];
            // Se a tecla já era de outro espaço, os dois trocam
            const outro = lista.indexOf(t);
            if (outro >= 0) lista[outro] = lista[k];
            lista[k] = t;
            p.teclasAtalho = lista;
            this.ctx.mudou();
            this.atualizar();
          }
          redesenhar();
        };
        window.addEventListener('keydown', ouvir, true);
      }),
    );
    raiz.querySelector('.teclas-padrao')?.addEventListener('click', () => {
      p.teclasAtalho = [...TECLAS_ATALHO];
      this.ctx.mudou();
      this.atualizar();
      redesenhar();
    });
  }
}
