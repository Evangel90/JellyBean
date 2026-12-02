/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // A second build directory (NEXT_DIST_DIR=.next-agent) lets a production build run next to `next dev`,
  // which owns `.next`.
  ...(process.env.NEXT_DIST_DIR ? { distDir: process.env.NEXT_DIST_DIR } : {}),
  // The browser reaches the JellyBean API through src/app/api/[...path]/route.ts, a server-side proxy
  // that adds the API key. There is deliberately no rewrite here: a rewrite cannot add a secret header
  // and cuts requests at 30 seconds.
};

export default nextConfig;
