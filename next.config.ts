import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    serverActions: {
      // Lyria 3 Pro は最大 ~3 分の WAV を返す可能性があるためボディサイズを拡張
      bodySizeLimit: "20mb",
    },
  },
};

export default nextConfig;
