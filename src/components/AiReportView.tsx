import { BrainCircuit, Sparkles } from 'lucide-react';
import { SYSTEM_PREMISE } from '../shared/modalities';
import type {
  AiAnalysisReport,
  AiProviderStatus,
  StatisticalAnalysis,
  SuggestedGame,
} from '../shared/types';

interface AiReportViewProps {
  analysis: StatisticalAnalysis;
  games: SuggestedGame[];
  aiReport: AiAnalysisReport | null;
  aiStatus: AiProviderStatus | null;
  generating: boolean;
  onGenerate: () => void;
}

export function AiReportView({
  analysis,
  games,
  aiReport,
  aiStatus,
  generating,
  onGenerate,
}: AiReportViewProps) {
  const providerLabel =
    aiStatus?.activeProvider === 'ollama'
      ? `Ollama Local (${aiStatus.ollamaModel})`
      : aiStatus?.activeProvider === 'gemini'
        ? 'Gemini (Servidor)'
        : 'Não configurado';

  const gamesById = new Map(games.map((g) => [g.id, g]));

  return (
    <div className="space-y-6">
      <section className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Parecer Técnico da Inteligência Artificial
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Provedor ativo: <span className="font-medium text-slate-800 dark:text-slate-200">{providerLabel}</span>
            <span className="mx-2 text-slate-300 dark:text-slate-700" aria-hidden="true">·</span>
            Suporta Gemini na nuvem ou Ollama local no Debian via variável de ambiente <code className="font-mono">OLLAMA_BASE_URL</code>.
          </p>
        </div>

        <button
          type="button"
          onClick={onGenerate}
          disabled={generating || analysis.totalDraws === 0}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-md text-xs font-semibold bg-emerald-700 hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
        >
          <Sparkles className="h-3.5 w-3.5" />
          <span>{generating ? 'Gerando parecer...' : aiReport ? 'Atualizar Parecer IA' : 'Gerar Parecer Completo'}</span>
        </button>
      </section>

      {!aiReport ? (
        <div className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg px-6 py-14 text-center">
          <BrainCircuit className="h-9 w-9 mx-auto text-slate-400 dark:text-slate-500 mb-3" />
          <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-1.5">
            Nenhum parecer gerado ainda para {analysis.modality.name}
          </h3>
          <p className="text-sm text-slate-600 dark:text-slate-400 max-w-xl mx-auto leading-relaxed">
            Clique em &ldquo;Gerar Parecer Completo&rdquo; para receber uma análise descritiva dos
            quadrantes Q1–Q4, paridade, ciclo das dezenas e a justificativa individual para cada um
            dos 8 jogos sugeridos.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          <article className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg p-6 space-y-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Análise Descritiva — {analysis.modality.name}
              </h3>
              <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {aiReport.provider === 'ollama' ? 'Ollama Local' : 'Gemini'} · {aiReport.model} ·{' '}
                {new Intl.DateTimeFormat('pt-BR', {
                  dateStyle: 'short',
                  timeStyle: 'short',
                }).format(new Date(aiReport.generatedAt))}
              </span>
            </div>

            <div className="space-y-1.5">
              <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Resumo Executivo
              </h4>
              <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed max-w-4xl">
                {aiReport.executiveSummary}
              </p>
            </div>

            <div className="space-y-1.5">
              <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Raciocínio Estatístico (Q1–Q4, Paridade e Consecutivas)
              </h4>
              <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-line max-w-4xl">
                {aiReport.statisticalReasoning}
              </p>
            </div>

            <div className="space-y-1.5">
              <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Leitura do Ciclo das Dezenas
              </h4>
              <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed max-w-4xl">
                {aiReport.cycleInsight}
              </p>
            </div>

            <p className="pt-3 border-t border-slate-100 dark:border-slate-800 text-xs italic text-slate-500 dark:text-slate-400">
              Premissa: &ldquo;{SYSTEM_PREMISE}&rdquo;
            </p>
          </article>

          <section className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Justificativa Individual dos 8 Jogos Sugeridos
              </h3>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {aiReport.gameJustifications.map((item) => {
                const game = gamesById.get(item.gameId);
                return (
                  <div key={item.gameId} className="px-5 py-4 space-y-1.5">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <span className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                        Jogo {item.label}
                      </span>
                      {game && (
                        <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                          {game.oddCount}I/{game.evenCount}P · Q1:{game.quadrantCounts.Q1} Q2:
                          {game.quadrantCounts.Q2} Q3:{game.quadrantCounts.Q3} Q4:
                          {game.quadrantCounts.Q4} · {game.verificationMessage}
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed max-w-4xl">
                      {item.justification}
                    </p>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
