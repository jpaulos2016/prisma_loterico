import { useState } from 'react';
import JSZip from 'jszip';
import { Check, Copy, Download, FolderTree } from 'lucide-react';
import {
  DEBIAN_FILES,
  DEBIAN_FOLDER_TREE,
  DEBIAN_STACK_SUMMARY,
} from '../shared/debianKit';

export function DebianDeployView() {
  const [selectedPath, setSelectedPath] = useState(DEBIAN_FILES[0].path);
  const [copiedPath, setCopiedPath] = useState<string | null>(null);
  const [downloadingZip, setDownloadingZip] = useState(false);

  const activeFile =
    DEBIAN_FILES.find((f) => f.path === selectedPath) ?? DEBIAN_FILES[0];

  async function handleCopy(content: string, path: string) {
    try {
      await navigator.clipboard.writeText(content);
      setCopiedPath(path);
      setTimeout(() => setCopiedPath(null), 1800);
    } catch {
      // Fallback ignored inside restricted clipboards
    }
  }

  async function handleDownloadZip() {
    setDownloadingZip(true);
    try {
      const zip = new JSZip();
      const root = zip.folder('prisma-loterico');
      if (root) {
        for (const file of DEBIAN_FILES) {
          root.file(file.path, file.content);
        }
        root.file('app/__init__.py', '');
        root.file(
          'static/README.txt',
          'Coloque aqui o build estático do frontend (index.html) ou sirva o build gerado por npm run build.\n',
        );
      }
      const blob = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'prisma-loterico-debian-docker.zip';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } finally {
      setDownloadingZip(false);
    }
  }

  return (
    <div className="space-y-6">
      <section className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Pacote de Instalação — Linux Debian + Docker Compose
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Arquitetura Python/FastAPI + SQLite + Ollama local/Gemini pronta para subir no seu
            servidor Debian próprio.
          </p>
        </div>

        <button
          type="button"
          onClick={handleDownloadZip}
          disabled={downloadingZip}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-md text-xs font-semibold bg-emerald-700 hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
        >
          <Download className="h-3.5 w-3.5" />
          <span>{downloadingZip ? 'Compactando...' : 'Baixar Projeto Debian (.ZIP)'}</span>
        </button>
      </section>

      {/* Stack Summary */}
      <section className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            1. Stack Recomendada para Debian
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-100 dark:border-slate-800 text-left text-xs text-slate-500 dark:text-slate-400">
                <th className="py-2.5 px-5 font-medium">Camada</th>
                <th className="py-2.5 px-5 font-medium">Tecnologia</th>
                <th className="py-2.5 px-5 font-medium">Justificativa Técnica</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {DEBIAN_STACK_SUMMARY.map((row) => (
                <tr key={row.layer}>
                  <td className="py-2.5 px-5 text-xs font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                    {row.layer}
                  </td>
                  <td className="py-2.5 px-5 font-mono text-xs text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                    {row.tech}
                  </td>
                  <td className="py-2.5 px-5 text-xs text-slate-600 dark:text-slate-400">
                    {row.reason}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Folder Tree */}
      <section className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg p-5 space-y-3">
        <div className="flex items-center gap-2">
          <FolderTree className="h-4 w-4 text-slate-500 dark:text-slate-400" />
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            2. Estrutura de Pastas do Projeto
          </h3>
        </div>
        <pre className="p-4 rounded-md bg-slate-950 text-slate-200 font-mono text-xs leading-relaxed overflow-x-auto">
          {DEBIAN_FOLDER_TREE}
        </pre>
      </section>

      {/* Source Code Explorer */}
      <section className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            3. Código Completo dos Módulos (Python / FastAPI / Docker)
          </h3>
          <button
            type="button"
            onClick={() => handleCopy(activeFile.content, activeFile.path)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
          >
            {copiedPath === activeFile.path ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-600" />
                <span>Copiado</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                <span>Copiar {activeFile.path}</span>
              </>
            )}
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12">
          <div className="lg:col-span-3 border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800 p-2 space-y-1 bg-slate-50 dark:bg-slate-950/40">
            {DEBIAN_FILES.map((file) => {
              const isSelected = file.path === activeFile.path;
              return (
                <button
                  key={file.path}
                  type="button"
                  onClick={() => setSelectedPath(file.path)}
                  className={`w-full text-left px-3 py-2 rounded-md font-mono text-xs transition-colors cursor-pointer truncate ${
                    isSelected
                      ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 font-semibold'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                  }`}
                >
                  {file.path}
                </button>
              );
            })}
          </div>

          <div className="lg:col-span-9 flex flex-col">
            <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/80 text-xs text-slate-600 dark:text-slate-400">
              <strong className="font-mono text-slate-900 dark:text-slate-100">
                {activeFile.path}
              </strong>{' '}
              — {activeFile.description}
            </div>
            <pre className="p-4 bg-slate-950 text-slate-200 font-mono text-xs leading-relaxed overflow-x-auto max-h-[540px] overflow-y-auto">
              {activeFile.content}
            </pre>
          </div>
        </div>
      </section>
    </div>
  );
}
