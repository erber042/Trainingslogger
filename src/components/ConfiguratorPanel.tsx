import React, { useRef } from 'react';
import { RotateCcw, Upload, Check, AlertCircle } from 'lucide-react';
import {
  ACCENT_PRESETS,
  AndroidAppConfig,
  AndroidFeatureFlags,
  HtmlSourceInfo,
  IconShape,
  isValidPackageId,
  isValidVersionName,
} from '../types/android';
import { AppIconPreview } from './AppIconPreview';

interface ConfiguratorPanelProps {
  config: AndroidAppConfig;
  onChange: (next: AndroidAppConfig) => void;
  onResetDefaults: () => void;
  htmlSource: HtmlSourceInfo | null;
  onUploadHtml: (file: File) => void;
  onResetHtmlSource: () => void;
}

const FEATURE_ITEMS: {
  key: keyof AndroidFeatureFlags;
  title: string;
  detail: string;
}[] = [
  {
    key: 'nativeJsonBridge',
    title: 'Nativer JSON-Export & Import',
    detail:
      'Leitet Trainingslogger-Backups über die Android-Bridge an den nativen Speichern-Dialog weiter und aktiviert den System-Dateiwähler für JSON-Importe.',
  },
  {
    key: 'keepScreenOn',
    title: 'Display wachhalten (WakeLock)',
    detail:
      'Hält den Bildschirm während der Trainingssession und bei laufender Stoppuhr bzw. Countdown dauerhaft aktiv.',
  },
  {
    key: 'backButtonGuard',
    title: 'Zurück-Taste sicher abfangen',
    detail:
      'Schließt zuerst offene Dialoge im Trainingslogger und schützt laufende Workouts durch „Zum Beenden erneut drücken“.',
  },
  {
    key: 'darkSystemBars',
    title: 'Dunkle Status- & Navigationsleiste',
    detail:
      'Färbt obere Statusleiste und untere Systemleiste passend zum dunklen Design mit hellen Systemsymbolen.',
  },
  {
    key: 'splashScreen',
    title: 'Dunkler Android-Splash-Screen',
    detail:
      'Zeigt beim App-Start das Blitz-Logo auf dunklem Hintergrund (#04060F) ohne weißes Aufblitzen.',
  },
];

const SHAPE_OPTIONS: { id: IconShape; label: string }[] = [
  { id: 'squircle', label: 'Squircle' },
  { id: 'rounded', label: 'Abgerundet' },
  { id: 'circle', label: 'Kreis' },
];

