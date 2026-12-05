/**
 * Emotes: balões em cima da cabeça. Funciona para o jogador e, no futuro,
 * para os bots também (basta passar outra função de posição).
 */
import { Container, Graphics, Sprite, Text, TextStyle, Texture } from 'pixi.js';
import { carregarImagem, tirarFundoERecortar } from './heroPack';

/** Expressões do Berossauro (public/assets/emotes/emote_<id>.png). O símbolo é a reserva sem a imagem. */
export const EMOTES = [
  { id: 'oi', simbolo: 'o/', cor: '#ff9a3c', nome: 'Oi!' },
  { id: 'feliz', simbolo: '♪', cor: '#9a6ad6', nome: 'Feliz' },
  { id: 'risada', simbolo: '^^', cor: '#4fb07a', nome: 'Risada' },
  { id: 'coracao', simbolo: '♥', cor: '#ff6f93', nome: 'Coração' },
  { id: 'surpresa', simbolo: '!', cor: '#ff9a3c', nome: 'Surpresa' },
  { id: 'duvida', simbolo: '?', cor: '#5aa0e6', nome: 'Dúvida' },
  { id: 'ideia', simbolo: '💡', cor: '#f0b020', nome: 'Ideia' },
  { id: 'estrela', simbolo: '★', cor: '#f0b020', nome: 'Estrela' },
  { id: 'obrigado', simbolo: 'Vlw', cor: '#4fb07a', nome: 'Obrigado' },
  { id: 'gg', simbolo: 'GG', cor: '#5aa0e6', nome: 'GG' },
  { id: 'dinheiro', simbolo: '$', cor: '#f0b020', nome: 'Dinheiro' },
  { id: 'fome', simbolo: '🍖', cor: '#e86a5a', nome: 'Fome' },
  { id: 'choro', simbolo: 'T_T', cor: '#5aa0e6', nome: 'Choro' },
  { id: 'bravo', simbolo: '#', cor: '#e86a5a', nome: 'Bravo' },
  { id: 'sono', simbolo: 'zZ', cor: '#6a8ad0', nome: 'Sono' },
  { id: 'bero', simbolo: 'Bero!', cor: '#2f7a5e', nome: 'Bero Bero!' },
] as const;

export const imagemDoEmote = (id: string): string => `assets/emotes/emote_${id}.png`;
const TEXTURAS = new Map<string, Texture>();
/** Carrega as imagens dos emotes (as que faltarem usam o símbolo). */
export async function carregarEmotes(): Promise<void> {
  await Promise.all(
    EMOTES.map(async (e) => {
      const img = await carregarImagem(imagemDoEmote(e.id));
      // Tira o fundo branco de fora do balão (sem imagem: usa o símbolo)
      if (img) TEXTURAS.set(e.id, Texture.from(tirarFundoERecortar(img)));
    }),
  );
}
export type EmoteId = (typeof EMOTES)[number]['id'];

interface Bubble {
  node: Container;
  t: number;
  anchor: () => { x: number; y: number }; // posição na TELA
}

export class Emotes {
  private bubbles = new Map<string, Bubble>();

  constructor(private layer: Container) {}

  /** Mostra um emote para "quem" (ex.: "jogador"), substituindo o anterior. */
  show(who: string, id: EmoteId, anchor: () => { x: number; y: number }): void {
    const e = EMOTES.find((x) => x.id === id)!;
    const t = TEXTURAS.get(id);
    if (t) {
      // Com a arte: só a expressão do Berossauro, sem balão
      this.bubbles.get(who)?.node.destroy({ children: true });
      const node = new Container();
      const sp = new Sprite(t);
      sp.anchor.set(0.5, 1);
      sp.scale.set(62 / t.height);
      node.addChild(sp);
      this.layer.addChild(node);
      this.bubbles.set(who, { node, t: 0, anchor });
      return;
    }
    this.balao(who, e.simbolo, e.cor, 22, anchor);
  }

  /** Balão com uma frase (ex.: o Mini Boss gritando "Bero Bero!"). */
  falar(who: string, frase: string, anchor: () => { x: number; y: number }, cor = '#3b2f5c'): void {
    this.balao(who, frase, cor, 15, anchor);
  }

  private balao(who: string, simbolo: string, cor: string, tamanho: number, anchor: () => { x: number; y: number }): void {
    this.bubbles.get(who)?.node.destroy({ children: true });
    const e = { simbolo, cor };
    const node = new Container();
    const text = new Text({
      text: e.simbolo,
      style: new TextStyle({ fontFamily: '"Trebuchet MS", Verdana, sans-serif', fontWeight: '900', fontSize: tamanho, fill: e.cor }),
    });
    text.anchor.set(0.5);
    const w = Math.max(34, text.width + 18);
    const h = 30;
    const g = new Graphics();
    g.roundRect(-w / 2, -h - 7, w, h, 10).fill(0xfffaf2).stroke({ color: 0x3b2f5c, width: 2.5 });
    g.poly([-6, -8.5, 6, -8.5, 0, 0]).fill(0xfffaf2);
    g.moveTo(-6, -7).lineTo(0, 0).lineTo(6, -7).stroke({ color: 0x3b2f5c, width: 2.5 });
    text.y = -h / 2 - 7;
    node.addChild(g, text);
    this.layer.addChild(node);
    this.bubbles.set(who, { node, t: 0, anchor });
  }

  update(dt: number): void {
    for (const [who, b] of this.bubbles) {
      b.t += dt;
      const a = b.anchor();
      const pop = b.t < 0.15 ? b.t / 0.15 : 1;
      const bob = Math.sin(b.t * 6) * 2;
      b.node.position.set(a.x, a.y + bob);
      b.node.scale.set(pop * (b.t < 0.15 ? 1.2 : 1));
      b.node.alpha = b.t > 2.2 ? Math.max(0, 1 - (b.t - 2.2) / 0.3) : 1;
      if (b.t > 2.5) {
        b.node.destroy({ children: true });
        this.bubbles.delete(who);
      }
    }
  }
}
