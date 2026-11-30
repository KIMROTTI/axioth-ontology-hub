/** @type {import('next').NextConfig} */
const nextConfig = {
  outputFileTracingIncludes: { '/**': ['./data/**/*', './messages/*'] },
};
export default nextConfig;
