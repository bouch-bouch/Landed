// =========================================================================
// Chiffrement AES-256-GCM (serveur uniquement)
// -------------------------------------------------------------------------
// Clé : GMAIL_TOKEN_KEY (32 octets en base64). Elle doit être IDENTIQUE en
// local et dans Vercel, car la base est partagée.
//
// Le « contexte » (ex. l'identifiant de l'utilisateur) est authentifié avec le
// texte : une valeur chiffrée pour l'un est illisible pour un autre.
// =========================================================================

import "server-only";
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

const ALGORITHME = "aes-256-gcm";

function lireCle(): Buffer {
  const cle = Buffer.from(process.env.GMAIL_TOKEN_KEY ?? "", "base64");
  if (cle.length !== 32) throw new Error("GMAIL_TOKEN_KEY absente ou invalide.");
  return cle;
}

// Résultat : « iv.sceau.texte », chaque partie en base64url.
export function chiffrer(texte: string, contexte: string): string {
  const iv = randomBytes(12);
  const chiffreur = createCipheriv(ALGORITHME, lireCle(), iv);
  chiffreur.setAAD(Buffer.from(contexte));
  const donnees = Buffer.concat([
    chiffreur.update(texte, "utf8"),
    chiffreur.final(),
  ]);
  return [iv, chiffreur.getAuthTag(), donnees]
    .map((partie) => partie.toString("base64url"))
    .join(".");
}

// Lève une erreur si la valeur a été modifiée, ou si la clé ou le contexte ne
// correspondent pas.
export function dechiffrer(valeur: string, contexte: string): string {
  const [iv, sceau, donnees] = valeur
    .split(".")
    .map((partie) => Buffer.from(partie, "base64url"));
  if (iv?.length !== 12 || sceau?.length !== 16 || !donnees)
    throw new Error("Valeur chiffrée invalide.");
  const dechiffreur = createDecipheriv(ALGORITHME, lireCle(), iv, {
    authTagLength: 16,
  });
  dechiffreur.setAAD(Buffer.from(contexte));
  dechiffreur.setAuthTag(sceau);
  return Buffer.concat([
    dechiffreur.update(donnees),
    dechiffreur.final(),
  ]).toString("utf8");
}
