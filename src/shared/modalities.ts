import type { ModalityConfig, ModalityId } from './types';

export const SYSTEM_PREMISE =
  'Todas as dezenas têm a mesma chance matemática de serem sorteadas, porém o objetivo deste sistema é gerar jogos planejados conforme critérios estatísticos e perspectivas estratégicas definidas.';

export const BRAZILIAN_MONTHS = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];

export const DEFAULT_MODALITIES: Record<ModalityId, ModalityConfig> = {
  lotofacil: {
    id: 'lotofacil',
    name: 'Lotofácil',
    shortName: 'Lotofácil',
    caixaApiSlug: 'lotofacil',
    totalNumbers: 25,
    drawSize: 15,
    minBetSize: 15,
    maxBetSize: 20,
    prizeTiers: '15, 14, 13, 12 e 11 acertos',
  },
  diadesorte: {
    id: 'diadesorte',
    name: 'Dia de Sorte',
    shortName: 'Dia de Sorte',
    caixaApiSlug: 'diadesorte',
    totalNumbers: 31,
    drawSize: 7,
    minBetSize: 7,
    maxBetSize: 15,
    hasLuckyMonth: true,
    prizeTiers: '7, 6, 5, 4 acertos e Mês de Sorte',
  },
  quina: {
    id: 'quina',
    name: 'Quina',
    shortName: 'Quina',
    caixaApiSlug: 'quina',
    totalNumbers: 80,
    drawSize: 5,
    minBetSize: 5,
    maxBetSize: 15,
    prizeTiers: '5 (Quina), 4 (Quadra), 3 (Terno) e 2 (Duque)',
  },
  duplasena: {
    id: 'duplasena',
    name: 'Dupla Sena',
    shortName: 'Dupla Sena',
    caixaApiSlug: 'duplasena',
    totalNumbers: 50,
    drawSize: 6,
    minBetSize: 6,
    maxBetSize: 15,
    hasSecondDraw: true,
    prizeTiers: '6, 5, 4 e 3 acertos no 1º e 2º sorteios',
  },
  maismilionaria: {
    id: 'maismilionaria',
    name: '+Milionária / Personalizada',
    shortName: '+Milionária',
    caixaApiSlug: 'maismilionaria',
    totalNumbers: 50,
    drawSize: 6,
    minBetSize: 6,
    maxBetSize: 12,
    hasClovers: true,
    cloverTotal: 6,
    cloverDrawSize: 2,
    prizeTiers: '10 faixas (dezenas + trevos configuráveis)',
    isCustom: true,
  },
};

export const MODALITY_LIST: ModalityId[] = [
  'lotofacil',
  'diadesorte',
  'quina',
  'duplasena',
  'maismilionaria',
];

export const QUADRANT_META = {
  Q1: {
    label: 'Q1 — Mais Quentes',
    shortLabel: 'Q1',
    description: 'Dezenas com maior frequência histórica de saída',
  },
  Q2: {
    label: 'Q2 — Mornas Altas',
    shortLabel: 'Q2',
    description: 'Dezenas com frequência intermediária-alta',
  },
  Q3: {
    label: 'Q3 — Mornas Baixas',
    shortLabel: 'Q3',
    description: 'Dezenas com frequência intermediária-baixa',
  },
  Q4: {
    label: 'Q4 — Mais Frias',
    shortLabel: 'Q4',
    description: 'Dezenas com menor frequência histórica de saída',
  },
} as const;
