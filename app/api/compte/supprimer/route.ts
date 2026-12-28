// =========================================================================
// POST /api/compte/supprimer — supprime le compte connecté et ses données
// -------------------------------------------------------------------------
// Ordre voulu : Gmail, puis les fichiers CV, puis le compte. Tant que le compte
// existe, l'utilisateur peut relancer une suppression interrompue ; l'inverse
// laisserait des fichiers que plus personne ne pourrait supprimer.
//
// L'adresse email saisie doit être celle du compte : c'est la confirmation.
// =========================================================================

import {
  retirerAccesGmail,
  supprimerFichiers,
  supprimerUtilisateur,
} from "@/lib/compte/suppression";
import type { ReponseSuppression } from "@/lib/compte/types";
import { memeOrigine } from "@/lib/gmail/google";
import { json, noterErreur } from "@/lib/gmail/reponses";
import { creerClientServeur } from "@/lib/supabase/server";

const repondre = (reponse: ReponseSuppression, status = 200) =>
  json(reponse, status);

export async function POST(request: Request) {
  if (!memeOrigine(request)) return repondre({ etat: "erreur" }, 403);
  const supabase = await creerClientServeur();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user?.email) return repondre({ etat: "erreur" }, 401);

  const corps = await request.json().catch(() => null);
  const saisie = typeof corps?.email === "string" ? corps.email : "";
  if (saisie.trim().toLowerCase() !== user.email.toLowerCase())
    return repondre({ etat: "email_different" }, 400);

  // Passe à vrai dès que quelque chose a pu être effacé.
  let commencee = false;
  let gmail: Awaited<ReturnType<typeof retirerAccesGmail>>;
  try {
    gmail = await retirerAccesGmail(user.id);
    commencee = true;
    await supprimerFichiers(user.id);
    await supprimerUtilisateur(user.id);
  } catch (e) {
    noterErreur("suppression du compte", e);
    return repondre({ etat: commencee ? "incomplete" : "erreur" }, 502);
  }

  // Le compte n'existe plus : on retire aussi la session du navigateur.
  await supabase.auth.signOut({ scope: "local" }).catch(() => {});
  return repondre({ etat: "ok", gmailARevoquer: gmail === "a_revoquer" });
}
