import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Database, RefreshCw } from 'lucide-react';
import { SYSTEM_PREMISE } from '../shared/modalities';
import type { QuadrantCode, StatisticalAnalysis } from '../shared/types';

interface OverviewViewProps {
  analysis: StatisticalAnalysis;
  syncing: boolean;
  onSyncCaixa: () => void;
  onGoToCollector: () => void;
}

const QUADRANT_COLORS: Record<QuadrantCode, { bar: string; text: string; bg: string }> = {
  Q1: {
    bar: '#dc2626',
    text: 'text-red-700 dark:text-red-400',
    bg: 'bg-red-50 dark:bg-red-950/40',
  },
  Q2: {
    bar: '#d97706',
    text: 'text-amber-700 dark:text-amber-400',
    bg: 'bg-amber-50 dark:bg-amber-950/40',
  },
  Q3: {
    bar: '#2563eb',
    text: 'text-blue-700 dark:text-blue-400',
    bg: 'bg-blue-50 dark:bg-blue-950/40',
  },
  Q4: {
    bar: '#0891b2',
    text: 'text-cyan-700 dark:text-cyan-400',
    bg: 'bg-cyan-50 dark:bg-cyan-950/40',
  },
};

function pad2(n: number): string {
  return n < 10 ? `0${n}` : `${n}`;
}

