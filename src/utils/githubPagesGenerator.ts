import JSZip from 'jszip';
import {
  AndroidAppConfig,
  GeneratedProjectFile,
  GitHubPagesConfig,
  HtmlSourceInfo,
  getAccentPreset,
  slugifyAppName,
} from '../types/android';
import { normalizeAndroidHex, renderAndroidIconBlob } from './iconRenderer';

export function buildGitHubPagesUrl(ghConfig: GitHubPagesConfig, appName: string): string {
  const user = ghConfig.username.trim().replace(/[^A-Za-z0-9-]/g, '');
  const repo = ghConfig.repoName.trim().replace(/[^A-Za-z0-9._-]/g, '') || slugifyAppName(appName);
  if (!user) return '';
  if (repo.toLowerCase() === `${user.toLowerCase()}.github.io`) {
    return `https://${user}.github.io/`;
  }
  return `https://${user}.github.io/${repo}/`;
}

function makeShortName(name: string): string {
  const clean = name.trim() || 'Trainingslog';
  return clean.length <= 12 ? clean : clean.slice(0, 12).trim();
}

export function buildBrandSvgIcon(config: AndroidAppConfig): string {
  const accent = getAccentPreset(config.accentId);
  const bg = normalizeAndroidHex(config.backgroundColor, '#04060F');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#0C1324"/>
      <stop offset="100%" stop-color="${bg}"/>
    </linearGradient>
    <linearGradient id="bolt" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${accent.primary}"/>
      <stop offset="100%" stop-color="${accent.secondary}"/>
    </linearGradient>
    <radialGradient id="glow" cx="50%" cy="46%" r="48%">
      <stop offset="0%" stop-color="${accent.primary}" stop-opacity="0.34"/>
      <stop offset="100%" stop-color="${accent.primary}" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="512" height="512" rx="112" fill="url(#bg)"/>
  <circle cx="256" cy="240" r="220" fill="url(#glow)"/>
  <rect x="20" y="20" width="472" height="472" rx="96" fill="none" stroke="${accent.primary}" stroke-opacity="0.28" stroke-width="8"/>
  <path d="M276 92L136 276h98l-20 144 162-204h-100V92z" fill="url(#bolt)" stroke="${accent.stroke}" stroke-width="10" stroke-linejoin="round"/>
</svg>
`;
}

export function buildGitHubPagesManifest(config: AndroidAppConfig): string {
  const appName = config.appName.trim() || 'Trainingslogger';
  const shortName = makeShortName(appName);
  const bg = normalizeAndroidHex(config.backgroundColor, '#04060F');
  const theme = normalizeAndroidHex(config.statusBarColor, '#04060F');

  const manifest = {
    id: './',
    name: appName,
    short_name: shortName,
    description: `${appName} – offline-fähiger Trainingslogger mit Übungen, Plänen, Timern und Fortschrittsdiagrammen. Alle Daten bleiben privat lokal auf deinem Gerät.`,
    lang: 'de',
    start_url: './',
    scope: './',
    display: 'standalone',
    orientation: config.orientation === 'portrait' ? 'portrait' : 'any',
    theme_color: theme,
    background_color: bg,
    icons: [
      {
        src: './pwa-192x192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: './pwa-512x512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: './pwa-maskable-512x512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  };

  return JSON.stringify(manifest, null, 2) + '\n';
}

export function buildGitHubPagesServiceWorker(config: AndroidAppConfig): string {
  const slug = slugifyAppName(config.appName);
  const cacheName = `${slug}-pwa-v${config.versionName.trim() || '1.0.0'}-${config.versionCode || 1}`;

  return `const CACHE_NAME = '${cacheName}';
const PRECACHE_URLS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icon.svg',
  './pwa-192x192.png',
  './pwa-512x512.png',
  './pwa-maskable-512x512.png',
  './apple-touch-icon.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put('./index.html', copy));
          return response;
        })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }

  event.respondWith(
    caches.match(request).then((cached) => {
      const networkFetch = fetch(request)
        .then((response) => {
          if (response && response.status === 200) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => cached);
      return cached || networkFetch;
    })
  );
});
`;
}

export function enhanceHtmlForGitHubPagesPwa(
  rawHtml: string,
  config: AndroidAppConfig
): string {
  const appName = (config.appName.trim() || 'Trainingslogger').replace(/[<>]/g, '');
  const shortName = makeShortName(appName).replace(/[<>"]/g, '');
  const theme = normalizeAndroidHex(config.statusBarColor, '#04060F');

  let html = rawHtml;
  html = html.replace(/<title>[^<]*<\/title>/i, `<title>${appName}</title>`);

  if (/<meta\s+name=["']theme-color["'][^>]*>/i.test(html)) {
    html = html.replace(
      /<meta\s+name=["']theme-color["'][^>]*>/i,
      `<meta name="theme-color" content="${theme}">`
    );
  }

  const pwaHeadTags = `
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="apple-mobile-web-app-title" content="${shortName}">
<link rel="manifest" href="./manifest.webmanifest">
<link rel="icon" type="image/svg+xml" href="./icon.svg">
<link rel="apple-touch-icon" href="./apple-touch-icon.png">
<style>
.pwa-install-btn{display:inline-flex;align-items:center;gap:.4rem;padding:.4rem .75rem;border-radius:11px;border:1px solid rgba(77,227,255,.42);background:linear-gradient(135deg,rgba(77,227,255,.22),rgba(139,124,255,.2));color:#dff9ff;font-family:var(--font-display,"Segoe UI",sans-serif);font-size:.72rem;font-weight:700;letter-spacing:.08em;text-transform:uppercase;cursor:pointer;min-height:36px;white-space:nowrap;transition:.18s}
.pwa-install-btn:hover{border-color:rgba(77,227,255,.75);background:linear-gradient(135deg,rgba(77,227,255,.32),rgba(139,124,255,.28))}
.pwa-install-btn svg{width:15px;height:15px;flex-shrink:0}
.pwa-ios-backdrop{position:fixed;inset:0;z-index:250;display:grid;place-items:center;padding:1rem;background:rgba(2,5,12,.76);-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px)}
.pwa-ios-card{width:min(420px,100%);padding:1.25rem;border-radius:20px;background:linear-gradient(160deg,rgba(23,35,62,.98),rgba(7,12,24,.98));border:1px solid rgba(125,210,255,.28);box-shadow:0 30px 90px rgba(0,0,0,.7);color:#e8f6ff}
.pwa-ios-card h3{font-size:1.2rem;margin:0 0 .5rem;letter-spacing:.04em}
.pwa-ios-card ol{margin:.5rem 0 1rem;padding-left:1.25rem;color:#b8cee8;font-size:.88rem;line-height:1.6}
</style>`;

  if (/<\/head>/i.test(html)) {
    html = html.replace(/<\/head>/i, `${pwaHeadTags}\n</head>`);
  }

  // Inject matching Install button inside .header-actions (hidden by default until installable/iOS)
  const installBtnMarkup = `<button class="pwa-install-btn" id="pwaInstallBtn" type="button" hidden aria-label="Als App installieren"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M4 20h16"/></svg><span>App installieren</span></button>`;
  if (/<div class="header-actions">/.test(html)) {
    html = html.replace(
      /<div class="header-actions">/,
      `<div class="header-actions">\n    ${installBtnMarkup}`
    );
  }

  const pwaRuntimeScript = `
<script id="trainingslogger-pwa-runtime">
(function () {
  'use strict';

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(function () {});
    });
  }

  const installBtn = document.getElementById('pwaInstallBtn');
  if (!installBtn) return;

  const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  if (isStandalone) return;

  const isIOS = /iphone|ipad|ipod/i.test(window.navigator.userAgent);
  let deferredPrompt = null;

  if (isIOS) {
    installBtn.hidden = false;
  }

  window.addEventListener('beforeinstallprompt', function (event) {
    event.preventDefault();
    deferredPrompt = event;
    installBtn.hidden = false;
  });

  window.addEventListener('appinstalled', function () {
    deferredPrompt = null;
    installBtn.hidden = true;
  });

  function showIosModal() {
    const backdrop = document.createElement('div');
    backdrop.className = 'pwa-ios-backdrop';
    backdrop.innerHTML = '<div class="pwa-ios-card" role="dialog" aria-modal="true"><h3>Als App installieren</h3><ol><li>Tippe in Safari unten auf das <strong>Teilen</strong>-Symbol.</li><li>Wähle <strong>Zum Home-Bildschirm</strong>.</li><li>Tippe oben rechts auf <strong>Hinzufügen</strong>.</li></ol><button type="button" class="btn btn-primary" style="width:100%" data-close>Alles klar</button></div>';
    const close = function () { backdrop.remove(); };
    backdrop.addEventListener('click', function (e) { if (e.target === backdrop) close(); });
    const btn = backdrop.querySelector('[data-close]');
    if (btn) btn.addEventListener('click', close);
    document.body.appendChild(backdrop);
  }

  installBtn.addEventListener('click', async function () {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice && choice.outcome === 'accepted') {
        installBtn.hidden = true;
      }
      deferredPrompt = null;
      return;
    }
    if (isIOS) {
      showIosModal();
    }
  });
})();
</script>`;

  if (/<\/body>/i.test(html)) {
    html = html.replace(/<\/body>/i, `${pwaRuntimeScript}\n</body>`);
  } else {
    html += pwaRuntimeScript;
  }

  return html;
}

function buildGitHubPagesReadme(
  config: AndroidAppConfig,
  ghConfig: GitHubPagesConfig
): string {
  const appName = config.appName.trim() || 'Trainingslogger';
  const publicUrl =
    buildGitHubPagesUrl(ghConfig, appName) ||
    `https://<dein-github-name>.github.io/${slugifyAppName(appName)}/`;

  return `# ${appName} – Öffentliche Offline-PWA (GitHub Pages)

Mit diesem fertigen Paket machst du **${appName}** kostenlos für dich und andere als installierbare Android- & iOS-App zugänglich – ganz ohne Google-Login, ohne USB-Kabel und ohne Build-Schritt.

## In 60 Sekunden live schalten

1. Erstelle auf https://github.com/new ein neues **öffentliches (Public)** Repository (z. B. \`${ghConfig.repoName.trim() || slugifyAppName(appName)}\`).
2. Klicke auf **uploading an existing file** und ziehe alle entpackten Dateien aus diesem Ordner direkt hinein (inklusive \`index.html\`, \`manifest.webmanifest\`, \`sw.js\`, \`.nojekyll\` und allen PNG-Icons). Bestätige unten mit **Commit changes**.
3. Öffne im Repository **Settings -> Pages**, wähle unter **Branch** den Eintrag \`main\` (Ordner \`/ (root)\`) und klicke auf **Save**.
4. Nach ca. 30–60 Sekunden ist deine App öffentlich erreichbar unter:
   ${publicUrl}

## Für andere Nutzer

- Schicke einfach den Link oder den QR-Code weiter.
- Auf Android Chrome tippen andere auf **App installieren** – die App landet mit Icon im Vollbild auf dem Startbildschirm und läuft komplett offline.
- **Datenschutz**: Alle Übungen, Pläne und Trainingshistorien werden bei jeder Person ausschließlich lokal auf dem eigenen Smartphone gespeichert.
`;
}

export function generateGitHubPagesFiles(
  config: AndroidAppConfig,
  htmlSource: HtmlSourceInfo,
  ghConfig: GitHubPagesConfig
): GeneratedProjectFile[] {
  return [
    {
      path: 'index.html',
      language: 'html',
      category: 'pwa',
      content: enhanceHtmlForGitHubPagesPwa(htmlSource.rawHtml, config),
      description: 'Deine vollständige Trainingslogger-App mit relativem PWA-Manifest, Service-Worker-Start und passendem „App installieren“-Button.',
    },
    {
      path: 'manifest.webmanifest',
      language: 'json',
      category: 'pwa',
      content: buildGitHubPagesManifest(config),
      description: 'Chrome- & Android-WebAPK-kompatibles Web-App-Manifest mit relativen Pfaden für GitHub Pages.',
    },
    {
      path: 'sw.js',
      language: 'javascript',
      category: 'pwa',
      content: buildGitHubPagesServiceWorker(config),
      description: 'Eigenständiger Offline-First Service Worker (funktioniert im Flugmodus ohne externe Bibliotheken).',
    },
    {
      path: 'icon.svg',
      language: 'svg',
      category: 'resources',
      content: buildBrandSvgIcon(config),
      description: 'Skalierbares Vektor-App-Icon für Browser-Tabs.',
    },
    {
      path: '.nojekyll',
      language: 'text',
      category: 'pwa',
      content: '',
      description: 'Deaktiviert Jekyll auf GitHub Pages, damit alle Dateien 1:1 ausgeliefert werden.',
    },
    {
      path: 'README.md',
      language: 'markdown',
      category: 'pwa',
      content: buildGitHubPagesReadme(config, ghConfig),
      description: '4-Schritte-Kurzanleitung zum Veröffentlichen auf GitHub Pages.',
    },
  ];
}

export async function buildGitHubPagesZip(
  config: AndroidAppConfig,
  htmlSource: HtmlSourceInfo,
  ghConfig: GitHubPagesConfig
): Promise<{ blob: Blob; filename: string; fileCount: number }> {
  const zip = new JSZip();
  const slug = slugifyAppName(config.appName);
  const files = generateGitHubPagesFiles(config, htmlSource, ghConfig);

  // Place files directly at ZIP root for effortless drag-and-drop into GitHub "Upload files"
  for (const file of files) {
    zip.file(file.path, file.content);
  }

  const icon180 = await renderAndroidIconBlob(config, 180, { round: false, safeZonePadding: false });
  const icon192 = await renderAndroidIconBlob(config, 192, { round: false, safeZonePadding: false });
  const icon512 = await renderAndroidIconBlob(config, 512, { round: false, safeZonePadding: false });
  const iconMaskable = await renderAndroidIconBlob(config, 512, { round: false, safeZonePadding: true });

  zip.file('apple-touch-icon.png', icon180);
  zip.file('pwa-192x192.png', icon192);
  zip.file('pwa-512x512.png', icon512);
  zip.file('pwa-maskable-512x512.png', iconMaskable);

  const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
  const filename = `${slug}-github-pages-pwa.zip`;

  return {
    blob,
    filename,
    fileCount: files.length + 4,
  };
}
