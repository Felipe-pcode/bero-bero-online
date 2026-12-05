/**
 * TELA DA AVENTURA (masmorra, torre, Mítica+). A luta acontece num MAPA de
 * verdade (src/render/aventura.ts): o grupo anda pelo caminho e os monstros
 * aparecem conforme ele avança. Aqui fica só o que vai por cima do mapa:
 * título, tempo, cartões do grupo, painel do chefe (vida e quebra), o botão
 * "Defender!", o orbe de inspiração, o registro e a tela do fim.
 * As regras estão em src/core/arena.ts.
 */
import {
  AVENTURAS, NOME_ELEMENTO, NOME_FISICO, avancarArena, configTorre, defender, novaArena, pegarOrbe, receberRecompensa,
  type ConfigArena, type EstadoArena, type EventoArena, type Lutador,
} from '../core/arena';
import { ITENS, nomeItem } from '../core/items';
import type { Personagem } from '../core/types';
import { retratoDoHeroi } from '../render/heroPack';
import { CenaAventura } from '../render/aventura';
import { icone } from './icones';
import { uic } from './skin';
import type { AventurasCtx } from './aventuras';

const fmtT = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/** Cartão do grupo, à esquerda (retrato, nome, classe e vida). */
function cartao(l: Lutador): string {
  const img = l.look ? retratoDoHeroi(l.look) : null;
  return `<div class="pcard ${l.jogador ? 'eu' : ''}" data-id="${l.id}">
    <div class="p-img">${img ? `<img src="${img}" alt="">` : '🙂'}</div>
    <div class="p-info"><b class="serifa">${l.nome}</b><small>${l.classe ?? ''}</small><div class="bar hp"><i></i></div></div></div>`;
}

/**
 * Abre a aventura. "continuando": já estava numa aventura (próximo andar da
 * torre): o mapa do farm continua escondido e o farm parado.
 */
