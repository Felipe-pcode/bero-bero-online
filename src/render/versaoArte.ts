/**
 * VERSÃO DA ARTE: a mesma conta no build (vite.config.ts) e no jogo
 * (cacheArte.ts). Sem nada do navegador, para rodar nos dois lugares.
 */

/** Resumos calculados no build. */
export interface Arte {
  /** Resumo do código que recorta e reduz a arte. */
  codigo: string;
  /** Resumo do conteúdo de cada arquivo de public/assets (caminho a partir de assets/). */
  arquivos: Record<string, string>;
  /** Arte pronta que já vem no site (public/assets/pronto), por chave: a versão dela. */
  prontos?: Record<string, string>;
}

/** Resumo curto de um texto (FNV-1a). */
export function resumo(t: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 0x01000193);
  return (h >>> 0).toString(36);
}

/**
 * Versão de uma arte pronta: o código + o resumo de cada arquivo cujo caminho
 * (a partir de assets/) começa com um dos "usa" + "extra" (ex.: a altura).
 */
export function versaoCom(arte: Arte, usa: string[], extra: string): string {
  const partes = Object.keys(arte.arquivos)
    .filter((p) => usa.some((u) => p.startsWith(u)))
    .map((p) => p + '=' + arte.arquivos[p]);
  return arte.codigo + ':' + resumo(partes.join('|') + '#' + extra);
}

/** Nome dos arquivos da arte pronta de uma chave (sem caracteres estranhos). */
export function nomeDoPronto(chave: string): string {
  return chave.replace(/[^a-zA-Z0-9_.-]+/g, '_').slice(0, 60) + '-' + resumo(chave);
}

/** O que fica em public/assets/pronto/<nome>.json (as partes ficam em <nome>_<n>.<ext>). */
export interface ArquivoPronto {
  chave: string;
  v: string;
  usa: string[];
  extra: string;
  /** Mesmo formato do registro do cache (cacheArte.ts). */
  json: string;
  /** Partes que são arquivos prontos (guardados como vieram); as outras são canvas em PNG. */
  arquivos: number[];
  /** Extensão de cada parte. */
  ext: string[];
}