export function OverviewView({
  analysis,
  syncing,
  onSyncCaixa,
  onGoToCollector,
}: OverviewViewProps) {
  const { modality, totalDraws, totalWinningDraws, cycle, quadrants } = analysis;

  if (totalDraws === 0) {
    return (
      <div className="space-y-6">
        <div className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
            Premissa do Sistema
          </p>
          <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed max-w-4xl">
            &ldquo;{SYSTEM_PREMISE}&rdquo;
          </p>
        </div>

        <div className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg px-6 py-14 text-center">
          <Database className="h-9 w-9 mx-auto text-slate-400 dark:text-slate-500 mb-4" />
          <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100 mb-2">
            Nenhum concurso cadastrado para {modality.name}
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 max-w-xl mx-auto mb-6 leading-relaxed">
            Busque os últimos resultados oficiais diretamente na API pública da Caixa ou cole
            manualmente seu histórico em CSV/texto para liberar os quadrantes Q1–Q4, o rastreio de
            ciclo e a geração das 8 sugestões inéditas.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onSyncCaixa}
              disabled={syncing}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md text-sm font-semibold bg-emerald-700 hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
            >
              <RefreshCw className={`h-4 w-4 ${syncing ? 'animate-spin' : ''}`} />
              <span>{syncing ? 'Buscando resultados...' : 'Buscar Resultados Oficiais (Caixa)'}</span>
            </button>
            <button
              type="button"
              onClick={onGoToCollector}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md text-sm font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>Inserir Concursos Manualmente</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const quadrantChartData = quadrants.map((q) => ({
    code: q.code,
    avg: q.avgFrequency,
    total: q.totalOccurrences,
    count: q.numbers.length,
  }));

  const last10ChartData = analysis.last10Analysis.mostDrawn.slice(0, 10).map((item) => ({
    dezena: pad2(item.number),
    saidas: item.count,
  }));

  const winnerCountNote =
    totalWinningDraws > 0
      ? `${analysis.last10WinnersAnalysis.drawCount} premiados no recorte`
      : 'Sem premiados marcados';

  return (
    <div className="space-y-6">
      {/* Premise Band */}
      <section className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg px-5 py-4">
        <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
          Premissa do Sistema · {modality.name} · {modality.totalNumbers} dezenas no volante · {modality.prizeTiers}
        </p>
        <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed max-w-5xl">
          &ldquo;{SYSTEM_PREMISE}&rdquo;
        </p>
      </section>

      {/* 4-column KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg divide-y sm:divide-y-0 sm:divide-x divide-slate-200 dark:divide-slate-800">
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Concursos Analisados
          </p>
          <p className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {totalDraws}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            Faixa #{analysis.oldestContest} – #{analysis.latestContest}
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Concursos Premiados (Faixa 1)
          </p>
          <p className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {totalWinningDraws}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {winnerCountNote}
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Média Ímpares / Pares
          </p>
          <p className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {analysis.overallOddAvg}I / {analysis.overallEvenAvg}P
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            Consecutivas médias: {analysis.consecutivePatterns.avgPairsPerDraw}/sorteio
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Ciclo Atual #{cycle.currentCycleNumber}
          </p>
          <p className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {cycle.isJustClosed ? 'Fechado' : `${cycle.missingNumbers.length} faltam`}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {cycle.progressPercentage}% · {cycle.completedCycles} ciclo(s) completo(s)
          </p>
        </div>
      </section>

      {/* Cycle Tracker */}
      <section className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg p-5 space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Ciclo das Dezenas — Ciclo #{cycle.currentCycleNumber}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
              {cycle.isJustClosed
                ? `Todas as ${modality.totalNumbers} dezenas foram sorteadas. Próximo concurso abre novo ciclo.`
                : `Iniciado no concurso #${cycle.cycleStartContest ?? '-'} · ${cycle.drawsInCurrentCycle} concurso(s) decorrido(s) · ${cycle.drawnInCurrentCycle.length} de ${modality.totalNumbers} dezenas já saíram`}
            </p>
          </div>
          <span className="font-mono text-sm font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
            {cycle.progressPercentage}%
          </span>
        </div>

        <div className="h-2 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
          <div
            className="h-full bg-emerald-600 dark:bg-emerald-500 transition-all duration-300"
            style={{ width: `${Math.min(100, cycle.progressPercentage)}%` }}
          />
        </div>

        <div>
          <p className="text-xs font-medium text-slate-600 dark:text-slate-400 mb-2">
            Dezenas que ainda faltam sair para fechar o ciclo ({cycle.missingNumbers.length})
          </p>
          {cycle.missingNumbers.length === 0 ? (
            <p className="text-sm text-emerald-700 dark:text-emerald-400 font-medium">
              Ciclo fechado neste último concurso.
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {cycle.missingNumbers.map((num) => (
                <span
                  key={num}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/50 font-mono text-sm font-semibold tabular-nums text-emerald-800 dark:text-emerald-300"
                >
                  {pad2(num)}
                </span>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Quadrants Q1 - Q4 + Chart */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg p-5">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-1">
            Divisão por Quadrantes (Frequência / Temperatura)
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Classificação real de todas as {modality.totalNumbers} dezenas em Q1 (quentes) até Q4 (frias)
          </p>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {quadrants.map((q) => {
              const style = QUADRANT_COLORS[q.code];
              return (
                <div key={q.code} className="py-3.5 first:pt-0 last:pb-0">
                  <div className="flex flex-wrap items-baseline justify-between gap-2 mb-2">
                    <div className="flex items-center gap-2 text-sm">
                      <span className={`font-semibold ${style.text}`}>{q.label}</span>
                      <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">·</span>
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        {q.numbers.length} dezenas
                      </span>
                    </div>
                    <span className="font-mono text-xs tabular-nums text-slate-600 dark:text-slate-400">
                      Média {q.avgFrequency}x/dezena
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {q.numbers.map((n) => (
                      <span
                        key={n}
                        className={`inline-flex h-7 min-w-[2rem] px-1.5 items-center justify-center rounded font-mono text-xs font-medium tabular-nums ${style.bg} ${style.text}`}
                      >
                        {pad2(n)}
                      </span>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-5 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg p-5 flex flex-col">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-1">
            Frequência Média por Quadrante
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Média de saídas por dezena em cada faixa térmica
          </p>
          <div className="flex-1 min-h-[240px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={quadrantChartData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" opacity={0.2} />
                <XAxis dataKey="code" tick={{ fontSize: 12, fill: '#64748b' }} />
                <YAxis tick={{ fontSize: 12, fill: '#64748b' }} allowDecimals />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    border: '1px solid #334155',
                    borderRadius: '6px',
                    color: '#f8fafc',
                    fontSize: '12px',
                  }}
                  formatter={(value) => [`${String(value)} saídas/dezena`, 'Média']}
                />
                <Bar dataKey="avg" radius={[4, 4, 0, 0]}>
                  {quadrantChartData.map((entry) => (
                    <Cell key={entry.code} fill={QUADRANT_COLORS[entry.code].bar} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Even/Odd Chart + Last 10 Chart */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        <div className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg p-5 flex flex-col">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-1">
            Distribuição de Ímpares e Pares
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Proporção real nos sorteios armazenados (Ímpares/Pares)
          </p>
          <div className="flex-1 min-h-[240px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={analysis.evenOddDistribution}
                margin={{ top: 8, right: 12, left: -16, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" opacity={0.2} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis tick={{ fontSize: 12, fill: '#64748b' }} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    border: '1px solid #334155',
                    borderRadius: '6px',
                    color: '#f8fafc',
                    fontSize: '12px',
                  }}
                  formatter={(value) => [`${String(value)} sorteios`, 'Ocorrências']}
                />
                <Bar dataKey="count" fill="#047857" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg p-5 flex flex-col">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-1">
            Mais Sorteadas nos Últimos 10 Concursos
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Recorte recente ({analysis.last10Analysis.drawCount} concurso(s)) · Paridade média {analysis.last10Analysis.oddAvg}I/{analysis.last10Analysis.evenAvg}P
          </p>
          <div className="flex-1 min-h-[240px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={last10ChartData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" opacity={0.2} />
                <XAxis dataKey="dezena" tick={{ fontSize: 12, fill: '#64748b' }} />
                <YAxis tick={{ fontSize: 12, fill: '#64748b' }} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    border: '1px solid #334155',
                    borderRadius: '6px',
                    color: '#f8fafc',
                    fontSize: '12px',
                  }}
                  formatter={(value) => [`${String(value)}x`, 'Saídas']}
                />
                <Bar dataKey="saidas" fill="#2563eb" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Last 10 vs Last 10 Winners Tables & Consecutive Blocks */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg p-5 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Últimos 10 Concursos — Ranking Completo
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
              Consecutivas médias: {analysis.last10Analysis.avgConsecutiveCount} pares/sorteio
            </p>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400 mb-2">
                Mais Sorteadas
              </p>
              <table className="w-full text-sm">
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {analysis.last10Analysis.mostDrawn.slice(0, 6).map((item) => (
                    <tr key={`hot-${item.number}`} className="h-8">
                      <td className="font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                        {pad2(item.number)}
                      </td>
                      <td className="text-right font-mono text-xs tabular-nums text-slate-600 dark:text-slate-400">
                        {item.count}x
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div>
              <p className="text-xs font-medium text-slate-600 dark:text-slate-400 mb-2">
                Menos Sorteadas
              </p>
              <table className="w-full text-sm">
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {analysis.last10Analysis.leastDrawn.slice(0, 6).map((item) => (
                    <tr key={`cold-${item.number}`} className="h-8">
                      <td className="font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                        {pad2(item.number)}
                      </td>
                      <td className="text-right font-mono text-xs tabular-nums text-slate-600 dark:text-slate-400">
                        {item.count}x
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg p-5 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Últimos 10 Concursos Premiados (Faixa Máxima)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
              {analysis.last10WinnersAnalysis.drawCount > 0
                ? `${analysis.last10WinnersAnalysis.drawCount} concurso(s) com ganhador · Paridade média ${analysis.last10WinnersAnalysis.oddAvg}I/${analysis.last10WinnersAnalysis.evenAvg}P · Consecutivas: ${analysis.last10WinnersAnalysis.avgConsecutiveCount}`
                : 'Marque "Teve ganhador" na coleta manual ou sincronize concursos premiados'}
            </p>
          </div>

          {analysis.last10WinnersAnalysis.drawCount > 0 ? (
            <div className="space-y-4">
              <div className="grid grid-cols-4 gap-2 text-center border-y border-slate-100 dark:border-slate-800 py-3">
                {(['Q1', 'Q2', 'Q3', 'Q4'] as QuadrantCode[]).map((q) => (
                  <div key={q}>
                    <p className={`text-xs font-semibold ${QUADRANT_COLORS[q].text}`}>{q}</p>
                    <p className="font-mono text-lg font-bold tabular-nums text-slate-900 dark:text-slate-100">
                      {analysis.last10WinnersAnalysis.quadrantAveragePerDraw[q]}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">média/jogo</p>
                  </div>
                ))}
              </div>

              <div>
                <p className="text-xs font-medium text-slate-600 dark:text-slate-400 mb-2">
                  Blocos Consecutivos nos Jogos Premiados
                </p>
                {analysis.consecutivePatterns.recentWinnerBlocks.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Nenhuma sequência longa registrada neste recorte.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {analysis.consecutivePatterns.recentWinnerBlocks.slice(0, 10).map((b, i) => (
                      <span
                        key={`${b.contestNumber}-${b.formatted}-${i}`}
                        className="font-mono text-xs tabular-nums text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 rounded px-2 py-1"
                      >
                        {b.formatted} <span className="text-slate-400">#{b.contestNumber}</span>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <p className="text-sm text-slate-500 dark:text-slate-400 py-4">
              Ainda não há registros marcados com ganhador na faixa principal. Você pode alternar a
              flag &ldquo;Ganhador&rdquo; diretamente na tabela da aba Coleta e Histórico.
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
