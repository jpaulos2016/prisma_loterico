import crypto from 'crypto';
import { GoogleGenAI } from '@google/genai';
import { SYSTEM_PREMISE } from '../src/shared/modalities';
import type {
  AiAnalysisReport,
  AiGameJustification,
  AiProviderStatus,
  StatisticalAnalysis,
  SuggestedGame,
} from '../src/shared/types';

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function getOllamaConfig(): { baseUrl: string; model: string } | null {
  const baseUrl = process.env.OLLAMA_BASE_URL?.trim();
  if (!baseUrl) return null;
  try {
    const parsed = new URL(baseUrl);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    return {
      baseUrl: parsed.origin,
      model: process.env.OLLAMA_MODEL?.trim() || 'llama3.1:8b',
    };
  } catch {
    return null;
  }
}

export function getAiProviderStatus(): AiProviderStatus {
  const geminiConfigured = Boolean(
    process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY',
  );
  const ollamaCfg = getOllamaConfig();
  const preferred = (process.env.AI_PROVIDER ?? 'gemini').toLowerCase();

  let activeProvider: 'gemini' | 'ollama' | 'none' = 'none';
  if (preferred === 'ollama' && ollamaCfg) {
    activeProvider = 'ollama';
  } else if (geminiConfigured) {
    activeProvider = 'gemini';
  } else if (ollamaCfg) {
    activeProvider = 'ollama';
  }

  return {
    geminiConfigured,
    ollamaConfigured: Boolean(ollamaCfg),
    ollamaModel: ollamaCfg?.model ?? 'llama3.1:8b',
    activeProvider,
  };
}

interface RawAiOutput {
  executiveSummary?: string;
  statisticalReasoning?: string;
  cycleInsight?: string;
  gameJustifications?: Array<{
    gameId?: string;
    label?: string;
    justification?: string;
  }>;
}

function buildPrompt(analysis: StatisticalAnalysis, games: SuggestedGame[]): string {
  const compactStats = {
    modalidade: analysis.modality.name,
    totalConcursosAnalisados: analysis.totalDraws,
    concursosComGanhador: analysis.totalWinningDraws,
    faixaConcursos: `${analysis.oldestContest ?? '-'} até ${analysis.latestContest ?? '-'}`,
    mediaParesImparesGeral: `${analysis.overallOddAvg} ímpares / ${analysis.overallEvenAvg} pares`,
    quadrantes: analysis.quadrants.map((q) => ({
      codigo: q.code,
      dezenas: q.numbers,
      frequenciaMedia: q.avgFrequency,
    })),
    ultimos10: {
      concursos: analysis.last10Analysis.contestNumbers,
      maisSorteadas: analysis.last10Analysis.mostDrawn.slice(0, 6),
      menosSorteadas: analysis.last10Analysis.leastDrawn.slice(0, 6),
      mediaParesImpares: `${analysis.last10Analysis.oddAvg}I/${analysis.last10Analysis.evenAvg}P`,
      mediaConsecutivas: analysis.last10Analysis.avgConsecutiveCount,
    },
    ultimos10Premiados: {
      quantidade: analysis.last10WinnersAnalysis.drawCount,
      mediaParesImpares: `${analysis.last10WinnersAnalysis.oddAvg}I/${analysis.last10WinnersAnalysis.evenAvg}P`,
      mediaQuadrantesPorSorteio: analysis.last10WinnersAnalysis.quadrantAveragePerDraw,
      mediaConsecutivas: analysis.last10WinnersAnalysis.avgConsecutiveCount,
      blocosRecentes: analysis.last10WinnersAnalysis.consecutiveBlocks.slice(0, 6).map((b) => b.formatted),
    },
    cicloAtual: {
      numeroCiclo: analysis.cycle.currentCycleNumber,
      ciclosFechados: analysis.cycle.completedCycles,
      faltamParaFechar: analysis.cycle.missingNumbers,
      progressoPercentual: analysis.cycle.progressPercentage,
    },
  };

  const compactGames = games.map((g) => ({
    gameId: g.id,
    label: g.label,
    grupo: g.groupTitle,
    dezenas: g.numbers,
    trevos: g.clovers,
    mesSorte: g.luckyMonth,
    paresImpares: `${g.oddCount} ímpares / ${g.evenCount} pares`,
    quadrantes: g.quadrantCounts,
    dezenasFechandoCiclo: g.cycleClosingIncluded,
    paresConsecutivos: g.consecutivePairs,
    blocosConsecutivos: g.consecutiveBlocks,
    estrategia: g.strategyNote,
    verificacao: g.verificationMessage,
  }));

  return `Você é um analista estatístico lotérico especializado em loterias da Caixa Econômica Federal.
Escreva em português do Brasil claro, técnico, objetivo e honesto.
Premissa obrigatória que deve guiar seu parecer: "${SYSTEM_PREMISE}".
NUNCA prometa ganhos, probabilidades mágicas ou certezas de acerto. Foque no planejamento estatístico, equilíbrio de quadrantes Q1–Q4, paridade par/ímpar, consecutivas, fechamento de ciclo e verificação anti-repetição.

Dados estatísticos reais da base analisada:
${JSON.stringify(compactStats, null, 2)}

8 Jogos sugeridos (já verificados contra o histórico completo):
${JSON.stringify(compactGames, null, 2)}

Gere um objeto JSON com:
1. "executiveSummary": resumo executivo da análise (2 a 3 frases).
2. "statisticalReasoning": parecer descritivo detalhado explicando o comportamento de Q1–Q4, par/ímpar, últimos 10 concursos vs últimos 10 premiados e consecutivas (2 parágrafos claros).
3. "cycleInsight": leitura objetiva do ciclo atual e das dezenas que faltam sair para fechá-lo.
4. "gameJustifications": array com EXATAMENTE 8 itens, um para cada jogo (gameId, label e justification objetiva explicando o porquê da escolha de Q1–Q4 ou últimos 10, proporção par/ímpar, presença de dezenas do ciclo e consecutivas).`;
}

