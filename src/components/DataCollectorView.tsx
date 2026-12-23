import { useMemo, useState } from 'react';
import {
  Check,
  Plus,
  RefreshCw,
  Search,
  Settings2,
  Trash2,
  Upload,
} from 'lucide-react';
import { BRAZILIAN_MONTHS } from '../shared/modalities';
import { formatNumbers, parseManualDrawsText } from '../shared/statsEngine';
import type { LotteryDraw, ModalityConfig } from '../shared/types';

interface DataCollectorViewProps {
  modality: ModalityConfig;
  draws: LotteryDraw[];
  syncing: boolean;
  onSyncBatch: (count: number, specificContest?: number) => Promise<void>;
  onSaveManualBatch: (
    draws: Array<{
      contestNumber: number;
      drawDate: string;
      numbers: number[];
      secondDrawNumbers?: number[];
      luckyMonth?: string;
      clovers?: number[];
      hasWinner: boolean;
    }>,
  ) => Promise<void>;
  onToggleWinner: (contestNumber: number) => Promise<void>;
  onDeleteDraw: (contestNumber: number) => Promise<void>;
  onClearAll: () => Promise<void>;
  onUpdateModalityConfig: (patch: Partial<ModalityConfig>) => Promise<void>;
}

export function DataCollectorView({
  modality,
  draws,
  syncing,
  onSyncBatch,
  onSaveManualBatch,
  onToggleWinner,
  onDeleteDraw,
  onClearAll,
  onUpdateModalityConfig,
}: DataCollectorViewProps) {
  const [entryMode, setEntryMode] = useState<'paste' | 'form'>('paste');
  const [syncCount, setSyncCount] = useState(15);
  const [specificContest, setSpecificContest] = useState('');
  const [pasteText, setPasteText] = useState('');
  const [saving, setSaving] = useState(false);

  // Quick form state
  const nextContestHint = draws.length > 0 ? Math.max(...draws.map((d) => d.contestNumber)) + 1 : 1;
  const [formContest, setFormContest] = useState<string>('');
  const [formDate, setFormDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [formNumbers, setFormNumbers] = useState('');
  const [formSecondDraw, setFormSecondDraw] = useState('');
  const [formClovers, setFormClovers] = useState('');
  const [formLuckyMonth, setFormLuckyMonth] = useState(BRAZILIAN_MONTHS[0]);
  const [formWinner, setFormWinner] = useState(true);
  const [formError, setFormError] = useState<string | null>(null);

  // Search/filter state
  const [searchTerm, setSearchTerm] = useState('');
  const [winnerFilter, setWinnerFilter] = useState<'all' | 'winner' | 'accumulated'>('all');
  const [confirmClear, setConfirmClear] = useState(false);

  // Custom modality configuration state
  const [showConfig, setShowConfig] = useState(false);
  const [cfgName, setCfgName] = useState(modality.name);
  const [cfgTotal, setCfgTotal] = useState(modality.totalNumbers);
  const [cfgDrawSize, setCfgDrawSize] = useState(modality.drawSize);
  const [cfgMinBet, setCfgMinBet] = useState(modality.minBetSize);
  const [cfgMaxBet, setCfgMaxBet] = useState(modality.maxBetSize);
  const [cfgClovers, setCfgClovers] = useState(Boolean(modality.hasClovers));
  const [cfgCloverTotal, setCfgCloverTotal] = useState(modality.cloverTotal ?? 6);
  const [cfgCloverSize, setCfgCloverSize] = useState(modality.cloverDrawSize ?? 2);

  const parsedLines = useMemo(
    () => (pasteText.trim() ? parseManualDrawsText(pasteText, modality, nextContestHint) : []),
    [pasteText, modality, nextContestHint],
  );
  const validParsed = parsedLines.filter((p) => !p.error);

  const filteredDraws = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return draws.filter((d) => {
      if (winnerFilter === 'winner' && !d.hasWinner) return false;
      if (winnerFilter === 'accumulated' && d.hasWinner) return false;
      if (!q) return true;
      const inContest = String(d.contestNumber).includes(q);
      const inDate = d.drawDate.includes(q);
      const inNums = formatNumbers(d.numbers).includes(q);
      return inContest || inDate || inNums;
    });
  }, [draws, searchTerm, winnerFilter]);

  async function handleSavePaste() {
    if (validParsed.length === 0) return;
    setSaving(true);
    try {
      await onSaveManualBatch(
        validParsed.map((p) => ({
          contestNumber: p.contestNumber,
          drawDate: p.drawDate,
          numbers: p.numbers,
          secondDrawNumbers: p.secondDrawNumbers,
          luckyMonth: p.luckyMonth,
          clovers: p.clovers,
          hasWinner: p.hasWinner,
        })),
      );
      setPasteText('');
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveForm(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    const contestNumber = Number(formContest || nextContestHint);
    if (!Number.isInteger(contestNumber) || contestNumber <= 0) {
      setFormError('Informe um número de concurso válido.');
      return;
    }

    const extract = (str: string, max: number) =>
      Array.from(
        new Set(
          (str.match(/\d+/g) ?? [])
            .map(Number)
            .filter((n) => Number.isInteger(n) && n >= 1 && n <= max),
        ),
      ).sort((a, b) => a - b);

    const nums = extract(formNumbers, modality.totalNumbers);
    if (nums.length !== modality.drawSize) {
      setFormError(
        `Informe exatamente ${modality.drawSize} dezenas distintas entre 01 e ${modality.totalNumbers} (encontradas: ${nums.length}).`,
      );
      return;
    }

    let secondDrawNumbers: number[] | undefined;
    if (modality.hasSecondDraw && formSecondDraw.trim()) {
      const s2 = extract(formSecondDraw, modality.totalNumbers);
      if (s2.length !== modality.drawSize) {
        setFormError(
          `2º sorteio precisa de ${modality.drawSize} dezenas distintas (encontradas: ${s2.length}).`,
        );
        return;
      }
      secondDrawNumbers = s2;
    }

    let clovers: number[] | undefined;
    if (modality.hasClovers && formClovers.trim()) {
      clovers = extract(formClovers, modality.cloverTotal ?? 6);
    }

    setSaving(true);
    try {
      await onSaveManualBatch([
        {
          contestNumber,
          drawDate: formDate,
          numbers: nums,
          secondDrawNumbers,
          luckyMonth: modality.hasLuckyMonth ? formLuckyMonth : undefined,
          clovers,
          hasWinner: formWinner,
        },
      ]);
      setFormContest('');
      setFormNumbers('');
      setFormSecondDraw('');
      setFormClovers('');
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveConfig(e: React.FormEvent) {
    e.preventDefault();
    await onUpdateModalityConfig({
      name: cfgName.trim() || modality.name,
      totalNumbers: Math.max(10, Math.min(100, Number(cfgTotal))),
      drawSize: Math.max(3, Math.min(25, Number(cfgDrawSize))),
      minBetSize: Math.max(3, Math.min(25, Number(cfgMinBet))),
      maxBetSize: Math.max(Number(cfgMinBet), Math.min(30, Number(cfgMaxBet))),
      hasClovers: cfgClovers,
      cloverTotal: Number(cfgCloverTotal),
      cloverDrawSize: Number(cfgCloverSize),
    });
    setShowConfig(false);
  }

  function getFormatPlaceholder(): string {
    const sampleSeq = Array.from({ length: modality.drawSize }, (_, i) =>
      String(i + 1).padStart(2, '0'),
    ).join(',');
    if (modality.hasSecondDraw) {
      return `2750;10/10/2026;${sampleSeq};${sampleSeq};nao`;
    }
    if (modality.hasClovers) {
      return `200;10/10/2026;${sampleSeq};01,04;nao`;
    }
    if (modality.hasLuckyMonth) {
      return `990;10/10/2026;${sampleSeq};Outubro;sim`;
    }
    return `3200;10/10/2026;${sampleSeq};sim`;
  }

  return (
    <div className="space-y-6">
      {/* Automatic Collection + Custom Modality Config */}
      <section className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Coleta Automática (API Oficial Caixa)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Consulta a API pública da Caixa Econômica Federal com fallback automático. Se falhar,
              utilize a inserção manual logo abaixo.
            </p>
          </div>
          {modality.isCustom && (
            <button
              type="button"
              onClick={() => {
                setCfgName(modality.name);
                setCfgTotal(modality.totalNumbers);
                setCfgDrawSize(modality.drawSize);
                setCfgMinBet(modality.minBetSize);
                setCfgMaxBet(modality.maxBetSize);
                setCfgClovers(Boolean(modality.hasClovers));
                setCfgCloverTotal(modality.cloverTotal ?? 6);
                setCfgCloverSize(modality.cloverDrawSize ?? 2);
                setShowConfig((v) => !v);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
            >
              <Settings2 className="h-3.5 w-3.5" />
              <span>Configurar Regras</span>
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1 text-xs font-medium text-slate-600 dark:text-slate-400">
            <span>Quantidade recente</span>
            <select
              value={syncCount}
              onChange={(e) => setSyncCount(Number(e.target.value))}
              className="rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-3 py-2 text-xs font-mono"
            >
              <option value={1}>Último concurso</option>
              <option value={10}>Últimos 10</option>
              <option value={15}>Últimos 15</option>
              <option value={25}>Últimos 25</option>
              <option value={30}>Últimos 30</option>
            </select>
          </label>

          <label className="flex flex-col gap-1 text-xs font-medium text-slate-600 dark:text-slate-400">
            <span>Ou concurso específico (opcional)</span>
            <input
              type="number"
              min={1}
              value={specificContest}
              onChange={(e) => setSpecificContest(e.target.value)}
              placeholder="Ex.: 3200"
              className="w-36 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-3 py-2 text-xs font-mono tabular-nums"
            />
          </label>

          <button
            type="button"
            disabled={syncing}
            onClick={() =>
              onSyncBatch(
                syncCount,
                specificContest.trim() ? Number(specificContest.trim()) : undefined,
              )
            }
            className="inline-flex items-center gap-2 px-4 py-2 rounded-md text-xs font-semibold bg-emerald-700 hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
            <span>{syncing ? 'Consultando...' : 'Buscar na Caixa'}</span>
          </button>
        </div>

        {showConfig && modality.isCustom && (
          <form
            onSubmit={handleSaveConfig}
            className="pt-4 mt-4 border-t border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"
          >
            <label className="flex flex-col gap-1 text-xs text-slate-600 dark:text-slate-400 sm:col-span-2">
              <span>Nome da modalidade</span>
              <input
                value={cfgName}
                onChange={(e) => setCfgName(e.target.value)}
                className="rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-3 py-1.5 text-xs"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs text-slate-600 dark:text-slate-400">
              <span>Dezenas do volante</span>
              <input
                type="number"
                min={10}
                max={100}
                value={cfgTotal}
                onChange={(e) => setCfgTotal(Number(e.target.value))}
                className="rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-3 py-1.5 text-xs font-mono"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs text-slate-600 dark:text-slate-400">
              <span>Dezenas sorteadas</span>
              <input
                type="number"
                min={3}
                max={25}
                value={cfgDrawSize}
                onChange={(e) => setCfgDrawSize(Number(e.target.value))}
                className="rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-3 py-1.5 text-xs font-mono"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs text-slate-600 dark:text-slate-400">
              <span>Aposta mínima</span>
              <input
                type="number"
                min={3}
                max={25}
                value={cfgMinBet}
                onChange={(e) => setCfgMinBet(Number(e.target.value))}
                className="rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-3 py-1.5 text-xs font-mono"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs text-slate-600 dark:text-slate-400">
              <span>Aposta máxima</span>
              <input
                type="number"
                min={3}
                max={30}
                value={cfgMaxBet}
                onChange={(e) => setCfgMaxBet(Number(e.target.value))}
                className="rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-3 py-1.5 text-xs font-mono"
              />
            </label>
            <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 pt-4">
              <input
                type="checkbox"
                checked={cfgClovers}
                onChange={(e) => setCfgClovers(e.target.checked)}
                className="rounded"
              />
              <span>Usar trevos (+Milionária)</span>
            </label>
            {cfgClovers && (
              <div className="grid grid-cols-2 gap-2">
                <label className="flex flex-col gap-1 text-xs text-slate-600 dark:text-slate-400">
                  <span>Total trevos</span>
                  <input
                    type="number"
                    min={2}
                    max={20}
                    value={cfgCloverTotal}
                    onChange={(e) => setCfgCloverTotal(Number(e.target.value))}
                    className="rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-2 py-1.5 text-xs font-mono"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs text-slate-600 dark:text-slate-400">
                  <span>Trevos/jogo</span>
                  <input
                    type="number"
                    min={1}
                    max={6}
                    value={cfgCloverSize}
                    onChange={(e) => setCfgCloverSize(Number(e.target.value))}
                    className="rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-2 py-1.5 text-xs font-mono"
                  />
                </label>
              </div>
            )}
            <div className="sm:col-span-2 lg:col-span-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowConfig(false)}
                className="px-3 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-3 py-1.5 text-xs font-semibold rounded-md bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 cursor-pointer"
              >
                Salvar Configuração
              </button>
            </div>
          </form>
        )}
      </section>

      {/* Manual Insertion Area (Mandatory) */}
      <section className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Inserção Manual (CSV, Texto Simples ou Formulário)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Alimente concursos específicos sempre que a busca automática falhar ou desejar incluir
              sua própria planilha.
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-md">
            <button
              type="button"
              onClick={() => setEntryMode('paste')}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                entryMode === 'paste'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Colar Texto / CSV
            </button>
            <button
              type="button"
              onClick={() => setEntryMode('form')}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                entryMode === 'form'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Formulário Rápido
            </button>
          </div>
        </div>

        {entryMode === 'paste' ? (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span>
                Formato sugerido:{' '}
                <code className="font-mono text-slate-700 dark:text-slate-300">
                  concurso;data;dezenas{modality.hasSecondDraw ? ';2ºsorteio' : ''}{modality.hasClovers ? ';trevos' : ''}{modality.hasLuckyMonth ? ';mes' : ''};sim/nao
                </code>
              </span>
              <button
                type="button"
                onClick={() => setPasteText(getFormatPlaceholder())}
                className="text-emerald-700 dark:text-emerald-400 hover:underline font-medium cursor-pointer"
              >
                Preencher linha de exemplo
              </button>
            </div>

            <textarea
              rows={5}
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
              placeholder={`Cole uma linha por concurso. Exemplo:\n${getFormatPlaceholder()}`}
              className="w-full rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 p-3 font-mono text-xs leading-relaxed focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />

            {parsedLines.length > 0 && (
              <div className="border border-slate-200 dark:border-slate-800 rounded-md overflow-hidden">
                <div className="bg-slate-50 dark:bg-slate-800/60 px-3 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 flex items-center justify-between">
                  <span>
                    Pré-visualização: {validParsed.length} linha(s) válida(s) de {parsedLines.length}
                  </span>
                </div>
                <div className="max-h-48 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                  {parsedLines.map((p, idx) => (
                    <div
                      key={`${idx}-${p.contestNumber}`}
                      className="px-3 py-2 text-xs flex flex-wrap items-center justify-between gap-2"
                    >
                      <div className="font-mono tabular-nums text-slate-800 dark:text-slate-200">
                        #{p.contestNumber} · {p.drawDate} ·{' '}
                        {p.error ? (
                          <span className="text-red-600 dark:text-red-400 font-sans">{p.error}</span>
                        ) : (
                          <span>{formatNumbers(p.numbers)}</span>
                        )}
                      </div>
                      {!p.error && (
                        <span className="text-slate-500 dark:text-slate-400">
                          {p.hasWinner ? 'Ganhador' : 'Acumulou'}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex justify-end">
              <button
                type="button"
                disabled={saving || validParsed.length === 0}
                onClick={handleSavePaste}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-md text-xs font-semibold bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 disabled:opacity-50 cursor-pointer whitespace-nowrap"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>
                  {saving ? 'Salvando...' : `Importar ${validParsed.length} Concurso(s)`}
                </span>
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSaveForm} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <label className="flex flex-col gap-1 text-xs font-medium text-slate-600 dark:text-slate-400">
              <span>Nº do concurso</span>
              <input
                type="number"
                min={1}
                value={formContest}
                onChange={(e) => setFormContest(e.target.value)}
                placeholder={String(nextContestHint)}
                className="rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-3 py-2 text-xs font-mono tabular-nums"
              />
            </label>

            <label className="flex flex-col gap-1 text-xs font-medium text-slate-600 dark:text-slate-400">
              <span>Data do sorteio</span>
              <input
                type="date"
                value={formDate}
                onChange={(e) => setFormDate(e.target.value)}
                className="rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-3 py-2 text-xs font-mono"
              />
            </label>

            <label className="flex flex-col gap-1 text-xs font-medium text-slate-600 dark:text-slate-400 sm:col-span-2">
              <span>Dezenas sorteadas ({modality.drawSize} números de 01 a {modality.totalNumbers})</span>
              <input
                required
                value={formNumbers}
                onChange={(e) => setFormNumbers(e.target.value)}
                placeholder="Ex.: 01 02 04 05 07..."
                className="rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-3 py-2 text-xs font-mono tabular-nums"
              />
            </label>

            {modality.hasSecondDraw && (
              <label className="flex flex-col gap-1 text-xs font-medium text-slate-600 dark:text-slate-400 sm:col-span-2">
                <span>2º Sorteio ({modality.drawSize} dezenas)</span>
                <input
                  value={formSecondDraw}
                  onChange={(e) => setFormSecondDraw(e.target.value)}
                  placeholder="Opcional"
                  className="rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-3 py-2 text-xs font-mono tabular-nums"
                />
              </label>
            )}

            {modality.hasClovers && (
              <label className="flex flex-col gap-1 text-xs font-medium text-slate-600 dark:text-slate-400">
                <span>Trevos sorteados</span>
                <input
                  value={formClovers}
                  onChange={(e) => setFormClovers(e.target.value)}
                  placeholder="Ex.: 01, 04"
                  className="rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-3 py-2 text-xs font-mono tabular-nums"
                />
              </label>
            )}

            {modality.hasLuckyMonth && (
              <label className="flex flex-col gap-1 text-xs font-medium text-slate-600 dark:text-slate-400">
                <span>Mês de Sorte</span>
                <select
                  value={formLuckyMonth}
                  onChange={(e) => setFormLuckyMonth(e.target.value)}
                  className="rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-3 py-2 text-xs"
                >
                  {BRAZILIAN_MONTHS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </label>
            )}

            <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 pt-4">
              <input
                type="checkbox"
                checked={formWinner}
                onChange={(e) => setFormWinner(e.target.checked)}
                className="rounded"
              />
              <span>Teve ganhador na faixa principal</span>
            </label>

            {formError && (
              <p className="sm:col-span-2 lg:col-span-4 text-xs text-red-600 dark:text-red-400">
                {formError}
              </p>
            )}

            <div className="sm:col-span-2 lg:col-span-4 flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-md text-xs font-semibold bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 disabled:opacity-50 cursor-pointer whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{saving ? 'Salvando...' : 'Adicionar Concurso'}</span>
              </button>
            </div>
          </form>
        )}
      </section>

      {/* History Table */}
      <section className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg overflow-hidden">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Histórico Armazenado ({draws.length})
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search className="h-3.5 w-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Buscar concurso ou dezena"
                className="pl-8 pr-3 py-1.5 w-48 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100"
              />
            </div>

            <div className="flex items-center gap-1 p-0.5 bg-slate-100 dark:bg-slate-800 rounded-md">
              {(
                [
                  ['all', 'Todos'],
                  ['winner', 'Premiados'],
                  ['accumulated', 'Acumulados'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setWinnerFilter(key)}
                  className={`px-2.5 py-1 text-xs rounded transition-colors cursor-pointer whitespace-nowrap ${
                    winnerFilter === key
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 font-medium shadow-sm'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {draws.length > 0 &&
              (confirmClear ? (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={async () => {
                      await onClearAll();
                      setConfirmClear(false);
                    }}
                    className="px-2.5 py-1.5 text-xs font-semibold rounded-md bg-red-600 text-white hover:bg-red-700 cursor-pointer whitespace-nowrap"
                  >
                    Confirmar Limpeza
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClear(false)}
                    className="px-2 py-1.5 text-xs text-slate-600 dark:text-slate-400 cursor-pointer"
                  >
                    Cancelar
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmClear(true)}
                  className="px-2.5 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer whitespace-nowrap"
                >
                  Limpar Base
                </button>
              ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 text-left text-xs font-medium text-slate-500 dark:text-slate-400">
                <th className="py-2.5 px-4">Concurso</th>
                <th className="py-2.5 px-4">Data</th>
                <th className="py-2.5 px-4">Dezenas Sorteadas</th>
                <th className="py-2.5 px-4">Faixa Principal</th>
                <th className="py-2.5 px-4">Origem</th>
                <th className="py-2.5 px-4 text-right">Ação</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredDraws.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="py-10 px-4 text-center text-xs text-slate-500 dark:text-slate-400"
                  >
                    Nenhum concurso encontrado com os filtros atuais.
                  </td>
                </tr>
              ) : (
                filteredDraws.map((draw) => (
                  <tr
                    key={draw.contestNumber}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="py-2.5 px-4 font-mono text-xs font-semibold tabular-nums text-slate-900 dark:text-slate-100 whitespace-nowrap">
                      #{draw.contestNumber}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-xs tabular-nums text-slate-600 dark:text-slate-400 whitespace-nowrap">
                      {draw.drawDate}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-xs tabular-nums text-slate-800 dark:text-slate-200">
                      <div>{formatNumbers(draw.numbers)}</div>
                      {draw.secondDrawNumbers && draw.secondDrawNumbers.length > 0 && (
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                          2º: {formatNumbers(draw.secondDrawNumbers)}
                        </div>
                      )}
                      {draw.clovers && draw.clovers.length > 0 && (
                        <div className="text-[11px] text-amber-700 dark:text-amber-400 mt-0.5">
                          Trevos: {formatNumbers(draw.clovers)}
                        </div>
                      )}
                      {draw.luckyMonth && (
                        <div className="text-[11px] text-blue-700 dark:text-blue-400 mt-0.5 font-sans">
                          Mês: {draw.luckyMonth}
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 px-4 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onToggleWinner(draw.contestNumber)}
                        className={`inline-flex items-center gap-1 text-xs font-medium hover:underline cursor-pointer ${
                          draw.hasWinner
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {draw.hasWinner && <Check className="h-3.5 w-3.5" />}
                        <span>{draw.hasWinner ? 'Ganhador' : 'Acumulou'}</span>
                      </button>
                    </td>
                    <td className="py-2.5 px-4 text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {draw.source === 'manual'
                        ? 'Manual'
                        : draw.source === 'caixa_api'
                          ? 'Caixa'
                          : 'Fallback'}
                    </td>
                    <td className="py-2.5 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onDeleteDraw(draw.contestNumber)}
                        aria-label={`Remover concurso ${draw.contestNumber}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
