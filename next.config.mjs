import path from 'node:path';
import { fileURLToPath } from 'node:url';
const dir = path.dirname(fileURLToPath(import.meta.url));
export default {
  reactStrictMode: true,
  experimental: {
    // ملفات الخطوط والشعار تُقرأ من القرص وقت توليد PDF — لازم تترافق مع دالة الـ API
    outputFileTracingIncludes: {
      '/api/worksheets/pdf': [
        './public/fonts/NotoNaskhArabic-Regular.ttf',
        './public/fonts/NotoNaskhArabic-Bold.ttf',
        './public/brand-logo.png',
        './public/brand-logo.jpg',
      ],
    },
  },
  async redirects() {
    return [
      // /studio: الصفحة والمانيفست والأيقونات كلها مسارات نسبية، فلازم تنفتح من /studio/index.html
      { source: '/studio', destination: '/studio/index.html', permanent: false },
    ];
  },
  async headers() {
    return [
      { source: '/studio/manifest.webmanifest', headers: [{ key: 'Content-Type', value: 'application/manifest+json; charset=utf-8' }] },
      { source: '/studio/sw.js', headers: [{ key: 'Cache-Control', value: 'public, max-age=0, must-revalidate' }] },
    ];
  },
  webpack(config) { config.resolve.alias['@'] = path.join(dir, 'src'); return config; },
};
