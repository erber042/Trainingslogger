import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Maximize2, Minimize2, RotateCcw, Wifi, Battery, Signal } from 'lucide-react';
import { AndroidAppConfig, HtmlSourceInfo } from '../types/android';
import { injectAndroidBridge } from '../utils/androidProjectGenerator';
import { AppIconPreview } from './AppIconPreview';
import { PWAInstallButton } from './PWAInstallButton';

type PreviewMode = 'live' | 'splash' | 'homescreen';

interface PhonePreviewProps {
  config: AndroidAppConfig;
  htmlSource: HtmlSourceInfo | null;
  onNotify: (message: string) => void;
}

export const PhonePreview: React.FC<PhonePreviewProps> = ({
  config,
  htmlSource,
  onNotify,
}) => {
  const [mode, setMode] = useState<PreviewMode>('live');
  const [reloadNonce, setReloadNonce] = useState(0);
  const [fullscreen, setFullscreen] = useState(false);
  const [bridgeLog, setBridgeLog] = useState<string>(
    'Bereit – teste Übungen, Timer oder JSON-Export direkt im Android-Rahmen.'
  );
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const lastBackTapRef = useRef<number>(0);

  const previewHtml = useMemo(() => {
    if (!htmlSource) return '';
    return injectAndroidBridge(htmlSource.rawHtml, config, { previewMode: true });
  }, [htmlSource, config.appName, config.statusBarColor, config.features.nativeJsonBridge, config.features.keepScreenOn]);

  const blobUrl = useMemo(() => {
    if (!previewHtml) return '';
    const blob = new Blob([previewHtml], { type: 'text/html;charset=utf-8' });
    return URL.createObjectURL(blob);
  }, [previewHtml, reloadNonce]);

  useEffect(() => {
    return () => {
      if (blobUrl) URL.revokeObjectURL(blobUrl);
    };
  }, [blobUrl]);

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (!event.data || event.data.source !== 'trainingslogger-preview') return;
      if (event.data.type === 'json-export') {
        const name = event.data.detail?.filename || 'trainingslogger-backup.json';
        const msg = `Android-Bridge aktiv: Auf dem Handy öffnet sich der Speichern-Dialog für „${name}“.`;
        setBridgeLog(msg);
        onNotify(msg);
      } else if (event.data.type === 'back-result') {
        if (event.data.detail?.handled) {
          setBridgeLog('Zurück-Taste: Offener Dialog im Trainingslogger wurde geschlossen.');
        } else {
          const now = Date.now();
          if (now - lastBackTapRef.current < 2000) {
            lastBackTapRef.current = 0;
            setBridgeLog('Zurück-Taste (2×): Android-App würde jetzt sicher beendet.');
          } else {
            lastBackTapRef.current = now;
            setBridgeLog('Zurück-Taste: „Zum Beenden erneut drücken“ (Schutz vor versehentlichem Abbruch).');
          }
        }
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [onNotify]);

  const triggerBackTest = () => {
    if (mode !== 'live') {
      setMode('live');
      return;
    }
    if (!config.features.backButtonGuard) {
      setBridgeLog('Zurück-Taste-Schutz ist deaktiviert – App würde direkt geschlossen.');
      return;
    }
    iframeRef.current?.contentWindow?.postMessage(
      { source: 'trainingslogger-studio', action: 'simulate-back' },
      '*'
    );
  };

  const statusBarBg = config.features.darkSystemBars ? config.statusBarColor : '#1E293B';
  const navBarBg = config.features.darkSystemBars ? config.backgroundColor : '#0F172A';

  return (
    <>
      <div className="flex flex-col rounded-xl border border-slate-800/90 bg-[#111827] p-6 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-semibold text-slate-100">
              Live-App-Vorschau
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Original-HTML im Android-Viewport · 390 × 844 dp
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Vorschaumodus"
            className="inline-flex rounded-lg border border-slate-800 bg-[#090D16] p-1"
          >
            {(
              [
                { id: 'live', label: 'Live-App' },
                { id: 'splash', label: 'Splash' },
                { id: 'homescreen', label: 'Icon' },
              ] as const
            ).map((tab) => {
              const active = mode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setMode(tab.id)}
                  className={`min-h-[34px] rounded-md px-3 text-xs font-medium transition-colors whitespace-nowrap ${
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
        </div>

        {/* Realistic Android Device Shell */}
        <div className="mt-6 flex flex-col items-center">
          <div className="relative w-full max-w-[366px] overflow-hidden rounded-[36px] border-[6px] border-slate-800 bg-[#04060F] shadow-2xl">
            {/* Android Status Bar */}
            <div
              style={{ backgroundColor: statusBarBg }}
              className="flex h-8 items-center justify-between px-5 text-[11px] font-medium tabular-nums text-slate-100 select-none"
            >
              <span>09:41</span>
              <span
                aria-hidden="true"
                className="h-3.5 w-3.5 rounded-full bg-black/80 ring-1 ring-slate-700/70"
              />
              <div className="flex items-center gap-1.5 text-slate-200">
                <Signal className="h-3 w-3" aria-hidden="true" />
                <Wifi className="h-3 w-3" aria-hidden="true" />
                <Battery className="h-3.5 w-3.5" aria-hidden="true" />
              </div>
            </div>

            {/* Device Viewport */}
            <div className="relative h-[620px] w-full bg-[#04060F]">
              {mode === 'live' && (
                blobUrl ? (
                  <iframe
                    ref={iframeRef}
                    title={`${config.appName} Live-Vorschau`}
                    src={blobUrl}
                    sandbox="allow-scripts allow-same-origin allow-downloads allow-forms allow-modals"
                    className="h-full w-full border-0 bg-[#04060F]"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center p-6 text-center text-sm text-slate-400">
                    Lade Trainingslogger-Vorschau…
                  </div>
                )
              )}

              {mode === 'splash' && (
                <div
                  style={{ backgroundColor: config.backgroundColor }}
                  className="flex h-full flex-col items-center justify-center p-8 text-center"
                >
                  <AppIconPreview config={config} size={108} shapeOverride="squircle" />
                  <p className="mt-6 font-display text-lg font-semibold tracking-wide text-slate-100">
                    {config.appName || 'Trainingslogger'}
                  </p>
                  <p className="mt-1 font-mono text-xs text-slate-400">
                    {config.features.splashScreen
                      ? 'Android 12+ Splash-Screen aktiv'
                      : 'Splash-Screen deaktiviert'}
                  </p>
                </div>
              )}

              {mode === 'homescreen' && (
                <div className="flex h-full flex-col justify-between bg-gradient-to-b from-[#0C1426] via-[#09101D] to-[#050811] p-6">
                  <div className="mt-8 text-center">
                    <p className="font-display text-4xl font-semibold tabular-nums text-slate-100">
                      09:41
                    </p>
                    <p className="mt-1 text-xs text-slate-400">Dienstag, 1. Dezember</p>
                  </div>

                  <div className="grid grid-cols-4 gap-4 pb-8">
                    <button
                      type="button"
                      onClick={() => setMode('live')}
                      className="group flex flex-col items-center gap-1.5 text-center"
                    >
                      <div className="transition-transform group-hover:scale-105">
                        <AppIconPreview config={config} size={56} />
                      </div>
                      <span className="max-w-[74px] truncate text-[11px] font-medium text-slate-100">
                        {config.appName || 'Trainingslogger'}
                      </span>
                    </button>

                    {['Kalender', 'Uhr', 'Dateien'].map((label) => (
                      <div
                        key={label}
                        className="flex flex-col items-center gap-1.5 opacity-45"
                        aria-hidden="true"
                      >
                        <div className="h-14 w-14 rounded-2xl border border-slate-700/60 bg-slate-800/70" />
                        <span className="text-[11px] text-slate-400">{label}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Android System Navigation Bar */}
            <div
              style={{ backgroundColor: navBarBg }}
              className="flex h-10 items-center justify-center gap-10 border-t border-white/5 px-6"
            >
              <button
                type="button"
                onClick={triggerBackTest}
                title="Android Zurück-Taste testen"
                aria-label="Android Zurück-Taste testen"
                className="flex h-8 w-10 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-white/10 hover:text-slate-100"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setMode('homescreen')}
                title="Startbildschirm anzeigen"
                aria-label="Startbildschirm anzeigen"
                className="h-1.5 w-20 rounded-full bg-slate-500/70 transition-colors hover:bg-slate-300"
              />
              <button
                type="button"
                onClick={() => setReloadNonce((n) => n + 1)}
                title="Vorschau neu laden"
                aria-label="Vorschau neu laden"
                className="flex h-8 w-10 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-white/10 hover:text-slate-100"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Quiet Bridge Feedback & Secondary Controls */}
          <p className="mt-4 max-w-[366px] text-center text-xs leading-relaxed text-slate-400">
            {bridgeLog}
          </p>

          <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => setFullscreen(true)}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-slate-700 bg-[#090D16] px-4 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-slate-500 hover:text-white whitespace-nowrap"
            >
              <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Vollbild testen</span>
            </button>
            <PWAInstallButton variant="secondary" showFallbackAction />
          </div>
        </div>
      </div>

      {/* Fullscreen Live Trainingslogger Modal */}
      {fullscreen && blobUrl && (
        <div
          className="fixed inset-0 z-50 flex flex-col bg-[#04060F]"
          role="dialog"
          aria-modal="true"
          aria-label={`${config.appName} Vollbild-Vorschau`}
        >
          <div className="flex h-12 items-center justify-between border-b border-slate-800 bg-[#090D16] px-4">
            <span className="font-display text-sm font-semibold text-slate-100">
              {config.appName} – Vollbild-Test
            </span>
            <button
              type="button"
              onClick={() => setFullscreen(false)}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800"
            >
              <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Schließen</span>
            </button>
          </div>
          <iframe
            title={`${config.appName} Vollbild`}
            src={blobUrl}
            sandbox="allow-scripts allow-same-origin allow-downloads allow-forms allow-modals"
            className="h-full w-full flex-1 border-0 bg-[#04060F]"
          />
        </div>
      )}
    </>
  );
};
