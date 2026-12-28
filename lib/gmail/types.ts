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
  // « vuLe » : date de consultation à enregistrer une fois la liste affichée.
  | { etat: "ok"; echanges: Echange[]; vuLe: number }
  | {
      etat:
        | "non_configure" // Gmail n'est pas mis en place sur cette installation
        | "non_connecte"
        | "expire"
        | "aucun_email"
        | "erreur";
    };

// Réponse de /api/gmail/nouvelles : candidatures à signaler.
export type ReponseNouvelles =
  | { etat: "ok"; ids: string[] }
  | { etat: "non_connecte" | "expire" | "erreur" };

// Réponse de /api/gmail/statut.
export type StatutGmail = {
  connecte: boolean;
  email: string | null;
  expiree: boolean;
};

// Résultat transmis à la page Profil au retour de Google (?gmail=…).
export type RetourGmail = "ok" | "refuse" | "lien_expire" | "erreur";
