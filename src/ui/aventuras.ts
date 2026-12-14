/**
 * PAINEL DE AVENTURAS: Masmorra (5 dificuldades; Difícil, Insana e Abissal dão sets), Torre sem Fim e Mítica+.
 * Mostra os pré-requisitos e as fraquezas do chefe antes de entrar.
 */
import {
  AVENTURAS, DIFICULDADES, NOME_ELEMENTO, NOME_FISICO, configMasmorra, configMitica, configTorre, motivoNaoEntra, poderMinMitica, chanceDivina,
  type ConfigArena, type Dificuldade,
} from '../core/arena';
import { pontosDePoder } from '../core/formulas';
import { Rng } from '../core/rng';
import type { Personagem, Raridade } from '../core/types';
import { NOME_RARIDADE } from '../core/items';
import type { DanoFisico } from '../core/types';
import { abrirArena } from './arena';
import { uic } from './skin';
import type { PainelCtx } from './talentos';
import type { Application } from 'pixi.js';

/** O que o painel precisa do jogo. */
export interface AventurasCtx {
  rng: Rng;
  /** Pausa o farm do mapa enquanto a luta acontece. */
  pausar: (sim: boolean) => void;
  /** Depois da luta (para salvar, atualizar o personagem e a barra). */
  depois: () => void;
  log: (msg: string, cls?: string) => void;
  /** O desenho do jogo: a aventura monta o mapa dela e esconde o mapa do farm. */
  palco?: () => { app: Application; esconder: (sim: boolean) => void };
  /** Torre: quem cai volta para a cidade. */
  voltarCidade?: () => void;
  /** Liga a barra de atalhos à luta (habilidades e recargas); null desliga. */
  barra?: (usar: ((id: string) => boolean) | null, recargas: (() => Record<string, number>) | null) => void;
}

let miticaEscolhida = 1;

export function renderAventuras(c: PainelCtx & { fechar: () => void; aventuras?: AventurasCtx }): void {
  const p: Personagem = c.p;
  const av = p.aventuras!;
  const poder = pontosDePoder(p);
  const ctx = c.aventuras;
  const m = AVENTURAS.masmorras[0];
  const fq = m.chefe.fraquezas;
  const botao = (cfg: ConfigArena, texto: string, largo = false) => {
    const err = motivoNaoEntra(p, poder, cfg);
    return `<button class="${err ? 'btn-claro' : 'btn-verde'} entrar ${largo ? 'wide' : ''}" data-cfg='${JSON.stringify(cfg.chave)}' ${err || !ctx ? 'disabled' : ''}>${texto}</button>`;
  };
  const mitMax = av.miticaMax + 1;
  miticaEscolhida = Math.max(1, Math.min(mitMax, miticaEscolhida));
  const andar = av.torreMax + 1;
  const cfgTorre = andar <= AVENTURAS.torre.andares ? configTorre(andar, new Rng(1)) : null;
  const cfgMit = configMitica(miticaEscolhida);
  const errMit = motivoNaoEntra(p, poder, cfgMit);
  c.sheet.innerHTML = `
    ${c.header(`${uic('btn_aventuras', '🏰')} Aventuras <span class="tal-livres">Seu Poder: ${poder.toLocaleString('pt-BR')}</span>`)}
    <div class="av-lay">
      <div class="caixa av-masmorra">
        <div class="av-banner"><img src="assets/ui/cenas/banner_toca.png" alt="${m.nome}: fraquezas ${NOME_FISICO[fq.fisico as DanoFisico]} e ${NOME_ELEMENTO[fq.elemento]}"></div>
        <p class="help">Você + 2 aventureiros, ${m.ondas.length} ondas e o chefe <b>${m.chefe.nome}</b>. Acerte as fraquezas para quebrar o chefe: quebrado ele não ataca, leva mais dano e, se morrer assim, dá um item a mais.</p>
        ${DIFICULDADES.map((d) => {
          const D = (m.dificuldades as Record<Dificuldade, { nome: string; nivel: number; nivelMin: number; poderMin: number; set?: string; chanceSet?: number }>)[d];
          const venceu = (av.vencidas[m.id] ?? []).includes(d);
          const err = motivoNaoEntra(p, poder, configMasmorra(m.id, d));
          const estado = venceu ? '<small class="ok">✔ Concluída</small>' : err ? `<small class="trava">Bloqueado · ${err}</small>` : '<small class="ok">Disponível</small>';
          return `<div class="av-dif ${err ? 'travada' : ''}"><div><h3>${D.nome}</h3><span>Monstros Nv. ${D.nivel} · pede Nv. ${D.nivelMin} e ${D.poderMin.toLocaleString('pt-BR')} de Poder</span>${D.set ? `<span>🎁 Peça de set <b class="r-${D.set}">${NOME_RARIDADE[D.set as Raridade]}</b>: ${Math.round((D.chanceSet ?? 0) * 100)}% por vitória</span>` : ''}${estado}</div>${err ? '<i class="cadeado">🔒</i>' : ''}${botao(configMasmorra(m.id, d), 'Entrar')}</div>`;
        }).join('')}
      </div>
      <div class="av-col">
        <div class="caixa av-modo">
          <img src="assets/ui/cenas/torre.png" alt="">
          <div><h3>Torre sem Fim</h3><b class="av-grande">Andar ${Math.min(andar, AVENTURAS.torre.andares)}</b><small>Sozinho. Monstros Nv. ${cfgTorre ? cfgTorre.nivel : '—'}; chefe a cada ${AVENTURAS.torre.chefeACada} andares. Recorde: andar ${av.torreMax}.</small></div>
          ${cfgTorre ? botao(cfgTorre, 'Subir', true) : '<p class="help wide">Você chegou ao topo do protótipo!</p>'}
        </div>
        <div class="caixa av-modo">
          <img src="assets/ui/cenas/mitica.png" alt="">
          <div><h3>Mítica+</h3>
            <div class="mit-sel"><button class="mit-menos" ${miticaEscolhida <= 1 ? 'disabled' : ''}>‹</button><b class="av-grande">+${miticaEscolhida}</b><button class="mit-mais" ${miticaEscolhida >= mitMax ? 'disabled' : ''}>›</button></div>
            <small>${chanceDivina(miticaEscolhida) > 0 ? `⚜️ Arma <b class="r-divino">Divina</b>: ${(chanceDivina(miticaEscolhida) * 100).toFixed(2)}% por vitória.` : `⚜️ Arma <b class="r-divino">Divina</b>: só acima da +${AVENTURAS.divina.chaveMin}.`}</small><small>Tempo · ${AVENTURAS.mitica.tempo / 60} min · +${Math.round((AVENTURAS.mitica.mult - 1) * 100)}% de força por nível. Melhor: ${av.miticaMax ? `+${av.miticaMax}` : 'nenhum'}.</small>
            ${errMit ? `<small class="trava">${errMit}</small>` : `<small>Pede ${poderMinMitica(miticaEscolhida).toLocaleString('pt-BR')} de Poder</small>`}
          </div>
          ${botao(cfgMit, 'Entrar', true)}
        </div>
      </div>
    </div>`;
  c.bindClose();
  c.sheet.querySelector('.mit-menos')?.addEventListener('click', () => { miticaEscolhida--; c.rerender(); });
  c.sheet.querySelector('.mit-mais')?.addEventListener('click', () => { miticaEscolhida++; c.rerender(); });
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
