// =========================================================================
// Page Profil (URL « /profil »)
// -------------------------------------------------------------------------
// Espace personnel où l'utilisateur gère son CV (et, en option, d'autres
// versions), ses connexions (Gmail, IA) et son compte. Toute la partie interactive
// est dans les composants ProfilView, Connexions, ConnexionIa et SuppressionCompte.
// =========================================================================

import { ConnexionIa } from "@/components/profil/connexion-ia";
import { Connexions } from "@/components/profil/connexions";
import { ProfilView } from "@/components/profil/profil-view";
import { SuppressionCompte } from "@/components/profil/suppression-compte";
import { gmailConfigure } from "@/lib/gmail/google";
import { creerClientServeur } from "@/lib/supabase/server";

export default async function ProfilPage({
  searchParams,
}: {
  searchParams: Promise<{ [cle: string]: string | string[] | undefined }>;
}) {
  // « ?gmail=… » : résultat transmis au retour de Google.
  const { gmail } = await searchParams;

  const supabase = await creerClientServeur();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return (
    <>
      <ProfilView />
      {gmailConfigure() && (
        <Connexions retour={typeof gmail === "string" ? gmail : null} />
      )}
      <ConnexionIa />
      {user?.email && (
        <SuppressionCompte email={user.email} gmail={gmailConfigure()} />
      )}
    </>
  );
}
