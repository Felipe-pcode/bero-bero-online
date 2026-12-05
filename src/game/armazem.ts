/**
 * Guardar coisas no navegador SEM quebrar o jogo. Em algumas páginas (ex.: o
 * jogo aberto dentro de outra página, ou no modo anônimo) o navegador pode
 * proibir; aí o jogo segue sem guardar.
 */
type Tipo = 'local' | 'sessao';
const de = (t: Tipo): Storage | null => {
  try {
    return t === 'local' ? window.localStorage : window.sessionStorage;
  } catch {
    return null;
  }
};

export function ler(t: Tipo, chave: string): string | null {
  try {
    return de(t)?.getItem(chave) ?? null;
  } catch {
    return null;
  }
}

export function gravar(t: Tipo, chave: string, valor: string): void {
  try {
    de(t)?.setItem(chave, valor);
  } catch {
    /* sem espaço ou proibido: segue sem guardar */
  }
}

export function apagarChave(t: Tipo, chave: string): void {
  try {
    de(t)?.removeItem(chave);
  } catch {
    /* proibido: nada a fazer */
  }
}
