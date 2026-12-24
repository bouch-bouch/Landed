// =========================================================================
// Connexion Gmail d'un utilisateur, en base (serveur uniquement)
// -------------------------------------------------------------------------
// Table « gmail_connexions », inaccessible depuis le navigateur. « userId » doit
// TOUJOURS venir de la session vérifiée, jamais d'un paramètre de la requête.
// =========================================================================

import "server-only";
import { creerClientAdmin } from "@/lib/supabase/admin";
import { chiffrer, dechiffrer } from "./chiffrement";

const TABLE = "gmail_connexions";

export type Connexion = {
  emailGmail: string;
  jetonChiffre: string;
  expiree: boolean;
};

const contexte = (userId: string) => `gmail:${userId}`;

export async function lireConnexion(userId: string): Promise<Connexion | null> {
  const { data, error } = await creerClientAdmin()
    .from(TABLE)
    .select("email_gmail, jeton_chiffre, expiree")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw new Error(`Lecture de la connexion : ${error.code}`);
  if (!data) return null;
  return {
    emailGmail: data.email_gmail,
    jetonChiffre: data.jeton_chiffre,
    expiree: data.expiree,
  };
}

// Jeton en clair, ou null s'il est illisible (clé GMAIL_TOKEN_KEY différente).
export function lireJeton(userId: string, connexion: Connexion): string | null {
  try {
    return dechiffrer(connexion.jetonChiffre, contexte(userId));
  } catch {
    return null;
  }
}

export async function enregistrerConnexion(
  userId: string,
  emailGmail: string,
  jeton: string,
): Promise<void> {
  const { error } = await creerClientAdmin()
    .from(TABLE)
    .upsert({
      user_id: userId,
      email_gmail: emailGmail,
      jeton_chiffre: chiffrer(jeton, contexte(userId)),
      expiree: false,
      updated_at: new Date().toISOString(),
    });
  if (error) throw new Error(`Enregistrement de la connexion : ${error.code}`);
}

// Note que Google refuse ce jeton (sauf s'il a été remplacé entre-temps).
export async function marquerExpiree(
  userId: string,
  connexion: Connexion,
): Promise<void> {
  const { error } = await creerClientAdmin()
    .from(TABLE)
    .update({ expiree: true, updated_at: new Date().toISOString() })
    .eq("user_id", userId)
    .eq("jeton_chiffre", connexion.jetonChiffre);
  if (error) console.error("[gmail] Marquage expiré :", error.code);
}

export async function supprimerConnexion(userId: string): Promise<void> {
  const { error } = await creerClientAdmin()
    .from(TABLE)
    .delete()
    .eq("user_id", userId);
  if (error) throw new Error(`Suppression de la connexion : ${error.code}`);
}
