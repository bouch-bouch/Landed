// =========================================================================
// Messages d'erreur de l'authentification, en français (à passer ensuite dans t(…))
// =========================================================================

import { aTraduire } from "@/lib/i18n/traduire";

// Traduit en français quelques messages d'erreur courants de Supabase.
export function traduireErreur(messageAnglais: string): string {
  if (messageAnglais.includes("Invalid login credentials")) {
    return aTraduire("Email ou mot de passe incorrect.");
  }
  if (messageAnglais.includes("User already registered")) {
    return aTraduire("Un compte existe déjà avec cet email.");
  }
  if (messageAnglais.includes("Password should be at least")) {
    return aTraduire("Le mot de passe doit contenir au moins 6 caractères.");
  }
  if (messageAnglais.includes("Email not confirmed")) {
    return aTraduire("Votre email n'est pas encore confirmé. Vérifiez votre boîte mail.");
  }
  if (messageAnglais.includes("Signups not allowed")) {
    return aTraduire("Les inscriptions sont fermées sur ce site.");
  }
  if (messageAnglais.includes("rate limit")) {
    return aTraduire("Trop d'essais rapprochés. Réessayez dans une heure.");
  }
  if (/address .*not authorized/i.test(messageAnglais)) {
    return aTraduire("L'email ne peut pas être envoyé à cette adresse.");
  }
  if (messageAnglais.includes("you can only request this after")) {
    return aTraduire("Un email vient déjà d'être demandé. Attendez une minute avant de réessayer.");
  }
  if (messageAnglais.includes("should be different from the old password")) {
    return aTraduire("Choisissez un mot de passe différent de l'ancien.");
  }
  if (/known to be weak|should contain/i.test(messageAnglais)) {
    return aTraduire("Ce mot de passe est trop facile à deviner. Choisissez-en un plus long, avec des lettres et des chiffres.");
  }
  if (/failed to fetch|network|load failed/i.test(messageAnglais)) {
    return aTraduire("La connexion a échoué. Vérifiez votre accès à Internet et réessayez.");
  }
  // Par défaut, on renvoie le message d'origine.
  return messageAnglais;
}
