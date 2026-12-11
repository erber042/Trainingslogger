import JSZip from 'jszip';
import {
  AndroidAppConfig,
  GeneratedProjectFile,
  HtmlSourceInfo,
  slugifyAppName,
} from '../types/android';
import {
  buildLauncherBackgroundXml,
  buildLauncherForegroundXml,
  normalizeAndroidHex,
  renderAndroidIconBlob,
} from './iconRenderer';

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, "\\'");
}

/**
 * Injects a minimal, non-invasive Android WebView bridge into the user's HTML file.
 * Preserves 100% of original UI, logic, styles, and localStorage keys.
 */
export function injectAndroidBridge(
  rawHtml: string,
  config: AndroidAppConfig,
  options: { previewMode?: boolean } = {}
): string {
  let html = rawHtml;

  // 1. Update <title> and theme-color if user customized appName or statusBarColor
  const safeTitle = config.appName.trim() || 'Trainingslogger';
  const statusHex = normalizeAndroidHex(config.statusBarColor, '#04060F');
  html = html.replace(/<title>[^<]*<\/title>/i, `<title>${safeTitle.replace(/[<>]/g, '')}</title>`);
  if (/<meta\s+name=["']theme-color["'][^>]*>/i.test(html)) {
    html = html.replace(
      /<meta\s+name=["']theme-color["'][^>]*>/i,
      `<meta name="theme-color" content="${statusHex}">`
    );
  }

  // 2. Wire downloadJSON to native AndroidBridge when enabled
  if (config.features.nativeJsonBridge) {
    const downloadFnRegex = /(function\s+downloadJSON\s*\(\s*payload\s*,\s*filename\s*\)\s*\{)/;
    if (downloadFnRegex.test(html)) {
      html = html.replace(
        downloadFnRegex,
        `$1
    const __androidJson = JSON.stringify(payload, null, 2);
    if (window.AndroidBridge && typeof window.AndroidBridge.saveJsonFile === 'function') {
      window.AndroidBridge.saveJsonFile(String(filename || 'trainingslogger-backup.json'), __androidJson);
      return;
    }
    if (window.__studioPreviewNotify) {
      window.__studioPreviewNotify('json-export', { filename: String(filename || 'trainingslogger-backup.json'), bytes: __androidJson.length });
    }`
      );
    }
  }

  // 3. Inject runtime Android bridge shim (back-button handler, WakeLock sync, preview notifications)
  const runtimeScript = `
<script id="trainingslogger-android-bridge">
(function () {
  'use strict';
  const isPreview = ${options.previewMode ? 'true' : 'false'};

  if (isPreview && window.parent && window.parent !== window) {
    window.__studioPreviewNotify = function (type, detail) {
      try {
        window.parent.postMessage({ source: 'trainingslogger-preview', type: type, detail: detail }, '*');
      } catch (e) {}
    };
  }

  // Handle Android hardware/gesture back button: close open modals first
  window.__androidHandleBack = function () {
    const backdrops = document.querySelectorAll('.modal-backdrop');
    if (backdrops.length > 0) {
      const topBackdrop = backdrops[backdrops.length - 1];
      const closeBtn = topBackdrop.querySelector('.modal-close');
      if (closeBtn) {
        closeBtn.click();
        return true;
      }
      const stopBtn = topBackdrop.querySelector('[data-stopwatch-stop]');
      if (stopBtn) {
        stopBtn.click();
        return true;
      }
      const cancelBtn = topBackdrop.querySelector('[data-cancel]');
      if (cancelBtn) {
        cancelBtn.click();
        return true;
      }
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      return true;
    }
    return false;
  };

  // Keep screen awake via native AndroidBridge if WakeLock API is called
  if (${config.features.keepScreenOn ? 'true' : 'false'} && window.AndroidBridge && typeof window.AndroidBridge.setKeepScreenOn === 'function') {
    window.AndroidBridge.setKeepScreenOn(true);
  }

  // Allow studio preview to trigger back-button test via postMessage
  if (isPreview) {
    window.addEventListener('message', function (event) {
      if (!event.data || event.data.source !== 'trainingslogger-studio') return;
      if (event.data.action === 'simulate-back') {
        const handled = window.__androidHandleBack();
        if (window.__studioPreviewNotify) {
          window.__studioPreviewNotify('back-result', { handled: handled });
        }
      }
    });
  }
})();
</script>`;

  if (/<\/body>/i.test(html)) {
    html = html.replace(/<\/body>/i, `${runtimeScript}\n</body>`);
  } else {
    html += runtimeScript;
  }

  return html;
}

export function generateAndroidProjectFiles(
  config: AndroidAppConfig,
  htmlSource: HtmlSourceInfo
): GeneratedProjectFile[] {
  const pkg = config.packageId.trim() || 'de.trainingslogger.app';
  const pkgPath = pkg.replace(/\./g, '/');
  const appName = config.appName.trim() || 'Trainingslogger';
  const slug = slugifyAppName(appName);
  const bgHex = normalizeAndroidHex(config.backgroundColor, '#04060F');
  const statusHex = normalizeAndroidHex(config.statusBarColor, '#04060F');
  const patchedHtml = injectAndroidBridge(htmlSource.rawHtml, config, { previewMode: false });

  const mainActivityKt = buildMainActivityKotlin(config, pkg);
  const manifestXml = buildAndroidManifestXml(config);
  const appGradleKts = buildAppGradleKts(config, pkg);
  const rootGradleKts = buildRootGradleKts();
  const settingsGradleKts = buildSettingsGradleKts(appName);
  const gradleProperties = buildGradleProperties();
  const wrapperProperties = buildGradleWrapperProperties();
  const stringsXml = `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <string name="app_name">${escapeXml(appName)}</string>
</resources>
`;
  const colorsXml = `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="app_bg">${bgHex}</color>
    <color name="status_bar">${statusHex}</color>
</resources>
`;
  const themesXml = buildThemesXml(config);
  const adaptiveIconXml = `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@drawable/ic_launcher_background" />
    <foreground android:drawable="@drawable/ic_launcher_foreground" />
</adaptive-icon>
`;
  const githubWorkflowYml = buildGitHubWorkflowYml(config, slug);
  const readmeMd = buildProjectReadme(config, slug);

  return [
    {
      path: `app/src/main/java/${pkgPath}/MainActivity.kt`,
      language: 'kotlin',
      category: 'kotlin',
      content: mainActivityKt,
      description: 'Native Android-Activity mit HTTPS-WebViewAssetLoader, JSON-Export/Import-Bridge, WakeLock und Zurück-Taste.',
    },
    {
      path: 'app/src/main/AndroidManifest.xml',
      language: 'xml',
      category: 'android',
      content: manifestXml,
      description: 'App-Manifest mit Name, Icon, Ausrichtung, Splash-Theme und Vibrationsberechtigung.',
    },
    {
      path: '.github/workflows/build-apk.yml',
      language: 'yaml',
      category: 'build',
      content: githubWorkflowYml,
      description: 'Automatischer Cloud-APK-Build über GitHub Actions ohne Android Studio auf dem PC.',
    },
    {
      path: 'app/build.gradle.kts',
      language: 'gradle',
      category: 'build',
      content: appGradleKts,
      description: 'Gradle-Konfiguration für Paket-ID, Version, Android SDK 34 und AndroidX-Bibliotheken.',
    },
    {
      path: 'build.gradle.kts',
      language: 'gradle',
      category: 'build',
      content: rootGradleKts,
      description: 'Wurzel-Gradle-Datei mit Android Gradle Plugin 8.5.2 und Kotlin 1.9.24.',
    },
    {
      path: 'settings.gradle.kts',
      language: 'gradle',
      category: 'build',
      content: settingsGradleKts,
      description: 'Projekt-Einstellungen und Repository-Quellen (Google & Maven Central).',
    },
    {
      path: 'gradle.properties',
      language: 'properties',
      category: 'build',
      content: gradleProperties,
      description: 'JVM-Speicher- und AndroidX-Build-Optionen.',
    },
    {
      path: 'gradle/wrapper/gradle-wrapper.properties',
      language: 'properties',
      category: 'build',
      content: wrapperProperties,
      description: 'Gradle 8.7 Distributions-Verweis für Android Studio.',
    },
    {
      path: 'app/src/main/res/values/themes.xml',
      language: 'xml',
      category: 'resources',
      content: themesXml,
      description: 'Dunkles App-Design, Statusleisten-Farbe und Android-12+-Splash-Screen.',
    },
    {
      path: 'app/src/main/res/values/colors.xml',
      language: 'xml',
      category: 'resources',
      content: colorsXml,
      description: 'Farbressourcen für Hintergrund und Systemleisten.',
    },
    {
      path: 'app/src/main/res/values/strings.xml',
      language: 'xml',
      category: 'resources',
      content: stringsXml,
      description: 'Anzeigename der App auf dem Android-Startbildschirm.',
    },
    {
      path: 'app/src/main/res/drawable/ic_launcher_foreground.xml',
      language: 'xml',
      category: 'resources',
      content: buildLauncherForegroundXml(config),
      description: 'Adaptives Vektor-Blitz-Icon im Vordergrund (108dp Safe-Zone).',
    },
    {
      path: 'app/src/main/res/drawable/ic_launcher_background.xml',
      language: 'xml',
      category: 'resources',
      content: buildLauncherBackgroundXml(config),
      description: 'Dunkler Hintergrund für das adaptive Launcher-Icon.',
    },
    {
      path: 'app/src/main/res/mipmap-anydpi-v26/ic_launcher.xml',
      language: 'xml',
      category: 'resources',
      content: adaptiveIconXml,
      description: 'Adaptives Android-App-Icon (ab Android 8.0).',
    },
    {
      path: 'app/src/main/res/mipmap-anydpi-v26/ic_launcher_round.xml',
      language: 'xml',
      category: 'resources',
      content: adaptiveIconXml,
      description: 'Runde Variante des adaptiven Android-App-Icons.',
    },
    {
      path: 'app/src/main/assets/www/index.html',
      language: 'html',
      category: 'web',
      content: patchedHtml,
      description: 'Deine vollständige Trainingslogger-HTML-Datei inklusive Android-Bridge-Anbindung.',
    },
    {
      path: 'README.md',
      language: 'markdown',
      category: 'android',
      content: readmeMd,
      description: 'Kurzanleitung zum Bauen der APK und Übertragen per USB aufs Smartphone.',
    },
  ];
}

function buildMainActivityKotlin(config: AndroidAppConfig, pkg: string): string {
  const bgHex = normalizeAndroidHex(config.backgroundColor, '#04060F');
  const statusHex = normalizeAndroidHex(config.statusBarColor, '#04060F');

  return `package ${pkg}

import android.annotation.SuppressLint
import android.content.Intent
import android.graphics.Color
import android.net.Uri
import android.os.Bundle
import android.view.WindowManager
import android.webkit.JavascriptInterface
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
${config.features.splashScreen ? 'import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen\n' : ''}import androidx.core.view.WindowInsetsControllerCompat
import androidx.webkit.WebViewAssetLoader

class MainActivity : AppCompatActivity() {

    private lateinit var webView: WebView
    private var filePathCallback: ValueCallback<Array<Uri>>? = null
    private var pendingExportJson: String? = null
    private var lastBackPressedMs: Long = 0L

    private val fileChooserLauncher = registerForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) { result ->
        val callback = filePathCallback
        filePathCallback = null
        if (callback == null) return@registerForActivityResult

        val data = result.data
        val uris: Array<Uri>? = if (result.resultCode == RESULT_OK && data != null) {
            val single = data.data
            if (single != null) arrayOf(single) else null
        } else {
            null
        }
        callback.onReceiveValue(uris)
    }

    private val createJsonDocumentLauncher = registerForActivityResult(
        ActivityResultContracts.CreateDocument("application/json")
    ) { uri: Uri? ->
        val payload = pendingExportJson
        pendingExportJson = null
        if (uri == null || payload == null) return@registerForActivityResult

        try {
            contentResolver.openOutputStream(uri)?.use { stream ->
                stream.write(payload.toByteArray(Charsets.UTF_8))
                stream.flush()
            }
            Toast.makeText(this, "JSON-Backup gespeichert.", Toast.LENGTH_SHORT).show()
        } catch (err: Exception) {
            Toast.makeText(this, "Speichern fehlgeschlagen: \${err.localizedMessage}", Toast.LENGTH_LONG).show()
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        ${config.features.splashScreen ? 'installSplashScreen()' : '// SplashScreen deaktiviert'}
        super.onCreate(savedInstanceState)

        ${config.features.darkSystemBars ? `// Dunkle Status- und Navigationsleiste passend zum Trainingslogger
        window.statusBarColor = Color.parseColor("${statusHex}")
        window.navigationBarColor = Color.parseColor("${bgHex}")
        val insetsController = WindowInsetsControllerCompat(window, window.decorView)
        insetsController.isAppearanceLightStatusBars = false
        insetsController.isAppearanceLightNavigationBars = false` : '// Standard-Systemleisten aktiv'}

        ${config.features.keepScreenOn ? '// Display während des Trainings aktiv halten\n        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)' : '// Display-Wachhalte-Schutz optional'}

        val assetLoader = WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
            .build()

        webView = WebView(this).apply {
            setBackgroundColor(Color.parseColor("${bgHex}"))
            overScrollMode = WebView.OVER_SCROLL_NEVER

            settings.apply {
                javaScriptEnabled = true
                domStorageEnabled = true
                databaseEnabled = true
                allowFileAccess = false
                allowContentAccess = true
                mediaPlaybackRequiresUserGesture = false
                cacheMode = WebSettings.LOAD_DEFAULT
                builtInZoomControls = false
                displayZoomControls = false
                setSupportZoom(false)
            }

            ${config.features.nativeJsonBridge ? 'addJavascriptInterface(AndroidBridge(), "AndroidBridge")' : '// Native Bridge deaktiviert'}

            webViewClient = object : WebViewClient() {
                override fun shouldInterceptRequest(
                    view: WebView,
                    request: WebResourceRequest
                ): WebResourceResponse? {
                    return assetLoader.shouldInterceptRequest(request.url)
                }
            }

            webChromeClient = object : WebChromeClient() {
                override fun onShowFileChooser(
                    webView: WebView?,
                    filePathCallback: ValueCallback<Array<Uri>>?,
                    fileChooserParams: FileChooserParams?
                ): Boolean {
                    this@MainActivity.filePathCallback?.onReceiveValue(null)
                    this@MainActivity.filePathCallback = filePathCallback

                    val intent = Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
                        addCategory(Intent.CATEGORY_OPENABLE)
                        type = "*/*"
                        putExtra(Intent.EXTRA_MIME_TYPES, arrayOf("application/json", "text/plain", "application/octet-stream"))
                    }
                    return try {
                        fileChooserLauncher.launch(intent)
                        true
                    } catch (err: Exception) {
                        this@MainActivity.filePathCallback = null
                        false
                    }
                }
            }
        }

        setContentView(webView)

        ${config.features.backButtonGuard ? `onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                webView.evaluateJavascript(
                    "(typeof window.__androidHandleBack === 'function' && window.__androidHandleBack())"
                ) { result ->
                    if (result == "true") return@evaluateJavascript
                    val now = System.currentTimeMillis()
                    if (now - lastBackPressedMs < 2000L) {
                        finish()
                    } else {
                        lastBackPressedMs = now
                        Toast.makeText(
                            this@MainActivity,
                            "Zum Beenden erneut drücken",
                            Toast.LENGTH_SHORT
                        ).show()
                    }
                }
            }
        })` : ''}

        if (savedInstanceState != null) {
            webView.restoreState(savedInstanceState)
        } else {
            webView.loadUrl("https://appassets.androidplatform.net/assets/www/index.html")
        }
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        webView.saveState(outState)
    }

    override fun onDestroy() {
        filePathCallback?.onReceiveValue(null)
        filePathCallback = null
        webView.destroy()
        super.onDestroy()
    }

    inner class AndroidBridge {
        @JavascriptInterface
        fun saveJsonFile(filename: String, jsonContent: String) {
            val safeName = filename.ifBlank { "trainingslogger-backup.json" }
            runOnUiThread {
                pendingExportJson = jsonContent
                createJsonDocumentLauncher.launch(safeName)
            }
        }

        @JavascriptInterface
        fun setKeepScreenOn(enabled: Boolean) {
            runOnUiThread {
                if (enabled) {
                    window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
                } else {
                    window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
                }
            }
        }
    }
}
`;
}

