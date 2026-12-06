import { defineConfig, type Plugin } from 'vite';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { versaoCom, type Arte, type ArquivoPronto } from './src/render/versaoArte';

/**
 * Versão da arte (src/render/cacheArte.ts), calculada no build:
 *  - "codigo": resumo do código que recorta e reduz as imagens. Mudou o código,
 *    toda a arte guardada no navegador dos jogadores é refeita;
 *  - "arquivos": resumo do conteúdo de CADA imagem de public/assets. Mudou uma
 *    imagem, só o que usa aquela imagem é refeito (e baixado de novo: o
 *    endereço da imagem leva esse resumo, ?v=...);
 *  - "prontos": a arte pronta de public/assets/pronto que ainda vale.
 * Textos (.json, .ts) contam sem o "\r": no Windows e no GitHub dá o mesmo resumo.
 */
function versaoDaArte(avisar = true): Arte {
  const resumo = (b: Buffer | string) => createHash('sha1').update(b).digest('hex').slice(0, 10);
  const texto = (p: string) => readFileSync(p, 'utf8').replace(/\r/g, '');
  const arquivos: Record<string, string> = {};
  const raiz = join('public', 'assets');
  const varrer = (pasta: string): void => {
    for (const n of readdirSync(pasta).sort()) {
      const p = join(pasta, n);
      if (statSync(p).isDirectory()) {
        if (n !== 'previas' && n !== 'pronto') varrer(p);
      } else arquivos[p.slice(raiz.length + 1).split('\\').join('/')] = resumo(/\.(json|txt)$/.test(n) ? texto(p) : readFileSync(p));
    }
  };
  varrer(raiz);
  // Arte de monstro grande demais: esqueceram de rodar "npm run arte"
  for (const n of readdirSync(join(raiz, 'monstros')))
    if (avisar && statSync(join(raiz, 'monstros', n)).size > 3e6) console.warn(`\n⚠️  public/assets/monstros/${n} é grande (original da IA?). Rode "npm run arte".\n`);
  const codigo = resumo(['heroPack.ts', 'assets.ts', 'heroArt.ts', 'cacheArte.ts'].map((n) => texto(join('src', 'render', n))).join('\n'));
  const arte: Arte = { codigo, arquivos, prontos: {} };
  // Arte pronta: só a que foi feita com as imagens e o código de agora
  const pasta = join(raiz, 'pronto');
  let velhos = 0;
  if (existsSync(pasta))
    for (const n of readdirSync(pasta).filter((x) => x.endsWith('.json'))) {
      const d = JSON.parse(readFileSync(join(pasta, n), 'utf8')) as ArquivoPronto;
      if (versaoCom(arte, d.usa, d.extra) === d.v) arte.prontos![d.chave] = d.v;
      else velhos++;
    }
  if (avisar && velhos)
    console.warn(
      `\n⚠️  ${velhos} arte(s) pronta(s) desatualizada(s) (mudou imagem ou código): quem abrir o jogo pela 1ª vez vai baixar as imagens grandes delas. Rode exportarArte() no npm run dev (ver src/render/exportarArte.ts).\n`,
    );
  return arte;
}

/**
 * Só no "npm run dev": recebe a arte pronta que exportarArte() manda do
 * navegador e grava em public/assets/pronto/ (numa pasta ao lado durante a
 * gravação, para o jogo não recarregar no meio).
 */
const gravarArtePronta = (): Plugin => ({
  name: 'gravar-arte-pronta',
  apply: 'serve',
  configureServer(server) {
    const nova = 'pronto-novo';
    const final = join('public', 'assets', 'pronto');
    server.middlewares.use('/__arte', (req, res) => {
      const ok = (corpo = '"ok"') => {
        res.setHeader('Content-Type', 'application/json');
        res.end(corpo);
      };
      if (req.url === '/versao') return ok(JSON.stringify(versaoDaArte(false)));
      if (req.method !== 'POST') return ok();
      if (req.url === '/comecar') {
        rmSync(nova, { recursive: true, force: true });
        mkdirSync(nova, { recursive: true });
        return ok();
      }
      if (req.url === '/terminar') {
        rmSync(final, { recursive: true, force: true });
        cpSync(nova, final, { recursive: true });
        rmSync(nova, { recursive: true, force: true });
        return ok();
      }
      const pedacos: Buffer[] = [];
      req.on('data', (c: Buffer) => pedacos.push(c));
      req.on('end', () => {
        const { nome, meta, partes } = JSON.parse(Buffer.concat(pedacos).toString('utf8')) as { nome: string; meta: ArquivoPronto; partes: string[] };
        writeFileSync(join(nova, nome + '.json'), JSON.stringify(meta));
        partes.forEach((b64, n) => writeFileSync(join(nova, `${nome}_${n}.${meta.ext[n]}`), Buffer.from(b64, 'base64')));
        ok();
      });
    });
  },
});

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
  plugins: [pixiDoCdn(), gravarArtePronta()],
  // No "npm run dev" fica vazio: o cache da arte não é usado (a arte muda toda hora)
  define: { __VERSAO_ARTE__: JSON.stringify(command === 'build' ? versaoDaArte() : null) },
  build: {
    rolldownOptions: { external: ['pixi.js'] },
  },
}));
