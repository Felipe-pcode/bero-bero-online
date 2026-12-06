/**
 * Lista de mapas do jogo, na ordem da trilha do "Mapa do mundo".
 * Para criar um mapa novo: copie um JSON de src/data/maps/, mude o id e
 * acrescente aqui.
 *
 * REGIÕES: a cada 5 mapas começa uma região nova, e cada região tem a sua
 * vila (CIDADES, na mesma ordem). O chefe de um mapa fica no campo "miniBoss"
 * do JSON (o monstro diz se é Mini Boss ou Boss: "chefe" em monsters.json).
 */
import prado from '../data/maps/prado.json';
import bosque from '../data/maps/bosque_sussurrante.json';
import costa from '../data/maps/costa_das_conchas.json';
import pantano from '../data/maps/pantano_das_ninfeias.json';
import colinas from '../data/maps/colinas_de_algodao.json';
import dunas from '../data/maps/dunas_douradas.json';
import oasisPalmeiras from '../data/maps/oasis_das_palmeiras.json';
import canion from '../data/maps/canion_vermelho.json';
import ruinas from '../data/maps/ruinas_do_sol.json';
import templo from '../data/maps/templo_soterrado.json';
import vila from '../data/maps/vila_do_amanhecer.json';
import oasisAmbar from '../data/maps/oasis_de_ambar.json';
import trilhaNevada from '../data/maps/trilha_nevada.json';
import bosquePinheiros from '../data/maps/bosque_de_pinheiros.json';
import lagoCongelado from '../data/maps/lago_congelado.json';
import cavernaGelo from '../data/maps/caverna_cristal_gelo.json';
import cumeNevasca from '../data/maps/cume_da_nevasca.json';
import aldeiaNeve from '../data/maps/aldeia_floco_de_neve.json';
import camposCinza from '../data/maps/campos_de_cinza.json';
import rioLava from '../data/maps/rio_de_lava.json';
import forjas from '../data/maps/forjas_esquecidas.json';
import cratera from '../data/maps/cratera_fumegante.json';
import coracaoVulcao from '../data/maps/coracao_do_vulcao.json';
import vilaBrasa from '../data/maps/vila_brasa.json';
import pontesNuvem from '../data/maps/pontes_de_nuvem.json';
import jardins from '../data/maps/jardins_suspensos.json';
import ruinasEstelares from '../data/maps/ruinas_estelares.json';
import bosqueCristal from '../data/maps/bosque_de_cristal.json';
import tronoAurora from '../data/maps/trono_da_aurora.json';
import cidadeAurora from '../data/maps/cidade_aurora.json';
import type { MapDef } from '../render/ground';

export const MAPAS: MapDef[] = [prado, bosque, costa, pantano, colinas, dunas, oasisPalmeiras, canion, ruinas, templo, trilhaNevada, bosquePinheiros, lagoCongelado, cavernaGelo, cumeNevasca, camposCinza, rioLava, forjas, cratera, coracaoVulcao, pontesNuvem, jardins, ruinasEstelares, bosqueCristal, tronoAurora] as unknown as MapDef[];

/** As vilas (sem monstros), uma por região, na ordem das regiões. */
export const CIDADES: MapDef[] = [vila, oasisAmbar, aldeiaNeve, vilaBrasa, cidadeAurora] as unknown as MapDef[];

/** A primeira cidade (onde o jogo começa). */
export const CIDADE: MapDef = CIDADES[0];

export const MAPAS_POR_REGIAO = 5;

/** Nomes das regiões, na ordem. */
const NOMES_REGIAO = ['Terras do Amanhecer', 'Deserto de Âmbar', 'Picos Gelados', 'Terras Vulcânicas', 'Reino Celestial'];

export interface Regiao {
  numero: number;
  nome: string;
  mapas: MapDef[];
  /** A vila da região. */
  cidade: MapDef;
}

export const REGIOES: Regiao[] = Array.from({ length: Math.ceil(MAPAS.length / MAPAS_POR_REGIAO) }, (_, k) => ({
  numero: k + 1,
  nome: NOMES_REGIAO[k] ?? `Região ${k + 1}`,
  mapas: MAPAS.slice(k * MAPAS_POR_REGIAO, (k + 1) * MAPAS_POR_REGIAO),
  cidade: CIDADES[k] ?? CIDADE,
}));

