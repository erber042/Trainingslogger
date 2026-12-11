import React from 'react';
import { AndroidAppConfig, getAccentPreset, IconShape } from '../types/android';

interface AppIconPreviewProps {
  config: AndroidAppConfig;
  size?: number;
  shapeOverride?: IconShape;
}

export const AppIconPreview: React.FC<AppIconPreviewProps> = ({
  config,
  size = 72,
  shapeOverride,
}) => {
  const accent = getAccentPreset(config.accentId);
  const shape = shapeOverride ?? config.iconShape;

  const radiusStyle =
    shape === 'circle'
      ? '9999px'
      : shape === 'rounded'
      ? `${Math.round(size * 0.22)}px`
      : `${Math.round(size * 0.3)}px`;

  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: radiusStyle,
        backgroundColor: config.backgroundColor,
        backgroundImage: `radial-gradient(circle at 50% 45%, ${accent.primary}44 0%, transparent 66%), linear-gradient(145deg, ${config.backgroundColor} 0%, #0C1324 100%)`,
        boxShadow: `inset 0 0 0 1px ${accent.primary}44, 0 10px 24px rgba(0, 0, 0, 0.45)`,
      }}
      className="relative flex items-center justify-center overflow-hidden shrink-0"
      aria-label={`App-Icon Vorschau für ${config.appName}`}
    >
      {config.customIconDataUrl ? (
        <img
          src={config.customIconDataUrl}
          alt={config.appName}
          referrerPolicy="no-referrer"
          className="h-[74%] w-[74%] object-contain"
        />
      ) : (
        <svg
          viewBox="0 0 108 108"
          width={Math.round(size * 0.72)}
          height={Math.round(size * 0.72)}
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={`boltGrad-${config.accentId}-${size}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor={accent.primary} />
              <stop offset="100%" stopColor={accent.secondary} />
            </linearGradient>
          </defs>
          <path
            d="M58 14 L26 56 L48 56 L44 94 L82 44 L58 44 Z"
            fill={`url(#boltGrad-${config.accentId}-${size})`}
            stroke={accent.stroke}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
        </svg>
      )}
    </div>
  );
};
