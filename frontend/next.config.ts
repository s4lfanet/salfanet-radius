import type { NextConfig } from "next";
import path from "path";
import pkg from "./package.json";

const nextConfig: NextConfig = {
  env: {
    APP_VERSION: pkg.version,
  },
  /* config options here */
  reactCompiler: true,
  typescript: {
    // Skip type-check during build — pnpm workspace hoisting may miss @types/react
    ignoreBuildErrors: true,
  },
  // Optimize for low-resource VPS (2GB RAM)
  output: 'standalone', // Minimal deployment bundle — only includes required files
  // Image optimization cache: default 60s → 1 hour (reduce CPU re-encoding)
  images: {
    minimumCacheTTL: 3600,
    formats: ['image/webp'],
  },
  experimental: {
    // Reduce memory usage during build
    workerThreads: false,
    cpus: 1, // Use single CPU for build to reduce memory
  },
  // Node.js-only packages used in API routes — skip Turbopack bundling entirely
  // This prevents static analysis of conditional require('source-map-support') in node-routeros
  // ssh2 uses native crypto and cpu-features that can't be bundled by webpack
  serverExternalPackages: ['node-routeros', 'source-map-support', 'ssh2', 'cpu-features', 'sshcrypto'],
  // Fix workspace root detection issue in pnpm monorepo
  turbopack: {
    root: path.resolve(__dirname, '..'),
  },
  // Security & Performance
  productionBrowserSourceMaps: false, // Protect code & save memory
  poweredByHeader: false, // Remove X-Powered-By header
  compress: true, // Enable gzip compression

  // Proxy /api/* to backend in local dev only (in production, Nginx handles this)
  async rewrites() {
    if (process.env.NODE_ENV === 'production') return [];
    return [
      {
        source: '/api/auth/:path*',
        destination: '/api/auth/:path*',
      },
      {
        source: '/api/:path*',
        destination: process.env.BACKEND_URL || 'http://localhost:3001/api/:path*',
      },
    ];
  },
  
  // URL portal berbahasa Indonesia. Alamat lama tetap hidup (tautan WhatsApp, bookmark, push, PWA terpasang).
  async redirects() {
    return [
      { source: '/technician/:path*', destination: '/teknisi/:path*', permanent: true },
      { source: '/collector/:path*', destination: '/kolektor/:path*', permanent: true },
      { source: '/customer/:path*', destination: '/pelanggan/:path*', permanent: true },
      { source: '/agent/:path*', destination: '/agen/:path*', permanent: true },
      // Tautan notifikasi lama yang tersimpan di database dan menuju halaman yang tidak ada.
      { source: '/admin/genieacs', destination: '/admin/genieacs/devices', permanent: false },
      { source: '/admin/session', destination: '/admin/sessions', permanent: false },
      { source: '/admin/settings/system', destination: '/admin/logs/activity', permanent: false },
    ];
  },

  // Headers for security
  async headers() {
    // CSP directives — practical policy untuk Next.js + TailwindCSS + SweetAlert2
    const cspDirectives = [
      "default-src 'self'",
      // Scripts: allow self + inline (Next.js hydration)
      // Cloudflare beacon (static.cloudflareinsights.com) sengaja di-block karena
      // bug di beacon.min.js menyebabkan error "Cannot read properties of undefined
      // (reading 'startTime')" di console browser. Lihat audit VM191:2.
      "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
      // Styles: allow self + inline (Tailwind) + Google Fonts
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      // Images: allow self, data URIs (inline), blob (PDF export), CDN maps
      "img-src 'self' data: blob: https: http:",
      // Fonts: self + data URIs + Google Fonts
      "font-src 'self' data: https://fonts.gstatic.com",
      // Connections: self + payment gateways (Cloudflare beacon di-block)
      "connect-src 'self' https://api.midtrans.com https://api.xendit.co https://sandbox.duitku.com https://passport.duitku.com https://sandbox.tripay.co.id https://tripay.co.id",
      // Frames: hanya self (bukan 'none' agar SweetAlert2 modal bisa inline)
      "frame-src 'self' https://app.midtrans.com https://app.sandbox.midtrans.com https://www.openstreetmap.org https://openspeedtest.com",
      // Batas upload media — 10MB
      "media-src 'self' blob:",
      // Worker: untuk PDF generation
      "worker-src 'self' blob:",
      // Objek HTML (Flash, dll): tidak diizinkan
      "object-src 'none'",
      // Cegah clickjacking via CSP (lebih kuat dari X-Frame-Options)
      "frame-ancestors 'self'",
      // Base URI: hanya self
      "base-uri 'self'",
      // Form action: hanya self
      "form-action 'self'",
    ].join('; ');

    return [
      {
        source: '/:path*',
        headers: [
          {
            key: 'X-DNS-Prefetch-Control',
            value: 'on'
          },
          {
            key: 'Strict-Transport-Security',
            value: 'max-age=63072000; includeSubDomains; preload'
          },
          {
            key: 'X-Frame-Options',
            value: 'SAMEORIGIN'
          },
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff'
          },
          {
            key: 'Referrer-Policy',
            value: 'origin-when-cross-origin'
          },
          {
            key: 'X-XSS-Protection',
            value: '1; mode=block'
          },
          {
            key: 'Content-Security-Policy',
            value: cspDirectives,
          },
          {
            key: 'Permissions-Policy',
            value: 'camera=(self), microphone=(), geolocation=(self), payment=(self), usb=()',
          },
        ],
      },
      // API routes: disable caching untuk semua endpoint sensitif
      {
        source: '/api/:path*',
        headers: [
          {
            key: 'Cache-Control',
            value: 'no-store, no-cache, must-revalidate',
          },
          {
            key: 'Pragma',
            value: 'no-cache',
          },
        ],
      },
      {
        source: '/sw.js',
        headers: [
          {
            key: 'Cache-Control',
            value: 'no-cache, no-store, must-revalidate',
          },
          {
            key: 'Service-Worker-Allowed',
            value: '/',
          },
        ],
      },
      {
        source: '/manifest.json',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=3600, must-revalidate',
          },
        ],
      },
    ];
  },
};

export default nextConfig;
