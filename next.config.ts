import type { NextConfig } from "next";
import { withWorkflow } from "workflow/next";

const nextConfig: NextConfig = {
  turbopack: {
    root: __dirname,
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'same-origin' },
        ],
      },
      { source: '/api/monthly-payments/evidence', headers: [{ key: 'X-Frame-Options', value: 'SAMEORIGIN' }] },
    ];
  },
  // Keep document parsers out of the server bundle. `pdf-parse`/`pdfjs-dist`
  // break when bundled and must be required at runtime from node_modules.
  outputFileTracingIncludes: {
    '/api/monthly-payments/evidence': ['./node_modules/pdfjs-dist/standard_fonts/**/*'],
    '/.well-known/workflow/v1/step': ['./node_modules/pdfjs-dist/standard_fonts/**/*'],
  },
  serverExternalPackages: [
    '@napi-rs/canvas',
    'pdf-parse',
    'pdfjs-dist',
    'mammoth',
    'xlsx',
    'workflow',
    '@workflow/core',
    '@workflow/world-vercel',
    '@vercel/queue',
    '@vercel/oidc',
    '@vercel/cli-config',
    'xdg-app-paths',
  ],
};

export default withWorkflow(nextConfig);
