/**
 * EXPORTAR A ARTE PRONTA (só no "npm run dev").
 *
 * Com o jogo aberto no "npm run dev", no console do navegador:
 *     await exportarArte()
 * O jogo prepara de novo toda a arte que recorta e reduz (personagens, roupas,
 * monstros, peças da interface, logo) e grava o resultado em
 * public/assets/pronto/. No site, quem abre o jogo pela 1ª vez baixa essas
 * imagens pequenas em vez das originais grandes (ver cacheArte.ts).
 * Rode de novo quando mudar arte ou o código que a prepara: o build avisa.
 */
import { PEDIDOS, prepararParaExportar } from './cacheArte';
import { nomeDoPronto, versaoCom, type Arte, type ArquivoPronto } from './versaoArte';
import { garantirMonstros } from './assets';
import { carregarRoupa } from './heroPack';
import { MONSTROS } from '../core/farm';

function base64(buf: ArrayBuffer): string {
  const b = new Uint8Array(buf);
  let s = '';
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000));
  return btoa(s);
}

const EXT: Record<string, string> = { 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/png': 'png' };

export async function exportarArte(): Promise<string> {
  const arte = (await (await fetch('/__arte/versao')).json()) as Arte;
  // Pede também o que esta sessão ainda não usou: todos os monstros e todas as roupas
  const classes = [...new Set(Object.keys(arte.arquivos).flatMap((p) => /^classes\/(.+)_frente\.png$/.exec(p)?.[1] ?? []))];
  await Promise.all([garantirMonstros(Object.keys(MONSTROS)), ...classes.map((c) => carregarRoupa(c))]);
  await fetch('/__arte/comecar', { method: 'POST' });
  let n = 0;
  let bytes = 0;
  for (const [chave, p] of PEDIDOS) {
    const r = await prepararParaExportar(chave);
    if (!r) continue;
    const meta: ArquivoPronto = {
      chave,
      v: versaoCom(arte, p.usa, p.extra),
      usa: p.usa,
      extra: p.extra,
      json: r.json,
      arquivos: r.arquivos,
      ext: r.blobs.map((b) => EXT[b.type] ?? 'png'),
    };
    const partes = await Promise.all(r.blobs.map((b) => b.arrayBuffer().then(base64)));
    bytes += r.blobs.reduce((s, b) => s + b.size, 0);
    const resp = await fetch('/__arte/pronto', { method: 'POST', body: JSON.stringify({ nome: nomeDoPronto(chave), meta, partes }) });
    if (!resp.ok) throw new Error(`Falhou ao gravar ${chave}`);
    n++;
  }
  await fetch('/__arte/terminar', { method: 'POST' });
  return `${n} artes prontas (${(bytes / 1e6).toFixed(1)} MB) em public/assets/pronto/`;
}
