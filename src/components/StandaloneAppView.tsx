import React, { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { OfflineIndicator } from './OfflineIndicator';

const APP_HTML_PATH = '/assets/aistudio/Trainingslogger_edba494f.html';

interface StandaloneAppViewProps {
  onExitTestMode?: () => void;
}

export const StandaloneAppView: React.FC<StandaloneAppViewProps> = ({ onExitTestMode }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [showManualGuide, setShowManualGuide] = useState(false);

  const showInstallBar = (!isInstalled && !bannerDismissed) || !!onExitTestMode;

  const handleInstallClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (accepted) {
        setBannerDismissed(true);
      }
      return;
    }
    setShowManualGuide(true);
  };

  return (
    <div className="flex h-dvh w-screen flex-col overflow-hidden bg-[#04060F]">
      {showInstallBar && (
        <div className="flex h-11 shrink-0 items-center justify-between gap-3 border-b border-sky-400/20 bg-[#070B18] px-3.5">
          <div className="flex min-w-0 items-center gap-2 text-xs text-slate-200">
            <Smartphone className="h-4 w-4 shrink-0 text-sky-400" aria-hidden="true" />
            <span className="truncate font-medium">
              Als Offline-App auf dem Startbildschirm speichern
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {onExitTestMode && (
              <button
                type="button"
                onClick={onExitTestMode}
                className="inline-flex h-8 items-center rounded-md border border-slate-700 px-2.5 text-xs font-medium text-slate-200 hover:border-slate-500 hover:text-white whitespace-nowrap"
              >
                Zurück zum Studio
              </button>
            )}
            {!isInstalled && !bannerDismissed && (
              <>
                <button
                  type="button"
                  onClick={handleInstallClick}
                  className="inline-flex h-8 items-center gap-1.5 rounded-md bg-sky-400 px-3 text-xs font-semibold text-slate-950 transition-colors hover:bg-sky-300 whitespace-nowrap"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Installieren</span>
                </button>
                <button
                  type="button"
                  onClick={() => setBannerDismissed(true)}
                  aria-label="Hinweis ausblenden"
                  className="flex h-8 w-8 items-center justify-center rounded-md text-slate-400 hover:bg-slate-800 hover:text-slate-100"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </>
            )}
          </div>
        </div>
      )}

      <iframe
        src={APP_HTML_PATH}
        title="Trainingslogger"
        className="h-full w-full flex-1 border-0 bg-[#04060F]"
      />

      <OfflineIndicator />

      {showManualGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="mobile-install-guide-title"
          onClick={() => setShowManualGuide(false)}
        >
          <div
            className="w-full max-w-sm rounded-xl border border-slate-800 bg-[#111827] p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <h2
                id="mobile-install-guide-title"
                className="font-display text-lg font-semibold text-slate-100"
              >
                {isIOS ? 'Auf iPhone installieren' : 'Auf Android installieren'}
              </h2>
              <button
                type="button"
                onClick={() => setShowManualGuide(false)}
                aria-label="Schließen"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-slate-100"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            {isIOS ? (
              <ol className="mt-3.5 space-y-2 text-sm leading-relaxed text-slate-300">
                <li>1. Tippe in Safari unten auf das Teilen-Symbol.</li>
                <li>2. Wähle „Zum Home-Bildschirm“.</li>
                <li>3. Tippe oben rechts auf „Hinzufügen“.</li>
              </ol>
            ) : (
              <div className="mt-3.5 space-y-3 text-sm leading-relaxed text-slate-300">
                <ol className="space-y-2">
                  <li>1. Tippe oben rechts in Chrome auf das Menü (⋮).</li>
                  <li>2. Wähle „Zum Startbildschirm hinzufügen“.</li>
                  <li>3. Tippe auf „Installieren“ – oder, falls Chrome „Diese App kann nicht installiert werden“ meldet, wähle stattdessen „Verknüpfung erstellen“.</li>
                </ol>
                <p className="border-t border-slate-800 pt-2.5 text-xs text-slate-400">
                  Hintergrund: Auf passwort- oder Google-Login-geschützten Vorschau-Adressen blockiert Android manchmal den WebAPK-Installer. „Verknüpfung erstellen“ oder der echte APK-Build über GitHub Actions funktioniert immer.
                </p>
              </div>
            )}
            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setShowManualGuide(false)}
                className="inline-flex min-h-[40px] items-center rounded-lg bg-sky-400 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-300"
              >
                Alles klar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
