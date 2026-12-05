/**
 * CACHE DA ARTE PRONTA (no navegador do jogador, IndexedDB).
 *
 * O jogo recorta e reduz as imagens grandes (personagens, roupas, monstros) a
 * cada vez que abre e a cada troca de mapa (a página recarrega). Isso custa
 * download e vários segundos de processamento. Aqui o resultado já pronto
 * (imagens pequenas, cada pixel totalmente opaco ou transparente) é guardado
 * em PNG, que não perde nada: na próxima vez o jogo usa exatamente os mesmos
 * pixels, sem baixar nem processar as imagens grandes de novo.
 *
 * A chave inclui a VERSÃO DA ARTE (resumo do conteúdo das imagens e do código
 * que as prepara, calculado no build): mudou uma imagem ou o código, o cache
 * antigo é ignorado e apagado. No "npm run dev" o cache fica desligado.
 */

const VERSAO: string = typeof __VERSAO_ARTE__ === 'string' ? __VERSAO_ARTE__ : '';
const BANCO = 'bero-arte';
const LOJA = 'pronta';

/** blobs[n] de um canvas é o PNG dele; "arquivos" diz quais são arquivos prontos (guardados como vieram). */
type Registro = { k: string; v: string; json: string; blobs: Blob[]; arquivos?: number[] };

let banco: Promise<IDBDatabase | null> | null = null;

function abrir(): Promise<IDBDatabase | null> {
  if (!banco)
    banco = new Promise((resolve) => {
      try {
        const req = indexedDB.open(BANCO, 1);
        req.onupgradeneeded = () => req.result.createObjectStore(LOJA, { keyPath: 'k' });
        req.onsuccess = () => {
          const db = req.result;
          resolve(db);
          void limparVelhos(db);
        };
        req.onerror = () => resolve(null);
        req.onblocked = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  return banco;
}

/** Apaga o que for de outra versão da arte (não cresce sem limite). */
function limparVelhos(db: IDBDatabase): Promise<void> {
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(LOJA, 'readwrite');
      const req = tx.objectStore(LOJA).openCursor();
      req.onsuccess = () => {
        const c = req.result;
        if (!c) return;
        if ((c.value as Registro).v !== VERSAO) c.delete();
        c.continue();
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

function ler(chave: string): Promise<Registro | null> {
  return abrir().then(
    (db) =>
      new Promise((resolve) => {
        if (!db) return resolve(null);
        try {
          const req = db.transaction(LOJA, 'readonly').objectStore(LOJA).get(chave);
          req.onsuccess = () => {
            const r = req.result as Registro | undefined;
            resolve(r && r.v === VERSAO ? r : null);
          };
          req.onerror = () => resolve(null);
        } catch {
          resolve(null);
        }
      }),
  );
}

function gravar(r: Registro): void {
  void abrir().then((db) => {
    if (!db) return;
    try {
      db.transaction(LOJA, 'readwrite').objectStore(LOJA).put(r);
    } catch {
      /* sem espaço ou modo privado: segue sem cache */
    }
  });
}

// ------------------------------------------------------------------ (des)montar

type Parte = HTMLCanvasElement | Blob;

/**
 * Troca cada canvas por {"__c": n} e cada arquivo pronto (Blob) por {"__b": n},
 * juntando as partes numa lista.
 */
function desmontar(v: unknown, canvases: Parte[]): unknown {
  if (v instanceof HTMLCanvasElement) {
    canvases.push(v);
    return { __c: canvases.length - 1 };
  }
  if (v instanceof Blob) {
    canvases.push(v);
    return { __b: canvases.length - 1 };
  }
  if (Array.isArray(v)) return v.map((x) => desmontar(x, canvases));
  if (v && typeof v === 'object') {
    const o: Record<string, unknown> = {};
    for (const [k, x] of Object.entries(v)) if (x !== undefined) o[k] = desmontar(x, canvases);
    return o;
  }
  return v;
}

function montar(v: unknown, canvases: Parte[]): unknown {
  if (Array.isArray(v)) return v.map((x) => montar(x, canvases));
  if (v && typeof v === 'object') {
    const o = v as Record<string, unknown>;
    if (typeof o.__c === 'number' && Object.keys(o).length === 1) return canvases[o.__c];
    if (typeof o.__b === 'number' && Object.keys(o).length === 1) return canvases[o.__b];
    const r: Record<string, unknown> = {};
    for (const [k, x] of Object.entries(o)) r[k] = montar(x, canvases);
    return r;
  }
  return v;
}

function paraBlob(c: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise((resolve) => c.toBlob((b) => resolve(b), 'image/png'));
}

async function deBlob(b: Blob): Promise<HTMLCanvasElement> {
  const bmp = await createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
  const c = document.createElement('canvas');
  c.width = bmp.width;
  c.height = bmp.height;
  c.getContext('2d', { willReadFrequently: true })!.drawImage(bmp, 0, 0);
  bmp.close();
  return c;
}

/**
 * Devolve o resultado guardado de "fazer" (mesmos pixels) ou faz e guarda.
 * O valor pode ter canvas e arquivos prontos (Blob) em qualquer lugar (listas,
 * objetos), números e textos. Canvas guardados aqui precisam ter cada pixel
 * totalmente opaco ou transparente (é o caso de tudo que passa por reduzir());
 * para os outros, guarde o arquivo pronto (Blob), que volta byte a byte.
 */
export async function comCache<T>(chave: string, fazer: () => Promise<T>): Promise<T> {
  if (!VERSAO) return fazer();
  const r = await ler(chave);
  if (r) {
    try {
      const arquivos = new Set(r.arquivos ?? []);
      const canvases = await Promise.all(r.blobs.map((b, n) => (arquivos.has(n) ? b : deBlob(b))));
      return montar(JSON.parse(r.json), canvases) as T;
    } catch {
      /* registro estragado: faz de novo */
    }
  }
  const valor = await fazer();
  // Guarda sem segurar o jogo (o PNG é feito em segundo plano)
  void (async () => {
    const partes: Parte[] = [];
    const json = JSON.stringify(desmontar(valor, partes) ?? null);
    const blobs = await Promise.all(partes.map((p) => (p instanceof Blob ? p : paraBlob(p))));
    if (blobs.some((b) => !b)) return;
    const arquivos = partes.flatMap((p, n) => (p instanceof Blob ? [n] : []));
    gravar({ k: chave, v: VERSAO, json, blobs: blobs as Blob[], arquivos });
  })();
  return valor;
}
