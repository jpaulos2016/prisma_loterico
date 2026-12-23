import {
  BarChart3,
  BrainCircuit,
  Database,
  LayoutGrid,
  Moon,
  Server,
  Sun,
  X,
} from 'lucide-react';
import { MODALITY_LIST } from '../shared/modalities';
import type { ModalityConfig, ModalityId } from '../shared/types';

export type WorkspaceTab = 'overview' | 'suggestions' | 'collector' | 'ai' | 'debian';

interface SidebarProps {
  modalities: Record<ModalityId, ModalityConfig>;
  counts: Record<string, { total: number; winners: number; latestContest: number | null }>;
  activeModality: ModalityId;
  activeTab: WorkspaceTab;
  theme: 'light' | 'dark';
  mobileOpen: boolean;
  onSelectModality: (id: ModalityId) => void;
  onSelectTab: (tab: WorkspaceTab) => void;
  onToggleTheme: () => void;
  onCloseMobile: () => void;
}

const NAV_ITEMS: Array<{ id: WorkspaceTab; label: string; icon: typeof BarChart3 }> = [
  { id: 'overview', label: 'Visão Estatística', icon: BarChart3 },
  { id: 'suggestions', label: 'Sugestões (8 Jogos)', icon: LayoutGrid },
  { id: 'collector', label: 'Coleta e Histórico', icon: Database },
  { id: 'ai', label: 'Parecer da IA', icon: BrainCircuit },
  { id: 'debian', label: 'Deploy Debian', icon: Server },
];

export function Sidebar({
  modalities,
  counts,
  activeModality,
  activeTab,
  theme,
  mobileOpen,
  onSelectModality,
  onSelectTab,
  onToggleTheme,
  onCloseMobile,
}: SidebarProps) {
  const content = (
    <div className="flex h-full flex-col bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800">
      <div className="flex h-16 items-center justify-between px-5 border-b border-slate-200 dark:border-slate-800">
        <span className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap">
          Prisma Lotérico
        </span>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Fechar menu"
          className="lg:hidden inline-flex h-9 w-9 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-5 space-y-6">
        <div>
          <p className="px-2.5 mb-2 text-xs font-medium text-slate-500 dark:text-slate-400">
            Modalidades Caixa
          </p>
          <div className="space-y-1">
            {MODALITY_LIST.map((id) => {
              const mod = modalities[id];
              const stat = counts[id];
              const isActive = id === activeModality;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    onSelectModality(id);
                    onCloseMobile();
                  }}
                  className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-md text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'bg-emerald-50 text-emerald-800 font-semibold dark:bg-emerald-950/60 dark:text-emerald-300'
                      : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  <span className="truncate">{mod?.shortName ?? id}</span>
                  <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                    {stat?.total ?? 0}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
          <p className="px-2.5 mb-2 text-xs font-medium text-slate-500 dark:text-slate-400">
            Área de Trabalho
          </p>
          <nav className="space-y-1" aria-label="Seções principais">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = item.id === activeTab;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onSelectTab(item.id);
                    onCloseMobile();
                  }}
                  className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-md text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'bg-slate-900 text-white font-medium dark:bg-slate-100 dark:text-slate-900'
                      : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>
      </div>

      <div className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
        <button
          type="button"
          onClick={onToggleTheme}
          className="w-full flex items-center justify-between px-3 py-2 rounded-md text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
        >
          <span className="whitespace-nowrap">
            {theme === 'dark' ? 'Tema Claro' : 'Tema Escuro'}
          </span>
          {theme === 'dark' ? (
            <Sun className="h-4 w-4 text-amber-400 shrink-0" />
          ) : (
            <Moon className="h-4 w-4 text-slate-500 shrink-0" />
          )}
        </button>
        <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
          Análise estatística planejada com base local persistente.
        </p>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block w-64 shrink-0 h-screen sticky top-0 no-print">
        {content}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <button
            type="button"
            aria-label="Fechar menu lateral"
            onClick={onCloseMobile}
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-[1px]"
          />
          <div className="relative w-72 max-w-[85vw] h-full z-10">{content}</div>
        </div>
      )}
    </>
  );
}
