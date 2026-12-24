// =========================================================================
// Page Profil (URL « /profil »)
// -------------------------------------------------------------------------
// Espace personnel où l'utilisateur gère son CV (et, en option, d'autres
// versions) et ses connexions (Gmail). Toute la partie interactive est dans
// les composants ProfilView et Connexions.
// =========================================================================

import { Connexions } from "@/components/profil/connexions";
import { ProfilView } from "@/components/profil/profil-view";

export default async function ProfilPage({
  searchParams,
}: {
  searchParams: Promise<{ [cle: string]: string | string[] | undefined }>;
}) {
  // « ?gmail=… » : résultat transmis au retour de Google.
  const { gmail } = await searchParams;

  return (
    <>
      <ProfilView />
      <Connexions retour={typeof gmail === "string" ? gmail : null} />
    </>
  );
}
