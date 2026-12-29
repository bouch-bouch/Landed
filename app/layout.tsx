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
import { LangueProvider } from "@/lib/i18n/contexte";
import { lireLangue, lireT } from "@/lib/i18n/serveur";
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
export async function generateMetadata(): Promise<Metadata> {
  const t = await lireT();
  return {
    title: t("Landed — Suivi de candidatures"),
    description: t(
      "Application personnelle de suivi de candidatures (stages, alternances, CDI).",
    ),
  };
}

// Téléphone : quand le clavier s'ouvre, la page se réduit au lieu d'être
// recouverte (pris en compte par Chrome et Firefox sur Android).
export const viewport: Viewport = { interactiveWidget: "resizes-content" };

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const langue = await lireLangue();
  return (
    <html lang={langue} className={`${fraunces.variable} ${inter.variable}`}>
      <body className="min-h-screen antialiased">
        <LangueProvider initiale={langue}>{children}</LangueProvider>
      </body>
    </html>
  );
}
