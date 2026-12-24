// =========================================================================
// GET /api/gmail/callback — retour de Google après l'accord (ou le refus)
// -------------------------------------------------------------------------
// Vérifie le « state », échange le code contre un jeton, le chiffre et
// l'enregistre, puis revient sur Profil avec le résultat (?gmail=…).
// =========================================================================

import type { NextRequest } from "next/server";
import {
  enregistrerConnexion,
  lireConnexion,
  lireJeton,
} from "@/lib/gmail/connexion";
import { consommerEtat } from "@/lib/gmail/etat-oauth";
import {
  echangerCode,
  lireAdresseGmail,
  origineDeclaree,
  revoquer,
} from "@/lib/gmail/google";
import { json, noterErreur, utilisateurConnecte } from "@/lib/gmail/reponses";
import type { RetourGmail } from "@/lib/gmail/types";

function versProfil(resultat: RetourGmail): Response {
  return new Response(null, {
    status: 303,
    headers: { Location: `/profil?gmail=${resultat}` },
  });
}

// Révocation « au mieux » : un échec ne doit pas masquer le résultat principal.
async function revoquerSansBloquer(jeton: string) {
  await revoquer(jeton).catch((e) => noterErreur("callback", e));
}

export async function GET(request: NextRequest) {
  const { userId } = await utilisateurConnecte();
  if (!userId) return json({ etat: "erreur" }, 401);

  const parametres = request.nextUrl.searchParams;
  if (!(await consommerEtat(userId, parametres.get("state"))))
    return versProfil("lien_expire");

  if (parametres.get("error") === "access_denied") return versProfil("refuse");
  const code = parametres.get("code");
  const origine = origineDeclaree(request);
  if (!code || !origine) return versProfil("erreur");

  // Jeton à révoquer si l'on ne parvient pas à l'enregistrer.
  let jetonOrphelin: string | null = null;
  try {
    const jetons = await echangerCode(origine, code);
    jetonOrphelin = jetons.jetonDurable ?? jetons.jetonAcces;
    if (!jetons.lectureAccordee) {
      await revoquerSansBloquer(jetonOrphelin);
      return versProfil("refuse");
    }
    if (!jetons.jetonDurable) throw new Error("Jeton durable absent");

    const adresse = await lireAdresseGmail(jetons.jetonAcces);
    const ancienne = await lireConnexion(userId);
    await enregistrerConnexion(userId, adresse, jetons.jetonDurable);
    jetonOrphelin = null;

    // Autre compte Gmail qu'avant : on révoque l'ancien. Pour le MÊME compte,
    // surtout pas : Google annulerait aussi l'accès qu'on vient d'obtenir.
    if (ancienne && ancienne.emailGmail !== adresse) {
      const ancienJeton = lireJeton(userId, ancienne);
      if (ancienJeton) await revoquerSansBloquer(ancienJeton);
    }
    return versProfil("ok");
  } catch (e) {
    noterErreur("callback", e);
    if (jetonOrphelin) await revoquerSansBloquer(jetonOrphelin);
    return versProfil("erreur");
  }
}
