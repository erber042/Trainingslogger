import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Globe,
  ImageDown,
  Loader2,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import {
  AndroidAppConfig,
  GitHubPagesConfig,
  StudioSection,
  slugifyAppName,
} from '../types/android';
import { buildGitHubPagesUrl } from '../utils/githubPagesGenerator';

interface WirelessQuickstartProps {
  config: AndroidAppConfig;
  ghConfig: GitHubPagesConfig;
  onChangeGhConfig: (next: GitHubPagesConfig) => void;
  onNavigate: (section: StudioSection) => void;
  onExportPwaZip: () => void;
  isExportingPwa: boolean;
  onExportApkZip: () => void;
  isExportingApk: boolean;
  canExport: boolean;
  onOpenPureApp: () => void;
  onNotify: (message: string) => void;
}

const GH_STEPS_STORAGE_KEY = 'trainingslogger.studio.ghsteps.v1';

export const WirelessQuickstart: React.FC<WirelessQuickstartProps> = ({
  config,
  ghConfig,
  onChangeGhConfig,
  onNavigate,
  onExportPwaZip,
  isExportingPwa,
  onExportApkZip,
  isExportingApk,
  canExport,
  onOpenPureApp,
  onNotify,
}) => {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);
  const [doneSteps, setDoneSteps] = useState<Record<string, boolean>>(() => {
    try {
      const raw = localStorage.getItem(GH_STEPS_STORAGE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(GH_STEPS_STORAGE_KEY, JSON.stringify(doneSteps));
    } catch {
      // ignore storage errors
    }
  }, [doneSteps]);

  const slug = slugifyAppName(config.appName);
  const effectiveRepo = ghConfig.repoName.trim() || slug;
  const computedPublicUrl = buildGitHubPagesUrl(ghConfig, config.appName);
  const fallbackPreviewUrl =
    typeof window !== 'undefined' ? `${window.location.origin}/?app=1` : 'https://example.com/';
  const qrTargetUrl = computedPublicUrl || fallbackPreviewUrl;
  const hasPublicUrl = !!computedPublicUrl;

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(qrTargetUrl, {
      width: 480,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#04060F',
        light: '#FFFFFF',
      },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });

    return () => {
      active = false;
    };
  }, [qrTargetUrl]);

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(qrTargetUrl);
      setCopied(true);
      onNotify('Link in die Zwischenablage kopiert.');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      onNotify('Kopieren fehlgeschlagen.');
    }
  };

  const handleDownloadQrPng = () => {
    if (!qrDataUrl) return;
    const link = document.createElement('a');
    link.href = qrDataUrl;
    link.download = `${slug}-qr-code.png`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    onNotify('QR-Code als PNG heruntergeladen.');
  };

  const toggleStep = (id: string) => {
    setDoneSteps((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const publishSteps = [
    {
      id: 'pub-1',
      title: 'Änderungen hier in AI Studio an GitHub senden (Push)',
      body: 'Klicke oben in der AI-Studio-Oberfläche auf das GitHub-Symbol und übertrage die neuen Dateien (inklusive automatischem Veröffentlichungs-Workflow) in dein Repository.',
    },
    {
      id: 'pub-2',
      title: `Auf GitHub prüfen, ob „${effectiveRepo}“ öffentlich (Public) ist`,
      body: 'Öffne dein Repository auf github.com. Für kostenloses GitHub Pages ohne Login muss es auf „Public“ stehen (änderbar unter Settings → General → ganz unten „Change visibility“).',
    },
    {
      id: 'pub-3',
      title: 'GitHub Pages auf „GitHub Actions“ umstellen (einmalig)',
      body: 'Klicke im Repository oben auf „Settings“ → links auf „Pages“ → wähle unter „Build and deployment → Source“ den Eintrag „GitHub Actions“. Fertig – GitHub startet den Deploy danach automatisch.',
    },
    {
      id: 'pub-4',
      title: 'Ca. 30–60 Sekunden warten, Link öffnen & teilen',
      body: 'Sobald im Reiter „Actions“ ein grüner Haken erscheint, steht oben unter „Settings → Pages“ dein öffentlicher Link. Auf Handy und PC öffnet sich dort immer direkt der reine Trainingslogger mit „App installieren“-Button.',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Primary Public Sharing Card: Automatic GitHub Pages PWA */}
      <section className="rounded-xl border border-slate-800/90 bg-[#111827] p-6 sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="font-display text-xl font-semibold text-slate-100">
              Automatisch live über GitHub Pages (direkt aus AI Studio)
            </h2>
            <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-slate-400">
              Der automatische Veröffentlichungs-Workflow ist bereits in diesem Projekt eingerichtet. Nach dem Push aus AI Studio und einem Klick in GitHub erscheint auf deinem öffentlichen Link für Handy und PC immer direkt der reine <strong className="font-medium text-slate-200">{config.appName || 'Trainingslogger'}</strong> – ohne Login und 100 % als Offline-App installierbar.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenPureApp}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-sky-400 px-4 py-2 text-sm font-semibold text-slate-950 transition-colors hover:bg-sky-300 whitespace-nowrap"
            >
              <ExternalLink className="h-4 w-4" aria-hidden="true" />
              <span>Reine App hier testen</span>
            </button>
            <button
              type="button"
              onClick={onExportPwaZip}
              disabled={!canExport || isExportingPwa}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-slate-700 bg-[#090D16] px-3.5 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-slate-500 hover:text-white disabled:opacity-45 whitespace-nowrap"
            >
              {isExportingPwa ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{isExportingPwa ? 'Erstelle Paket…' : 'Manuelles PWA-ZIP'}</span>
            </button>
          </div>
        </div>

        {/* GitHub URL Builder + Scannable QR Code */}
        <div className="mt-7 grid grid-cols-1 items-start gap-7 border-t border-slate-800/80 pt-6 md:grid-cols-[216px_minmax(0,1fr)]">
          <div className="flex flex-col items-center">
            <div className="flex h-[216px] w-[216px] items-center justify-center rounded-xl bg-white p-3 shadow-lg">
              {qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  alt={`QR-Code für ${qrTargetUrl}`}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-contain"
                />
              ) : (
                <span className="text-xs text-slate-500">QR-Code wird erzeugt…</span>
              )}
            </div>
            <button
              type="button"
              onClick={handleDownloadQrPng}
              disabled={!qrDataUrl}
              className="mt-3 inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-[#090D16] px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:border-slate-500 hover:text-white disabled:opacity-40 whitespace-nowrap"
            >
              <ImageDown className="h-3.5 w-3.5" aria-hidden="true" />
              <span>QR-Code als PNG laden</span>
            </button>
          </div>

          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="gh-user" className="block text-xs font-medium text-slate-300">
                  Dein GitHub-Benutzername
                </label>
                <input
                  id="gh-user"
                  type="text"
                  value={ghConfig.username}
                  onChange={(e) =>
                    onChangeGhConfig({ ...ghConfig, username: e.target.value })
                  }
                  placeholder="z. B. maxmustermann"
                  className="mt-1.5 w-full rounded-lg border border-slate-700/90 bg-[#090D16] px-3 py-2 font-mono text-sm text-slate-100 placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="gh-repo" className="block text-xs font-medium text-slate-300">
                  Repository-Name
                </label>
                <input
                  id="gh-repo"
                  type="text"
                  value={ghConfig.repoName}
                  onChange={(e) =>
                    onChangeGhConfig({ ...ghConfig, repoName: e.target.value })
                  }
                  placeholder={slug}
                  className="mt-1.5 w-full rounded-lg border border-slate-700/90 bg-[#090D16] px-3 py-2 font-mono text-sm text-slate-100 placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <span className="block text-xs font-medium text-slate-300">
                {hasPublicUrl
                  ? 'Dein öffentlicher Link zum Teilen (im QR-Code aktiv)'
                  : 'Aktueller QR-Link (trage oben deinen GitHub-Namen für deinen öffentlichen Link ein)'}
              </span>
              <div className="mt-1.5 flex flex-col gap-2 sm:flex-row">
                <div className="flex min-w-0 flex-1 items-center gap-2 rounded-lg border border-slate-800 bg-[#090D16] px-3 py-2.5">
                  <Globe
                    className={`h-4 w-4 shrink-0 ${
                      hasPublicUrl ? 'text-emerald-400' : 'text-slate-500'
                    }`}
                    aria-hidden="true"
                  />
                  <span className="truncate font-mono text-xs text-slate-200">
                    {qrTargetUrl}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleCopyUrl}
                  className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-[#090D16] px-3.5 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-slate-500 hover:text-white whitespace-nowrap shrink-0"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                      <span>Kopiert</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Link kopieren</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            <div className="flex items-start gap-2.5 text-xs leading-relaxed text-slate-400">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
              <span>
                <strong className="font-medium text-slate-200">Privat pro Gerät:</strong> Alle Personen, die diesen Link öffnen, speichern ihre eigenen Übungen, Pläne und Historien ausschließlich lokal auf dem eigenen Smartphone – komplett offline und ohne Konto.
              </span>
            </div>
          </div>
        </div>

        {/* 4-Step GitHub Pages Checklist */}
        <div className="mt-7 border-t border-slate-800/80 pt-6">
          <h3 className="font-display text-base font-semibold text-slate-100">
            So geht es nach dem Erstellen deines GitHub-Repositories weiter
          </h3>
          <ol className="mt-4 divide-y divide-slate-800/70">
            {publishSteps.map((step, index) => {
              const checked = !!doneSteps[step.id];
              return (
                <li key={step.id} className="py-3 first:pt-1 last:pb-0">
                  <button
                    type="button"
                    onClick={() => toggleStep(step.id)}
                    className="flex w-full items-start gap-3.5 text-left group"
                  >
                    <span
                      className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border font-mono text-xs tabular-nums transition-colors ${
                        checked
                          ? 'border-emerald-500 bg-emerald-500/20 text-emerald-300'
                          : 'border-slate-700 bg-[#090D16] text-slate-400 group-hover:border-slate-500'
                      }`}
                    >
                      {checked ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : index + 1}
                    </span>
                    <div className="min-w-0">
                      <p
                        className={`text-sm font-medium ${
                          checked ? 'text-slate-400 line-through' : 'text-slate-100'
                        }`}
                      >
                        {step.title}
                      </p>
                      <p className="mt-0.5 text-xs leading-relaxed text-slate-400">{step.body}</p>
                    </div>
                  </button>
                </li>
              );
            })}
          </ol>
        </div>
      </section>

      {/* Secondary Option: Native Android APK */}
      <section className="rounded-xl border border-slate-800/90 bg-[#111827] p-6 sm:p-7">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="font-display text-lg font-semibold text-slate-100">
              Zusätzlich verfügbar: Eigenständige Android-APK zum Verschicken
            </h3>
            <p className="mt-1 max-w-2xl text-sm text-slate-400">
              Falls du zusätzlich eine native <code className="font-mono text-slate-200">.apk</code>-Datei erstellen und z. B. per WhatsApp verschicken möchtest, bleibt der komplette Kotlin-Android-Export mit GitHub-Actions-Build jederzeit verfügbar.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onExportApkZip}
              disabled={!canExport || isExportingApk}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-slate-700 bg-[#090D16] px-4 py-2 text-xs font-medium text-slate-100 transition-colors hover:border-slate-500 hover:text-white disabled:opacity-45 whitespace-nowrap"
            >
              {isExportingApk ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{isExportingApk ? 'Erstelle APK-ZIP…' : 'Android-APK-ZIP laden'}</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('usb-guide')}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-slate-400 transition-colors hover:text-slate-100 whitespace-nowrap"
            >
              <Smartphone className="h-3.5 w-3.5" aria-hidden="true" />
              <span>APK- &amp; USB-Anleitung</span>
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
