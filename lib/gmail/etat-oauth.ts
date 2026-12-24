// =========================================================================
// « State » OAuth : prouve que le retour de Google répond à une demande faite
// par CET utilisateur, dans CE navigateur (serveur uniquement)
// -------------------------------------------------------------------------
// Une valeur aléatoire part chez Google ; la même est gardée, chiffrée avec
// l'identifiant de l'utilisateur, dans un cookie illisible par la page. Le
// cookie vit 10 minutes et est effacé dès le premier retour, réussi ou non :
// le « state » ne sert donc qu'une fois.
// =========================================================================

import "server-only";
import { randomBytes, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { chiffrer, dechiffrer } from "./chiffrement";

const COOKIE = "landed_gmail_etat";
const CHEMIN = "/api/gmail/callback";
const DUREE_S = 600;

const contexte = (userId: string) => `etat-oauth:${userId}`;

export async function creerEtat(userId: string): Promise<string> {
  const etat = randomBytes(32).toString("base64url");
  const contenu = JSON.stringify({ etat, expire: Date.now() + DUREE_S * 1000 });
  (await cookies()).set(COOKIE, chiffrer(contenu, contexte(userId)), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax", // Le cookie doit suivre la redirection depuis Google
    path: CHEMIN,
    maxAge: DUREE_S,
  });
  return etat;
}

// Vérifie le « state » reçu et le consomme, quel que soit le résultat.
export async function consommerEtat(
  userId: string,
  recu: string | null,
): Promise<boolean> {
  const magasin = await cookies();
  const valeur = magasin.get(COOKIE)?.value;
  magasin.set(COOKIE, "", { path: CHEMIN, maxAge: 0 });
  if (!valeur || !recu) return false;
  try {
    const { etat, expire } = JSON.parse(dechiffrer(valeur, contexte(userId)));
    const attendu = Buffer.from(etat);
    const obtenu = Buffer.from(recu);
    return (
      Date.now() < expire &&
      attendu.length === obtenu.length &&
      timingSafeEqual(attendu, obtenu)
    );
  } catch {
    // Cookie modifié, ou créé par un autre utilisateur.
    return false;
  }
}