/** Vila + mapas de cada região, na ordem das setas do painel de mapa. */
export const TODOS: MapDef[] = REGIOES.flatMap((r) => [r.cidade, ...r.mapas]);

/**
 * REGIÕES QUE AINDA VÃO CHEGAR (plano das 5 regiões, PLANO-5-REGIOES.md).
 * Aparecem no mapa do mundo como "Em breve", com os nomes e níveis planejados.
 */
export interface RegiaoFutura {
  numero: number;
  nome: string;
  tema: string;
  niveis: string;
  vila: string;
  mapas: { nome: string; niveis: string; mini?: string; boss?: string }[];
}

export const REGIOES_FUTURAS: RegiaoFutura[] = [
  {
    numero: 2, nome: 'Deserto de Âmbar', niveis: '20 a 40', vila: 'Oásis de Âmbar',
    tema: 'Areia dourada, cânions vermelhos, oásis e ruínas de um templo antigo. Alguns monstros já atacam sozinhos.',
    mapas: [
      { nome: 'Dunas Douradas', niveis: '20 a 24' },
      { nome: 'Oásis das Palmeiras', niveis: '24 a 28' },
      { nome: 'Cânion Vermelho', niveis: '28 a 32', mini: 'Escorpião de Âmbar' },
      { nome: 'Ruínas do Sol', niveis: '32 a 36' },
      { nome: 'Templo Soterrado', niveis: '36 a 40', boss: 'Faraó Escaravelho' },
    ],
  },
  {
    numero: 3, nome: 'Picos Gelados', niveis: '40 a 60', vila: 'Aldeia Floco de Neve',
    tema: 'Neve, pinheiros, lagos congelados e cavernas de gelo. Muitos monstros atacam sozinhos.',
    mapas: [
      { nome: 'Trilha Nevada', niveis: '40 a 44' },
      { nome: 'Bosque de Pinheiros', niveis: '44 a 48', mini: 'Lobo da Geada' },
      { nome: 'Lago Congelado', niveis: '48 a 52' },
      { nome: 'Caverna de Cristal de Gelo', niveis: '52 a 56' },
      { nome: 'Cume da Nevasca', niveis: '56 a 60', boss: 'Yeti Ancião' },
    ],
  },
  {
    numero: 4, nome: 'Terras Vulcânicas', niveis: '60 a 80', vila: 'Vila Brasa',
    tema: 'Rocha escura, rios de lava, cinzas e forjas antigas. Quase todos os monstros atacam sozinhos.',
    mapas: [
      { nome: 'Campos de Cinza', niveis: '60 a 64' },
      { nome: 'Rio de Lava', niveis: '64 a 68' },
      { nome: 'Forjas Esquecidas', niveis: '68 a 72' },
      { nome: 'Cratera Fumegante', niveis: '72 a 76', mini: 'Golem de Obsidiana' },
      { nome: 'Coração do Vulcão', niveis: '76 a 80', boss: 'Dragão de Magma' },
    ],
  },
  {
    numero: 5, nome: 'Reino Celestial', niveis: '80 a 99', vila: 'Capital: Cidade Aurora',
    tema: 'Ilhas flutuantes, cristais e ruínas brancas sob um céu de aurora. Todos os monstros atacam sozinhos. Aqui fica a Capital.',
    mapas: [
      { nome: 'Pontes de Nuvem', niveis: '80 a 84' },
      { nome: 'Jardins Suspensos', niveis: '84 a 88' },
      { nome: 'Ruínas Estelares', niveis: '88 a 92', mini: 'Quimera Estelar' },
      { nome: 'Bosque de Cristal', niveis: '92 a 96' },
      { nome: 'Trono da Aurora', niveis: '96 a 99', boss: 'Guardião da Aurora' },
    ],
  },
].filter((r) => r.numero > Math.ceil(MAPAS.length / MAPAS_POR_REGIAO));

export function regiaoDoMapa(id: string): Regiao {
  return REGIOES.find((r) => r.cidade.id === id || r.mapas.some((m) => m.id === id)) ?? REGIOES[0];
}

export function mapaPorId(id: string | undefined): MapDef {
  return TODOS.find((m) => m.id === id) ?? MAPAS[0];
}
