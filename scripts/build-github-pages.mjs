import fs from 'node:fs';
import path from 'node:path';

const ROOT_DIR = process.cwd();
const SOURCE_HTML_PATH = path.join(
  ROOT_DIR,
  'public',
  'assets',
  'aistudio',
  'Trainingslogger_edba494f.html'
);
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const OUT_DIR = path.join(ROOT_DIR, 'pages-dist');

const REQUIRED_ICONS = [
  'icon.svg',
  'apple-touch-icon.png',
  'pwa-192x192.png',
  'pwa-512x512.png',
  'pwa-maskable-512x512.png',
];

function buildManifest() {
  return (
    JSON.stringify(
      {
        id: './',
        name: 'Trainingslogger',
        short_name: 'Trainingslog',
        description:
          'Trainingslogger – offline-fähige Trainings-App mit Übungen, Plänen, Timern und Fortschrittsdiagrammen. Alle Daten bleiben privat lokal auf deinem Gerät.',
        lang: 'de',
        start_url: './',
        scope: './',
        display: 'standalone',
        orientation: 'portrait',
        theme_color: '#04060F',
        background_color: '#04060F',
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
      },
      null,
      2
    ) + '\n'
  );
}

function buildServiceWorker() {
  const buildId =
    process.env.GITHUB_SHA?.slice(0, 8) ||
    new Date().toISOString().replace(/[^0-9]/g, '').slice(0, 12);
  const cacheName = `trainingslogger-pwa-${buildId}`;

  return `const CACHE_NAME = '${cacheName}';
const PRECACHE_URLS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icon.svg',
  './apple-touch-icon.png',
  './pwa-192x192.png',
  './pwa-512x512.png',
  './pwa-maskable-512x512.png'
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
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))))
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
          if (response && response.status === 200) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put('./index.html', copy));
          }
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

function enhanceTrainingsloggerHtml(rawHtml) {
  let html = rawHtml;

  if (/<meta\s+name=["']theme-color["'][^>]*>/i.test(html)) {
    html = html.replace(
      /<meta\s+name=["']theme-color["'][^>]*>/i,
      '<meta name="theme-color" content="#04060F">'
    );
  }

  const pwaHeadTags = `
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="apple-mobile-web-app-title" content="Trainingslog">
<link rel="manifest" href="./manifest.webmanifest">
<link rel="icon" type="image/svg+xml" href="./icon.svg">
<link rel="apple-touch-icon" href="./apple-touch-icon.png">
<style>
.pwa-install-btn{display:inline-flex;align-items:center;gap:.4rem;padding:.4rem .78rem;border-radius:11px;border:1px solid rgba(77,227,255,.46);background:linear-gradient(135deg,rgba(77,227,255,.22),rgba(139,124,255,.2));color:#dff9ff;font-family:var(--font-display,"Segoe UI",sans-serif);font-size:.74rem;font-weight:700;letter-spacing:.06em;cursor:pointer;min-height:38px;white-space:nowrap;transition:.18s}
.pwa-install-btn:hover{border-color:rgba(77,227,255,.78);background:linear-gradient(135deg,rgba(77,227,255,.32),rgba(139,124,255,.28))}
.pwa-install-btn svg{width:15px;height:15px;flex-shrink:0}
.pwa-ios-backdrop{position:fixed;inset:0;z-index:250;display:grid;place-items:center;padding:1rem;background:rgba(2,5,12,.78);-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px)}
.pwa-ios-card{width:min(420px,100%);padding:1.25rem;border-radius:20px;background:linear-gradient(160deg,rgba(23,35,62,.98),rgba(7,12,24,.98));border:1px solid rgba(125,210,255,.28);box-shadow:0 30px 90px rgba(0,0,0,.7);color:#e8f6ff}
.pwa-ios-card h3{font-size:1.15rem;margin:0 0 .5rem;letter-spacing:.03em}
.pwa-ios-card ol{margin:.5rem 0 1rem;padding-left:1.25rem;color:#b8cee8;font-size:.9rem;line-height:1.6}
.pwa-offline-pill{position:fixed;left:14px;bottom:calc(76px + env(safe-area-inset-bottom,0px));z-index:220;padding:.42rem .75rem;border-radius:10px;border:1px solid rgba(245,158,11,.45);background:rgba(69,26,3,.92);color:#fef3c7;font-size:.75rem;font-weight:600;box-shadow:0 12px 30px rgba(0,0,0,.45)}
</style>`;

  if (/<\/head>/i.test(html)) {
    html = html.replace(/<\/head>/i, `${pwaHeadTags}\n</head>`);
  }

  const installBtnMarkup =
    '<button class="pwa-install-btn" id="pwaInstallBtn" type="button" hidden aria-label="Als App installieren"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M4 20h16"/></svg><span>App installieren</span></button>';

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

  // Subtle offline indicator only when disconnected
  let offlineBadge = null;
  function syncOnlineState() {
    if (navigator.onLine) {
      if (offlineBadge) {
        offlineBadge.remove();
        offlineBadge = null;
      }
      return;
    }
    if (!offlineBadge) {
      offlineBadge = document.createElement('div');
      offlineBadge.className = 'pwa-offline-pill';
      offlineBadge.setAttribute('role', 'status');
      offlineBadge.textContent = 'Offline-Modus – Daten werden lokal gespeichert';
      document.body.appendChild(offlineBadge);
    }
  }
  window.addEventListener('online', syncOnlineState);
  window.addEventListener('offline', syncOnlineState);
  if (!navigator.onLine) syncOnlineState();

  const installBtn = document.getElementById('pwaInstallBtn');
  if (!installBtn) return;

  const isStandalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    window.navigator.standalone === true;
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
    backdrop.innerHTML =
      '<div class="pwa-ios-card" role="dialog" aria-modal="true">' +
      '<h3>Als App installieren</h3>' +
      '<ol>' +
      '<li>Tippe in Safari unten auf das <strong>Teilen</strong>-Symbol.</li>' +
      '<li>Wähle <strong>Zum Home-Bildschirm</strong>.</li>' +
      '<li>Tippe oben rechts auf <strong>Hinzufügen</strong>.</li>' +
      '</ol>' +
      '<button type="button" class="btn btn-primary" style="width:100%" data-close>Alles klar</button>' +
      '</div>';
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

function main() {
  if (!fs.existsSync(SOURCE_HTML_PATH)) {
    throw new Error(`Trainingslogger-HTML nicht gefunden: ${SOURCE_HTML_PATH}`);
  }

  fs.rmSync(OUT_DIR, { recursive: true, force: true });
  fs.mkdirSync(OUT_DIR, { recursive: true });

  const rawHtml = fs.readFileSync(SOURCE_HTML_PATH, 'utf8');
  fs.writeFileSync(path.join(OUT_DIR, 'index.html'), enhanceTrainingsloggerHtml(rawHtml), 'utf8');
  fs.writeFileSync(path.join(OUT_DIR, 'manifest.webmanifest'), buildManifest(), 'utf8');
  fs.writeFileSync(path.join(OUT_DIR, 'sw.js'), buildServiceWorker(), 'utf8');
  fs.writeFileSync(path.join(OUT_DIR, '.nojekyll'), '', 'utf8');

  for (const iconName of REQUIRED_ICONS) {
    const srcPath = path.join(PUBLIC_DIR, iconName);
    if (!fs.existsSync(srcPath)) {
      throw new Error(`Erforderliches App-Icon fehlt: ${srcPath}`);
    }
    fs.copyFileSync(srcPath, path.join(OUT_DIR, iconName));
  }

  console.log(`GitHub-Pages-PWA erfolgreich erstellt in ${OUT_DIR}`);
}

main();
