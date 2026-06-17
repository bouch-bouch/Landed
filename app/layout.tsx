// =========================================================================
// Layout racine de l'application
// -------------------------------------------------------------------------
// Ce fichier enveloppe TOUTES les pages. Il charge les polices Google Fonts
// (Fraunces pour les titres, Inter pour le texte) et applique la mise en page
// principale avec la barre latérale (voir le composant AppShell).
// =========================================================================

import type { Metadata } from "next";
import { Fraunces, Inter } from "next/font/google";
import "./globals.css";
import { AppShell } from "@/components/layout/app-shell";
import { CandidaturesProvider } from "@/lib/candidatures/store";

// Police serif pour les titres — rendu éditorial et sobre.
const fraunces = Fraunces({
  variable: "--font-fraunces",
  subsets: ["latin"],
  display: "swap",
});

// Police sans-serif pour le corps de texte.
const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

// Informations affichées dans l'onglet du navigateur.
export const metadata: Metadata = {
  title: "Landed — Suivi de candidatures",
  description:
    "Application personnelle de suivi de candidatures (stages, alternances, CDI).",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fr" className={`${fraunces.variable} ${inter.variable}`}>
      <body className="min-h-screen antialiased">
        {/* CandidaturesProvider = données partagées (chargées du localStorage).
            AppShell = barre latérale + zone de contenu principale. */}
        <CandidaturesProvider>
          <AppShell>{children}</AppShell>
        </CandidaturesProvider>
      </body>
    </html>
  );
}
