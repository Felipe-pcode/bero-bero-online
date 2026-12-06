import { defineConfig, type Plugin } from 'vite';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Versão da arte (src/render/cacheArte.ts), calculada no build:
 *  - "codigo": resumo do código que recorta e reduz as imagens. Mudou o código,
 *    toda a arte guardada no navegador dos jogadores é refeita;
 *  - "arquivos": resumo do conteúdo de CADA imagem de public/assets. Mudou uma
 *    imagem, só o que usa aquela imagem é refeito (e baixado de novo: o
 *    endereço da imagem leva esse resumo, ?v=...).
 */
function versaoDaArte(): { codigo: string; arquivos: Record<string, string> } {
  const resumo = (b: Buffer | string) => createHash('sha1').update(b).digest('hex').slice(0, 10);
  const arquivos: Record<string, string> = {};
  const raiz = join('public', 'assets');
  const varrer = (pasta: string): void => {
    for (const n of readdirSync(pasta).sort()) {
      const p = join(pasta, n);
      if (statSync(p).isDirectory()) {
        if (n !== 'previas') varrer(p);
      } else arquivos[p.slice(raiz.length + 1).split('\\').join('/')] = resumo(readFileSync(p));
    }
  };
  varrer(raiz);
  // Arte de monstro grande demais: esqueceram de rodar "npm run arte"
  for (const n of readdirSync(join(raiz, 'monstros')))
    if (statSync(join(raiz, 'monstros', n)).size > 3e6) console.warn(`\n⚠️  public/assets/monstros/${n} é grande (original da IA?). Rode "npm run arte".\n`);
  const codigo = resumo(['heroPack.ts', 'assets.ts', 'heroArt.ts', 'cacheArte.ts'].map((n) => readFileSync(join('src', 'render', n), 'utf8')).join('\n'));
  return { codigo, arquivos };
}

/**
 * Na versão publicada (link para amigos), a biblioteca de desenho (Pixi) vem
 * do jsDelivr em vez de ir dentro do nosso código: assim os nossos arquivos
 * ficam pequenos e passam na revisão para compartilhar por link.
 * No "npm run dev" nada muda: usa a cópia instalada.
 */
const PIXI_CDN = 'https://cdn.jsdelivr.net/npm/pixi.js@8.23.0/dist/pixi.min.mjs';

const pixiDoCdn = (): Plugin => ({
  name: 'pixi-do-cdn',
  apply: 'build',
  transformIndexHtml: () => [
    { tag: 'script', attrs: { type: 'importmap' }, children: JSON.stringify({ imports: { 'pixi.js': PIXI_CDN } }), injectTo: 'head-prepend' },
  ],
});

export default defineConfig(({ command }) => ({
  plugins: [pixiDoCdn()],
  // No "npm run dev" fica vazio: o cache da arte não é usado (a arte muda toda hora)
  define: { __VERSAO_ARTE__: JSON.stringify(command === 'build' ? versaoDaArte() : null) },
  build: {
    rolldownOptions: { external: ['pixi.js'] },
  },
}));
