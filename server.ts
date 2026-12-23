import 'dotenv/config';
import crypto from 'crypto';
import express from 'express';
import path from 'path';
import { z } from 'zod';
import { generateAiReport, getAiProviderStatus } from './server/aiService';
import { fetchSingleDrawFromCaixa, syncRecentDraws } from './server/caixaCollector';
import {
  clearModalityDraws,
  deleteDraw,
  getAiReport,
  getAllModalities,
  getDraws,
  getModalityConfig,
  saveAiReport,
  toggleDrawWinner,
  updateCustomModality,
  upsertDraws,
} from './server/storage';
import { MODALITY_LIST, SYSTEM_PREMISE } from './src/shared/modalities';
import { runStatisticalAnalysis } from './src/shared/statsEngine';
import type { LotteryDraw, ModalityId } from './src/shared/types';

const app = express();
const PORT = Number(process.env.PORT ?? 3000);

app.use(express.json({ limit: '5mb' }));

const modalityIdSchema = z.enum(MODALITY_LIST as [ModalityId, ...ModalityId[]]);

const drawInputSchema = z.object({
  contestNumber: z.number().int().positive(),
  drawDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  numbers: z.array(z.number().int().positive()).min(1).max(30),
  secondDrawNumbers: z.array(z.number().int().positive()).optional(),
  luckyMonth: z.string().max(40).optional(),
  clovers: z.array(z.number().int().positive()).optional(),
  hasWinner: z.boolean().default(false),
  winnerCount: z.number().int().nonnegative().optional(),
});

const batchDrawsSchema = z.object({
  draws: z.array(drawInputSchema).min(1).max(500),
});

const customModalitySchema = z.object({
  name: z.string().min(2).max(60).optional(),
  shortName: z.string().min(2).max(24).optional(),
  totalNumbers: z.number().int().min(10).max(100).optional(),
  drawSize: z.number().int().min(3).max(25).optional(),
  minBetSize: z.number().int().min(3).max(25).optional(),
  maxBetSize: z.number().int().min(3).max(30).optional(),
  hasClovers: z.boolean().optional(),
  cloverTotal: z.number().int().min(2).max(20).optional(),
  cloverDrawSize: z.number().int().min(1).max(6).optional(),
  prizeTiers: z.string().max(120).optional(),
});

const aiReportRequestSchema = z.object({
  games: z
    .array(
      z.object({
        id: z.string(),
        label: z.string(),
        group: z.enum(['A', 'B']),
        groupTitle: z.string(),
        numbers: z.array(z.number().int().positive()),
        clovers: z.array(z.number().int().positive()).optional(),
        luckyMonth: z.string().optional(),
        evenCount: z.number().int().nonnegative(),
        oddCount: z.number().int().nonnegative(),
        quadrantCounts: z.object({
          Q1: z.number().int().nonnegative(),
          Q2: z.number().int().nonnegative(),
          Q3: z.number().int().nonnegative(),
          Q4: z.number().int().nonnegative(),
        }),
        cycleClosingIncluded: z.array(z.number().int().positive()),
        consecutivePairs: z.number().int().nonnegative(),
        consecutiveBlocks: z.array(z.string()),
        attemptsToUnique: z.number().int().positive(),
        verifiedUnique: z.boolean(),
        verificationMessage: z.string(),
        strategyNote: z.string(),
      }),
    )
    .length(8),
  provider: z.enum(['gemini', 'ollama']).optional(),
});

function parseModalityParam(raw: string): ModalityId | null {
  const result = modalityIdSchema.safeParse(raw);
  return result.success ? result.data : null;
}

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    premise: SYSTEM_PREMISE,
    ai: getAiProviderStatus(),
  });
});

app.get('/api/modalities', (_req, res) => {
  const modalities = getAllModalities();
  const counts: Record<string, { total: number; winners: number; latestContest: number | null }> = {};
  for (const id of MODALITY_LIST) {
    const draws = getDraws(id);
    counts[id] = {
      total: draws.length,
      winners: draws.filter((d) => d.hasWinner).length,
      latestContest: draws[0]?.contestNumber ?? null,
    };
  }
  res.json({ modalities, counts, ai: getAiProviderStatus() });
});

