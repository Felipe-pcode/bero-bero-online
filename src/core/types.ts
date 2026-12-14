/**
 * Tipos compartilhados da lógica do jogo (core). Nada aqui sabe desenhar.
 */

export const ATRIBUTOS = ['FOR', 'VIT', 'AGI', 'DES', 'INT', 'SOR'] as const;
export type Atributo = (typeof ATRIBUTOS)[number];
export type Atributos = Record<Atributo, number>;

/** Aparência escolhida na criação. */
export interface Look {
  sex: 'M' | 'F';
  hairStyle: number; // 0 curto, 1 longo, 2 espetado
  hairColor: string;
  eyeColor: string;
  skin: string;
  outfit: string; // cor da roupa (no jogo virá da classe)
  /** Roupa da classe vestida (id da classe; arte em assets/classes). */
  roupa?: string | null;
}

/** Um espaço da barra de atalhos: poção, equipamento (troca rápida), ação ou habilidade. */
export type Atalho =
  | { tipo: 'item'; id: string }
  | { tipo: 'equip'; uid: number }
  | { tipo: 'acao'; id: string }
  | { tipo: 'habilidade'; id: string };

export interface Personagem {
  nome: string;
  look: Look;
  nivel: number;
  xp: number;
  nivelTalento: number;
  xpTalento: number;
  atributos: Atributos;
  pontosLivres: number;
  /** Já usa os pontos de atributo com custo crescente (saves antigos são convertidos uma vez). */
  pontosRO?: boolean;
  pontosTalento: number;
  /** Liga: os pontos de atributo são colocados sozinhos ao subir de nível. Começa desligado. */
  autoAtributos: boolean;
  zeny: number;
  // ---- Etapa 2: itens
  /** Equipamentos guardados (até B.mochila.espacos). */
  mochila: ItemInst[];
  /** O que está vestido, por encaixe. */
  equipado: Partial<Record<Encaixe, ItemInst>>;
  /** Poções, velas e materiais: empilhados, sem limite. id → quantidade. */
  estoque: Record<string, number>;
  /** Monstros derrotados desde o último drop raro ou melhor (contador de azar). */
  pity: number;
  proximoUid: number;
  /** Barra de atalhos (teclas 1 a -): o que tem em cada espaço. */
  atalhos?: (Atalho | null)[];
  /** Tecla de cada espaço da barra (o jogador pode trocar). */
  teclasAtalho?: string[];
  /** Linhas visíveis da barra de atalhos (1 ou 2, com 6 espaços cada). */
  linhasAtalho?: number;
  /** Habilidades que já foram colocadas na barra uma vez (não voltam se o jogador tirar). */
  habNaBarra?: string[];
  /** Amigos (Comunidade). */
  amigos?: { nome: string; nivel: number; classe: string }[];
  /** Chefes de cada mapa: quando morreram e quando voltam (horário do relógio, em ms). */
  chefes?: Record<string, { morto: number; volta: number; placar?: LinhaPlacar[] }>;
  /** VIP (futuro): libera a forja de qualquer lugar, entre outras coisas. */
  vip?: boolean;
  /** Habilidades que só são usadas quando o jogador aperta (não no automático). */
  habManual?: string[];
  /** Habilidades ativas escolhidas pelo jogador (no máximo 4). */
  habAtivas?: string[];
  // ---- Etapa 4: talentos e classes
  /** Nós da roda de talentos aprendidos (o centro não conta). */
  talentos?: string[];
  /** Nós da árvore de ascensão aprendidos (valem só para a classe atual). */
  ascensao?: string[];
  /** Roupas liberadas (uma por classe reconhecida) e a escolhida. */
  roupas?: string[];
  roupa?: string | null;
  // ---- Etapas 6 e 7: aventuras
  aventuras?: {
    /** Dificuldades vencidas por masmorra (id → ['facil', 'normal'...]). */
    vencidas: Record<string, string[]>;
    /** Maior nível de Mítica+ vencido no tempo. */
    miticaMax: number;
    /** Andar mais alto vencido na Torre sem Fim. */
    torreMax: number;
  };
  opcoes: {
    /** Vende sozinho o que cair com esta raridade ou menor (null = não vende nada). */
    vendaAuto: Raridade | null;
    /** Usa poção quando a vida cai abaixo desta fração (0 = nunca). */
    pocaoAuto: number;
    /** Veste sozinho o que der mais Poder quando cai item novo ou sobe de nível. */
    autoEquipar: boolean;
    /** Mostra a vida e a mana embaixo do personagem. */
    mostrarBarras: boolean;
    /** Auto-ataque: o personagem caça sozinho. Desligado, só luta com quem você clicar. */
    autoAtaque?: boolean;
    /** Torre sem Fim: sobe sozinho para o próximo andar depois de vencer. */
    torreAuto?: boolean;
    /** Por mapa: monstros que o auto-ataque deixa em paz (id do mapa → ids dos monstros). */
    naoAtacar?: Record<string, string[]>;
  };
}

