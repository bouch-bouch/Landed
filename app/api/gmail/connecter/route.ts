// =========================================================================
// POST /api/gmail/connecter — envoie l'utilisateur vers l'accord de Google
// =========================================================================

import { creerEtat } from "@/lib/gmail/etat-oauth";
import {
  memeOrigine,
  origineDeclaree,
  urlAutorisation,
} from "@/lib/gmail/google";
import { json, noterErreur, utilisateurConnecte } from "@/lib/gmail/reponses";

export async function POST(request: Request) {
  if (!memeOrigine(request)) return json({ etat: "erreur" }, 403);
  const { userId } = await utilisateurConnecte();
  if (!userId) return json({ etat: "erreur" }, 401);

  // 303 : le navigateur poursuit en GET après l'envoi du formulaire.
  const versProfil = () =>
    new Response(null, {
      status: 303,
      headers: { Location: "/profil?gmail=erreur" },
    });

  const origine = origineDeclaree(request);
  if (!origine) return versProfil();
  try {
    const url = urlAutorisation(origine, await creerEtat(userId));
    return new Response(null, { status: 303, headers: { Location: url } });
  } catch (e) {
    noterErreur("connecter", e);
    return versProfil();
  }
}
