/** @type {import('next').NextConfig} */
const backendOrigin = (process.env.BACKEND_URL || 'http://localhost:8000').replace(/\/$/, '');

const nextConfig = {
  /* config options here */
  reactCompiler: true,
  serverExternalPackages: ['nodemailer'],
  async rewrites() {
    return [
      {
        source: '/api/backend/:path*',
        destination: `${backendOrigin}/:path*`,
      },
    ];
  },
};

export default nextConfig;
