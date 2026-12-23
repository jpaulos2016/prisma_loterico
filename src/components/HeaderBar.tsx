import { Download, Menu, RefreshCw } from 'lucide-react';
import type { ModalityConfig } from '../shared/types';
import type { WorkspaceTab } from './Sidebar';

interface HeaderBarProps {
  modality: ModalityConfig;
  activeTab: WorkspaceTab;
  syncing: boolean;
  canExportPdf: boolean;
  onOpenMobileMenu: () => void;
  onSyncCaixa: () => void;
  onExportPdf: () => void;
}

const TAB_TITLES: Record<WorkspaceTab, string> = {
  overview: 'Visão Estatística',
  suggestions: 'Sugestões (8 Jogos)',
  collector: 'Coleta e Histórico',
  ai: 'Parecer da IA',
  debian: 'Deploy Debian',
};

export function HeaderBar({
  modality,
  activeTab,
  syncing,
  canExportPdf,
  onOpenMobileMenu,
  onSyncCaixa,
  onExportPdf,
}: HeaderBarProps) {
  return (
    <header className="sticky top-0 z-30 h-16 bg-white/95 dark:bg-slate-900/95 backdrop-blur border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 no-print">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Abrir navegação"
          className="lg:hidden inline-flex h-10 w-10 items-center justify-center rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
        >
          <Menu className="h-5 w-5" />
        </button>
        <div className="flex items-center gap-2 text-sm min-w-0">
          <span className="font-display font-semibold text-slate-900 dark:text-slate-100 truncate">
            {modality.shortName}
          </span>
          <span className="text-slate-400 dark:text-slate-600 shrink-0" aria-hidden="true">
            /
          </span>
          <span className="text-slate-600 dark:text-slate-400 truncate">
            {TAB_TITLES[activeTab]}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-2.5 shrink-0">
        <button
          type="button"
          onClick={onSyncCaixa}
          disabled={syncing}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-md text-xs font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <RefreshCw className={`h-3.5 w-3.5 shrink-0 ${syncing ? 'animate-spin' : ''}`} />
          <span className="hidden sm:inline">
            {syncing ? 'Sincronizando...' : 'Sincronizar Caixa'}
          </span>
        </button>

        <button
          type="button"
          onClick={onExportPdf}
          disabled={!canExportPdf}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-md text-xs font-semibold bg-emerald-700 hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="h-3.5 w-3.5 shrink-0" />
          <span className="whitespace-nowrap">Exportar Relatório (PDF)</span>
        </button>
      </div>
    </header>
  );
}
