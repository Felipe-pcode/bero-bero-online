import { defineConfig, type Plugin } from 'vite';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Versão da arte pronta (src/render/cacheArte.ts): resumo do conteúdo das
 * imagens que o jogo recorta e do código que recorta. Mudou algo, o cache
 * guardado no navegador dos jogadores deixa de valer sozinho.
 */
function versaoDaArte(): string {
  const h = createHash('sha1');
  const arquivos = (pasta: string): string[] => {
    try {
      return readdirSync(pasta).sort().flatMap((n) => {
        const p = join(pasta, n);
        return statSync(p).isDirectory() ? arquivos(p) : [p];
      });
    } catch {
      return [];
    }
  };
  const lista = [
    ...['personagem', 'classes', 'monstros', 'cenario'].flatMap((p) => arquivos(join('public', 'assets', p))),
    ...['heroPack.ts', 'assets.ts', 'heroArt.ts', 'cacheArte.ts'].map((n) => join('src', 'render', n)),
    join('src', 'data', 'monsters.json'),
    join('src', 'data', 'assets.json'),
  ];
  for (const p of lista) {
    h.update(p.split('\\').join('/'));
    try {
      h.update(readFileSync(p));
    } catch {
      /* arquivo que não existe: só o nome entra */
    }
  }
  return h.digest('hex').slice(0, 16);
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
  define: { __VERSAO_ARTE__: JSON.stringify(command === 'build' ? versaoDaArte() : '') },
  build: {
    rolldownOptions: { external: ['pixi.js'] },
  },
}));
