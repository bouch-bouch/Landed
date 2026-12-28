// =========================================================================
// Layout racine de l'application
// -------------------------------------------------------------------------
// Ce fichier enveloppe TOUTES les pages. Il charge les polices Google Fonts
// (Fraunces pour les titres, Inter pour le texte).
//
// La mise en page diffère ensuite selon la zone :
//   - zone connectée  (dossier « (app) »)  : barre latérale + données.
//   - zone publique   (dossier « (auth) ») : pages de connexion/inscription.
// =========================================================================

import type { Metadata, Viewport } from "next";
import { Fraunces, Inter } from "next/font/google";
import "./globals.css";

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

// Téléphone : quand le clavier s'ouvre, la page se réduit au lieu d'être
// recouverte (pris en compte par Chrome et Firefox sur Android).
export const viewport: Viewport = { interactiveWidget: "resizes-content" };

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fr" className={`${fraunces.variable} ${inter.variable}`}>
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