// ------------------------------------------------------------------ Itens

export const RARIDADES = ['comum', 'incomum', 'raro', 'epico', 'lendario', 'mitico', 'divino'] as const;
export type Raridade = (typeof RARIDADES)[number];

/** Encaixes de equipamento. Acessório tem dois espaços. */
export const ENCAIXES = ['arma', 'secundaria', 'cabeca', 'corpo', 'capa', 'botas', 'luvas', 'acessorio1', 'acessorio2'] as const;
export type Encaixe = (typeof ENCAIXES)[number];

export type TipoArma = 'espada2m' | 'machado' | 'cajado' | 'maca' | 'espada1m' | 'arco' | 'adaga';

/** Tipo de dano físico de cada arma (para as fraquezas dos chefes). */
export type DanoFisico = 'corte' | 'perfuracao' | 'impacto';

/** Bônus que um item soma no personagem. */
export interface Bonus {
  ataque?: number;
  ataqueMagico?: number;
  defesa?: number;
  defesaMagica?: number;
  hp?: number;
  chanceCritico?: number;
  danoCritico?: number;
  FOR?: number;
  VIT?: number;
  AGI?: number;
  DES?: number;
  INT?: number;
  SOR?: number;
  /** Velocidade de movimento (0.1 = +10%). */
  velMov?: number;
  /** Parte da defesa do monstro que o golpe ignora (0.1 = 10%). */
  penetracao?: number;
  /** Dano a mais das habilidades de área (0.1 = +10%). */
  danoArea?: number;
  /** Recarga das habilidades mais curta (0.05 = −5%). */
  reducaoRecarga?: number;
  /** O ataque normal também acerta o resto do bando com esta parte do dano. */
  respingo?: number;
  /** Tamanho da área das habilidades (0.5 = +50% no lado: uma área 2x2 vira 3x3). */
  tamanhoArea?: number;
  /** Velocidade de ataque a mais (0.1 = +10%): luvas e armas leves. */
  velAtaque?: number;
  /** Dano a mais das habilidades de alvo único (0.1 = +10%). */
  danoUnico?: number;
}

/** Modelo de item (vem de src/data/items.json). */
export interface ItemDef {
  id: string;
  nome: string;
  tipo: 'equip' | 'consumivel' | 'material' | 'runa';
  raridade: Raridade;
  icone: string;
  encaixe?: 'arma' | 'secundaria' | 'cabeca' | 'corpo' | 'capa' | 'botas' | 'luvas' | 'acessorio';
  arma?: TipoArma;
  duasMaos?: boolean;
  nivelMin?: number;
  bonus?: Bonus;
  efeito?: { curaPct?: number };
  venda: number;
  compra?: number;
  descricao?: string;
  /** Só cai do monstro que o lista (fica fora do sorteio da faixa). */
  exclusivo?: boolean;
  /** Peça de set (id do set em src/data/sets.json). */
  set?: string;
  /** Só esta classe veste (sets lendários). */
  classe?: string;
  /** Como aparece na cabeça: chapéu (em cima, padrão) ou capuz (por trás da cabeça, o rosto aparece na abertura). */
  visual?: 'chapeu' | 'capuz';
}

/**
 * Sub-status: um bônus extra sorteado. q = qualidade do sorteio
 * (0 fraco, 1 bom, 2 ótimo, 3 excelente/roxo, 4 lendário/dourado).
 */
export interface SubStatus {
  k: keyof Bonus;
  v: number;
  q: number;
}

