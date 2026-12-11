import { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, RefreshCw } from 'lucide-react';
import {
  AndroidAppConfig,
  DEFAULT_ANDROID_CONFIG,
  GitHubPagesConfig,
  HtmlSourceInfo,
  StudioSection,
  analyzeHtmlSource,
  isValidPackageId,
  isValidVersionName,
} from './types/android';
import { buildAndroidProjectZip } from './utils/androidProjectGenerator';
import { buildGitHubPagesZip } from './utils/githubPagesGenerator';
import { TopBar } from './components/TopBar';
import { WirelessQuickstart } from './components/WirelessQuickstart';
import { ConfiguratorPanel } from './components/ConfiguratorPanel';
import { PhonePreview } from './components/PhonePreview';
import { PackageInspector } from './components/PackageInspector';
import { UsbGuide } from './components/UsbGuide';
import { StandaloneAppView } from './components/StandaloneAppView';
import { OfflineIndicator } from './components/OfflineIndicator';

const DEFAULT_HTML_URL = '/assets/aistudio/Trainingslogger_edba494f.html';
const DEFAULT_HTML_FILENAME = 'Trainingslogger_edba494f.html';
const CONFIG_STORAGE_KEY = 'trainingslogger.studio.config.v1';
const GH_CONFIG_STORAGE_KEY = 'trainingslogger.studio.ghconfig.v1';

const MOBILE_NAV: { id: StudioSection; label: string }[] = [
  { id: 'quickstart', label: 'Schnellstart' },
  { id: 'configurator', label: 'Konfigurator' },
  { id: 'inspector', label: 'Paket-Inhalt' },
  { id: 'usb-guide', label: 'Anleitung' },
];

function shouldStartInPureAppMode(): boolean {
  if (typeof window === 'undefined') return false;
  const params = new URLSearchParams(window.location.search);
  if (params.get('studio') === '1') return false;
  if (params.get('app') === '1') return true;

  const isStandalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true;
  if (isStandalone) return true;

  const isTouchDevice =
    'ontouchstart' in window || (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0);
  const isMobileViewport = window.innerWidth < 768;
  return isTouchDevice && isMobileViewport;
}

function loadSavedConfig(): AndroidAppConfig {
  try {
    const raw = localStorage.getItem(CONFIG_STORAGE_KEY);
    if (!raw) return DEFAULT_ANDROID_CONFIG;
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_ANDROID_CONFIG,
      ...parsed,
      features: {
        ...DEFAULT_ANDROID_CONFIG.features,
        ...(parsed?.features ?? {}),
      },
    };
  } catch {
    return DEFAULT_ANDROID_CONFIG;
  }
}

