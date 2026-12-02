/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // The browser talks to the JellyBean API through this proxy, so there is one origin and no CORS.
  async rewrites() {
    const api = process.env.API_URL ?? 'http://localhost:4020';
    return [{ source: '/api/:path*', destination: `${api}/:path*` }];
  },
};

export default nextConfig;
