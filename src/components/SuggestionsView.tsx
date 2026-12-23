import { CheckCircle2, RefreshCw, ShieldCheck, Sparkles } from 'lucide-react';
import { formatNumbers } from '../shared/statsEngine';
import type {
  AiAnalysisReport,
  StatisticalAnalysis,
  SuggestedGame,
} from '../shared/types';

interface SuggestionsViewProps {
  analysis: StatisticalAnalysis;
  games: SuggestedGame[];
  betSize: number;
  aiReport: AiAnalysisReport | null;
  generatingAi: boolean;
  onChangeBetSize: (size: number) => void;
  onRegenerate: () => void;
  onGenerateAiReport: () => void;
}

function pad2(n: number): string {
  return n < 10 ? `0${n}` : `${n}`;
}

export function SuggestionsView({
  analysis,
  games,
  betSize,
  aiReport,
  generatingAi,
  onChangeBetSize,
  onRegenerate,
  onGenerateAiReport,
}: SuggestionsViewProps) {
  const { modality, totalDraws } = analysis;
  const groupA = games.filter((g) => g.group === 'A');
  const groupB = games.filter((g) => g.group === 'B');
  const justificationsMap = new Map(
    (aiReport?.gameJustifications ?? []).map((j) => [j.gameId, j.justification]),
  );

  const sizeOptions: number[] = [];
  for (let s = modality.minBetSize; s <= modality.maxBetSize; s++) {
    sizeOptions.push(s);
  }

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <section className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            8 Sugestões Planejadas — {modality.name}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
            Cada jogo é verificado contra os {totalDraws} concurso(s) armazenados no histórico local.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300">
            <span className="whitespace-nowrap">Dezenas por jogo</span>
            <select
              value={betSize}
              onChange={(e) => onChangeBetSize(Number(e.target.value))}
              className="rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-2.5 py-1.5 text-xs font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-600"
            >
              {sizeOptions.map((size) => (
                <option key={size} value={size}>
                  {size} dezenas
                </option>
              ))}
            </select>
          </label>

          <button
            type="button"
            onClick={onRegenerate}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-md text-xs font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Recalcular 8 Jogos</span>
          </button>

          <button
            type="button"
            onClick={onGenerateAiReport}
            disabled={generatingAi || totalDraws === 0}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-md text-xs font-semibold bg-emerald-700 hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>{generatingAi ? 'Analisando...' : 'Gerar Parecer IA'}</span>
          </button>
        </div>
      </section>

      {totalDraws === 0 && (
        <div className="border border-amber-200 dark:border-amber-800/60 bg-amber-50 dark:bg-amber-950/30 rounded-lg px-4 py-3 text-xs text-amber-900 dark:text-amber-200">
          Base histórica vazia: os jogos exibidos ainda não puderam ser comparados contra concursos
          passados. Sincronize ou cadastre concursos para ativar a validação histórica completa.
        </div>
      )}

      {/* Group A */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Grupo A — 4 Jogos baseados nos Quadrantes (Q1–Q4) e Concursos Premiados
          </h3>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Distribuição equilibrada · paridade espelhada nos premiados
          </span>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          {groupA.map((game) => (
            <GameCard
              key={game.id}
              game={game}
              aiJustification={justificationsMap.get(game.id)}
            />
          ))}
        </div>
      </section>

      {/* Group B */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Grupo B — 4 Jogos baseados nos Últimos 10 Concursos Sorteados
          </h3>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Mescla entre mais sorteadas e menos sorteadas recentes
          </span>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          {groupB.map((game) => (
            <GameCard
              key={game.id}
              game={game}
              aiJustification={justificationsMap.get(game.id)}
            />
          ))}
        </div>
      </section>
    </div>
  );
}

function GameCard({
  game,
  aiJustification,
}: {
  game: SuggestedGame;
  aiJustification?: string;
}) {
  return (
    <article className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h4 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
            Jogo {game.label}
          </h4>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{game.strategyNote}</p>
        </div>
        <div className="flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
          {game.verifiedUnique ? (
            <ShieldCheck className="h-4 w-4 shrink-0" />
          ) : (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          )}
          <span>{game.verificationMessage}</span>
        </div>
      </div>

      {/* Drawn Numbers Grid */}
      <div className="flex flex-wrap gap-1.5">
        {game.numbers.map((num) => {
          const isCycle = game.cycleClosingIncluded.includes(num);
          return (
            <span
              key={num}
              title={isCycle ? 'Dezena pendente para fechar o ciclo' : undefined}
              className={`inline-flex h-8 min-w-[2.25rem] px-2 items-center justify-center rounded-md font-mono text-sm font-semibold tabular-nums ${
                isCycle
                  ? 'bg-emerald-700 text-white dark:bg-emerald-600'
                  : 'bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-slate-100'
              }`}
            >
              {pad2(num)}
            </span>
          );
        })}
        {game.clovers && game.clovers.length > 0 && (
          <span className="inline-flex h-8 px-2.5 items-center justify-center rounded-md border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 font-mono text-xs font-semibold tabular-nums text-amber-800 dark:text-amber-300">
            Trevos: {formatNumbers(game.clovers)}
          </span>
        )}
        {game.luckyMonth && (
          <span className="inline-flex h-8 px-2.5 items-center justify-center rounded-md border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/40 text-xs font-medium text-blue-800 dark:text-blue-300">
            {game.luckyMonth}
          </span>
        )}
      </div>

      {/* Metadata strip (unboxed text with typographic separators) */}
      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-600 dark:text-slate-400 tabular-nums pt-2 border-t border-slate-100 dark:border-slate-800">
        <span>
          Paridade: <strong className="text-slate-900 dark:text-slate-200">{game.oddCount}I/{game.evenCount}P</strong>
        </span>
        <span aria-hidden="true">·</span>
        <span>
          Q1:{game.quadrantCounts.Q1} Q2:{game.quadrantCounts.Q2} Q3:{game.quadrantCounts.Q3} Q4:{game.quadrantCounts.Q4}
        </span>
        <span aria-hidden="true">·</span>
        <span>
          Ciclo: {game.cycleClosingIncluded.length > 0 ? formatNumbers(game.cycleClosingIncluded) : '0'}
        </span>
        <span aria-hidden="true">·</span>
        <span>
          Seq: {game.consecutiveBlocks.length > 0 ? game.consecutiveBlocks.join(', ') : 'nenhuma'}
        </span>
        <span aria-hidden="true">·</span>
        <span>{game.attemptsToUnique} tentativa(s)</span>
      </div>

      {aiJustification && (
        <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300 pt-2 border-t border-slate-100 dark:border-slate-800">
          <span className="font-semibold text-slate-900 dark:text-slate-100">Parecer IA: </span>
          {aiJustification}
        </p>
      )}
    </article>
  );
}
