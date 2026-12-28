import type { NextConfig } from "next";
import { ANCIENNE_ADRESSE, adresseDuSite } from "./lib/adresse";

const adresse = adresseDuSite();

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

  // L'ancienne adresse renvoie vers la nouvelle, sauf « /api » : la tâche
  // quotidienne de Vercel ne suit pas les redirections, et les liens d'agenda
  // déjà copiés chez Google, Apple ou Microsoft doivent continuer à répondre.
  async redirects() {
    if (!adresse || adresse === ANCIENNE_ADRESSE) return [];
    return [
      {
        source: "/:chemin((?!api/|_next/).*)",
        has: [{ type: "host", value: new URL(ANCIENNE_ADRESSE).host }],
        destination: `${adresse}/:chemin`,
        permanent: false,
      },
    ];
  },
};

export default nextConfig;
