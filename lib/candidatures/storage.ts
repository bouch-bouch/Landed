// =========================================================================
// Sauvegarde locale des candidatures (localStorage)
// -------------------------------------------------------------------------
// Pour l'instant, les candidatures sont enregistrées dans le navigateur
// (localStorage). Elles survivent donc à un rafraîchissement de la page, mais
// restent propres à ce navigateur/cet ordinateur.
//
// Plus tard, ces deux fonctions seront remplacées par des appels à Supabase.
// =========================================================================

import type { Candidature } from "./types";

// Clé sous laquelle les données sont stockées. Le « v1 » permettra de gérer
// une éventuelle évolution du format plus tard.
const CLE_STOCKAGE = "landed.candidatures.v1";

// Lit les candidatures enregistrées. Renvoie une liste vide si rien n'est
// stocké ou si les données sont illisibles (on évite ainsi un plantage).
export function chargerCandidatures(): Candidature[] {
  // localStorage n'existe que côté navigateur, pas côté serveur.
  if (typeof window === "undefined") return [];

  try {
    const brut = window.localStorage.getItem(CLE_STOCKAGE);
    if (!brut) return [];
    const donnees = JSON.parse(brut);
    // On s'assure que c'est bien une liste avant de la renvoyer.
    return Array.isArray(donnees) ? (donnees as Candidature[]) : [];
  } catch {
    return [];
  }
}

// Enregistre la liste complète des candidatures.
export function sauvegarderCandidatures(candidatures: Candidature[]): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(CLE_STOCKAGE, JSON.stringify(candidatures));
}