function loadSavedGhConfig(): GitHubPagesConfig {
  try {
    const raw = localStorage.getItem(GH_CONFIG_STORAGE_KEY);
    if (!raw) return { username: '', repoName: 'trainingslogger' };
    const parsed = JSON.parse(raw);
    return {
      username: typeof parsed?.username === 'string' ? parsed.username : '',
      repoName: typeof parsed?.repoName === 'string' ? parsed.repoName : 'trainingslogger',
    };
  } catch {
    return { username: '', repoName: 'trainingslogger' };
  }
}

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export default function App() {
  const [pureAppMode] = useState<boolean>(shouldStartInPureAppMode);
  const [desktopPurePreview, setDesktopPurePreview] = useState<boolean>(false);
  const [activeSection, setActiveSection] = useState<StudioSection>('quickstart');
  const [config, setConfig] = useState<AndroidAppConfig>(loadSavedConfig);
  const [ghConfig, setGhConfig] = useState<GitHubPagesConfig>(loadSavedGhConfig);
  const [htmlSource, setHtmlSource] = useState<HtmlSourceInfo | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isExportingPwa, setIsExportingPwa] = useState(false);
  const [isExportingApk, setIsExportingApk] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 3400);
  }, []);

  const loadDefaultHtml = useCallback(async () => {
    setLoadError(null);
    try {
      const response = await fetch(DEFAULT_HTML_URL);
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const rawHtml = await response.text();
      setHtmlSource({
        filename: DEFAULT_HTML_FILENAME,
        rawHtml,
        byteSize: new Blob([rawHtml]).size,
        isCustom: false,
        analysis: analyzeHtmlSource(rawHtml),
      });
    } catch {
      setLoadError(
        'Die eingebettete Trainingslogger-HTML-Datei konnte nicht geladen werden. Bitte erneut versuchen oder eine lokale HTML-Datei auswählen.'
      );
    }
  }, []);

  useEffect(() => {
    if (!pureAppMode) {
      loadDefaultHtml();
    }
  }, [pureAppMode, loadDefaultHtml]);

  useEffect(() => {
    try {
      localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(config));
    } catch {
      // ignore storage quota errors
    }
  }, [config]);

  useEffect(() => {
    try {
      localStorage.setItem(GH_CONFIG_STORAGE_KEY, JSON.stringify(ghConfig));
    } catch {
      // ignore storage quota errors
    }
  }, [ghConfig]);

  const handleUploadHtml = useCallback(
    async (file: File) => {
      try {
        const rawHtml = await file.text();
        if (!/<html|<body|<script/i.test(rawHtml)) {
          showToast('Die gewählte Datei scheint keine gültige HTML-Datei zu sein.');
          return;
        }
        setHtmlSource({
          filename: file.name,
          rawHtml,
          byteSize: file.size,
          isCustom: true,
          analysis: analyzeHtmlSource(rawHtml),
        });
        showToast(`HTML-Quelle „${file.name}“ geladen.`);
      } catch {
        showToast('HTML-Datei konnte nicht gelesen werden.');
      }
    },
    [showToast]
  );

  const handleResetDefaults = useCallback(() => {
    setConfig(DEFAULT_ANDROID_CONFIG);
    showToast('Standard-Einstellungen wiederhergestellt.');
  }, [showToast]);

  const canExport =
    !!htmlSource &&
    config.appName.trim().length > 0 &&
    isValidPackageId(config.packageId) &&
    isValidVersionName(config.versionName);

  const handleExportGitHubPagesZip = useCallback(async () => {
    if (!htmlSource) return;
    setIsExportingPwa(true);
    try {
      const { blob, filename, fileCount } = await buildGitHubPagesZip(
        config,
        htmlSource,
        ghConfig
      );
      triggerBlobDownload(blob, filename);
      showToast(`${filename} (${fileCount} Dateien) für GitHub Pages heruntergeladen.`);
    } catch {
      showToast('PWA-ZIP-Erstellung fehlgeschlagen. Bitte erneut versuchen.');
    } finally {
      setIsExportingPwa(false);
    }
  }, [config, ghConfig, htmlSource, showToast]);

  const handleExportApkZip = useCallback(async () => {
    if (!htmlSource) return;
    if (!isValidPackageId(config.packageId)) {
      setActiveSection('configurator');
      showToast('Bitte zuerst eine gültige Android-Paket-ID eingeben (z. B. de.trainingslogger.app).');
      return;
    }
    if (!isValidVersionName(config.versionName)) {
      setActiveSection('configurator');
      showToast('Bitte zuerst einen gültigen Versionsnamen angeben (z. B. 1.0.0).');
      return;
    }

    setIsExportingApk(true);
    try {
      const { blob, filename, fileCount } = await buildAndroidProjectZip(config, htmlSource);
      triggerBlobDownload(blob, filename);
      showToast(`${filename} (${fileCount} Dateien) heruntergeladen.`);
    } catch {
      showToast('APK-ZIP-Erstellung fehlgeschlagen. Bitte erneut versuchen.');
    } finally {
      setIsExportingApk(false);
    }
  }, [config, htmlSource, showToast]);

  if (pureAppMode) {
    return <StandaloneAppView />;
  }

  if (desktopPurePreview) {
    return <StandaloneAppView onExitTestMode={() => setDesktopPurePreview(false)} />;
  }

  const enabledFeatureCount = Object.values(config.features).filter(Boolean).length;

  return (
    <div className="min-h-screen bg-[#090D16] text-slate-100">
      <TopBar
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        onExportZip={handleExportGitHubPagesZip}
        isExporting={isExportingPwa}
        canExport={canExport}
      />

      <div className="border-b border-slate-800/80 bg-[#0D1320] md:hidden">
        <nav
          aria-label="Mobile Navigation"
          className="mx-auto flex max-w-[1440px] items-center gap-1 overflow-x-auto px-4 py-2"
        >
          {MOBILE_NAV.map((item) => {
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveSection(item.id)}
                className={`min-h-[38px] rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'bg-slate-800 text-slate-100'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>
      </div>

      <main className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6 lg:px-8">
        <header className="mb-8 flex flex-col gap-3 border-b border-slate-800/80 pb-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-100 sm:text-3xl">
              {config.appName.trim() || 'Trainingslogger'} veröffentlichen &amp; teilen
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-slate-400">
              Öffentlicher Link ohne Login über GitHub Pages (100 % Offline-PWA für Android &amp; iOS) – jede Person speichert ihre Trainingsdaten privat auf dem eigenen Gerät.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-400 tabular-nums">
            <span className="font-mono text-slate-200">{config.packageId}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono">v{config.versionName} ({config.versionCode})</span>
            <span aria-hidden="true">·</span>
            <span>GitHub Pages PWA &amp; Android APK</span>
            <span aria-hidden="true">·</span>
            <span>{enabledFeatureCount}/5 Android-Funktionen</span>
          </div>
        </header>

        {loadError && (
          <div
            role="alert"
            className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-rose-500/40 bg-rose-950/30 px-4 py-3 text-sm text-rose-200"
          >
            <div className="flex items-center gap-2.5">
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" aria-hidden="true" />
              <span>{loadError}</span>
            </div>
            <button
              type="button"
              onClick={loadDefaultHtml}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-rose-500/50 px-3 py-1 text-xs font-medium text-rose-100 hover:bg-rose-500/20"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Erneut laden</span>
            </button>
          </div>
        )}

        {activeSection === 'quickstart' && (
          <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,1.25fr)_minmax(370px,0.75fr)]">
            <WirelessQuickstart
              config={config}
              ghConfig={ghConfig}
              onChangeGhConfig={setGhConfig}
              onNavigate={setActiveSection}
              onExportPwaZip={handleExportGitHubPagesZip}
              isExportingPwa={isExportingPwa}
              onExportApkZip={handleExportApkZip}
              isExportingApk={isExportingApk}
              canExport={canExport}
              onOpenPureApp={() => setDesktopPurePreview(true)}
              onNotify={showToast}
            />
            <div className="lg:sticky lg:top-20">
              <PhonePreview
                config={config}
                htmlSource={htmlSource}
                onNotify={showToast}
              />
            </div>
          </div>
        )}

        {activeSection === 'configurator' && (
          <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,1.2fr)_minmax(370px,0.8fr)]">
            <ConfiguratorPanel
              config={config}
              onChange={setConfig}
              onResetDefaults={handleResetDefaults}
              htmlSource={htmlSource}
              onUploadHtml={handleUploadHtml}
              onResetHtmlSource={loadDefaultHtml}
            />
            <div className="lg:sticky lg:top-20">
              <PhonePreview
                config={config}
                htmlSource={htmlSource}
                onNotify={showToast}
              />
            </div>
          </div>
        )}

        {activeSection === 'inspector' && (
          <PackageInspector
            config={config}
            ghConfig={ghConfig}
            htmlSource={htmlSource}
            onNotify={showToast}
          />
        )}

        {activeSection === 'usb-guide' && (
          <UsbGuide
            config={config}
            onExportPwaZip={handleExportGitHubPagesZip}
            isExportingPwa={isExportingPwa}
            onExportZip={handleExportApkZip}
            isExporting={isExportingApk}
            canExport={canExport}
            onNavigate={setActiveSection}
            onNotify={showToast}
          />
        )}
      </main>

      <OfflineIndicator />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 flex max-w-md items-center gap-2.5 rounded-lg border border-slate-700 bg-[#111827]/95 px-4 py-3 text-sm text-slate-100 shadow-2xl backdrop-blur-md"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-sky-400" aria-hidden="true" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
