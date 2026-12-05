/**
 * Save no navegador (localStorage). Guarda o personagem, as opções e a hora
 * em que o jogo foi fechado (usada na Etapa 2 para o progresso offline).
 * No futuro, quem guarda isso é o servidor.
 */
import type { Personagem } from '../core/types';
import { apagarChave, gravar, ler } from './armazem';
import type { FxToggles } from '../render/atmosphere';

const KEY = 'idle-mmorpg:save:v1';

export interface Save {
  versao: 1;
  personagem: Personagem;
  mapa: string;
  /** desfoqueRevisto: o desfoque nas bordas passou a vir desligado (saves antigos são ajustados uma vez). */
  opcoes: { efeitos: FxToggles; desfoqueRevisto?: boolean };
  ultimoAcesso: number; // data/hora em milissegundos
}

export function carregar(): Save | null {
  try {
    const raw = ler('local', KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as Save;
    return s.versao === 1 ? s : null;
  } catch {
    return null;
  }
}

export function salvar(s: Save): void {
  s.ultimoAcesso = Date.now();
  gravar('local', KEY, JSON.stringify(s));
}

export function apagar(): void {
  apagarChave('local', KEY);
}
