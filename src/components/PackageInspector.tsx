import React, { useMemo, useState } from 'react';
import { Check, Copy, FileCode2 } from 'lucide-react';
import {
  AndroidAppConfig,
  GeneratedProjectFile,
  GitHubPagesConfig,
  HtmlSourceInfo,
} from '../types/android';
import { generateAndroidProjectFiles } from '../utils/androidProjectGenerator';
import { generateGitHubPagesFiles } from '../utils/githubPagesGenerator';

interface PackageInspectorProps {
  config: AndroidAppConfig;
  ghConfig: GitHubPagesConfig;
  htmlSource: HtmlSourceInfo | null;
  onNotify: (message: string) => void;
}

type BundleType = 'github-pages' | 'android-apk';
type CategoryFilter = 'all' | GeneratedProjectFile['category'];

const APK_CATEGORY_TABS: { id: CategoryFilter; label: string }[] = [
  { id: 'all', label: 'Alle' },
  { id: 'kotlin', label: 'Kotlin' },
  { id: 'build', label: 'Gradle & CI' },
  { id: 'resources', label: 'Icon & Splash' },
  { id: 'android', label: 'Manifest' },
  { id: 'web', label: 'HTML-App' },
];

export const PackageInspector: React.FC<PackageInspectorProps> = ({
  config,
  ghConfig,
  htmlSource,
  onNotify,
}) => {
  const [bundle, setBundle] = useState<BundleType>('github-pages');
  const [filter, setFilter] = useState<CategoryFilter>('all');
  const [selectedPath, setSelectedPath] = useState<string>('');
  const [copiedPath, setCopiedPath] = useState<string | null>(null);

  const files = useMemo(() => {
    if (!htmlSource) return [];
    if (bundle === 'github-pages') {
      return generateGitHubPagesFiles(config, htmlSource, ghConfig);
    }
    return generateAndroidProjectFiles(config, htmlSource);
  }, [bundle, config, ghConfig, htmlSource]);

  const filteredFiles = useMemo(() => {
    if (bundle === 'github-pages' || filter === 'all') return files;
    return files.filter((file) => file.category === filter);
  }, [bundle, files, filter]);

  const activeFile = useMemo(() => {
    return (
      filteredFiles.find((file) => file.path === selectedPath) ??
      filteredFiles[0] ??
      null
    );
  }, [filteredFiles, selectedPath]);

  const copyContent = async (file: GeneratedProjectFile) => {
    try {
      await navigator.clipboard.writeText(file.content);
      setCopiedPath(file.path);
      onNotify(`„${file.path}“ in die Zwischenablage kopiert.`);
      setTimeout(() => setCopiedPath((prev) => (prev === file.path ? null : prev)), 2000);
    } catch {
      onNotify('Kopieren nicht möglich – bitte manuell markieren.');
    }
  };

  const formatSize = (text: string) => {
    const bytes = new Blob([text]).size;
    if (bytes < 1024) return `${bytes} B`;
    return `${(bytes / 1024).toLocaleString('de-DE', { maximumFractionDigits: 1 })} KB`;
  };

  const pngCountLabel =
    bundle === 'github-pages'
      ? '4 PNG-Icons (180 px, 192 px, 512 px, maskable) im ZIP'
      : '11 PNG-App-Icons (48 px bis 512 px) im ZIP';

  return (
    <div className="rounded-xl border border-slate-800/90 bg-[#111827] p-6 sm:p-7">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-semibold text-slate-100">
            Paket-Inhalt & Code-Inspektor
          </h2>
          <p className="mt-1 text-sm text-slate-400 tabular-nums">
            {files.length} Text- und Konfigurationsdateien · {pngCountLabel}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div
            role="tablist"
            aria-label="Exportpaket wählen"
            className="inline-flex rounded-lg border border-slate-800 bg-[#090D16] p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={bundle === 'github-pages'}
              onClick={() => {
                setBundle('github-pages');
                setFilter('all');
                setSelectedPath('');
              }}
              className={`min-h-[34px] rounded-md px-3 text-xs font-medium transition-colors whitespace-nowrap ${
                bundle === 'github-pages'
                  ? 'bg-sky-400/15 text-sky-300'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              GitHub-Pages-PWA
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={bundle === 'android-apk'}
              onClick={() => {
                setBundle('android-apk');
                setFilter('all');
                setSelectedPath('');
              }}
              className={`min-h-[34px] rounded-md px-3 text-xs font-medium transition-colors whitespace-nowrap ${
                bundle === 'android-apk'
                  ? 'bg-sky-400/15 text-sky-300'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Android-APK-Projekt
            </button>
          </div>
        </div>
      </div>

      {bundle === 'android-apk' && (
        <div className="mt-4 flex flex-wrap items-center gap-1 rounded-lg border border-slate-800 bg-[#090D16] p-1 w-fit">
          {APK_CATEGORY_TABS.map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`min-h-[32px] rounded-md px-3 text-xs font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-slate-800 text-slate-100'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      )}

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[310px_minmax(0,1fr)]">
        <div className="max-h-[540px] overflow-y-auto rounded-lg border border-slate-800 bg-[#090D16] divide-y divide-slate-800/70">
          {filteredFiles.map((file) => {
            const isSelected = activeFile?.path === file.path;
            const shortName = file.path.split('/').pop() || file.path;
            const dirName = file.path.includes('/')
              ? file.path.slice(0, file.path.lastIndexOf('/'))
              : 'ZIP-Wurzel';
            return (
              <button
                key={file.path}
                type="button"
                onClick={() => setSelectedPath(file.path)}
                className={`flex w-full items-start justify-between gap-3 px-3.5 py-3 text-left transition-colors ${
                  isSelected
                    ? 'bg-sky-400/10 text-slate-100'
                    : 'text-slate-300 hover:bg-slate-800/50'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <FileCode2
                      className={`h-3.5 w-3.5 shrink-0 ${
                        isSelected ? 'text-sky-400' : 'text-slate-500'
                      }`}
                      aria-hidden="true"
                    />
                    <span className="truncate font-mono text-xs font-medium">{shortName}</span>
                  </div>
                  <p className="mt-0.5 truncate pl-5 font-mono text-[11px] text-slate-500">
                    {dirName}
                  </p>
                </div>
                <span className="shrink-0 font-mono text-[11px] tabular-nums text-slate-500">
                  {formatSize(file.content)}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex min-w-0 flex-col overflow-hidden rounded-lg border border-slate-800 bg-[#090D16]">
          {activeFile ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 px-4 py-3">
                <div className="min-w-0">
                  <p className="truncate font-mono text-xs font-medium text-slate-100">
                    {activeFile.path}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-400">{activeFile.description}</p>
                </div>
                <button
                  type="button"
                  onClick={() => copyContent(activeFile)}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:border-slate-500 hover:text-white whitespace-nowrap shrink-0"
                >
                  {copiedPath === activeFile.path ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                      <span>Kopiert</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Kopieren</span>
                    </>
                  )}
                </button>
              </div>
              <pre className="max-h-[470px] overflow-auto p-4 font-mono text-xs leading-relaxed text-slate-300">
                <code>
                  {activeFile.content.length === 0
                    ? '(Absichtlich leere Datei – deaktiviert GitHub-Jekyll)'
                    : activeFile.content.length > 24000
                    ? `${activeFile.content.slice(0, 24000)}\n\n… (Gekürzt für Vorschau – im ZIP ist die vollständige Datei mit ${activeFile.content.length.toLocaleString('de-DE')} Zeichen enthalten)`
                    : activeFile.content}
                </code>
              </pre>
            </>
          ) : (
            <div className="flex h-64 items-center justify-center p-6 text-sm text-slate-400">
              Keine Datei ausgewählt.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
