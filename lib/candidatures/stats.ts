// =========================================================================
// Statistiques du Dashboard (calcul pur, lecture seule)
// -------------------------------------------------------------------------
// À partir d'une liste de candidatures, on calcule tous les chiffres affichés
// sur le Dashboard : indicateurs clés, répartition par statut et entonnoir du
// pipeline. Aucune écriture, aucune dépendance à la base : juste du calcul.
//
// On garde ça à part (sans JSX) pour que la vue reste simple et que ces calculs
// soient faciles à relire.
// =========================================================================

import { STATUTS, type Candidature, type Statut } from "./types";
import { relanceAFaire } from "./filtres";

export type StatsDashboard = {
  // --- Indicateurs clés ---
  total: number;
  enCours: number; // ni Refusé ni Abandonné
  entretiens: number; // statut « Entretien »
  offres: number; // « Offre reçue » + « Accepté »
  relances: number; // relances à faire (aujourd'hui ou passées)

  // --- Répartition : un compteur par statut ---
  parStatut: Record<Statut, number>;

  // --- Entonnoir (sur la base du statut ACTUEL) ---
  postulePlus: number; // a atteint au moins « Postulé »
  entretienPlus: number; // a atteint au moins « Entretien »
  offrePlus: number; // a atteint au moins « Offre reçue »
  acceptes: number; // « Accepté »

  // --- Sorties ---
  refuses: number;
  abandonnes: number;
};

// Calcule toutes les statistiques en une seule passe sur la liste.
export function calculerStats(
  candidatures: Candidature[],
  aujourdhui: string,
): StatsDashboard {
  // On part d'un compteur à zéro pour chaque statut connu.
  const parStatut = Object.fromEntries(
    STATUTS.map((statut) => [statut, 0]),
  ) as Record<Statut, number>;

  let relances = 0;
  for (const c of candidatures) {
    parStatut[c.statut] += 1;
    if (relanceAFaire(c, aujourdhui)) relances += 1;
  }

  const total = candidatures.length;

  // Entonnoir : chaque niveau = candidatures ayant atteint AU MOINS ce stade,
  // déduit du statut actuel (on ne stocke pas l'historique des étapes).
  const acceptes = parStatut["Accepté"];
  const offrePlus = parStatut["Offre reçue"] + acceptes;
  const entretienPlus = parStatut["Entretien"] + offrePlus;
  const postulePlus = parStatut["Postulé"] + parStatut["Relancé"] + entretienPlus;

  const refuses = parStatut["Refusé"];
  const abandonnes = parStatut["Abandonné"];

  return {
    total,
    // « En cours » = tout sauf les candidatures Refusées ou Abandonnées.
    enCours: total - refuses - abandonnes,
    entretiens: parStatut["Entretien"],
    offres: parStatut["Offre reçue"] + acceptes,
    relances,
    parStatut,
    postulePlus,
    entretienPlus,
    offrePlus,
    acceptes,
    refuses,
    abandonnes,
  };
}
