/** @type {import('next').NextConfig} */
const nextConfig = {
  // Client pages are reached by an unguessable link: keep them out of search
  // engines and never leak the link to sites they load from.
  async headers() {
    return [
      {
        source: '/c/:path*',
        headers: [
          { key: 'Referrer-Policy', value: 'no-referrer' },
          { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
        ],
      },
    ];
  },
  // Invoice PDFs embed Jost, read from disk when an invoice is generated
  // (a Server Action on the new-invoice route).
  outputFileTracingIncludes: {
    '/projects/**': ['./lib/invoices/fonts/*.ttf'],
  },
  experimental: {
    serverActions: {
      // Furniture photos arrive as resized JPEGs of at most 4 MB
      // (MAX_PHOTO_BYTES); this leaves room for the multipart overhead and
      // matches Vercel's request body limit.
      bodySizeLimit: '4.5mb',
    },
  },
};

export default nextConfig;
