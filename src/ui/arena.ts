/**
 * TELA DA LUTA EM GRUPO (masmorra, torre, Mítica+). Desenho provisório em
 * cartões: o grupo à esquerda, os inimigos à direita, a barra de quebra do
 * chefe, o botão "Defender!" no golpe forte e o orbe de inspiração.
 * As regras estão em src/core/arena.ts; aqui só se mostra o que acontece.
 */
import {
  AVENTURAS, NOME_ELEMENTO, NOME_FISICO, avancarArena, configTorre, defender, novaArena, pegarOrbe, receberRecompensa,
  type ConfigArena, type EstadoArena, type EventoArena, type Lutador,
} from '../core/arena';
import { ITENS, nomeItem } from '../core/items';
import type { Personagem } from '../core/types';
import { retratoDoMonstro } from '../render/assets';
import { corpoDoHeroi, retratoDoHeroi } from '../render/heroPack';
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

/** Figura no campo (personagem ou monstro), com os números que saltam. */
function figura(l: Lutador): string {
  const img = l.monstroId ? retratoDoMonstro(l.monstroId) : l.look ? corpoDoHeroi(l.look) : null;
  return `<div class="lut ${l.chefe ? 'chefe' : ''} ${l.jogador ? 'eu' : ''} ${l.lado}" data-id="${l.id}">
    <div class="nums"></div>
    ${img ? `<img src="${img}" alt="${l.nome}">` : '👾'}
    ${l.chefe ? '' : '<div class="bar hp mini"><i></i></div>'}</div>`;
}

