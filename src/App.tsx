/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, X } from 'lucide-react';
import { AiReportView } from './components/AiReportView';
import { DataCollectorView } from './components/DataCollectorView';
import { DebianDeployView } from './components/DebianDeployView';
import { HeaderBar } from './components/HeaderBar';
import { OverviewView } from './components/OverviewView';
import { Sidebar, type WorkspaceTab } from './components/Sidebar';
import { SuggestionsView } from './components/SuggestionsView';
import { exportFullPdfReport } from './lib/pdfExport';
import { DEFAULT_MODALITIES } from './shared/modalities';
import { generateSuggestedGames } from './shared/statsEngine';
import type {
  AiAnalysisReport,
  AiProviderStatus,
  LotteryDraw,
  ModalityConfig,
  ModalityId,
  StatisticalAnalysis,
  SuggestedGame,
} from './shared/types';

interface Notice {
  type: 'success' | 'warning' | 'error';
  message: string;
}

export default function App() {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      const saved = window.localStorage.getItem('prisma-loterico-theme');
      if (saved === 'dark' || saved === 'light') return saved;
    } catch {
      // Ignore storage errors
    }
    return 'light';
  });

  const [modalities, setModalities] = useState<Record<ModalityId, ModalityConfig>>(DEFAULT_MODALITIES);
  const [counts, setCounts] = useState<
    Record<string, { total: number; winners: number; latestContest: number | null }>
  >({});
  const [activeModality, setActiveModality] = useState<ModalityId>('lotofacil');
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [draws, setDraws] = useState<LotteryDraw[]>([]);
  const [analysis, setAnalysis] = useState<StatisticalAnalysis | null>(null);
  const [betSize, setBetSize] = useState<number>(DEFAULT_MODALITIES.lotofacil.drawSize);
  const [suggestedGames, setSuggestedGames] = useState<SuggestedGame[]>([]);
  const [aiReport, setAiReport] = useState<AiAnalysisReport | null>(null);
  const [aiStatus, setAiStatus] = useState<AiProviderStatus | null>(null);

  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [generatingAi, setGeneratingAi] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      window.localStorage.setItem('prisma-loterico-theme', theme);
    } catch {
      // Ignore storage errors
    }
  }, [theme]);

  const refreshModalities = useCallback(async () => {
    try {
      const res = await fetch('/api/modalities');
      if (!res.ok) return;
      const data = await res.json();
      if (data.modalities) setModalities(data.modalities);
      if (data.counts) setCounts(data.counts);
      if (data.ai) setAiStatus(data.ai);
    } catch {
      // Ignore initial summary refresh failure
    }
  }, []);

  const loadModalityData = useCallback(async (modalityId: ModalityId) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/modalities/${modalityId}/data`);
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Falha ao carregar dados da modalidade.');
      }
      const nextDraws = (data.draws ?? []) as LotteryDraw[];
      const nextAnalysis = data.analysis as StatisticalAnalysis;
      const nextModality = data.modality as ModalityConfig;
      const nextSize = nextModality.drawSize;

      setModalities((prev) => ({ ...prev, [modalityId]: nextModality }));
      setDraws(nextDraws);
      setAnalysis(nextAnalysis);
      setBetSize(nextSize);
      setAiReport(data.aiReport ?? null);
      if (data.aiStatus) setAiStatus(data.aiStatus);
      setSuggestedGames(generateSuggestedGames(nextDraws, nextAnalysis, nextSize));
    } catch (err) {
      setNotice({
        type: 'error',
        message: err instanceof Error ? err.message : 'Erro ao conectar ao servidor local.',
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshModalities();
  }, [refreshModalities]);

  useEffect(() => {
    loadModalityData(activeModality);
  }, [activeModality, loadModalityData]);

  function applyUpdatedState(nextDraws: LotteryDraw[], nextAnalysis: StatisticalAnalysis) {
    setDraws(nextDraws);
    setAnalysis(nextAnalysis);
    const nextSize = Math.min(
      nextAnalysis.modality.maxBetSize,
      Math.max(nextAnalysis.modality.minBetSize, betSize),
    );
    setBetSize(nextSize);
    setSuggestedGames(generateSuggestedGames(nextDraws, nextAnalysis, nextSize));
    refreshModalities();
  }

  async function handleSyncCaixa(count = 15, specificContest?: number) {
    setSyncing(true);
    setNotice(null);
    try {
      const res = await fetch(`/api/modalities/${activeModality}/sync`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ count, contestNumber: specificContest }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Falha ao consultar a API pública da Caixa.');
      }
      applyUpdatedState(data.draws, data.analysis);
      setNotice({
        type: data.warning ? 'warning' : 'success',
        message: data.warning
          ? `${data.syncedCount} concurso(s) sincronizado(s). ${data.warning}`
          : `${data.syncedCount} concurso(s) sincronizado(s) com sucesso.`,
      });
    } catch (err) {
      setNotice({
        type: 'warning',
        message:
          err instanceof Error
            ? err.message
            : 'Falha na busca automática. Utilize a inserção manual na aba Coleta e Histórico.',
      });
    } finally {
      setSyncing(false);
    }
  }

  async function handleSaveManualBatch(
    batch: Array<{
      contestNumber: number;
      drawDate: string;
      numbers: number[];
      secondDrawNumbers?: number[];
      luckyMonth?: string;
      clovers?: number[];
      hasWinner: boolean;
    }>,
  ) {
    setNotice(null);
    const res = await fetch(`/api/modalities/${activeModality}/draws`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ draws: batch }),
    });
    const data = await res.json();
    if (!res.ok) {
      setNotice({
        type: 'error',
        message: data.error || 'Erro ao salvar concursos manuais.',
      });
      return;
    }
    applyUpdatedState(data.draws, data.analysis);
    setNotice({
      type: 'success',
      message: `${data.savedCount} concurso(s) salvo(s) no histórico local.`,
    });
  }

  async function handleToggleWinner(contestNumber: number) {
    const res = await fetch(`/api/modalities/${activeModality}/draws/${contestNumber}/winner`, {
      method: 'PATCH',
    });
    const data = await res.json();
    if (res.ok) {
      applyUpdatedState(data.draws, data.analysis);
    }
  }

  async function handleDeleteDraw(contestNumber: number) {
    const res = await fetch(`/api/modalities/${activeModality}/draws/${contestNumber}`, {
      method: 'DELETE',
    });
    const data = await res.json();
    if (res.ok) {
      applyUpdatedState(data.draws, data.analysis);
      setNotice({
        type: 'success',
        message: `Concurso #${contestNumber} removido do histórico.`,
      });
    }
  }

  async function handleClearAll() {
    const res = await fetch(`/api/modalities/${activeModality}/draws`, {
      method: 'DELETE',
    });
    const data = await res.json();
    if (res.ok) {
      setAiReport(null);
      applyUpdatedState(data.draws, data.analysis);
      setNotice({
        type: 'success',
        message: `Base de ${modalities[activeModality].name} limpa.`,
      });
    }
  }

  async function handleUpdateModalityConfig(patch: Partial<ModalityConfig>) {
    const res = await fetch(`/api/modalities/${activeModality}/config`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
    const data = await res.json();
    if (res.ok) {
      setNotice({
        type: 'success',
        message: 'Regras da modalidade personalizada atualizadas.',
      });
      await loadModalityData(activeModality);
      await refreshModalities();
    } else {
      setNotice({
        type: 'error',
        message: data.error || 'Erro ao salvar configuração.',
      });
    }
  }

  function handleRegenerateGames(nextSize = betSize) {
    if (!analysis) return;
    setBetSize(nextSize);
    setSuggestedGames(generateSuggestedGames(draws, analysis, nextSize));
  }

  async function handleGenerateAiReport() {
    if (!analysis || draws.length === 0) return;
    setGeneratingAi(true);
    setNotice(null);
    try {
      const gamesToAnalyze =
        suggestedGames.length === 8
          ? suggestedGames
          : generateSuggestedGames(draws, analysis, betSize);
      const res = await fetch(`/api/modalities/${activeModality}/ai-report`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ games: gamesToAnalyze }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Falha ao gerar parecer da IA.');
      }
      setAiReport(data.report);
      setActiveTab('ai');
      setNotice({
        type: 'success',
        message: 'Parecer técnico e justificativas individuais gerados com sucesso.',
      });
    } catch (err) {
      setNotice({
        type: 'error',
        message: err instanceof Error ? err.message : 'Erro ao consultar o provedor de IA.',
      });
    } finally {
      setGeneratingAi(false);
    }
  }

  function handleExportPdf() {
    if (!analysis) return;
    exportFullPdfReport({
      analysis,
      games: suggestedGames,
      aiReport,
    });
    setNotice({
      type: 'success',
      message: 'Relatório completo exportado em PDF.',
    });
  }

  const currentModality = modalities[activeModality];

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-[#0b1120] text-slate-900 dark:text-slate-100">
      <Sidebar
        modalities={modalities}
        counts={counts}
        activeModality={activeModality}
        activeTab={activeTab}
        theme={theme}
        mobileOpen={mobileMenuOpen}
        onSelectModality={(id) => {
          setNotice(null);
          setActiveModality(id);
        }}
        onSelectTab={setActiveTab}
        onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <HeaderBar
          modality={currentModality}
          activeTab={activeTab}
          syncing={syncing}
          canExportPdf={Boolean(analysis && draws.length > 0)}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onSyncCaixa={() => handleSyncCaixa(15)}
          onExportPdf={handleExportPdf}
        />

        <main className="flex-1 w-full max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-5">
          {notice && (
            <div
              role="status"
              className={`flex items-start justify-between gap-3 rounded-lg border px-4 py-3 text-xs leading-relaxed no-print ${
                notice.type === 'success'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-800/70 dark:bg-emerald-950/40 dark:text-emerald-200'
                  : notice.type === 'warning'
                    ? 'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-800/70 dark:bg-amber-950/40 dark:text-amber-200'
                    : 'border-red-200 bg-red-50 text-red-900 dark:border-red-800/70 dark:bg-red-950/40 dark:text-red-200'
              }`}
            >
              <div className="flex items-start gap-2">
                {notice.type === 'success' ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                )}
                <span>{notice.message}</span>
              </div>
              <button
                type="button"
                aria-label="Fechar aviso"
                onClick={() => setNotice(null)}
                className="shrink-0 opacity-70 hover:opacity-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {loading || !analysis ? (
            <div className="space-y-4">
              <div className="h-20 rounded-lg bg-slate-200/70 dark:bg-slate-800/60 animate-pulse" />
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                {[0, 1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="h-24 rounded-lg bg-slate-200/70 dark:bg-slate-800/60 animate-pulse"
                  />
                ))}
              </div>
              <div className="h-64 rounded-lg bg-slate-200/70 dark:bg-slate-800/60 animate-pulse" />
            </div>
          ) : (
            <>
              {activeTab === 'overview' && (
                <OverviewView
                  analysis={analysis}
                  syncing={syncing}
                  onSyncCaixa={() => handleSyncCaixa(15)}
                  onGoToCollector={() => setActiveTab('collector')}
                />
              )}

              {activeTab === 'suggestions' && (
                <SuggestionsView
                  analysis={analysis}
                  games={suggestedGames}
                  betSize={betSize}
                  aiReport={aiReport}
                  generatingAi={generatingAi}
                  onChangeBetSize={(size) => handleRegenerateGames(size)}
                  onRegenerate={() => handleRegenerateGames(betSize)}
                  onGenerateAiReport={handleGenerateAiReport}
                />
              )}

              {activeTab === 'collector' && (
                <DataCollectorView
                  modality={currentModality}
                  draws={draws}
                  syncing={syncing}
                  onSyncBatch={handleSyncCaixa}
                  onSaveManualBatch={handleSaveManualBatch}
                  onToggleWinner={handleToggleWinner}
                  onDeleteDraw={handleDeleteDraw}
                  onClearAll={handleClearAll}
                  onUpdateModalityConfig={handleUpdateModalityConfig}
                />
              )}

              {activeTab === 'ai' && (
                <AiReportView
                  analysis={analysis}
                  games={suggestedGames}
                  aiReport={aiReport}
                  aiStatus={aiStatus}
                  generating={generatingAi}
                  onGenerate={handleGenerateAiReport}
                />
              )}

              {activeTab === 'debian' && <DebianDeployView />}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
