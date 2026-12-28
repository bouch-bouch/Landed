import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Protections de base envoyées avec chaque page.
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          // Interdit d'afficher Landed dans une page d'un autre site (clics piégés).
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          // Les sites ouverts depuis Landed ne voient pas la page d'origine.
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
    ];
  },
};

export default nextConfig;
