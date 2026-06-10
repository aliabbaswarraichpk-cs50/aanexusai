/** @type {import('next').NextConfig} */
const nextConfig = {
  async redirects() {
    return [
      {
        source: "/",
        destination: "/chat",
        permanent: false,
      },
    ];
  },
  serverExternalPackages: ["@sparticuz/chromium-min", "puppeteer-core", "puppeteer"],
};

export default nextConfig;