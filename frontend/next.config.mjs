/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    esmExternals: 'loose',
  },
  webpack: (config, { isServer }) => {
    config.resolve.fallback = {
      ...config.resolve.fallback,
      fs: false,
      net: false,
      tls: false,
    };
    // Prevent server-only packages from being bundled on client
    if (!isServer) {
      config.resolve.alias = {
        ...config.resolve.alias,
        'crypto': false,
      };
    }
    return config;
  },
};

export default nextConfig;
