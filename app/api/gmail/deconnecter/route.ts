// =========================================================================
// POST /api/gmail/deconnecter — révoque l'accès chez Google PUIS supprime le
// jeton. Uniquement en POST : un simple lien ne peut pas déconnecter.
// -------------------------------------------------------------------------
// Si Google ne répond pas, on garde le jeton et on signale l'échec : le
// supprimer laisserait l'accès ouvert sans moyen de le révoquer d'ici.
// =========================================================================

import {
  lireConnexion,
  lireJeton,
  supprimerConnexion,
} from "@/lib/gmail/connexion";
import { memeOrigine, revoquer } from "@/lib/gmail/google";
import { json, noterErreur, utilisateurConnecte } from "@/lib/gmail/reponses";

export async function POST(request: Request) {
  if (!memeOrigine(request)) return json({ etat: "erreur" }, 403);
  const { userId } = await utilisateurConnecte();
  if (!userId) return json({ etat: "erreur" }, 401);
  try {
    const connexion = await lireConnexion(userId);
    if (!connexion) return json({ etat: "ok" });

    // Jeton illisible (clé de chiffrement différente) : impossible de le
    // révoquer d'ici, l'interface indique comment le faire chez Google.
    const jeton = lireJeton(userId, connexion);
    if (jeton) await revoquer(jeton);
    await supprimerConnexion(userId);
    return json({ etat: jeton ? "ok" : "a_revoquer" });
  } catch (e) {
    noterErreur("deconnecter", e);
    return json({ etat: "erreur" }, 502);
  }
}
