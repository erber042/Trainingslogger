export type AccentPresetId = 'cyan' | 'violet' | 'emerald' | 'amber';
export type IconShape = 'circle' | 'rounded' | 'squircle';
export type ScreenOrientation = 'portrait' | 'unspecified';
export type StudioSection = 'quickstart' | 'configurator' | 'inspector' | 'usb-guide';

export interface AccentPreset {
  id: AccentPresetId;
  label: string;
  primary: string;
  secondary: string;
  stroke: string;
}

export const ACCENT_PRESETS: AccentPreset[] = [
  {
    id: 'cyan',
    label: 'Cyan-Violett (Original)',
    primary: '#4DE3FF',
    secondary: '#8B7CFF',
    stroke: '#D9FAFF',
  },
  {
    id: 'violet',
    label: 'Violett-Magenta',
    primary: '#A78BFA',
    secondary: '#F472B6',
    stroke: '#F3E8FF',
  },
  {
    id: 'emerald',
    label: 'Smaragd-Cyan',
    primary: '#34D399',
    secondary: '#38BDF8',
    stroke: '#D1FAE5',
  },
  {
    id: 'amber',
    label: 'Bernstein-Orange',
    primary: '#FBBF24',
    secondary: '#FB923C',
    stroke: '#FEF3C7',
  },
];

export interface AndroidFeatureFlags {
  nativeJsonBridge: boolean;
  keepScreenOn: boolean;
  backButtonGuard: boolean;
  darkSystemBars: boolean;
  splashScreen: boolean;
}

export interface AndroidAppConfig {
  appName: string;
  packageId: string;
  versionName: string;
  versionCode: number;
  orientation: ScreenOrientation;
  backgroundColor: string;
  statusBarColor: string;
  accentId: AccentPresetId;
  iconShape: IconShape;
  customIconDataUrl: string | null;
  features: AndroidFeatureFlags;
}

export const DEFAULT_ANDROID_CONFIG: AndroidAppConfig = {
  appName: 'Trainingslogger',
  packageId: 'de.trainingslogger.app',
  versionName: '1.0.0',
  versionCode: 1,
  orientation: 'portrait',
  backgroundColor: '#04060F',
  statusBarColor: '#04060F',
  accentId: 'cyan',
  iconShape: 'squircle',
  customIconDataUrl: null,
  features: {
    nativeJsonBridge: true,
    keepScreenOn: true,
    backButtonGuard: true,
    darkSystemBars: true,
    splashScreen: true,
  },
};

export interface HtmlAnalysis {
  title: string;
  hasLocalStorage: boolean;
  hasJsonDownload: boolean;
  hasFileImport: boolean;
  hasWakeLock: boolean;
  hasWebAudio: boolean;
  lineCount: number;
}

export interface HtmlSourceInfo {
  filename: string;
  rawHtml: string;
  byteSize: number;
  isCustom: boolean;
  analysis: HtmlAnalysis;
}

export interface GitHubPagesConfig {
  username: string;
  repoName: string;
}

export interface GeneratedProjectFile {
  path: string;
  language: 'kotlin' | 'xml' | 'gradle' | 'yaml' | 'html' | 'markdown' | 'properties' | 'json' | 'javascript' | 'svg' | 'text';
  category: 'kotlin' | 'android' | 'resources' | 'build' | 'web' | 'pwa';
  content: string;
  description: string;
}

export function isValidPackageId(value: string): boolean {
  return /^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*){1,6}$/.test(value.trim());
}

export function isValidVersionName(value: string): boolean {
  return /^[0-9]+(\.[0-9]+){0,3}(-[A-Za-z0-9._-]+)?$/.test(value.trim());
}

export function getAccentPreset(id: AccentPresetId): AccentPreset {
  return ACCENT_PRESETS.find((preset) => preset.id === id) ?? ACCENT_PRESETS[0];
}

export function slugifyAppName(name: string): string {
  const clean = name
    .trim()
    .toLowerCase()
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return clean || 'trainingslogger';
}

export function analyzeHtmlSource(rawHtml: string): HtmlAnalysis {
  const titleMatch = rawHtml.match(/<title>([^<]+)<\/title>/i);
  return {
    title: titleMatch ? titleMatch[1].trim() : 'Unbenannte HTML-App',
    hasLocalStorage: /\blocalStorage\b/.test(rawHtml),
    hasJsonDownload: /downloadJSON|Blob\s*\(/.test(rawHtml),
    hasFileImport: /type\s*=\s*['"]file['"]/.test(rawHtml),
    hasWakeLock: /wakeLock/i.test(rawHtml),
    hasWebAudio: /AudioContext|webkitAudioContext/.test(rawHtml),
    lineCount: rawHtml.split(/\r?\n/).length,
  };
}
