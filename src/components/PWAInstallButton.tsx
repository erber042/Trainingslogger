import React, { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'primary' | 'secondary';
  showFallbackAction?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'secondary',
  showFallbackAction = false,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const buttonClass =
    variant === 'primary'
      ? 'inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-sky-400 px-4 py-2 text-sm font-semibold text-slate-950 transition-colors hover:bg-sky-300 whitespace-nowrap shrink-0'
      : 'inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-slate-700 bg-slate-900/70 px-4 py-2 text-sm font-medium text-slate-200 transition-colors hover:border-slate-500 hover:text-white whitespace-nowrap shrink-0';

  if (isInstallable) {
    return (
      <button type="button" onClick={install} className={buttonClass}>
        <Download className="h-4 w-4" aria-hidden="true" />
        <span>Als Offline-App installieren</span>
      </button>
    );
  }

  if (isIOS || showFallbackAction) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowGuide(true)}
          className={buttonClass}
        >
          <Smartphone className="h-4 w-4" aria-hidden="true" />
          <span>{isIOS ? 'Auf iOS installieren' : 'PWA-Installationshinweis'}</span>
        </button>

        {showGuide && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm"
            role="dialog"
            aria-modal="true"
            aria-labelledby="pwa-guide-title"
            onClick={() => setShowGuide(false)}
          >
            <div
              className="w-full max-w-md rounded-xl border border-slate-800 bg-[#111827] p-6 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-4">
                <h3
                  id="pwa-guide-title"
                  className="font-display text-lg font-semibold text-slate-100"
                >
                  {isIOS ? 'Auf iPhone / iPad installieren' : 'Direkt im Android-Browser installieren'}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowGuide(false)}
                  aria-label="Schließen"
                  className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-slate-100"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
              {isIOS ? (
                <ol className="mt-4 space-y-2.5 text-sm leading-relaxed text-slate-300">
                  <li>1. Tippe in Safari unten auf das Teilen-Symbol.</li>
                  <li>2. Scrolle nach unten und wähle „Zum Home-Bildschirm“.</li>
                  <li>3. Bestätige oben rechts mit „Hinzufügen“.</li>
                </ol>
              ) : (
                <ol className="mt-4 space-y-2.5 text-sm leading-relaxed text-slate-300">
                  <li>1. Öffne die geteilte App-Adresse im Chrome-Browser auf deinem Android-Handy.</li>
                  <li>2. Tippe oben rechts auf das Drei-Punkte-Menü von Chrome.</li>
                  <li>3. Wähle „App installieren“ oder „Zum Startbildschirm hinzufügen“.</li>
                </ol>
              )}
              <div className="mt-6 flex justify-end">
                <button
                  type="button"
                  onClick={() => setShowGuide(false)}
                  className="inline-flex min-h-[40px] items-center rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-200 hover:bg-slate-800"
                >
                  Verstanden
                </button>
              </div>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
