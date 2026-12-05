import { defineConfig, type Plugin } from 'vite';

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

export default defineConfig({
  plugins: [pixiDoCdn()],
  build: {
    rolldownOptions: { external: ['pixi.js'] },
  },
});