function buildAndroidManifestXml(config: AndroidAppConfig): string {
  const orientationAttr =
    config.orientation === 'portrait' ? '\n            android:screenOrientation="portrait"' : '';
  const themeRef = config.features.splashScreen
    ? '@style/Theme.Trainingslogger.Splash'
    : '@style/Theme.Trainingslogger';

  return `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">

    <uses-permission android:name="android.permission.VIBRATE" />

    <application
        android:allowBackup="true"
        android:hardwareAccelerated="true"
        android:icon="@mipmap/ic_launcher"
        android:roundIcon="@mipmap/ic_launcher_round"
        android:label="@string/app_name"
        android:supportsRtl="true"
        android:theme="${themeRef}"
        android:usesCleartextTraffic="false">

        <activity
            android:name=".MainActivity"
            android:exported="true"${orientationAttr}
            android:configChanges="orientation|screenSize|screenLayout|keyboardHidden"
            android:windowSoftInputMode="adjustResize">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>
    </application>

</manifest>
`;
}

function buildThemesXml(config: AndroidAppConfig): string {
  return `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <style name="Theme.Trainingslogger" parent="Theme.AppCompat.NoActionBar">
        <item name="android:windowBackground">@color/app_bg</item>
        <item name="android:statusBarColor">@color/status_bar</item>
        <item name="android:navigationBarColor">@color/app_bg</item>
    </style>
${
  config.features.splashScreen
    ? `
    <style name="Theme.Trainingslogger.Splash" parent="Theme.SplashScreen">
        <item name="windowSplashScreenBackground">@color/app_bg</item>
        <item name="windowSplashScreenAnimatedIcon">@drawable/ic_launcher_foreground</item>
        <item name="postSplashScreenTheme">@style/Theme.Trainingslogger</item>
    </style>`
    : ''
}
</resources>
`;
}