export const ConfiguratorPanel: React.FC<ConfiguratorPanelProps> = ({
  config,
  onChange,
  onResetDefaults,
  htmlSource,
  onUploadHtml,
  onResetHtmlSource,
}) => {
  const iconInputRef = useRef<HTMLInputElement>(null);
  const htmlInputRef = useRef<HTMLInputElement>(null);

  const packageValid = isValidPackageId(config.packageId);
  const versionValid = isValidVersionName(config.versionName);

  const updateField = <K extends keyof AndroidAppConfig>(key: K, value: AndroidAppConfig[K]) => {
    onChange({ ...config, [key]: value });
  };

  const toggleFeature = (key: keyof AndroidFeatureFlags) => {
    onChange({
      ...config,
      features: {
        ...config.features,
        [key]: !config.features[key],
      },
    });
  };

  const handleIconFile = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        updateField('customIconDataUrl', reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleHtmlFile = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    onUploadHtml(file);
  };

  const formatKb = (bytes: number) =>
    `${(bytes / 1024).toLocaleString('de-DE', { maximumFractionDigits: 1 })} KB`;

  return (
    <div className="rounded-xl border border-slate-800/90 bg-[#111827] p-6 sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-semibold text-slate-100">
            Android-Konfiguration
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Alle Einstellungen fließen direkt in Kotlin-Quellcode, Manifest, Icons und das fertige ZIP-Projekt.
          </p>
        </div>
        <button
          type="button"
          onClick={onResetDefaults}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-700/90 px-3 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:border-slate-500 hover:text-white whitespace-nowrap shrink-0"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Standardwerte</span>
        </button>
      </div>

      {/* Section 1: App Identity */}
      <section className="mt-7 border-t border-slate-800/80 pt-6">
        <h3 className="font-display text-base font-semibold text-slate-100">
          01. App-Identität & Version
        </h3>
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="cfg-app-name" className="block text-xs font-medium text-slate-300">
              App-Name (Startbildschirm)
            </label>
            <input
              id="cfg-app-name"
              type="text"
              maxLength={40}
              value={config.appName}
              onChange={(e) => updateField('appName', e.target.value)}
              placeholder="Trainingslogger"
              className="mt-1.5 w-full rounded-lg border border-slate-700/90 bg-[#090D16] px-3 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="cfg-package-id" className="block text-xs font-medium text-slate-300">
              Android Paket-ID (Application ID)
            </label>
            <input
              id="cfg-package-id"
              type="text"
              value={config.packageId}
              onChange={(e) => updateField('packageId', e.target.value.toLowerCase().replace(/\s+/g, ''))}
              placeholder="de.trainingslogger.app"
              aria-invalid={!packageValid}
              className={`mt-1.5 w-full rounded-lg border bg-[#090D16] px-3 py-2.5 font-mono text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none ${
                packageValid
                  ? 'border-slate-700/90 focus:border-sky-400'
                  : 'border-rose-500/80 focus:border-rose-400'
              }`}
            />
            {!packageValid && (
              <p className="mt-1.5 flex items-center gap-1.5 text-xs text-rose-400">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Format erforderlich: kleinbuchstaben mit Punkt, z. B. de.trainingslogger.app</span>
              </p>
            )}
          </div>

          <div>
            <label htmlFor="cfg-version-name" className="block text-xs font-medium text-slate-300">
              Versionsname
            </label>
            <input
              id="cfg-version-name"
              type="text"
              value={config.versionName}
              onChange={(e) => updateField('versionName', e.target.value)}
              placeholder="1.0.0"
              aria-invalid={!versionValid}
              className={`mt-1.5 w-full rounded-lg border bg-[#090D16] px-3 py-2.5 font-mono text-sm tabular-nums text-slate-100 focus:outline-none ${
                versionValid
                  ? 'border-slate-700/90 focus:border-sky-400'
                  : 'border-rose-500/80 focus:border-rose-400'
              }`}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="cfg-version-code" className="block text-xs font-medium text-slate-300">
                Versionscode
              </label>
              <input
                id="cfg-version-code"
                type="number"
                min={1}
                max={9999}
                value={config.versionCode}
                onChange={(e) =>
                  updateField('versionCode', Math.max(1, parseInt(e.target.value, 10) || 1))
                }
                className="mt-1.5 w-full rounded-lg border border-slate-700/90 bg-[#090D16] px-3 py-2.5 font-mono text-sm tabular-nums text-slate-100 focus:border-sky-400 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="cfg-orientation" className="block text-xs font-medium text-slate-300">
                Ausrichtung
              </label>
              <select
                id="cfg-orientation"
                value={config.orientation}
                onChange={(e) =>
                  updateField('orientation', e.target.value as AndroidAppConfig['orientation'])
                }
                className="mt-1.5 w-full rounded-lg border border-slate-700/90 bg-[#090D16] px-3 py-2.5 text-sm text-slate-100 focus:border-sky-400 focus:outline-none"
              >
                <option value="portrait">Hochformat</option>
                <option value="unspecified">Automatisch</option>
              </select>
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: Icon & System Colors */}
      <section className="mt-7 border-t border-slate-800/80 pt-6">
        <h3 className="font-display text-base font-semibold text-slate-100">
          02. App-Icon & Systemfarben
        </h3>

        <div className="mt-4 flex flex-col gap-5 sm:flex-row sm:items-center">
          <div className="flex items-center gap-4">
            <AppIconPreview config={config} size={76} />
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={iconInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/svg+xml,image/webp"
                  onChange={handleIconFile}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => iconInputRef.current?.click()}
                  className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-slate-700 bg-[#090D16] px-3.5 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-slate-500 hover:text-white whitespace-nowrap"
                >
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Eigenes Icon laden</span>
                </button>
                {config.customIconDataUrl && (
                  <button
                    type="button"
                    onClick={() => updateField('customIconDataUrl', null)}
                    className="inline-flex min-h-[40px] items-center rounded-lg px-2.5 py-2 text-xs font-medium text-slate-400 hover:text-slate-100 whitespace-nowrap"
                  >
                    Blitz-Logo wiederherstellen
                  </button>
                )}
              </div>
              <p className="text-xs text-slate-400">
                Wird beim ZIP-Export automatisch in alle Android-Dichten (48 px bis 512 px) gerendert.
              </p>
            </div>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <span className="block text-xs font-medium text-slate-300">Akzentfarbe (Blitz-Logo)</span>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {ACCENT_PRESETS.map((preset) => {
                const selected = config.accentId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => updateField('accentId', preset.id)}
                    aria-pressed={selected}
                    className={`flex min-h-[40px] items-center gap-2.5 rounded-lg border px-3 py-2 text-left text-xs font-medium transition-colors ${
                      selected
                        ? 'border-sky-400/80 bg-sky-400/10 text-slate-100'
                        : 'border-slate-800 bg-[#090D16] text-slate-400 hover:border-slate-700 hover:text-slate-200'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className="h-3.5 w-3.5 rounded-sm shrink-0"
                      style={{
                        background: `linear-gradient(135deg, ${preset.primary}, ${preset.secondary})`,
                      }}
                    />
                    <span className="truncate">{preset.label.split(' ')[0]}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <span className="block text-xs font-medium text-slate-300">
                Icon-Form (Vorschau)
              </span>
              <div className="mt-2 inline-flex rounded-lg border border-slate-800 bg-[#090D16] p-1">
                {SHAPE_OPTIONS.map((opt) => {
                  const active = config.iconShape === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => updateField('iconShape', opt.id)}
                      className={`min-h-[34px] rounded-md px-3 text-xs font-medium transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-slate-800 text-slate-100'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="cfg-status-color" className="block text-xs font-medium text-slate-300">
                  Statusleiste
                </label>
                <div className="mt-1.5 flex items-center gap-2 rounded-lg border border-slate-700/90 bg-[#090D16] px-2.5 py-1.5">
                  <input
                    id="cfg-status-color"
                    type="color"
                    value={config.statusBarColor}
                    onChange={(e) => updateField('statusBarColor', e.target.value.toUpperCase())}
                    className="h-6 w-6 cursor-pointer rounded border-0 bg-transparent p-0"
                  />
                  <span className="font-mono text-xs tabular-nums text-slate-300">
                    {config.statusBarColor.toUpperCase()}
                  </span>
                </div>
              </div>

              <div>
                <label htmlFor="cfg-bg-color" className="block text-xs font-medium text-slate-300">
                  Splash-Hintergrund
                </label>
                <div className="mt-1.5 flex items-center gap-2 rounded-lg border border-slate-700/90 bg-[#090D16] px-2.5 py-1.5">
                  <input
                    id="cfg-bg-color"
                    type="color"
                    value={config.backgroundColor}
                    onChange={(e) => updateField('backgroundColor', e.target.value.toUpperCase())}
                    className="h-6 w-6 cursor-pointer rounded border-0 bg-transparent p-0"
                  />
                  <span className="font-mono text-xs tabular-nums text-slate-300">
                    {config.backgroundColor.toUpperCase()}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 3: Native Android Features */}
      <section className="mt-7 border-t border-slate-800/80 pt-6">
        <h3 className="font-display text-base font-semibold text-slate-100">
          03. Integrierte Android-Funktionen
        </h3>
        <div className="mt-4 divide-y divide-slate-800/70">
          {FEATURE_ITEMS.map((item) => {
            const enabled = config.features[item.key];
            return (
              <div
                key={item.key}
                className="flex items-start justify-between gap-4 py-3.5 first:pt-1 last:pb-0"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-100">{item.title}</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-slate-400">{item.detail}</p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={enabled}
                  aria-label={item.title}
                  onClick={() => toggleFeature(item.key)}
                  className={`relative mt-0.5 inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400 ${
                    enabled
                      ? 'border-sky-400 bg-sky-400'
                      : 'border-slate-700 bg-slate-800'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 rounded-full transition-transform ${
                      enabled ? 'translate-x-5 bg-slate-950' : 'translate-x-1 bg-slate-400'
                    }`}
                  />
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Section 4: HTML Source */}
      <section className="mt-7 border-t border-slate-800/80 pt-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-100">
              04. HTML-Quelldatei
            </h3>
            {htmlSource ? (
              <p className="mt-1 text-xs text-slate-400 tabular-nums">
                <span className="font-mono text-slate-200">{htmlSource.filename}</span>
                <span aria-hidden="true"> · </span>
                <span>{formatKb(htmlSource.byteSize)}</span>
                <span aria-hidden="true"> · </span>
                <span>{htmlSource.analysis.lineCount.toLocaleString('de-DE')} Zeilen</span>
              </p>
            ) : (
              <p className="mt-1 text-xs text-slate-400">Lade hochgeladene Trainingslogger-HTML…</p>
            )}
          </div>

          <div className="flex items-center gap-2">
            <input
              ref={htmlInputRef}
              type="file"
              accept=".html,.htm,text/html"
              onChange={handleHtmlFile}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => htmlInputRef.current?.click()}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-slate-700 bg-[#090D16] px-3.5 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-slate-500 hover:text-white whitespace-nowrap"
            >
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Neuere HTML laden</span>
            </button>
            {htmlSource?.isCustom && (
              <button
                type="button"
                onClick={onResetHtmlSource}
                className="inline-flex min-h-[40px] items-center rounded-lg px-2.5 py-2 text-xs font-medium text-slate-400 hover:text-slate-100 whitespace-nowrap"
              >
                Original nutzen
              </button>
            )}
          </div>
        </div>

        {htmlSource && (
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-400">
            {htmlSource.analysis.hasLocalStorage && (
              <span className="inline-flex items-center gap-1.5 text-emerald-400">
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                <span>localStorage erkannt</span>
              </span>
            )}
            {htmlSource.analysis.hasJsonDownload && (
              <span className="inline-flex items-center gap-1.5 text-emerald-400">
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                <span>JSON-Backup-Hook verbunden</span>
              </span>
            )}
            {htmlSource.analysis.hasFileImport && (
              <span className="inline-flex items-center gap-1.5 text-emerald-400">
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Datei-Import bereit</span>
              </span>
            )}
            {htmlSource.analysis.hasWebAudio && (
              <span className="inline-flex items-center gap-1.5 text-emerald-400">
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Timer-Signalton unterstützt</span>
              </span>
            )}
          </div>
        )}
      </section>
    </div>
  );
};