export function abrirArena(p: Personagem, cfg: ConfigArena, ctx: AventurasCtx, continuando = false): void {
  if (!continuando) ctx.pausar(true);
  const a: EstadoArena = novaArena(p, cfg, ctx.rng);
  const palco = ctx.palco?.();
  const cena = palco ? new CenaAventura(palco.app, a, { tipo: cfg.tipo }) : null;
  if (palco && !continuando) palco.esconder(true);
  // Até a cena carregar, o motor espera (o grupo ainda não entrou)
  a.andando = true;
  let pronto = !cena;
  if (cena) void cena.montar().then(() => (pronto = true));
  else a.andando = false;
  // Barra de atalhos: as habilidades vão para a luta daqui
  ctx.barra?.((id) => {
    if (!a.grupo[0].habilidades.some((h) => h.id === id)) return false;
    a.fila = id;
    return true;
  }, () => a.grupo[0].recargas);

  const el = document.createElement('div');
  el.className = 'arena';
  el.innerHTML = `
    <div class="arena-topo"><h2 class="serifa">${cfg.titulo}</h2><span class="arena-onda"></span><span class="arena-tempo"></span><button class="btn-claro arena-sair">Desistir</button></div>
    <div class="arena-quebra hidden">
      <div class="q-topo"><b class="q-nome serifa"></b><span class="q-pct"></span></div>
      <div class="bar chefe-hp"><i></i></div>
      <div class="q-linha"><b class="q-rot">Quebra</b><div class="bar quebra"><i></i></div><span class="q-fraq">${cfg.chefe ? `Fraquezas: ${uic(`fq_${cfg.chefe.fraquezas.fisico}`, '⚔')} ${NOME_FISICO[cfg.chefe.fraquezas.fisico]}, ${uic(`el_${cfg.chefe.fraquezas.elemento}`, '✦')} ${NOME_ELEMENTO[cfg.chefe.fraquezas.elemento]}` : ''}</span></div>
    </div>
    <div class="lado grupo">${a.grupo.map(cartao).join('')}</div>
    <div class="meio"><button class="defender hidden">${uic('ic_defender', '🛡️')}<b>DEFENDER!</b></button><button class="orbe hidden">${uic('ic_orbe', '✨')}</button><div class="aviso-meio"></div></div>
    <div class="arena-log"></div>
    <div class="arena-fim hidden"></div>`;
  document.body.appendChild(el);
  const q = <T extends HTMLElement>(s: string) => el.querySelector<T>(s)!;
  const logEl = q('.arena-log');
  const log = (m: string, cls = '') => {
    const d = document.createElement('div');
    d.className = cls;
    d.innerHTML = `<time>${fmtT(a.t)}</time><span></span>`;
    d.querySelector('span')!.textContent = m;
    logEl.prepend(d);
    while (logEl.children.length > 4) logEl.lastChild!.remove();
  };
  if (cena && !continuando) log('Clique no chão ou use WASD para andar. Parado, você segue o grupo sozinho.');
  const aviso = (m: string, cls = '') => {
    const av = q('.aviso-meio');
    av.textContent = m;
    av.className = `aviso-meio mostra ${cls}`;
    window.setTimeout(() => av.classList.remove('mostra'), 1400);
  };
  const nomeDe = (id: string) => [...a.grupo, ...a.inimigos].find((x) => x.id === id)?.nome ?? '';
  let rodando = true;
  let ultimo = performance.now();
  /** Fecha esta tela. "seguir": vai abrir outra aventura em seguida (não mostra o mapa do farm). */
  const sair = (seguir = false) => {
    rodando = false;
    el.remove();
    cena?.destruir();
    ctx.barra?.(null, null);
    if (!seguir) {
      palco?.esconder(false);
      ctx.pausar(false);
    }
    ctx.depois();
  };
  q('.arena-sair').addEventListener('click', () => {
    if (!a.fim && !confirm('Desistir desta aventura? Você não ganha nada.')) return;
    sair();
  });
  const tratar = (evs: EventoArena[]) => {
    cena?.tratar(evs);
    for (const ev of evs) {
      switch (ev.tipo) {
        case 'onda':
          q('.arena-onda').textContent = cfg.tipo === 'torre' ? '' : `Grupo ${ev.n}/${ev.total}`;
          if (cfg.tipo !== 'torre' && !a.inimigos.some((x) => x.chefe)) log(`Monstros à frente! (${ev.n}/${ev.total})`);
          break;
        case 'chefe':
          aviso(`${ev.nome} apareceu!`, 'chefe');
          q('.arena-quebra').classList.remove('hidden');
          q('.q-nome').textContent = ev.nome;
          break;
        case 'carga':
          q('.defender').classList.remove('hidden');
          aviso('O chefe está carregando um GOLPE FORTE!', 'perigo');
          log(`${nomeDe(a.inimigos.find((x) => x.chefe)?.id ?? '')} prepara um golpe forte!`, 'mau');
          break;
        case 'defendeu':
          q('.defender').classList.add('hidden');
          aviso('Defendeu! O chefe ficou tonto.', 'bom');
          log('Você defendeu o golpe forte.', 'bom');
          break;
        case 'golpeForte':
          q('.defender').classList.add('hidden');
          aviso(`GOLPE FORTE! −${ev.dano} no grupo`, 'perigo');
          log(`Golpe forte acertou o grupo (−${ev.dano}).`, 'mau');
          break;
        case 'quebrou':
          aviso('QUEBROU! O chefe está indefeso!', 'quebrou');
          log('A barra de quebra esvaziou!', 'bom');
          break;
        case 'orbe':
          q('.orbe').classList.remove('hidden');
          break;
        case 'inspirou':
          q('.orbe').classList.add('hidden');
          aviso(`Inspirados! +${Math.round(AVENTURAS.chefe.inspiracao * 100)}% de dano`, 'bom');
          break;
        case 'caiu':
          if (!ev.id.startsWith('m')) log(`${nomeDe(ev.id)} caiu.`, 'mau');
          break;
        case 'fim':
          terminar(ev.resultado);
          break;
      }
    }
  };
  const atualizar = () => {
    for (const l of [...a.grupo, ...a.inimigos]) {
      el.querySelectorAll<HTMLElement>(`[data-id="${l.id}"] .bar.hp i`).forEach((b) => (b.style.width = `${(100 * l.hp) / l.hpMax}%`));
      el.querySelector(`.pcard[data-id="${l.id}"]`)?.classList.toggle('caido', l.hp <= 0);
      if (l.chefe) {
        q<HTMLElement>('.chefe-hp i').style.width = `${(100 * l.hp) / l.hpMax}%`;
        q('.q-pct').textContent = `${Math.ceil((100 * l.hp) / l.hpMax)}%`;
      }
    }
    if (a.quebra) {
      const qb = a.quebra;
      q<HTMLElement>('.bar.quebra i').style.width = `${qb.quebrado > 0 ? 100 : (100 * qb.atual) / qb.max}%`;
      q('.bar.quebra').classList.toggle('quebrado', qb.quebrado > 0);
      q('.q-rot').textContent = qb.quebrado > 0 ? `QUEBRADO ${qb.quebrado.toFixed(1)} s` : `Quebra ${Math.ceil(qb.atual)}`;
    }
    if (a.orbe <= 0) q('.orbe').classList.add('hidden');
    q('.arena-tempo').textContent = cfg.limite ? fmtT(Math.max(0, cfg.limite - a.t)) : fmtT(a.t);
    el.classList.toggle('inspirado', a.inspiracao > 0);
  };
  q('.defender').addEventListener('click', () => tratar(defender(a)));
  q('.orbe').addEventListener('click', () => tratar(pegarOrbe(a)));

  /** Torre: sobe para o próximo andar (o grupo vai até a escada e a sala troca). */
  const proximoAndar = async () => {
    q('.arena-fim').classList.add('hidden');
    if (cena) await cena.subirEscada();
    if (!rodando) return;
    sair(true);
    abrirArena(p, configTorre((cfg.chave.andar ?? 0) + 1, ctx.rng), ctx, true);
  };

  const terminar = (r: 'vitoria' | 'derrota' | 'tempo') => {
    const fimEl = q('.arena-fim');
    const torre = cfg.tipo === 'torre';
    if (r === 'vitoria') {
      const rec = receberRecompensa(p, a, ctx.rng);
      for (const e of rec.eventos) if (e.tipo === 'nivel') ctx.log(`Subiu para o nível ${e.nivel}!`, 'up');
      const mats = Object.entries(rec.materiais).map(([id, n]) => `${icone(id)} ${ITENS[id].nome} ×${n}`).join(' · ');
      const proximo = torre && (cfg.chave.andar ?? 0) < AVENTURAS.torre.andares;
      const auto = !!p.opcoes.torreAuto;
      fimEl.innerHTML = `<h2>${torre ? `Andar ${cfg.chave.andar} vencido!` : '🏆 Vitória!'}</h2>
        ${rec.primeiraVez ? '<p class="bom">Primeira vez: recompensa maior!</p>' : ''}
        ${a.morreuQuebrado ? '<p class="bom">O chefe caiu quebrado: baú extra!</p>' : ''}
        <p>+${rec.xp} XP · +${rec.zeny} zeny${rec.vendidos ? ` · +${rec.vendidos} zeny (mochila cheia, vendido)` : ''}</p>
        ${mats ? `<p>${mats}</p>` : ''}
        <div class="rev-lista">${rec.itens.map((it) => `<div class="rev-item r-${ITENS[it.id].raridade}"><span class="ic">${it.identificado ? icone(it.id) : '❓'}</span><b>${nomeItem(it)}</b></div>`).join('')}</div>
        ${proximo ? `<label class="torre-auto"><span class="chave ${auto ? 'on' : ''}"><i></i><b>${auto ? 'ON' : 'OFF'}</b></span> Subir sozinho para o próximo andar</label>` : ''}
        <div class="acoes">${proximo ? `<button class="btn-verde prox">Próximo andar${auto ? ' <small class="conta">(3)</small>' : ''}</button>` : ''}<button class="btn-claro voltar">Voltar</button></div>`;
      ctx.log(`${cfg.titulo}: vitória! +${rec.xp} XP, +${rec.zeny} zeny.`, 'up');
      fimEl.querySelector('.prox')?.addEventListener('click', () => void proximoAndar());
      // Chave liga/desliga: subir sozinho
      let conta = 3;
      let timer = 0;
      const contar = () => {
        window.clearInterval(timer);
        if (!p.opcoes.torreAuto || !proximo) return;
        conta = 3;
        timer = window.setInterval(() => {
          if (!rodando) return window.clearInterval(timer);
          conta--;
          const c = fimEl.querySelector('.conta');
          if (c) c.textContent = `(${conta})`;
          if (conta <= 0) {
            window.clearInterval(timer);
            void proximoAndar();
          }
        }, 1000);
      };
      fimEl.querySelector('.torre-auto')?.addEventListener('click', () => {
        p.opcoes.torreAuto = !p.opcoes.torreAuto;
        const ch = fimEl.querySelector('.chave')!;
        ch.classList.toggle('on', p.opcoes.torreAuto);
        ch.querySelector('b')!.textContent = p.opcoes.torreAuto ? 'ON' : 'OFF';
        const b = fimEl.querySelector('.prox')!;
        b.innerHTML = `Próximo andar${p.opcoes.torreAuto ? ' <small class="conta">(3)</small>' : ''}`;
        ctx.depois();
        contar();
      });
      contar();
      fimEl.querySelector('.voltar')!.addEventListener('click', () => {
        window.clearInterval(timer);
        sair();
      });
    } else if (torre) {
      // Torre: quem cai volta para a cidade
      fimEl.innerHTML = `<h2>${r === 'tempo' ? '⏳ O tempo acabou' : '💀 Você caiu na Torre'}</h2><p>Você chegou até o andar ${cfg.chave.andar}. De volta para a cidade para se recuperar.</p><div class="acoes"><button class="btn-verde voltar">Voltar para a cidade</button></div>`;
      ctx.log(`${cfg.titulo}: derrota. De volta para a cidade.`, 'bad');
      fimEl.querySelector('.voltar')!.addEventListener('click', () => {
        sair();
        ctx.voltarCidade?.();
      });
    } else {
      fimEl.innerHTML = `<h2>${r === 'tempo' ? '⏳ O tempo acabou' : '💀 O grupo caiu'}</h2><p>Fique mais forte (refino, talentos, equipamento) e tente de novo.</p><div class="acoes"><button class="btn-claro voltar">Voltar</button></div>`;
      ctx.log(`${cfg.titulo}: ${r === 'tempo' ? 'tempo esgotado' : 'derrota'}.`, 'bad');
      fimEl.querySelector('.voltar')!.addEventListener('click', () => sair());
    }
    window.setTimeout(() => fimEl.classList.remove('hidden'), r === 'vitoria' ? 900 : 1400);
    q('.defender').classList.add('hidden');
    q('.orbe').classList.add('hidden');
    ctx.depois();
  };
  const quadro = (agora: number) => {
    if (!rodando) return;
    const dt = Math.min(0.25, (agora - ultimo) / 1000);
    ultimo = agora;
    if (pronto && !a.fim) tratar(avancarArena(a, p, dt, ctx.rng));
    cena?.update(Math.min(0.05, dt));
    atualizar();
    requestAnimationFrame(quadro);
  };
  requestAnimationFrame(quadro);
}
