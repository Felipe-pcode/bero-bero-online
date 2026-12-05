/**
 * Emotes: balões em cima da cabeça. Funciona para o jogador e, no futuro,
 * para os bots também (basta passar outra função de posição).
 */
import { Container, Graphics, Text, TextStyle } from 'pixi.js';

export const EMOTES = [
  { id: 'coracao', simbolo: '♥', cor: '#ff6f93', nome: 'Coração' },
  { id: 'exclamacao', simbolo: '!', cor: '#ff9a3c', nome: 'Surpresa' },
  { id: 'duvida', simbolo: '?', cor: '#5aa0e6', nome: 'Dúvida' },
  { id: 'musica', simbolo: '♪', cor: '#9a6ad6', nome: 'Feliz' },
  { id: 'estrela', simbolo: '★', cor: '#f0b020', nome: 'Estrela' },
  { id: 'riso', simbolo: '^^', cor: '#4fb07a', nome: 'Risada' },
  { id: 'reticencias', simbolo: '…', cor: '#7a7290', nome: 'Hmm' },
  { id: 'sono', simbolo: 'zZ', cor: '#6a8ad0', nome: 'Sono' },
] as const;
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
