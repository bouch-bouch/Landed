// =========================================================================
// GET /api/gmail/statut — Gmail est-il connecté ? (page Profil)
// =========================================================================

import { lireConnexion } from "@/lib/gmail/connexion";
import { json, noterErreur, utilisateurConnecte } from "@/lib/gmail/reponses";
import type { StatutGmail } from "@/lib/gmail/types";

export async function GET() {
  const { userId } = await utilisateurConnecte();
  if (!userId) return json({ etat: "erreur" }, 401);
  try {
    const connexion = await lireConnexion(userId);
    const statut: StatutGmail = {
      connecte: connexion !== null,
      email: connexion?.emailGmail ?? null,
      expiree: connexion?.expiree ?? false,
    };
    return json(statut);
  } catch (e) {
    noterErreur("statut", e);
    return json({ etat: "erreur" }, 500);
  }
}
