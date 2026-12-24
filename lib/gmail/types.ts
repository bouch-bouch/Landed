// =========================================================================
// Types partagés entre les routes /api/gmail et l'interface
// =========================================================================

// Un email échangé avec un contact. Jamais le contenu complet : seulement les
// en-têtes et le court extrait fourni par Gmail.
export type Echange = {
  id: string;
  date: number; // Millisecondes
  sens: "recu" | "envoye";
  expediteur: string;
  objet: string;
  extrait: string;
  lien: string; // Ouvre la conversation dans Gmail
};

// Réponse de /api/gmail/echanges.
export type ReponseEchanges =
  | { etat: "ok"; echanges: Echange[] }
  | { etat: "non_connecte" | "expire" | "aucun_email" | "erreur" };

// Réponse de /api/gmail/statut.
export type StatutGmail = {
  connecte: boolean;
  email: string | null;
  expiree: boolean;
};

// Résultat transmis à la page Profil au retour de Google (?gmail=…).
export type RetourGmail = "ok" | "refuse" | "lien_expire" | "erreur";