export async function generateAiReport(
  analysis: StatisticalAnalysis,
  games: SuggestedGame[],
  requestedProvider?: 'gemini' | 'ollama',
): Promise<AiAnalysisReport> {
  const status = getAiProviderStatus();
  const provider =
    requestedProvider === 'ollama' && status.ollamaConfigured
      ? 'ollama'
      : requestedProvider === 'gemini' && status.geminiConfigured
        ? 'gemini'
        : status.activeProvider;

  if (provider === 'none') {
    throw new Error(
      'Nenhum provedor de IA está configurado no servidor. Verifique GEMINI_API_KEY ou OLLAMA_BASE_URL.',
    );
  }

  const prompt = buildPrompt(analysis, games);

  let rawJsonText = '';
  let usedModel = '';

  if (provider === 'ollama') {
    const cfg = getOllamaConfig();
    if (!cfg) {
      throw new Error('OLLAMA_BASE_URL não configurado.');
    }
    usedModel = cfg.model;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 90000);
    try {
      const resp = await fetch(`${cfg.baseUrl}/api/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          model: cfg.model,
          prompt,
          stream: false,
          format: 'json',
        }),
      });
      if (!resp.ok) {
        throw new Error(`Ollama respondeu HTTP ${resp.status}`);
      }
      const data = (await resp.json()) as { response?: string };
      rawJsonText = data.response?.trim() ?? '';
    } finally {
      clearTimeout(timer);
    }
  } else {
    const ai = getGeminiClient();
    if (!ai) {
      throw new Error('GEMINI_API_KEY não configurada no ambiente do servidor.');
    }
    usedModel = 'gemini-helium';
    const interaction = await ai.interactions.create({
      model: usedModel,
      input: prompt,
      system_instruction:
        'Você é um analista estatístico rigoroso. Sempre responda exclusivamente em JSON válido conforme o esquema solicitado, em português do Brasil, sem promessas de ganho.',
      generation_config: {
        thinking_level: 'low',
      },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            executiveSummary: { type: 'string' },
            statisticalReasoning: { type: 'string' },
            cycleInsight: { type: 'string' },
            gameJustifications: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  gameId: { type: 'string' },
                  label: { type: 'string' },
                  justification: { type: 'string' },
                },
                required: ['gameId', 'label', 'justification'],
              },
            },
          },
          required: [
            'executiveSummary',
            'statisticalReasoning',
            'cycleInsight',
            'gameJustifications',
          ],
        },
      },
    });
    rawJsonText = interaction.output_text?.trim() ?? '';
  }

  if (!rawJsonText) {
    throw new Error('O modelo de IA retornou uma resposta vazia.');
  }

  let parsed: RawAiOutput;
  try {
    parsed = JSON.parse(rawJsonText) as RawAiOutput;
  } catch {
    throw new Error('Não foi possível interpretar o JSON retornado pela IA.');
  }

  const justificationsMap = new Map<string, AiGameJustification>();
  for (const item of parsed.gameJustifications ?? []) {
    const key = item.gameId || item.label || '';
    if (key && item.justification) {
      justificationsMap.set(key, {
        gameId: item.gameId ?? key,
        label: item.label ?? key,
        justification: item.justification,
      });
    }
  }

  const orderedJustifications: AiGameJustification[] = games.map((g) => {
    const found = justificationsMap.get(g.id) ?? justificationsMap.get(g.label);
    return {
      gameId: g.id,
      label: g.label,
      justification:
        found?.justification ??
        `Combinação ${g.label} estruturada conforme ${g.strategyNote.toLowerCase()}, mantendo ${g.oddCount} ímpares e ${g.evenCount} pares.`,
    };
  });

  return {
    id: crypto.randomUUID(),
    modalityId: analysis.modality.id,
    provider,
    model: usedModel,
    generatedAt: new Date().toISOString(),
    executiveSummary: parsed.executiveSummary ?? '',
    statisticalReasoning: parsed.statisticalReasoning ?? '',
    cycleInsight: parsed.cycleInsight ?? '',
    gameJustifications: orderedJustifications,
    disclaimer: SYSTEM_PREMISE,
  };
}