export function abrirArena(p: Personagem, cfg: ConfigArena, ctx: AventurasCtx): void {
  ctx.pausar(true);
  const a: EstadoArena = novaArena(p, cfg, ctx.rng);
  const el = document.createElement('div');
  el.className = 'arena';
  const fundo = cfg.tipo === 'torre' ? 'colinas_de_algodao' : 'bosque_sussurrante';
  el.innerHTML = `
    <div class="arena-card">
      <div class="arena-fundo" style="background-image:url(assets/mapas/${fundo}.jpg)"></div>
      <div class="arena-topo"><h2 class="serifa">${cfg.titulo}</h2><span class="arena-onda"></span><span class="arena-tempo"></span><button class="btn-claro arena-sair">Desistir</button></div>
      <div class="arena-corpo">
        <div class="lado grupo">${a.grupo.map(cartao).join('')}</div>
        <div class="arena-direita">
          <div class="arena-quebra hidden">
            <div class="q-topo"><b class="q-nome serifa"></b><span class="q-pct"></span></div>
            <div class="bar chefe-hp"><i></i></div>
            <div class="q-linha"><b class="q-rot">Quebra</b><div class="bar quebra"><i></i></div><span class="q-fraq">${cfg.chefe ? `Fraquezas: ${uic(`fq_${cfg.chefe.fraquezas.fisico}`, '⚔')} ${NOME_FISICO[cfg.chefe.fraquezas.fisico]}, ${uic(`el_${cfg.chefe.fraquezas.elemento}`, '✦')} ${NOME_ELEMENTO[cfg.chefe.fraquezas.elemento]}` : ''}</span></div>
          </div>
          <div class="arena-campo">
            <div class="campo-grupo">${a.grupo.map(figura).join('')}</div>
            <div class="meio"><button class="defender hidden">${uic('ic_defender', '🛡️')}<b>DEFENDER!</b></button><button class="orbe hidden">${uic('ic_orbe', '✨')}</button><div class="aviso-meio"></div></div>
            <div class="lado inimigos"></div>
          </div>
        </div>
      </div>
      <div class="arena-log"></div>
      <div class="arena-fim hidden"></div>
    </div>`;
  document.body.appendChild(el);
  const q = <T extends HTMLElement>(s: string) => el.querySelector<T>(s)!;
  const logEl = q('.arena-log');
  const log = (m: string, cls = '') => {
    const d = document.createElement('div');
    d.className = cls;
    d.innerHTML = `<time>${fmtT(a.t)}</time><span></span>`;
    d.querySelector('span')!.textContent = m;
    logEl.prepend(d);
    while (logEl.children.length > 3) logEl.lastChild!.remove();
  };
  const aviso = (m: string, cls = '') => {
    const av = q('.aviso-meio');
    av.textContent = m;
    av.className = `aviso-meio mostra ${cls}`;
    window.setTimeout(() => av.classList.remove('mostra'), 1400);
  };
  const numero = (id: string, txt: string, cls: string) => {
    const box = el.querySelector(`.lut[data-id="${id}"] .nums`);
    if (!box) return;
    const s = document.createElement('span');
    s.className = `num ${cls}`;
    s.textContent = txt;
    s.style.left = `${20 + Math.random() * 50}%`;
    box.appendChild(s);
    window.setTimeout(() => s.remove(), 1000);
  };
  const tremer = (id: string) => {
    const c = el.querySelector(`.lut[data-id="${id}"]`);
    c?.classList.remove('treme');
    void (c as HTMLElement | null)?.offsetWidth;
    c?.classList.add('treme');
  };
  const nomeDe = (id: string) => [...a.grupo, ...a.inimigos].find((x) => x.id === id)?.nome ?? '';

  let rodando = true;
  let ultimo = performance.now();
  const sair = () => {
    rodando = false;
    el.remove();
    ctx.pausar(false);
    ctx.depois();
  };
  q('.arena-sair').addEventListener('click', () => {
    if (!a.fim && !confirm('Desistir desta aventura? Você não ganha nada.')) return;
    sair();
  });
  const tratar = (evs: EventoArena[]) => {
    for (const ev of evs) {
      switch (ev.tipo) {
        case 'onda':
          q('.lado.inimigos').innerHTML = a.inimigos.map(figura).join('');
          q('.arena-onda').textContent = `Onda ${ev.n}/${ev.total}`;
          break;
        case 'chefe':
          aviso(`${ev.nome} apareceu!`, 'chefe');
          q('.arena-quebra').classList.remove('hidden');
          q('.q-nome').textContent = ev.nome;
          break;
        case 'golpe':
          if (!ev.acertou) numero(ev.alvo, 'Errou', 'errou');
          else {
            numero(ev.alvo, String(ev.dano), `${ev.critico ? 'crit' : ''} ${ev.fraqueza ? 'fraco' : ''} ${ev.alvo.startsWith('m') ? '' : 'recebido'}`);
            tremer(ev.alvo);
          }
          break;
        case 'habilidade':
          numero(ev.de, ev.nome, 'hab');
          break;
        case 'cura':
          numero(ev.alvo, `+${ev.valor}`, 'cura');
          break;
        case 'pocao':
          numero('jogador', `+${ev.cura}`, 'cura');
          break;
        case 'carga':
          q('.defender').classList.remove('hidden');
          aviso('O chefe está carregando um GOLPE FORTE!', 'perigo');
          log(`${nomeDe(a.inimigos.find((x) => x.chefe)?.id ?? '')} prepara um golpe forte!`, 'mau');
          break;
        case 'defendeu':
          q('.defender').classList.add('hidden');
          aviso('Defendeu! O chefe ficou tonto.', 'bom');
          log('🛡️ Você defendeu o golpe forte.', 'bom');
          break;
        case 'golpeForte':
          q('.defender').classList.add('hidden');
          aviso(`GOLPE FORTE! −${ev.dano} no grupo`, 'perigo');
          el.querySelector('.arena-card')!.classList.add('treme');
          window.setTimeout(() => el.querySelector('.arena-card')?.classList.remove('treme'), 400);
          log(`💥 Golpe forte acertou o grupo (−${ev.dano}).`, 'mau');
          break;
        case 'quebrou':
          aviso('QUEBROU! O chefe está indefeso!', 'quebrou');
          log('💔 A barra de quebra esvaziou!', 'bom');
          break;
        case 'orbe':
          q('.orbe').classList.remove('hidden');
          break;
        case 'inspirou':
          q('.orbe').classList.add('hidden');
          aviso(`Inspirados! +${Math.round(AVENTURAS.chefe.inspiracao * 100)}% de dano`, 'bom');
          break;
        case 'caiu':
          el.querySelector(`.lut[data-id="${ev.id}"]`)?.classList.add('caido');
          log(`${nomeDe(ev.id)} caiu.`, ev.id.startsWith('m') ? '' : 'mau');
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

  const terminar = (r: 'vitoria' | 'derrota' | 'tempo') => {
    const fimEl = q('.arena-fim');
    if (r === 'vitoria') {
      const rec = receberRecompensa(p, a, ctx.rng);
      for (const e of rec.eventos) if (e.tipo === 'nivel') ctx.log(`Subiu para o nível ${e.nivel}!`, 'up');
      const mats = Object.entries(rec.materiais).map(([id, n]) => `${icone(id)} ${ITENS[id].nome} ×${n}`).join(' · ');
      const proximo = cfg.tipo === 'torre' && (cfg.chave.andar ?? 0) < AVENTURAS.torre.andares;
      fimEl.innerHTML = `<h2>🏆 Vitória!</h2>
        ${rec.primeiraVez ? '<p class="bom">Primeira vez: recompensa maior!</p>' : ''}
        ${a.morreuQuebrado ? '<p class="bom">O chefe caiu quebrado: baú extra!</p>' : ''}
        <p>+${rec.xp} XP · +${rec.zeny} zeny${rec.vendidos ? ` · +${rec.vendidos} zeny (mochila cheia, vendido)` : ''}</p>
        ${mats ? `<p>${mats}</p>` : ''}
        <div class="rev-lista">${rec.itens.map((it) => `<div class="rev-item r-${ITENS[it.id].raridade}"><span class="ic">${it.identificado ? icone(it.id) : '❓'}</span><b>${nomeItem(it)}</b></div>`).join('')}</div>
        <div class="acoes">${proximo ? '<button class="btn-verde prox">Próximo andar</button>' : ''}<button class="btn-claro voltar">Voltar</button></div>`;
      ctx.log(`🏆 ${cfg.titulo}: vitória! +${rec.xp} XP, +${rec.zeny} zeny.`, 'up');
      fimEl.querySelector('.prox')?.addEventListener('click', () => {
        sair();
        abrirArena(p, configTorre((cfg.chave.andar ?? 0) + 1, ctx.rng), ctx);
      });
    } else {
      fimEl.innerHTML = `<h2>${r === 'tempo' ? '⏳ O tempo acabou' : '💀 O grupo caiu'}</h2><p>Fique mais forte (refino, talentos, equipamento) e tente de novo.</p><div class="acoes"><button class="btn-claro voltar">Voltar</button></div>`;
      ctx.log(`${cfg.titulo}: ${r === 'tempo' ? 'tempo esgotado' : 'derrota'}.`, 'bad');
    }
    fimEl.querySelector('.voltar')!.addEventListener('click', sair);
    fimEl.classList.remove('hidden');
    q('.defender').classList.add('hidden');
    q('.orbe').classList.add('hidden');
    ctx.depois();
  };

  const quadro = (agora: number) => {
    if (!rodando) return;
    const dt = Math.min(0.25, (agora - ultimo) / 1000);
    ultimo = agora;
    if (!a.fim) tratar(avancarArena(a, p, dt, ctx.rng));
    atualizar();
    requestAnimationFrame(quadro);
  };
  requestAnimationFrame(quadro);
}