app.put('/api/modalities/:id/config', (req, res) => {
  const modalityId = parseModalityParam(req.params.id);
  if (!modalityId) {
    res.status(404).json({ error: 'Modalidade inválida.' });
    return;
  }
  const parsed = customModalitySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Configuração inválida.', details: parsed.error.flatten() });
    return;
  }
  const updated = updateCustomModality(modalityId, parsed.data);
  res.json({ modality: updated });
});

app.get('/api/modalities/:id/data', (req, res) => {
  const modalityId = parseModalityParam(req.params.id);
  if (!modalityId) {
    res.status(404).json({ error: 'Modalidade inválida.' });
    return;
  }
  const modality = getModalityConfig(modalityId);
  const draws = getDraws(modalityId);
  const analysis = runStatisticalAnalysis(draws, modality);
  const aiReport = getAiReport(modalityId);
  res.json({
    premise: SYSTEM_PREMISE,
    modality,
    draws,
    analysis,
    aiReport,
    aiStatus: getAiProviderStatus(),
  });
});

app.post('/api/modalities/:id/draws', (req, res) => {
  const modalityId = parseModalityParam(req.params.id);
  if (!modalityId) {
    res.status(404).json({ error: 'Modalidade inválida.' });
    return;
  }
  const modality = getModalityConfig(modalityId);
  const parsed = batchDrawsSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Dados de concursos inválidos.', details: parsed.error.flatten() });
    return;
  }

  const now = new Date().toISOString();
  const normalized: LotteryDraw[] = [];
  for (const item of parsed.data.draws) {
    const uniqueNums = Array.from(new Set(item.numbers))
      .filter((n) => n >= 1 && n <= modality.totalNumbers)
      .sort((a, b) => a - b);
    if (uniqueNums.length !== modality.drawSize) {
      res.status(400).json({
        error: `Concurso ${item.contestNumber}: esperado ${modality.drawSize} dezenas válidas entre 01 e ${modality.totalNumbers}, recebido ${uniqueNums.length}.`,
      });
      return;
    }

    const secondDraw =
      modality.hasSecondDraw && item.secondDrawNumbers
        ? Array.from(new Set(item.secondDrawNumbers))
            .filter((n) => n >= 1 && n <= modality.totalNumbers)
            .sort((a, b) => a - b)
        : undefined;

    normalized.push({
      id: crypto.randomUUID(),
      modalityId,
      contestNumber: item.contestNumber,
      drawDate: item.drawDate,
      numbers: uniqueNums,
      secondDrawNumbers:
        secondDraw && secondDraw.length === modality.drawSize ? secondDraw : undefined,
      luckyMonth: item.luckyMonth?.trim() || undefined,
      clovers:
        modality.hasClovers && item.clovers
          ? Array.from(new Set(item.clovers))
              .filter((c) => c >= 1 && c <= (modality.cloverTotal ?? 6))
              .sort((a, b) => a - b)
          : undefined,
      hasWinner: item.hasWinner,
      winnerCount: item.winnerCount,
      source: 'manual',
      createdAt: now,
    });
  }

  const draws = upsertDraws(modalityId, normalized);
  const analysis = runStatisticalAnalysis(draws, modality);
  res.json({
    savedCount: normalized.length,
    draws,
    analysis,
  });
});

