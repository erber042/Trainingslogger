import { AndroidAppConfig, getAccentPreset } from '../types/android';

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const parsed = parseInt(full, 16);
  if (Number.isNaN(parsed)) return [4, 6, 15];
  return [(parsed >> 16) & 255, (parsed >> 8) & 255, parsed & 255];
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export async function renderAndroidIconCanvas(
  config: AndroidAppConfig,
  size: number,
  options: { round?: boolean; safeZonePadding?: boolean } = {}
): Promise<HTMLCanvasElement> {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const accent = getAccentPreset(config.accentId);
  const [br, bg, bb] = hexToRgb(config.backgroundColor);
  const [pr, pg, pb] = hexToRgb(accent.primary);

  ctx.save();
  if (options.round) {
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();
  } else if (!options.safeZonePadding) {
    drawRoundedRectPath(ctx, 0, 0, size, size, size * 0.22);
    ctx.clip();
  }

  // Deep diagonal dark canvas
  const bgGrad = ctx.createLinearGradient(0, 0, size, size);
  bgGrad.addColorStop(0, `rgb(${Math.min(255, br + 12)}, ${Math.min(255, bg + 17)}, ${Math.min(255, bb + 30)})`);
  bgGrad.addColorStop(1, `rgb(${br}, ${bg}, ${bb})`);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, size, size);

  // Subtle ambient center glow
  const glow = ctx.createRadialGradient(size * 0.5, size * 0.45, size * 0.04, size * 0.5, size * 0.45, size * 0.48);
  glow.addColorStop(0, `rgba(${pr}, ${pg}, ${pb}, 0.34)`);
  glow.addColorStop(1, `rgba(${pr}, ${pg}, ${pb}, 0)`);
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, size, size);

  if (config.customIconDataUrl) {
    try {
      const img = await loadImage(config.customIconDataUrl);
      const inset = options.safeZonePadding ? size * 0.16 : size * 0.1;
      const box = size - inset * 2;
      const ratio = Math.min(box / img.width, box / img.height);
      const dw = img.width * ratio;
      const dh = img.height * ratio;
      ctx.drawImage(img, (size - dw) / 2, (size - dh) / 2, dw, dh);
    } catch {
      drawLightningMark(ctx, size, accent, options.safeZonePadding ? 0.64 : 0.82);
    }
  } else {
    drawLightningMark(ctx, size, accent, options.safeZonePadding ? 0.64 : 0.82);
  }

  // Crisp subtle edge highlight for non-maskable launcher icons
  if (!options.safeZonePadding) {
    ctx.strokeStyle = `rgba(${pr}, ${pg}, ${pb}, 0.3)`;
    ctx.lineWidth = Math.max(1.5, size * 0.018);
    if (options.round) {
      ctx.beginPath();
      ctx.arc(size / 2, size / 2, size / 2 - ctx.lineWidth, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      const pad = ctx.lineWidth * 1.4;
      drawRoundedRectPath(ctx, pad, pad, size - pad * 2, size - pad * 2, size * 0.2);
      ctx.stroke();
    }
  }

  ctx.restore();
  return canvas;
}

function drawLightningMark(
  ctx: CanvasRenderingContext2D,
  size: number,
  accent: { primary: string; secondary: string; stroke: string },
  scale: number
) {
  const points: [number, number][] = [
    [276, 92],
    [136, 276],
    [234, 276],
    [214, 420],
    [376, 216],
    [276, 216],
  ];

  ctx.save();
  ctx.beginPath();
  points.forEach(([x, y], index) => {
    const px = (((x - 256) * scale + 256) / 512) * size;
    const py = (((y - 256) * scale + 256) / 512) * size;
    if (index === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.closePath();

  const grad = ctx.createLinearGradient(size * 0.25, size * 0.18, size * 0.78, size * 0.84);
  grad.addColorStop(0, accent.primary);
  grad.addColorStop(1, accent.secondary);
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.strokeStyle = accent.stroke;
  ctx.lineWidth = Math.max(1, size * 0.016);
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.restore();
}

export async function renderAndroidIconBlob(
  config: AndroidAppConfig,
  size: number,
  options: { round?: boolean; safeZonePadding?: boolean } = {}
): Promise<Blob> {
  const canvas = await renderAndroidIconCanvas(config, size, options);
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('PNG-Export fehlgeschlagen.'));
    }, 'image/png');
  });
}

export function buildLauncherBackgroundXml(config: AndroidAppConfig): string {
  const bg = normalizeAndroidHex(config.backgroundColor, '#04060F');
  return `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">
    <solid android:color="${bg}" />
</shape>
`;
}

export function buildLauncherForegroundXml(config: AndroidAppConfig): string {
  const accent = getAccentPreset(config.accentId);
  return `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp"
    android:height="108dp"
    android:viewportWidth="108"
    android:viewportHeight="108">
    <group
        android:scaleX="0.56"
        android:scaleY="0.56"
        android:translateX="23.76"
        android:translateY="23.76">
        <path
            android:fillColor="${accent.primary}"
            android:strokeColor="${accent.stroke}"
            android:strokeWidth="2.2"
            android:strokeLineJoin="round"
            android:pathData="M58,14 L26,56 L48,56 L44,94 L82,44 L58,44 Z" />
    </group>
</vector>
`;
}

export function normalizeAndroidHex(value: string, fallback: string): string {
  const trimmed = value.trim();
  if (/^#[0-9A-Fa-f]{6}$/.test(trimmed)) return trimmed.toUpperCase();
  return fallback;
}
