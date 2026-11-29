import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs/config";
import pkg from "./package.json";

const nextConfig: NextConfig = {
  // ===== VERSIONE DEL SITO (scheda Novita') =====
  // Numero di versione da package.json e codice di controllo del deploy (Vercel lo imposta da solo; in locale e' vuoto).
  env: {
    NEXT_PUBLIC_APP_VERSION: pkg.version,
    NEXT_PUBLIC_BUILD_SHA: (process.env.VERCEL_GIT_COMMIT_SHA ?? "").slice(0, 7),
  },

  // ===== IMAGE OPTIMIZATION =====
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**.supabase.co',
      },
      {
        protocol: 'https',
        hostname: '**.supabase.in',
      },
    ],
    formats: ['image/webp', 'image/avif'],
    deviceSizes: [640, 750, 828, 1080, 1200],
    minimumCacheTTL: 60 * 60 * 24 * 365, // 1 year
  },

  // ===== PERFORMANCE =====
  compress: true,

  // ===== CACHING HEADERS =====
  async headers() {
    // Content Security Policy - adjust domains as needed
    const cspDirectives = [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline' 'unsafe-eval' blob: https://vercel.live https://docs.opencv.org https://cdn.jsdelivr.net", // Required for Next.js + OpenCV.js + Three.js workers
      "script-src-elem 'self' 'unsafe-inline' blob: https://vercel.live https://docs.opencv.org https://cdn.jsdelivr.net", // For Chrome's stricter CSP + Three.js workers
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://cdn.jsdelivr.net https://vercel.live",
      "font-src 'self' https://fonts.gstatic.com https://cdn.jsdelivr.net https://vercel.live",
      "img-src 'self' data: blob: https://*.supabase.co https://*.supabase.in https://*.openstreetmap.org https://*.tile.openstreetmap.org https://vercel.live",
      "connect-src 'self' data: blob: https://*.supabase.co https://*.supabase.in wss://*.supabase.co wss://*.vercel.live https://vercel.live https://api.github.com https://raw.githubusercontent.com https://nominatim.openstreetmap.org https://geocoding-api.open-meteo.com https://api.open-meteo.com https://docs.opencv.org https://cdn.jsdelivr.net https://*.ingest.sentry.io https://*.ingest.de.sentry.io https://*.ingest.us.sentry.io", // Sentry: segnalazione errori
      "frame-src 'self' blob: https://www.google.com https://maps.google.com https://*.openstreetmap.org https://vercel.live", // For map embeds
      "object-src 'self' blob:", // Stampa dei PDF dal visualizzatore del browser (blob)
      "worker-src 'self' blob:", // For Service Worker and OpenCV.js WASM
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "form-action 'self'",
    ].join('; ');

    return [
      // Service Worker - must be served without redirect
      {
        source: '/sw.js',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=0, must-revalidate',
          },
          {
            key: 'Service-Worker-Allowed',
            value: '/',
          },
        ],
      },
      // Static assets - immutable cache
      {
        source: '/_next/static/:path*',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=31536000, immutable',
          },
        ],
      },
      // Security headers for all routes
      {
        source: '/:path*',
        headers: [
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          {
            key: 'X-Frame-Options',
            value: 'DENY',
          },
          {
            key: 'X-XSS-Protection',
            value: '1; mode=block',
          },
          {
            key: 'Referrer-Policy',
            value: 'strict-origin-when-cross-origin',
          },
          {
            key: 'Content-Security-Policy',
            value: cspDirectives,
          },
          {
            key: 'Permissions-Policy',
            value: 'camera=(self), microphone=(), geolocation=(), payment=()',
          },
          {
            key: 'Strict-Transport-Security',
            value: 'max-age=31536000; includeSubDomains',
          },
        ],
      },
    ];
  },

  // ===== BUNDLE OPTIMIZATION =====
  experimental: {
    optimizePackageImports: ['lucide-react', '@radix-ui/react-icons'],
  },

  // ===== PRODUCTION SOURCE MAPS =====
  productionBrowserSourceMaps: false,
};

// Sentry: segnalazione errori. Il caricamento delle source map (per vedere la riga esatta del codice
// negli errori) avviene solo se in Vercel è impostata la variabile SENTRY_AUTH_TOKEN.
export default withSentryConfig(nextConfig, {
  org: "alex-dagostino",
  project: "javascript-nextjs",
  silent: !process.env.CI,
  widenClientFileUpload: true,
});
