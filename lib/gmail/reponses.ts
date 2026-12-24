// =========================================================================
// Petits utilitaires communs aux routes /api/gmail (serveur uniquement)
// =========================================================================

import "server-only";
import { creerClientServeur } from "@/lib/supabase/server";

// Utilisateur connecté, vérifié auprès de Supabase (null si personne).
export async function utilisateurConnecte() {
  const supabase = await creerClientServeur();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return { supabase, userId: user?.id ?? null };
}

// Réponse JSON jamais mise en cache (ni navigateur, ni intermédiaire).
export function json(donnees: unknown, status = 200): Response {
  return Response.json(donnees, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}

// N'écrit que notre propre message d'erreur : jamais de jeton ni d'email.
export function noterErreur(etape: string, e: unknown): void {
  console.error(`[gmail/${etape}]`, e instanceof Error ? e.message : "erreur");
}
