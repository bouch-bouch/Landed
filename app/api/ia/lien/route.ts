// =========================================================================
// /api/ia/lien — gérer le lien de son IA depuis la page Profil
// -------------------------------------------------------------------------
//   GET    : état du lien et dernières actions de l'IA
//   POST   : crée un lien (l'ancien cesse de fonctionner)
//   PATCH  : passe de « lecture seule » à « lecture et ajout », ou l'inverse
//   DELETE : désactive le lien
// =========================================================================

import { memeOrigine } from "@/lib/gmail/google";
import { json, utilisateurConnecte } from "@/lib/gmail/reponses";
import {
  changerDroits,
  creerLien,
  lireStatut,
  supprimerLien,
} from "@/lib/ia/liens";

async function repondre(
  request: Request,
  action: (userId: string) => Promise<unknown>,
): Promise<Response> {
  if (request.method !== "GET" && !memeOrigine(request))
    return json({ etat: "erreur" }, 403);
  const { userId } = await utilisateurConnecte();
  if (!userId) return json({ etat: "erreur" }, 401);
  try {
    return json(await action(userId));
  } catch (e) {
    console.error("[ia/lien]", e instanceof Error ? e.message : "erreur");
    return json({ etat: "erreur" }, 502);
  }
}

// En cas de doute, l'accès le plus limité.
const lirePeutModifier = async (request: Request) =>
  (await request.json().catch(() => null))?.peutModifier === true;

export const GET = (request: Request) => repondre(request, lireStatut);

export const POST = (request: Request) =>
  repondre(request, async (userId) => ({
    jeton: await creerLien(userId, await lirePeutModifier(request)),
  }));

export const PATCH = (request: Request) =>
  repondre(request, async (userId) => {
    await changerDroits(userId, await lirePeutModifier(request));
    return { etat: "ok" };
  });

export const DELETE = (request: Request) =>
  repondre(request, async (userId) => {
    await supprimerLien(userId);
    return { etat: "ok" };
  });
