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
  webpack(config) { config.resolve.alias['@'] = path.join(dir, 'src'); return config; },
};
