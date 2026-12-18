import { withPayload } from '@payloadcms/next/withPayload'
import type { NextConfig } from 'next'
import path from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(__filename)

const nextConfig: NextConfig = {
  // Test-only (set by scripts/subscriptions/local-env.cjs): build into a separate folder so the automated tests never
  // touch the files of a running `pnpm dev`. Not set in normal use, so nothing changes.
  ...(process.env.LM_DIST_DIR ? { distDir: process.env.LM_DIST_DIR } : {}),
  images: {
    unoptimized: true,
    localPatterns: [
      {
        pathname: '/api/media/file/**',
      },
      {
        pathname: '/**',
      },
    ],
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'pub-4c2ad32bd46946819b7bd8c103044a10.r2.dev',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'pub-0ab0207d475a48e7b7e92a35418eace6.r2.dev',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'longeviaresearch.com',
        port: '',
        pathname: '/**',
      },
    ],
  },
  webpack: (webpackConfig) => {
    webpackConfig.resolve.extensionAlias = {
      '.cjs': ['.cts', '.cjs'],
      '.js': ['.ts', '.tsx', '.js', '.jsx'],
      '.mjs': ['.mts', '.mjs'],
    }

    return webpackConfig
  },
  async redirects() {
    return [
      // 1. WWW to Non-WWW redirect
      {
        source: '/:path*',
        has: [
          {
            type: 'host',
            value: 'www.longeviaresearch.com',
          },
        ],
        destination: 'https://longeviaresearch.com/:path*',
        permanent: true,
      },
      // 2. Legacy WooCommerce product URLs to Next.js product URLs
      {
        source: '/product/:slug*',
        destination: '/products/:slug*',
        permanent: true,
      },
      // 3. Legacy Cart URLs
      {
        source: '/cart-2',
        destination: '/cart',
        permanent: true,
      },
      // 4. Legacy checkout URLs if any
      {
        source: '/checkout-2',
        destination: '/checkout',
        permanent: true,
      },
      // 5. Common WordPress default pages
      {
        source: '/hello-world',
        destination: '/journal',
        permanent: true,
      },
      // 6. WordPress Login
      {
        source: '/wp-login.php',
        destination: '/login',
        permanent: true,
      },
      // 7. WordPress Feeds
      {
        source: '/comments/feed',
        destination: '/journal',
        permanent: true,
      },
      {
        source: '/feed',
        destination: '/journal',
        permanent: true,
      },
      // 8. Product Renames
      {
        source: '/products/retatrutide',
        destination: '/products/glp-3rta',
        permanent: true,
      },
      {
        source: '/shop/retatrutide',
        destination: '/products/glp-3rta',
        permanent: true,
      },
      // 9. BAC Water to Reconstitution Solution
      {
        source: '/bac-water',
        destination: '/reconstitution-solution',
        permanent: true,
      },
      {
        source: '/products/bac-water',
        destination: '/products/reconstitution-solution',
        permanent: true,
      },
      {
        source: '/shop/bac-water',
        destination: '/products/reconstitution-solution',
        permanent: true,
      },
      // 10. Peptide Calculator redirect to homepage
      {
        source: '/peptide-calculator',
        destination: '/',
        permanent: true,
      },
      {
        source: '/peptide-calculator/:path*',
        destination: '/',
        permanent: true,
      },
      // 11. Dihexa slug fix — old short slug redirects to canonical slug with size
      {
        source: '/products/dihexa',
        destination: '/products/dihexa-10mg',
        permanent: true,
      },
      {
        source: '/shop/dihexa',
        destination: '/products/dihexa-10mg',
        permanent: true,
      },
      // 12. Ghost static journal articles — replaced by published CMS articles
      {
        source: '/journal/peptide-coa-hplc-purity-testing-guide',
        destination: '/journal/why-peptide-purity-matters-in-scientific-research',
        permanent: true,
      },
      {
        source: '/journal/peptide-reconstitution-storage-guide',
        destination: '/journal/how-long-do-peptides-last-after-reconstitution',
        permanent: true,
      },
      {
        source: '/journal/bpc-157-tb-500-synergy',
        destination: '/journal/stack-research-peptides-safe-combinations-avoid',
        permanent: true,
      },
      {
        source: '/journal/mots-c-peptide-mitochondrial-exercise-mimetic-research',
        destination: '/journal/mots-c-dosage-reconstitution-research-guide',
        permanent: true,
      },
      {
        source: '/journal/nad-plus-peptide-mitochondrial-sirtuin-research-guide',
        destination: '/journal/nad-vs-nmn-vs-nr-research-comparison',
        permanent: true,
      },
      {
        source: '/journal/glp-3-peptide-triple-agonist-research-guide',
        destination: '/journal/glp-3-rt-peptide-triple-agonist-research-guide',
        permanent: true,
      },
      // 14. KLOW old slug — orphaned page (not in sitemap, not linked from shop grid),
      // superseded by the KLOW Blend product page. Found via GSC indexing audit, Dec 2026.
      {
        source: '/products/klow-80mg',
        destination: '/products/klow-blend',
        permanent: true,
      },
      {
        source: '/shop/klow-80mg',
        destination: '/products/klow-blend',
        permanent: true,
      },
      // 15. BPC-157 compounding-status article merged into the research-status
      // article (same facts, condensed) to resolve cannibalization. Found Dec 2026.
      {
        source: '/journal/bpc-157-compounding-status-2026',
        destination: '/journal/bpc-157-research-status-2026',
        permanent: true,
      },
      {
        source: '/journal/ghk-cu-ahk-cu-regulatory-update-2026',
        destination: '/journal/ghk-cu-ahk-cu-research-2026',
        permanent: true,
      },
    ]
  },
  turbopack: {
    root: path.resolve(dirname),
  },
}

export default withPayload(nextConfig, { devBundleServerPackages: false })
