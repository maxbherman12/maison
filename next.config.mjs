/** @type {import('next').NextConfig} */
const nextConfig = {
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
