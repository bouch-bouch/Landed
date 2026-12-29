// =========================================================================
// Page « Nouveau mot de passe » (URL « /nouveau-mot-de-passe »)
// -------------------------------------------------------------------------
// Ouverte par le lien reçu par email. Deux formes de lien, selon le modèle d'email
// réglé dans Supabase :
//   - « ?token_hash=… » : celui de Landed (voir README), valable sur tout appareil ;
//   - « ?code=… » : celui de Supabase par défaut, valable seulement dans le
//     navigateur où la demande a été faite.
// =========================================================================

import type { Metadata } from "next";
import { NouveauMotDePasse } from "@/components/auth/nouveau-mot-de-passe";
import { lireT } from "@/lib/i18n/serveur";

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: (await lireT())("Nouveau mot de passe — Landed"),
    // L'adresse contient un code secret : elle n'est transmise à aucun autre site.
    referrer: "no-referrer",
  };
}

const texte = (valeur: string | string[] | undefined) =>
  typeof valeur === "string" && valeur ? valeur : null;

export default async function NouveauMotDePassePage({
  searchParams,
}: {
  searchParams: Promise<{ [cle: string]: string | string[] | undefined }>;
}) {
  const { token_hash, code } = await searchParams;
  return (
    <NouveauMotDePasse
      jeton={texte(token_hash)}
      avecCode={texte(code) !== null}
    />
  );
}
