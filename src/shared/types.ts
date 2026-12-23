export type ModalityId =
  | 'lotofacil'
  | 'diadesorte'
  | 'quina'
  | 'duplasena'
  | 'maismilionaria';

export type QuadrantCode = 'Q1' | 'Q2' | 'Q3' | 'Q4';

export interface ModalityConfig {
  id: ModalityId;
  name: string;
  shortName: string;
  caixaApiSlug: string;
  totalNumbers: number; // Total dezenas on the volante
  drawSize: number; // Drawn dezenas per contest
  minBetSize: number;
  maxBetSize: number;
  hasSecondDraw?: boolean; // Dupla Sena
  hasLuckyMonth?: boolean; // Dia de Sorte
  hasClovers?: boolean; // +Milionária
  cloverTotal?: number;
  cloverDrawSize?: number;
  prizeTiers: string;
  isCustom?: boolean;
}

export interface LotteryDraw {
  id: string;
  modalityId: ModalityId;
  contestNumber: number;
  drawDate: string; // YYYY-MM-DD
  numbers: number[]; // Sorted primary drawn numbers
  secondDrawNumbers?: number[]; // For Dupla Sena (2º sorteio)
  luckyMonth?: string; // For Dia de Sorte
  clovers?: number[]; // For +Milionária
  hasWinner: boolean; // True if principal prize tier had >= 1 winner
  winnerCount?: number;
  source: 'caixa_api' | 'fallback_api' | 'manual';
  createdAt: string;
}

export interface NumberStat {
  number: number;
  frequency: number;
  percentage: number;
  quadrant: QuadrantCode;
  last10Frequency: number;
  winners10Frequency: number;
  lastSeenContest: number | null;
  delay: number;
}

export interface QuadrantSummary {
  code: QuadrantCode;
  label: string;
  description: string;
  numbers: number[];
  totalOccurrences: number;
  avgFrequency: number;
}

export interface EvenOddBucket {
  even: number;
  odd: number;
  label: string;
  count: number;
  percentage: number;
}

export interface ConsecutiveBlock {
  sequence: number[];
  formatted: string;
  length: number;
  contestNumber: number;
}

export interface CycleAnalysis {
  currentCycleNumber: number;
  completedCycles: number;
  cycleStartContest: number | null;
  drawnInCurrentCycle: number[];
  missingNumbers: number[];
  progressPercentage: number;
  drawsInCurrentCycle: number;
  isJustClosed: boolean;
}

export interface SliceAnalysis {
  drawCount: number;
  contestNumbers: number[];
  mostDrawn: Array<{ number: number; count: number }>;
  leastDrawn: Array<{ number: number; count: number }>;
  evenAvg: number;
  oddAvg: number;
  evenOddDistribution: EvenOddBucket[];
  quadrantDistribution: Record<QuadrantCode, number>;
  quadrantAveragePerDraw: Record<QuadrantCode, number>;
  avgConsecutiveCount: number;
  maxConsecutiveRunAvg: number;
  consecutiveBlocks: ConsecutiveBlock[];
}

export interface StatisticalAnalysis {
  modality: ModalityConfig;
  totalDraws: number;
  totalWinningDraws: number;
  latestContest: number | null;
  oldestContest: number | null;
  overallEvenAvg: number;
  overallOddAvg: number;
  evenOddDistribution: EvenOddBucket[];
  numberStats: NumberStat[];
  quadrants: QuadrantSummary[];
  last10Analysis: SliceAnalysis;
  last10WinnersAnalysis: SliceAnalysis;
  cycle: CycleAnalysis;
  consecutivePatterns: {
    avgPairsPerDraw: number;
    commonBlocks: Array<{ length: number; count: number }>;
    recentWinnerBlocks: ConsecutiveBlock[];
  };
}

export interface SuggestedGame {
  id: string;
  label: string; // e.g., "Jogo A1"
  group: 'A' | 'B';
  groupTitle: string;
  numbers: number[];
  clovers?: number[];
  luckyMonth?: string;
  evenCount: number;
  oddCount: number;
  quadrantCounts: Record<QuadrantCode, number>;
  cycleClosingIncluded: number[];
  consecutivePairs: number;
  consecutiveBlocks: string[];
  attemptsToUnique: number;
  verifiedUnique: boolean;
  verificationMessage: string;
  strategyNote: string;
}

export interface AiGameJustification {
  gameId: string;
  label: string;
  justification: string;
}

export interface AiAnalysisReport {
  id: string;
  modalityId: ModalityId;
  provider: 'gemini' | 'ollama';
  model: string;
  generatedAt: string;
  executiveSummary: string;
  statisticalReasoning: string;
  cycleInsight: string;
  gameJustifications: AiGameJustification[];
  disclaimer: string;
}

export interface AiProviderStatus {
  geminiConfigured: boolean;
  ollamaConfigured: boolean;
  ollamaModel: string;
  activeProvider: 'gemini' | 'ollama' | 'none';
}

export interface ParsedDrawInput {
  contestNumber: number;
  drawDate: string;
  numbers: number[];
  secondDrawNumbers?: number[];
  luckyMonth?: string;
  clovers?: number[];
  hasWinner: boolean;
  rawLine: string;
  error?: string;
}
