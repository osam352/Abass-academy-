import path from 'node:path';
import { fileURLToPath } from 'node:url';
const dir = path.dirname(fileURLToPath(import.meta.url));
export default {
  reactStrictMode: true,
  experimental: {
    serverActions: {
      bodySizeLimit: '21mb',
    },
  },
  webpack(config) { config.resolve.alias['@'] = path.join(dir, 'src'); return config; },
};