app.post('/api/modalities/:id/sync', async (req, res) => {
  const modalityId = parseModalityParam(req.params.id);
  if (!modalityId) {
    res.status(404).json({ error: 'Modalidade inválida.' });
    return;
  }
  const modality = getModalityConfig(modalityId);
  const count = Math.min(30, Math.max(1, Number(req.body?.count ?? 15) || 15));
  const specificContest =
    req.body?.contestNumber && Number.isInteger(Number(req.body.contestNumber))
      ? Number(req.body.contestNumber)
      : undefined;

  try {
    if (specificContest) {
      const single = await fetchSingleDrawFromCaixa(modality, specificContest);
      const draws = upsertDraws(modalityId, [single]);
      res.json({
        syncedCount: 1,
        draws,
        analysis: runStatisticalAnalysis(draws, modality),
      });
      return;
    }

    const existing = new Set(getDraws(modalityId).map((d) => d.contestNumber));
    const result = await syncRecentDraws(modality, count, existing);
    const draws = upsertDraws(modalityId, result.fetched);
    res.json({
      syncedCount: result.fetched.length,
      failedContests: result.failedContests,
      warning: result.warning,
      draws,
      analysis: runStatisticalAnalysis(draws, modality),
    });
  } catch (err) {
    res.status(502).json({
      error:
        err instanceof Error
          ? err.message
          : 'Falha ao consultar a API pública da Caixa. Utilize a inserção manual.',
    });
  }
});

app.patch('/api/modalities/:id/draws/:contest/winner', (req, res) => {
  const modalityId = parseModalityParam(req.params.id);
  if (!modalityId) {
    res.status(404).json({ error: 'Modalidade inválida.' });
    return;
  }
  const contest = Number(req.params.contest);
  if (!Number.isInteger(contest) || contest <= 0) {
    res.status(400).json({ error: 'Número do concurso inválido.' });
    return;
  }
  const updated = toggleDrawWinner(modalityId, contest);
  if (!updated) {
    res.status(404).json({ error: 'Concurso não encontrado.' });
    return;
  }
  const modality = getModalityConfig(modalityId);
  const draws = getDraws(modalityId);
  res.json({
    updated,
    draws,
    analysis: runStatisticalAnalysis(draws, modality),
  });
});

app.delete('/api/modalities/:id/draws/:contest', (req, res) => {
  const modalityId = parseModalityParam(req.params.id);
  if (!modalityId) {
    res.status(404).json({ error: 'Modalidade inválida.' });
    return;
  }
  const contest = Number(req.params.contest);
  if (!Number.isInteger(contest) || contest <= 0) {
    res.status(400).json({ error: 'Número do concurso inválido.' });
    return;
  }
  deleteDraw(modalityId, contest);
  const modality = getModalityConfig(modalityId);
  const draws = getDraws(modalityId);
  res.json({
    draws,
    analysis: runStatisticalAnalysis(draws, modality),
  });
});

app.delete('/api/modalities/:id/draws', (req, res) => {
  const modalityId = parseModalityParam(req.params.id);
  if (!modalityId) {
    res.status(404).json({ error: 'Modalidade inválida.' });
    return;
  }
  clearModalityDraws(modalityId);
  const modality = getModalityConfig(modalityId);
  res.json({
    draws: [],
    analysis: runStatisticalAnalysis([], modality),
  });
});

app.post('/api/modalities/:id/ai-report', async (req, res) => {
  const modalityId = parseModalityParam(req.params.id);
  if (!modalityId) {
    res.status(404).json({ error: 'Modalidade inválida.' });
    return;
  }
  const parsed = aiReportRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Payload de jogos inválido para análise por IA.' });
    return;
  }
  const modality = getModalityConfig(modalityId);
  const draws = getDraws(modalityId);
  if (draws.length === 0) {
    res.status(400).json({
      error: 'Cadastre ou sincronize ao menos um concurso antes de gerar o parecer da IA.',
    });
    return;
  }

  try {
    const analysis = runStatisticalAnalysis(draws, modality);
    const report = await generateAiReport(analysis, parsed.data.games, parsed.data.provider);
    saveAiReport(modalityId, report);
    res.json({ report });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Erro ao gerar parecer técnico com IA.';
    res.status(500).json({ error: msg });
  }
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Prisma Lotérico ativo em http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Erro ao iniciar servidor:', err);
  process.exit(1);
});
