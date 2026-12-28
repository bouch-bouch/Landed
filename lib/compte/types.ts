// Réponse de la route POST /api/compte/supprimer.
export type ReponseSuppression =
  | { etat: "ok"; gmailARevoquer: boolean }
  // L'email saisi n'est pas celui du compte : rien n'a été supprimé.
  | { etat: "email_different" }
  // Échec avant toute suppression.
  | { etat: "erreur" }
  // Échec en cours de route : une partie des données peut déjà être effacée.
  | { etat: "incomplete" };
