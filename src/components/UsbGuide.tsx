import React, { useEffect, useState } from 'react';
import { Check, Copy, Download, QrCode, Smartphone, Terminal, Usb } from 'lucide-react';
import { AndroidAppConfig, StudioSection, slugifyAppName } from '../types/android';
import { PWAInstallButton } from './PWAInstallButton';

interface UsbGuideProps {
  config: AndroidAppConfig;
  onExportPwaZip: () => void;
  isExportingPwa: boolean;
  onExportZip: () => void;
  isExporting: boolean;
  canExport: boolean;
  onNavigate: (section: StudioSection) => void;
  onNotify: (message: string) => void;
}

type BuildMethod = 'github' | 'android-studio';
type TransferMethod = 'wireless-apk' | 'mtp' | 'adb';

const CHECKLIST_STORAGE_KEY = 'trainingslogger.studio.checklist.v2';

export const UsbGuide: React.FC<UsbGuideProps> = ({
  config,
  onExportPwaZip,
  isExportingPwa,
  onExportZip,
  isExporting,
  canExport,
  onNavigate,
  onNotify,
}) => {
  const [buildMethod, setBuildMethod] = useState<BuildMethod>('github');
  const [transferMethod, setTransferMethod] = useState<TransferMethod>('wireless-apk');
  const [copiedCmd, setCopiedCmd] = useState<string | null>(null);
  const [doneSteps, setDoneSteps] = useState<Record<string, boolean>>(() => {
    try {
      const raw = localStorage.getItem(CHECKLIST_STORAGE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(CHECKLIST_STORAGE_KEY, JSON.stringify(doneSteps));
    } catch {
      // ignore storage quota errors
    }
  }, [doneSteps]);

  const slug = slugifyAppName(config.appName);
  const apkFileName = `${slug}-v${config.versionName.trim() || '1.0.0'}.apk`;
  const adbInstallCommand = `adb install -r "${apkFileName}"`;
  const adbCheckCommand = 'adb devices';

  const toggleStep = (id: string) => {
    setDoneSteps((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const copyCommand = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedCmd(id);
      onNotify('Befehl kopiert.');
      setTimeout(() => setCopiedCmd((prev) => (prev === id ? null : prev)), 2000);
    } catch {
      onNotify('Kopieren fehlgeschlagen.');
    }
  };

  const buildSteps =
    buildMethod === 'github'
      ? [
          {
            id: 'gh-1',
            title: 'Android-Projekt-ZIP herunterladen & entpacken',
            body: 'Lade oben dein fertiges Projekt-ZIP herunter und entpacke den Ordner.',
          },
          {
            id: 'gh-2',
            title: 'Kostenloses GitHub-Repository anlegen & Dateien hochladen',
            body: 'Öffne github.com/new, erstelle ein neues (gern privates) Repository und lade den Inhalt des entpackten Ordners inklusive „.github/workflows“ hoch.',
          },
          {
            id: 'gh-3',
            title: 'Automatischen APK-Build in GitHub Actions abwarten',
            body: 'Öffne im Repository den Reiter „Actions“ → „Android APK bauen“. Nach ca. 2 Minuten steht deine fertige APK unter „Artifacts“ bereit.',
          },
        ]
      : [
          {
            id: 'as-1',
            title: 'Android-Projekt-ZIP herunterladen & entpacken',
            body: 'Lade oben dein Projekt-ZIP herunter und entpacke es in einen lokalen Ordner.',
          },
          {
            id: 'as-2',
            title: 'Projekt in Android Studio öffnen',
            body: 'Starte Android Studio, wähle „Open“ und warte kurz, bis Gradle synchronisiert hat.',
          },
          {
            id: 'as-3',
            title: 'APK erstellen',
            body: 'Wähle „Build -> Build Bundle(s) / APK(s) -> Build APK(s)“. Die fertige Datei liegt unter app/build/outputs/apk/debug/app-debug.apk.',
          },
        ];

  const transferSteps =
    transferMethod === 'wireless-apk'
      ? [
          {
            id: 'wl-1',
            title: 'GitHub-Download direkt im Handy-Browser öffnen (kein USB nötig)',
            body: 'Öffne dein GitHub-Repository direkt auf deinem Android-Handy (oder sende dir die fertige APK per Cloud/Messenger) und lade das Build-Artifact herunter.',
          },
          {
            id: 'wl-2',
            title: `ZIP entpacken & „${apkFileName}“ antippen`,
            body: `Tippe in der Android-Dateien-App auf das heruntergeladene GitHub-Artifact, um „${apkFileName}“ zu entpacken, und tippe anschließend auf die APK-Datei.`,
          },
          {
            id: 'wl-3',
            title: 'Installation bestätigen',
            body: 'Erlaube bei der ersten Nachfrage einmalig „Aus dieser Quelle zulassen“ und tippe auf „Installieren“.',
          },
        ]
      : transferMethod === 'mtp'
      ? [
          {
            id: 'mtp-1',
            title: 'Handy per USB-Kabel verbinden & Dateiübertragung aktivieren',
            body: 'Schließe dein Smartphone per USB an den PC an, ziehe am Handy die Statusleiste herunter und wähle „Dateiübertragung“.',
          },
          {
            id: 'mtp-2',
            title: `APK in den Handy-Ordner „Download“ kopieren`,
            body: `Öffne dein Smartphone am PC im Datei-Explorer und kopiere „${apkFileName}“ in den Ordner „Download“.`,
          },
          {
            id: 'mtp-3',
            title: 'Am Handy antippen und installieren',
            body: `Öffne die Dateien-App, tippe in „Download“ auf „${apkFileName}“ und bestätige die Installation.`,
          },
        ]
      : [
          {
            id: 'adb-1',
            title: 'USB-Debugging am Handy einschalten',
            body: 'Einstellungen -> Über das Telefon -> 7× auf „Build-Nummer“ tippen -> danach in Entwickleroptionen „USB-Debugging“ einschalten.',
          },
          {
            id: 'adb-2',
            title: 'USB-Verbindung prüfen',
            body: 'Handy per USB anschließen, Fingerabdruck-Nachfrage bestätigen und im Terminal prüfen:',
            commandId: 'adb-devices',
            command: adbCheckCommand,
          },
          {
            id: 'adb-3',
            title: 'APK direkt per ADB installieren',
            body: `Installiert bzw. aktualisiert ${config.appName} (${config.packageId}) direkt aufs Handy – Trainingsdaten bleiben erhalten.`,
            commandId: 'adb-install',
            command: adbInstallCommand,
          },
        ];

  return (
    <div className="space-y-6">
      {/* Option 1: Public GitHub Pages PWA (Recommended for self & sharing) */}
      <section className="rounded-xl border border-slate-800/90 bg-[#111827] p-6 sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="font-display text-xl font-semibold text-slate-100">
              Weg 1 (Empfohlen · für dich &amp; andere): Öffentlicher Link über GitHub Pages
            </h2>
            <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-slate-400">
              Das fertige GitHub-Pages-PWA-Paket läuft kostenlos ohne Google-Login und ohne Build-Schritt. Android Chrome und iOS installieren den Trainingslogger direkt als vollwertige Offline-App – jede Person speichert ihre Daten privat auf dem eigenen Smartphone.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onExportPwaZip}
              disabled={!canExport || isExportingPwa}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-sky-400 px-4 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-sky-300 disabled:opacity-45 whitespace-nowrap"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>{isExportingPwa ? 'Erstelle Paket…' : 'GitHub-Pages-ZIP laden'}</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('quickstart')}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-slate-700 bg-[#090D16] px-4 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-slate-500 hover:text-white whitespace-nowrap"
            >
              <QrCode className="h-4 w-4" aria-hidden="true" />
              <span>QR-Code &amp; Checkliste</span>
            </button>
            <PWAInstallButton variant="secondary" showFallbackAction />
          </div>
        </div>
      </section>

      {/* Option 2 & 3: Standalone APK (Wireless or USB) */}
      <section className="rounded-xl border border-slate-800/90 bg-[#111827] p-6 sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="font-display text-xl font-semibold text-slate-100">
              Weg 2 (Eigenständige APK · kabellos oder per USB)
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              Für eine echte Android-APK mit nativem Speicherdialog und Zurück-Taste-Schutz – funktioniert ebenfalls komplett ohne USB-Kabel.
            </p>
          </div>
          <button
            type="button"
            onClick={onExportZip}
            disabled={!canExport || isExporting}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-slate-700 bg-[#090D16] px-4 py-2 text-xs font-semibold text-slate-100 transition-colors hover:border-slate-500 disabled:opacity-45 whitespace-nowrap shrink-0"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>{isExporting ? 'Erstelle ZIP…' : 'Android-ZIP laden'}</span>
          </button>
        </div>

        {/* Step A: Build APK */}
        <div className="mt-7 border-t border-slate-800/80 pt-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-100">
                Schritt 1: APK-Datei erzeugen
              </h3>
              <p className="mt-0.5 text-xs text-slate-400">
                GitHub Actions baut deine APK kostenlos online – ohne Software-Installation.
              </p>
            </div>
            <div className="inline-flex rounded-lg border border-slate-800 bg-[#090D16] p-1">
              <button
                type="button"
                onClick={() => setBuildMethod('github')}
                className={`min-h-[36px] rounded-md px-3.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  buildMethod === 'github'
                    ? 'bg-slate-800 text-slate-100'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                GitHub Actions (ohne PC-Setup)
              </button>
              <button
                type="button"
                onClick={() => setBuildMethod('android-studio')}
                className={`min-h-[36px] rounded-md px-3.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  buildMethod === 'android-studio'
                    ? 'bg-slate-800 text-slate-100'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Android Studio lokal
              </button>
            </div>
          </div>

          <ol className="mt-5 divide-y divide-slate-800/70">
            {buildSteps.map((step, index) => {
              const checked = !!doneSteps[step.id];
              return (
                <li key={step.id} className="py-3.5 first:pt-1 last:pb-0">
                  <button
                    type="button"
                    onClick={() => toggleStep(step.id)}
                    className="flex w-full items-start gap-3.5 text-left group"
                  >
                    <span
                      className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border text-xs font-mono tabular-nums transition-colors ${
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

        {/* Step B: Transfer to Phone (Wireless first, USB optional) */}
        <div className="mt-7 border-t border-slate-800/80 pt-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-100">
                Schritt 2: APK aufs Handy installieren
              </h3>
              <p className="mt-0.5 text-xs text-slate-400">
                Standardmäßig komplett kabellos – USB-Optionen bleiben jederzeit wählbar.
              </p>
            </div>
            <div className="inline-flex flex-wrap rounded-lg border border-slate-800 bg-[#090D16] p-1">
              <button
                type="button"
                onClick={() => setTransferMethod('wireless-apk')}
                className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-md px-3 text-xs font-medium transition-colors whitespace-nowrap ${
                  transferMethod === 'wireless-apk'
                    ? 'bg-slate-800 text-slate-100'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Smartphone className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Direkt am Handy (ohne USB)</span>
              </button>
              <button
                type="button"
                onClick={() => setTransferMethod('mtp')}
                className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-md px-3 text-xs font-medium transition-colors whitespace-nowrap ${
                  transferMethod === 'mtp'
                    ? 'bg-slate-800 text-slate-100'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Usb className="h-3.5 w-3.5" aria-hidden="true" />
                <span>USB-Ordner</span>
              </button>
              <button
                type="button"
                onClick={() => setTransferMethod('adb')}
                className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-md px-3 text-xs font-medium transition-colors whitespace-nowrap ${
                  transferMethod === 'adb'
                    ? 'bg-slate-800 text-slate-100'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Terminal className="h-3.5 w-3.5" aria-hidden="true" />
                <span>ADB</span>
              </button>
            </div>
          </div>

          <ol className="mt-5 divide-y divide-slate-800/70">
            {transferSteps.map((step, index) => {
              const checked = !!doneSteps[step.id];
              return (
                <li key={step.id} className="py-3.5 first:pt-1 last:pb-0">
                  <div className="flex items-start gap-3.5">
                    <button
                      type="button"
                      onClick={() => toggleStep(step.id)}
                      aria-label={`Schritt ${index + 1} abhaken`}
                      className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border text-xs font-mono tabular-nums transition-colors ${
                        checked
                          ? 'border-emerald-500 bg-emerald-500/20 text-emerald-300'
                          : 'border-slate-700 bg-[#090D16] text-slate-400 hover:border-slate-500'
                      }`}
                    >
                      {checked ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : index + 1}
                    </button>
                    <div className="min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => toggleStep(step.id)}
                        className="text-left"
                      >
                        <p
                          className={`text-sm font-medium ${
                            checked ? 'text-slate-400 line-through' : 'text-slate-100'
                          }`}
                        >
                          {step.title}
                        </p>
                        <p className="mt-0.5 text-xs leading-relaxed text-slate-400">{step.body}</p>
                      </button>

                      {'command' in step && step.command && step.commandId && (
                        <div className="mt-2.5 flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-[#090D16] px-3 py-2">
                          <code className="overflow-x-auto font-mono text-xs text-sky-300">
                            {step.command}
                          </code>
                          <button
                            type="button"
                            onClick={() => copyCommand(step.commandId!, step.command!)}
                            className="inline-flex h-8 items-center gap-1 rounded-md border border-slate-700 px-2.5 text-xs text-slate-300 hover:border-slate-500 hover:text-white shrink-0"
                          >
                            {copiedCmd === step.commandId ? (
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
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      </section>
    </div>
  );
};
