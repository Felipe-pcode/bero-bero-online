/**
 * MODO TESTE (comando /teste no chat). Deixa o personagem atual forte o
 * bastante para visitar todos os mapas e testar os chefes:
 *  - nível 99 e nível de talento máximo (os pontos novos vão para os
 *    atributos sozinhos; os de talento ficam livres para você escolher);
 *  - o melhor equipamento do nível 95 para a classe, +10 e ✦5, com 2 runas
 *    míticas em cada peça;
 *  - poções, velas, trevos, selos, kits de reparo e zeny.
 * O que estava vestido vai para a mochila (nada se perde).
 */
import { alocarAutomatico } from './character.ts';
import { B } from './formulas.ts';
import { ITENS, adicionarEstoque, criarItem, rank } from './items.ts';
import { LINHA, classeDe } from './talentos.ts';
import { ENCAIXES, type Encaixe, type ItemDef, type Personagem, type TipoArma } from './types.ts';

const RUNAS: Record<string, string[]> = {
  arma: ['runa_farao_escaravelho', 'runa_guardiao_da_aurora'],
  acessorio: ['runa_dragao_de_magma', 'runa_quimera_estelar'],
  outro: ['runa_yeti_anciao', 'runa_berossauro'],
};

/** O melhor item para o encaixe: o de nível mais alto e, entre eles, o mais raro. */
function melhorPara(encaixe: string, armas: TipoArma[] | null): ItemDef | undefined {
  return Object.values(ITENS)
    .filter((d) => d.tipo === 'equip' && d.encaixe === encaixe && (encaixe !== 'arma' || !armas || armas.includes(d.arma!)))
    .sort((a, b) => (b.nivelMin ?? 1) - (a.nivelMin ?? 1) || rank(b.raridade) - rank(a.raridade))[0];
}

export function modoTeste(p: Personagem): string {
  // Nível 99 e talento no máximo
  const subiu = 99 - p.nivel;
  if (subiu > 0) {
    p.nivel = 99;
    p.xp = 0;
    p.pontosLivres += subiu * B.pontosAtributoPorNivel;
  }
  const subiuT = B.nivelTalentoMaximo - p.nivelTalento;
  if (subiuT > 0) {
    p.nivelTalento = B.nivelTalentoMaximo;
    p.xpTalento = 0;
    p.pontosTalento += subiuT * B.pontosTalentoPorNivel;
  }
  alocarAutomatico(p);

  // Arma da classe (sem classe: o tipo da arma que já usa, ou montante)
  const classe = classeDe(p);
  const daClasse = classe.linhas.flatMap((l) => LINHA[l].armas as TipoArma[]);
  const atual = p.equipado.arma ? ITENS[p.equipado.arma.id].arma : undefined;
  const armas: TipoArma[] = daClasse.length ? daClasse : [atual ?? 'espada2m'];

  const vestir = (slot: Encaixe, d: ItemDef | undefined) => {
    if (!d) return;
    const velho = p.equipado[slot];
    if (velho) p.mochila.push(velho);
    const it = criarItem(p, d.id, true);
    it.refino = 10;
    it.despertar = 5;
    it.runas = [...(slot === 'arma' ? RUNAS.arma : slot.startsWith('acessorio') ? RUNAS.acessorio : RUNAS.outro)];
    p.equipado[slot] = it;
  };
  const arma = melhorPara('arma', armas);
  vestir('arma', arma);
  for (const slot of ENCAIXES) {
    if (slot === 'arma') continue;
    if (slot === 'secundaria' && arma?.duasMaos) {
      if (p.equipado.secundaria) p.mochila.push(p.equipado.secundaria);
      delete p.equipado.secundaria;
      continue;
    }
    vestir(slot, melhorPara(slot.startsWith('acessorio') ? 'acessorio' : slot, null));
  }

  // Estoque e zeny
  const kit: [string, number][] = [['pocao_enorme', 300], ['elixir_da_aurora', 100], ['vela_da_verdade', 100], ['trevo_da_sorte', 50], ['selo_de_protecao', 20], ['kit_de_reparo', 10]];
  for (const [id, q] of kit) if (ITENS[id]) adicionarEstoque(p, id, q);
  p.zeny += 5_000_000;
  return `🧪 Modo teste: Nv 99, talento ${B.nivelTalentoMaximo}, equipamento Nv 95 +10 ✦5 com runas míticas, poções e 5.000.000 zeny.${p.pontosTalento > 0 ? ` Você tem ${p.pontosTalento} pontos de talento para gastar.` : ''} O que estava vestido foi para a mochila.`;
}
