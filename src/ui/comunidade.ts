/**
 * COMUNIDADE (amigos): jogadores online, lista de amigos e conversa privada.
 *
 * O jogo ainda não tem servidor: os "outros jogadores" são aventureiros
 * simulados (os mesmos nomes dos bots). Quando houver servidor, esta tela
 * passa a mostrar gente de verdade, sem mudar o desenho.
 */
import type { Personagem } from '../core/types';
import { Rng } from '../core/rng';

export interface Jogador {
  nome: string;
  nivel: number;
  classe: string;
  mapa: string;
  online: boolean;
}

const NOMES = ['Lumi', 'Tobias', 'Nina', 'Caco', 'Bel', 'Rafa', 'Duda', 'Iago', 'Mel', 'Teo', 'Zara', 'Pudim', 'Kiko', 'Lia', 'Bento', 'Maré'];
const CLASSES = ['Aprendiz', 'Guerreiro', 'Mago', 'Clérigo', 'Guardião', 'Caçador', 'Ladino', 'Paladino', 'Druida'];
const MAPAS = ['Vila do Amanhecer', 'Prado Costeiro', 'Costa das Conchas', 'Bosque Sussurrante', 'Pântano das Ninfeias', 'Colinas de Algodão'];
const RESPOSTAS = [
  'Oi! Tudo bem? 😊',
  'Opa! Tô upando aqui no {mapa}.',
  'Bora fazer a Toca do Berossauro depois?',
  'Hehe, acabei de refinar minha arma pro +7!',
  'Valeu! Boa caçada pra você também!',
  'Tô sem poção, vou na Tia Marta rapidinho.',
  'Já pegou o Lendário? Eu ainda não 😭',
  'Kkkk verdade!',
];

/** Jogadores online agora (muda devagar com o tempo, parecido com o seu nível). */
export function jogadoresOnline(p: Personagem): Jogador[] {
  const bloco = Math.floor(Date.now() / (10 * 60 * 1000)); // a lista muda a cada 10 minutos
  const rng = new Rng(bloco * 31 + p.nivel);
  const nomes = NOMES.slice();
  const lista: Jogador[] = [];
  for (let k = 0; k < 9; k++) {
    const nome = nomes.splice(Math.floor(rng.next() * nomes.length), 1)[0];
    lista.push({
      nome,
      nivel: Math.max(1, Math.round(p.nivel + (rng.next() - 0.5) * 20)),
      classe: rng.pick(CLASSES),
      mapa: rng.pick(MAPAS),
      online: true,
    });
  }
  return lista;
}

/** Resposta simulada de um amigo numa conversa privada. */
export function respostaDe(j: Jogador, rng: Rng): string {
  return rng.pick(RESPOSTAS).replace('{mapa}', j.mapa);
}

export interface ComunidadeCtx {
  p: Personagem;
  sheet: HTMLElement;
  header: (titulo: string) => string;
  bindClose: () => void;
  /** Abre a conversa privada com alguém no chat. */
  conversar: (j: Jogador) => void;
  mudou: () => void;
  log: (msg: string, cls?: string) => void;
}

let aba: 'amigos' | 'online' = 'amigos';

export function renderComunidade(c: ComunidadeCtx): void {
  const p = c.p;
  const amigos = (p.amigos ??= []);
  const online = jogadoresOnline(p);
  const estaOnline = (nome: string) => online.find((j) => j.nome === nome);
  const linha = (j: Jogador, amigo: boolean) => `
    <div class="cm-linha">
      <span class="cm-ponto ${j.online ? 'on' : ''}"></span>
      <div class="cm-info"><b>${j.nome}</b><small>Nv. ${j.nivel} · ${j.classe} · ${j.online ? j.mapa : 'offline'}</small></div>
      <button class="btn-claro cm-falar" data-n="${j.nome}" ${j.online ? '' : 'disabled'}>Conversar</button>
      ${amigo ? `<button class="btn-claro cm-tirar" data-n="${j.nome}" title="Tirar dos amigos">✕</button>` : `<button class="btn-verde cm-add" data-n="${j.nome}">+ Amigo</button>`}
    </div>`;
  const listaAmigos = amigos.map((a) => {
    const on = estaOnline(a.nome);
    return on ? { ...on } : { ...a, online: false, mapa: '' };
  });
  const naoAmigos = online.filter((j) => !amigos.some((a) => a.nome === j.nome));
  c.sheet.innerHTML = `
    ${c.header('👥 Comunidade')}
    <div class="abas-forja cm-abas">
      <button data-a="amigos" class="${aba === 'amigos' ? 'btn-verde' : 'btn-claro'}">Amigos (${amigos.length})</button>
      <button data-a="online" class="${aba === 'online' ? 'btn-verde' : 'btn-claro'}">Jogando agora (${online.length})</button>
    </div>
    ${aba === 'amigos'
      ? `<form class="cm-busca"><input maxlength="16" placeholder="Nome do jogador" aria-label="Nome do jogador para adicionar"><button class="btn-verde">Adicionar</button></form>
         <div class="cm-lista">${listaAmigos.length ? listaAmigos.map((j) => linha(j, true)).join('') : '<p class="help">Você ainda não tem amigos. Veja quem está jogando agora e toque em "+ Amigo".</p>'}</div>`
      : `<div class="cm-lista">${naoAmigos.map((j) => linha(j, false)).join('') || '<p class="help">Todo mundo que está jogando já é seu amigo!</p>'}</div>`}
    <p class="help">Conversar abre a aba "Privado" do chat. Grupo e guild com amigos chegam quando o jogo tiver servidor.</p>`;
  c.bindClose();
  const sh = c.sheet;
  sh.querySelectorAll<HTMLButtonElement>('.cm-abas button').forEach((b) =>
    b.addEventListener('click', () => {
      aba = b.dataset.a as typeof aba;
      renderComunidade(c);
    }),
  );
  const adicionar = (nome: string) => {
    if (amigos.some((a) => a.nome.toLowerCase() === nome.toLowerCase())) return c.log(`${nome} já é seu amigo.`, 'info');
    if (nome.toLowerCase() === p.nome.toLowerCase()) return c.log('Você não pode adicionar a si mesmo 😄', 'info');
    const j = online.find((x) => x.nome.toLowerCase() === nome.toLowerCase());
    if (!j) return c.log(`Não achamos ninguém chamado "${nome}" jogando agora.`, 'bad');
    amigos.push({ nome: j.nome, nivel: j.nivel, classe: j.classe });
    c.log(`${j.nome} agora é seu amigo!`, 'up');
    c.mudou();
    renderComunidade(c);
  };
  sh.querySelector<HTMLFormElement>('.cm-busca')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const t = (e.target as HTMLFormElement).querySelector('input')!.value.trim();
    if (t) adicionar(t);
  });
  sh.querySelectorAll<HTMLButtonElement>('.cm-add').forEach((b) => b.addEventListener('click', () => adicionar(b.dataset.n!)));
  sh.querySelectorAll<HTMLButtonElement>('.cm-tirar').forEach((b) =>
    b.addEventListener('click', () => {
      p.amigos = amigos.filter((a) => a.nome !== b.dataset.n);
      c.mudou();
      renderComunidade(c);
    }),
  );
  sh.querySelectorAll<HTMLButtonElement>('.cm-falar').forEach((b) =>
    b.addEventListener('click', () => {
      const j = online.find((x) => x.nome === b.dataset.n);
      if (j) c.conversar(j);
    }),
  );
}
