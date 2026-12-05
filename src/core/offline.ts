/**
 * PROGRESSO OFFLINE: quando o jogo abre, roda o MESMO motor de luta pelo
 * tempo em que ficou fechado (até balance.offline.horasMaximas), sem desenhar
 * nada, e devolve um resumo do que aconteceu.
 *
 * Como é o mesmo motor, tudo vale: XP, níveis, zeny, drops, pity, poções,
 * venda automática e quedas. No futuro, o servidor faz esta conta.
 */
import { B } from './formulas.ts';
import { avancarFarm, novoFarm } from './farm.ts';
import { ITENS, rank } from './items.ts';
import type { Rng } from './rng.ts';
import type { MapaFarm, Personagem, Raridade } from './types.ts';

export interface ResumoOffline {
  segundos: number; // tempo simulado
  ausente: number; // tempo real fora (pode ser maior que o simulado)
  monstros: number;
  xp: number;
  zeny: number;
  niveis: number;
  niveisTalento: number;
  quedas: number;
  pocoes: number;
  guardados: Partial<Record<Raridade, number>>;
  vendidos: number;
  zenyVendas: number;
  estoque: Record<string, number>;
  melhor: string | null; // nome do drop mais raro
}

/** Segundos que contam como offline, a partir do último save. */
export function tempoOffline(ultimoAcesso: number, agora: number): { ausente: number; simular: number } {
  const ausente = Math.max(0, (agora - ultimoAcesso) / 1000);
  if (ausente < B.offline.minimoSegundos) return { ausente, simular: 0 };
  const simular = Math.min(ausente, B.offline.horasMaximas * 3600) * B.offline.eficiencia;
  return { ausente, simular };
}

export function simularOffline(p: Personagem, mapa: MapaFarm, segundos: number, ausente: number, rng: Rng): ResumoOffline {
  const r: ResumoOffline = {
    segundos,
    ausente,
    monstros: 0,
    xp: 0,
    zeny: 0,
    niveis: 0,
    niveisTalento: 0,
    quedas: 0,
    pocoes: 0,
    guardados: {},
    vendidos: 0,
    zenyVendas: 0,
    estoque: {},
    melhor: null,
  };
  const farm = novoFarm(mapa, p);
  let melhorRank = -1;
  // Passos de 60 s (o motor divide em passos de 0,1 s por dentro)
  for (let t = 0; t < segundos; t += 60) {
    for (const ev of avancarFarm(farm, p, Math.min(60, segundos - t), rng)) {
      switch (ev.tipo) {
        case 'derrotou':
          r.monstros++;
          r.xp += ev.xp;
          r.zeny += ev.zeny;
          break;
        case 'nivel':
          r.niveis++;
          break;
        case 'nivelTalento':
          r.niveisTalento++;
          break;
        case 'caiu':
          r.quedas++;
          break;
        case 'pocao':
          r.pocoes++;
          break;
        case 'estoque':
          r.estoque[ev.id] = (r.estoque[ev.id] ?? 0) + ev.qtd;
          break;
        case 'drop': {
          const rar = ITENS[ev.item.id].raridade;
          if (ev.guardado) r.guardados[rar] = (r.guardados[rar] ?? 0) + 1;
          else {
            r.vendidos++;
            r.zenyVendas += ev.vendidoPor;
          }
          if (rank(rar) > melhorRank) {
            melhorRank = rank(rar);
            r.melhor = ev.item.identificado ? ITENS[ev.item.id].nome : `item ${rar} não identificado`;
          }
          break;
        }
      }
    }
  }
  return r;
}
