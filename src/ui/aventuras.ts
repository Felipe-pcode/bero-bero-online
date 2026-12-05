/**
 * PAINEL DE AVENTURAS: Masmorra (3 dificuldades), Torre sem Fim e Mítica+.
 * Mostra os pré-requisitos e as fraquezas do chefe antes de entrar.
 */
import {
  AVENTURAS, DIFICULDADES, NOME_ELEMENTO, NOME_FISICO, configMasmorra, configMitica, configTorre, motivoNaoEntra, poderMinMitica,
  type ConfigArena, type Dificuldade,
} from '../core/arena';
import { pontosDePoder } from '../core/formulas';
import { Rng } from '../core/rng';
import type { Personagem } from '../core/types';
import type { DanoFisico } from '../core/types';
import { abrirArena } from './arena';
import { uic } from './skin';
import { retratoDoMonstro } from '../render/assets';
import type { PainelCtx } from './talentos';

/** O que o painel precisa do jogo. */
export interface AventurasCtx {
  rng: Rng;
  /** Pausa o farm do mapa enquanto a luta acontece. */
  pausar: (sim: boolean) => void;
  /** Depois da luta (para salvar, atualizar o personagem e a barra). */
  depois: () => void;
  log: (msg: string, cls?: string) => void;
}

let miticaEscolhida = 1;

export function renderAventuras(c: PainelCtx & { fechar: () => void; aventuras?: AventurasCtx }): void {
  const p: Personagem = c.p;
  const av = p.aventuras!;
  const poder = pontosDePoder(p);
  const ctx = c.aventuras;
  const m = AVENTURAS.masmorras[0];
  const fq = m.chefe.fraquezas;
  const img = retratoDoMonstro(m.chefe.id);
  const botao = (cfg: ConfigArena, texto: string) => {
    const err = motivoNaoEntra(p, poder, cfg);
    return `<button class="acao entrar" data-cfg='${JSON.stringify(cfg.chave)}' ${err || !ctx ? 'disabled' : ''}>${texto}</button>${err ? `<small class="aviso">${err}</small>` : ''}`;
  };
  const mitMax = av.miticaMax + 1;
  miticaEscolhida = Math.max(1, Math.min(mitMax, miticaEscolhida));
  c.sheet.innerHTML = `
    ${c.header('Aventuras')}
    <p class="help">Seu Poder: <b>${poder}</b>. Enquanto você estiver numa aventura, o farm do mapa espera.</p>
    <div class="av-card">
      <div class="av-topo">${img ? `<img src="${img}" alt="">` : '🦖'}<div><h3>${uic('ic_masmorra', '🕳️')} ${m.nome}</h3><p class="help">${m.descricao}</p></div></div>
      <p>Grupo de 3: você + 2 aventureiros (bots). ${m.ondas.length} ondas e o chefe <b>${m.chefe.nome}</b>.</p>
      <div class="fraquezas">Fraquezas do chefe: <span class="fq">${uic(`fq_${fq.fisico}`, '⚔')} ${NOME_FISICO[fq.fisico as DanoFisico]}</span><span class="fq">${uic(`el_${fq.elemento}`, '✦')} ${NOME_ELEMENTO[fq.elemento]}</span></div>
      <p class="help">Acertar as fraquezas esvazia a barra de quebra. Chefe quebrado não ataca, leva mais dano e, se morrer assim, dá um item a mais.</p>
      <div class="av-difs">${DIFICULDADES.map((d) => {
        const D = (m.dificuldades as Record<Dificuldade, { nome: string; nivel: number; nivelMin: number; poderMin: number }>)[d];
        const venceu = (av.vencidas[m.id] ?? []).includes(d);
        return `<div class="av-dif ${venceu ? 'venceu' : ''}"><b>${D.nome} ${venceu ? '✔' : ''}</b><small>Monstros Nv. ${D.nivel} · pede Nv. ${D.nivelMin} e ${D.poderMin} de Poder</small>${botao(configMasmorra(m.id, d), 'Entrar')}</div>`;
      }).join('')}</div>
    </div>
    <div class="av-card">
      <h3>${uic('ic_torre', '🗼')} Torre sem Fim</h3>
      <p>Sozinho, andar por andar. A cada ${AVENTURAS.torre.chefeACada} andares, um chefe com fraquezas sorteadas. Recorde: <b>andar ${av.torreMax}</b>.</p>
      <div class="av-difs">
        <div class="av-dif"><b>Andar ${av.torreMax + 1}</b><small>Monstros Nv. ${Math.round(AVENTURAS.torre.nivelBase + (av.torreMax + 1) * AVENTURAS.torre.nivelPorAndar)}</small>${av.torreMax + 1 <= AVENTURAS.torre.andares ? botao(configTorre(av.torreMax + 1, new Rng(1)), 'Subir') : '<small>Topo do protótipo!</small>'}</div>
      </div>
    </div>
    <div class="av-card">
      <h3>${uic('ic_mitica', '💠')} Mítica+</h3>
      <p>A ${m.nome} cada vez mais forte (+${Math.round((AVENTURAS.mitica.mult - 1) * 100)}% de vida e ataque por nível), com <b>${AVENTURAS.mitica.tempo / 60} minutos</b>. Vencer no tempo libera o próximo nível. O bônus do chefe quebrado diminui a cada nível.</p>
      <p>Maior nível vencido: <b>${av.miticaMax ? `+${av.miticaMax}` : 'nenhum'}</b>.</p>
      <div class="av-difs"><div class="av-dif">
        <label>Nível <select class="mit-nivel">${Array.from({ length: mitMax }, (_, k) => `<option value="${k + 1}" ${k + 1 === miticaEscolhida ? 'selected' : ''}>+${k + 1}</option>`).join('')}</select></label>
        <small>Pede ${poderMinMitica(miticaEscolhida)} de Poder</small>
        ${botao(configMitica(miticaEscolhida), 'Entrar')}
      </div></div>
    </div>`;
  c.bindClose();
  c.sheet.querySelector<HTMLSelectElement>('.mit-nivel')?.addEventListener('change', (e) => {
    miticaEscolhida = Number((e.target as HTMLSelectElement).value);
    c.rerender();
  });
  c.sheet.querySelectorAll<HTMLButtonElement>('.entrar').forEach((b) =>
    b.addEventListener('click', () => {
      if (!ctx) return;
      const ch = JSON.parse(b.dataset.cfg!) as ConfigArena['chave'];
      const cfg = ch.masmorra ? configMasmorra(ch.masmorra, ch.dificuldade!) : ch.mitica !== undefined ? configMitica(ch.mitica) : configTorre(ch.andar!, ctx.rng);
      c.fechar();
      abrirArena(p, cfg, ctx);
    }),
  );
}
