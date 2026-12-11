import React from 'react';
import { Download, Loader2 } from 'lucide-react';
import { StudioSection } from '../types/android';

interface TopBarProps {
  activeSection: StudioSection;
  onSelectSection: (section: StudioSection) => void;
  onExportZip: () => void;
  isExporting: boolean;
  canExport: boolean;
}

const NAV_ITEMS: { id: StudioSection; label: string }[] = [
  { id: 'quickstart', label: 'Schnellstart' },
  { id: 'configurator', label: 'Konfigurator' },
  { id: 'inspector', label: 'Paket-Inhalt' },
  { id: 'usb-guide', label: 'Anleitung' },
];

export const TopBar: React.FC<TopBarProps> = ({
  activeSection,
  onSelectSection,
  onExportZip,
  isExporting,
  canExport,
}) => {
  return (
    <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-[#090D16]/90 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={() => onSelectSection('quickstart')}
          className="font-display text-lg font-semibold tracking-tight text-slate-100 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-sky-400"
        >
          Trainingslogger Studio
        </button>

        <nav aria-label="Hauptnavigation" className="hidden md:flex items-center gap-7">
          {NAV_ITEMS.map((item) => {
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectSection(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`relative py-4 text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400 ${
                  active ? 'text-slate-100' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {item.label}
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-0 h-0.5 bg-sky-400"
                  />
                )}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onExportZip}
            disabled={!canExport || isExporting}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-sky-400 px-4 py-2 text-sm font-semibold text-slate-950 transition-colors hover:bg-sky-300 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-300"
          >
            {isExporting ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Download className="h-4 w-4" aria-hidden="true" />
            )}
            <span>{isExporting ? 'Erstelle ZIP…' : 'PWA-ZIP laden'}</span>
          </button>
        </div>
      </div>
    </header>
  );
};
