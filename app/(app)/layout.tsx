// =========================================================================
// Layout de la zone CONNECTÉE (toutes les pages de l'app sauf login/signup)
// -------------------------------------------------------------------------
// - Vérifie qu'un utilisateur est connecté (sinon redirection vers /login).
// - Met à disposition les données (dossiers, candidatures, entretiens).
// - Affiche la mise en page principale (barre latérale + contenu), en passant
//   l'email de l'utilisateur à la barre latérale.
// =========================================================================

import { redirect } from "next/navigation";
import { AppShell } from "@/components/layout/app-shell";
import { SynchroLangue } from "@/components/layout/synchro-langue";
import { VerificationReponses } from "@/components/layout/verification-reponses";
import { CandidaturesProvider } from "@/lib/candidatures/store";
import { DossiersProvider } from "@/lib/dossiers/store";
import { EntretiensProvider } from "@/lib/entretiens/store";
import { creerClientServeur } from "@/lib/supabase/server";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Qui est connecté ? (Le middleware protège déjà, ceci est une sécurité en plus.)
  const supabase = await creerClientServeur();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  return (
    <DossiersProvider>
      <VerificationReponses userId={user.id} />
      <SynchroLangue enregistree={user.user_metadata?.langue} />
      <CandidaturesProvider>
        <EntretiensProvider>
          <AppShell email={user.email ?? ""}>{children}</AppShell>
        </EntretiensProvider>
      </CandidaturesProvider>
    </DossiersProvider>
  );
}
