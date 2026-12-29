// =========================================================================
// Page « Mot de passe oublié » (URL « /mot-de-passe-oublie »)
// =========================================================================

import type { Metadata } from "next";
import { MotDePasseOublie } from "@/components/auth/mot-de-passe-oublie";
import { lireT } from "@/lib/i18n/serveur";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await lireT())("Mot de passe oublié — Landed") };
}

export default function MotDePasseOubliePage() {
  return <MotDePasseOublie />;
}
