/** @type {import('next').NextConfig} */
const backendOrigin = (process.env.BACKEND_URL || 'http://localhost:8000').replace(/\/$/, '');

const nextConfig = {
  /* config options here */
  reactCompiler: true,
  allowedDevOrigins: ['3e51-103-141-113-255.ngrok-free.app', '*.ngrok-free.app'],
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