function buildAppGradleKts(config: AndroidAppConfig, pkg: string): string {
  return `plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "${pkg}"
    compileSdk = 34

    defaultConfig {
        applicationId = "${pkg}"
        minSdk = 24
        targetSdk = 34
        versionCode = ${Math.max(1, Math.floor(config.versionCode || 1))}
        versionName = "${config.versionName.trim() || '1.0.0'}"
    }

    buildTypes {
        release {
            isMinifyEnabled = false
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.13.1")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("androidx.webkit:webkit:1.11.0")
${config.features.splashScreen ? '    implementation("androidx.core:core-splashscreen:1.0.1")\n' : ''}}
`;
}

function buildRootGradleKts(): string {
  return `plugins {
    id("com.android.application") version "8.5.2" apply false
    id("org.jetbrains.kotlin.android") version "1.9.24" apply false
}
`;
}

function buildSettingsGradleKts(appName: string): string {
  const safeName = appName.replace(/"/g, '');
  return `pluginManagement {
    repositories {
        google()
        mavenCentral()
        gradlePluginPortal()
    }
}

dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google()
        mavenCentral()
    }
}

rootProject.name = "${safeName}"
include(":app")
`;
}

function buildGradleProperties(): string {
  return `org.gradle.jvmargs=-Xmx2048m -Dfile.encoding=UTF-8
android.useAndroidX=true
kotlin.code.style=official
android.nonTransitiveRClass=true
`;
}

function buildGradleWrapperProperties(): string {
  return `distributionBase=GRADLE_USER_HOME
distributionPath=wrapper/dists
distributionUrl=https\\://services.gradle.org/distributions/gradle-8.7-bin.zip
zipStoreBase=GRADLE_USER_HOME
zipStorePath=wrapper/dists
`;
}

function buildGitHubWorkflowYml(config: AndroidAppConfig, slug: string): string {
  const version = config.versionName.trim() || '1.0.0';
  return `name: Android APK bauen

on:
  push:
    branches: [ main, master ]
  workflow_dispatch:

jobs:
  build-apk:
    runs-on: ubuntu-latest
    steps:
      - name: Quellcode laden
        uses: actions/checkout@v4

      - name: Java 17 einrichten
        uses: actions/setup-java@v4
        with:
          distribution: temurin
          java-version: '17'

      - name: Gradle 8.7 einrichten
        uses: gradle/actions/setup-gradle@v4
        with:
          gradle-version: '8.7'

      - name: Debug-APK kompilieren
        run: gradle assembleDebug --no-daemon

      - name: APK umbenennen
        run: |
          mkdir -p release-apk
          cp app/build/outputs/apk/debug/app-debug.apk "release-apk/${slug}-v${version}.apk"

      - name: Fertige APK bereitstellen
        uses: actions/upload-artifact@v4
        with:
          name: ${slug}-v${version}-apk
          path: release-apk/${slug}-v${version}.apk
`;
}

function buildProjectReadme(config: AndroidAppConfig, slug: string): string {
  const version = config.versionName.trim() || '1.0.0';
  return `# ${config.appName} (Android-Projekt)

Dieses Android-Projekt verpackt deine Trainingslogger-HTML-App als eigenständige Offline-Android-App (${config.packageId}, Version ${version}).

## Weg 1: Fertige APK ohne Android Studio (GitHub Actions – am einfachsten)

1. Erstelle auf https://github.com/new ein neues (auch privates) Repository.
2. Lade alle Dateien aus diesem Ordner in das Repository hoch (inklusive \`.github/workflows/build-apk.yml\`).
3. Öffne im Repository den Reiter **Actions**, wähle **Android APK bauen** und klicke auf **Run workflow** (startet auch automatisch nach dem Hochladen).
4. Nach etwa 2 Minuten kannst du unter **Artifacts** die fertige Datei \`${slug}-v${version}.apk\` herunterladen.

## Weg 2: Lokal mit Android Studio

1. Öffne diesen Ordner in Android Studio.
2. Warte, bis Gradle fertig synchronisiert hat.
3. Klicke oben auf **Build -> Build Bundle(s) / APK(s) -> Build APK(s)** oder direkt per USB-Kabel auf **Run**.

## Per USB aufs Android-Handy übertragen

### Methode A: Einfach über den Datei-Explorer (MTP)
1. Smartphone per USB-Kabel mit dem PC verbinden und am Handy **Dateiübertragung** wählen.
2. Die Datei \`${slug}-v${version}.apk\` in den Handy-Ordner **Download** kopieren.
3. Am Handy die Dateien-App öffnen, in **Download** auf die APK tippen und bei Bedarf **Aus dieser Quelle zulassen** aktivieren.

### Methode B: Direkt per ADB
\`\`\`bash
adb devices
adb install -r "${slug}-v${version}.apk"
\`\`\`
`;
}

const MIPMAP_SIZES = [
  { folder: 'mipmap-mdpi', size: 48 },
  { folder: 'mipmap-hdpi', size: 72 },
  { folder: 'mipmap-xhdpi', size: 96 },
  { folder: 'mipmap-xxhdpi', size: 144 },
  { folder: 'mipmap-xxxhdpi', size: 192 },
];

export async function buildAndroidProjectZip(
  config: AndroidAppConfig,
  htmlSource: HtmlSourceInfo
): Promise<{ blob: Blob; filename: string; fileCount: number }> {
  const zip = new JSZip();
  const slug = slugifyAppName(config.appName);
  const rootFolder = `${slug}-android`;
  const files = generateAndroidProjectFiles(config, htmlSource);

  for (const file of files) {
    zip.file(`${rootFolder}/${file.path}`, file.content);
  }

  // Render crisp PNG launcher icons for all Android densities + 512px store/preview icon
  let pngCount = 0;
  for (const density of MIPMAP_SIZES) {
    const standardBlob = await renderAndroidIconBlob(config, density.size, { round: false });
    const roundBlob = await renderAndroidIconBlob(config, density.size, { round: true });
    zip.file(`${rootFolder}/app/src/main/res/${density.folder}/ic_launcher.png`, standardBlob);
    zip.file(`${rootFolder}/app/src/main/res/${density.folder}/ic_launcher_round.png`, roundBlob);
    pngCount += 2;
  }

  const icon512 = await renderAndroidIconBlob(config, 512, { round: false });
  zip.file(`${rootFolder}/app-icon-512.png`, icon512);
  pngCount += 1;

  const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
  const filename = `${slug}-android-projekt-v${config.versionName.trim() || '1.0.0'}.zip`;

  return {
    blob,
    filename,
    fileCount: files.length + pngCount,
  };
}