/** Um item de verdade, na mochila ou vestido. */
export interface ItemInst {
  uid: number;
  id: string;
  identificado: boolean;
  /** Refino (+0 a +20). */
  refino: number;
  /** Despertar (+0 a +10). */
  despertar: number;
  /** Quebrou no refino: não conta até ser reparado. */
  quebrado: boolean;
  /** Falhas seguidas no refino (cada uma aumenta a chance da próxima). */
  falhas?: number;
  /** Sub-status sorteados quando o item nasce (aparecem ao identificar). */
  subs?: SubStatus[];
  /** Travado com o cadeado: não pode ser vendido (nem pelo vender tudo). */
  travado?: boolean;
  /** Runas engatadas (ids), uma por encaixe. */
  runas?: string[];
}

/** Status calculados a partir de nível, atributos (e, no futuro, equipamentos e talentos). */
export interface Status {
  hpMax: number;
  ataqueFisico: number;
  ataqueMagico: number;
  defesa: number;
  defesaMagica: number;
  velAtaque: number; // ataques por segundo
  chanceCritico: number; // 0..1
  danoCritico: number; // multiplicador (1.5 = +50%)
  reducaoRecarga: number; // 0..1
  /** Multiplicador de dano final (classe, arma da linha, talentos). */
  multDano: number;
  /** Que ataque a classe usa (sem classe: o maior). */
  tipoDano: 'fisico' | 'magico' | 'maior';
  /** Velocidade de movimento a mais (0..teto). */
  velMov: number;
  /** Parte da defesa do monstro ignorada (0..teto). */
  penetracao: number;
  /** Dano a mais das habilidades de área. */
  danoArea: number;
  /** Parte do dano do ataque normal que acerta o resto do bando (0..teto). */
  respingo: number;
  /** Tamanho da área das habilidades a mais (0..teto). */
  tamanhoArea: number;
  /** Dano a mais das habilidades de alvo único. */
  danoUnico: number;
}

export type Elemento = 'neutro' | 'fogo' | 'agua' | 'terra' | 'vento' | 'sagrado' | 'sombrio';

export interface MonstroDef {
  id: string;
  nome: string;
  nivel: number;
  elemento: Elemento;
  arte: string;
  variante: number;
  tinta?: string;
  /** Altura da arte própria (public/assets/monstros/<id>.png), se houver. */
  alturaArte?: number;
  /** Mini Boss ("mini") ou Boss de verdade ("boss"). */
  chefe?: 'mini' | 'boss';
  /**
   * Agressivo: ataca assim que você entra no alcance dele (sem isso é reativo:
   * só luta quando você ataca). Todo Boss é agressivo; Mini Boss pode ser um ou outro.
   */
  agressivo?: boolean;
  /** "distancia": ataca de longe com um projétil (sem isso, anda até você e bate de perto). */
  ataque?: 'distancia';
  /** O que ele grita durante a luta (ex.: "Bero Bero!"). */
  fala?: string;
  /** Tamanho do slime provisório (até a arte própria chegar). */
  escala?: number;
  /** Faixa de equipamentos que derruba (1, 2, 3...). */
  faixa: number;
  /** Região (1 a 5) onde vive: a força dele é multiplicada por balance.json → regioes. */
  regiao?: number;
  /** Chefe: quantos jogadores (no mínimo) a luta pede. */
  jogadores?: number;
  /** Chefe: segundos de luta até ele ficar furioso (bate balance.json → chefeGrupo.furiaMult vezes mais forte). */
  furia?: number;
  drops: { item: string; chance: number }[];
  mult: { hp: number; ataque: number; defesa: number; xp: number; zeny: number };
}

export interface MonstroStatus {
  hpMax: number;
  ataque: number;
  defesa: number;
  velAtaque: number;
  xp: number;
  zeny: number;
}

/** Quais monstros aparecem num mapa e com que frequência. */
export interface MapaFarm {
  id: string;
  monstros: { id: string; peso: number }[];
  /** Mini Boss do mapa: aparece de vez em quando no lugar de um monstro comum. */
  miniBoss?: { id: string; chance: number };
}

/** Uma linha da tabela de dano de uma luta contra chefe. */
export interface LinhaPlacar {
  nome: string;
  classe: string;
  dano: number;
  voce?: boolean;
  caiu?: boolean;
}
