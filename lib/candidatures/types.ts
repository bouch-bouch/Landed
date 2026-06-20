// =========================================================================
// Modèle de données d'une candidature
// -------------------------------------------------------------------------
// Ce fichier décrit « ce qu'est » une candidature dans Landed : tous ses
// champs, ainsi que les listes de choix (types de contrat, statuts, sources…)
// et les couleurs associées aux statuts.
//
// Tout est centralisé ici pour qu'il n'y ait qu'un seul endroit à modifier
// si l'on veut ajouter un statut, une source, etc.
// =========================================================================

// --- Types de contrat -----------------------------------------------------
export const TYPES_CONTRAT = [
  "Stage",
  "Alternance",
  "CDI",
  "CDD",
  "Autre",
] as const;
export type TypeContrat = (typeof TYPES_CONTRAT)[number];

// --- Sources de la candidature --------------------------------------------
export const SOURCES = [
  "LinkedIn",
  "Site carrière",
  "Cooptation",
  "Autre",
] as const;
export type Source = (typeof SOURCES)[number];

// --- Niveau d'intérêt -----------------------------------------------------
export const NIVEAUX_INTERET = ["Faible", "Moyen", "Élevé"] as const;
export type NiveauInteret = (typeof NIVEAUX_INTERET)[number];

// --- Statuts --------------------------------------------------------------
// L'ordre ci-dessous suit la progression naturelle d'une candidature.
export const STATUTS = [
  "À postuler",
  "Postulé",
  "Relancé",
  "Entretien RH",
  "Entretien technique",
  "Étude de cas",
  "Entretien final",
  "Offre reçue",
  "Accepté",
  "Refusé",
  "Abandonné",
] as const;
export type Statut = (typeof STATUTS)[number];

// « Ton » de couleur d'un statut, basé sur la charte graphique.
// neutre = gris, info = bleu, attention = ambre, succès = vert, danger = rouge.
export type TonStatut = "neutre" | "info" | "attention" | "succes" | "danger";

// Couleur associée à chaque statut. Sémantique :
//  - gris   : pas encore lancé / abandonné
//  - bleu   : candidature envoyée, en attente de réponse
//  - ambre  : processus en cours (relance, entretiens…)
//  - vert   : issue positive
//  - rouge  : issue négative
export const TON_PAR_STATUT: Record<Statut, TonStatut> = {
  "À postuler": "neutre",
  Postulé: "info",
  Relancé: "attention",
  "Entretien RH": "attention",
  "Entretien technique": "attention",
  "Étude de cas": "attention",
  "Entretien final": "attention",
  "Offre reçue": "succes",
  Accepté: "succes",
  Refusé: "danger",
  Abandonné: "neutre",
};

// --- Regroupements de statuts (utilisés par les cartes du Dashboard) -------

// Statuts d'entretien (incluant l'étude de cas, qui fait partie du process).
export const STATUTS_ENTRETIEN: Statut[] = [
  "Entretien RH",
  "Entretien technique",
  "Étude de cas",
  "Entretien final",
];

// Statuts considérés comme « terminés » : la candidature n'est plus active.
export const STATUTS_TERMINES: Statut[] = ["Accepté", "Refusé", "Abandonné"];

// Statuts qui signifient que l'entreprise a répondu (au-delà du simple « Postulé »).
// On exclut « Relancé » (c'est le candidat qui relance) et « Abandonné ».
export const STATUTS_REPONSE_RECUE: Statut[] = [
  "Entretien RH",
  "Entretien technique",
  "Étude de cas",
  "Entretien final",
  "Offre reçue",
  "Accepté",
  "Refusé",
];

// --- La candidature elle-même ---------------------------------------------
export type Candidature = {
  id: string; // Identifiant unique (généré automatiquement)
  entreprise: string; // Obligatoire
  poste: string; // Obligatoire
  typeContrat: TypeContrat;
  localisation: string;
  statut: Statut;
  dateCandidature: string; // Format "AAAA-MM-JJ" (vide si non renseigné)
  source: Source;
  prochaineAction: string;
  dateProchaineAction: string; // Format "AAAA-MM-JJ"
  niveauInteret: NiveauInteret;
  remuneration: string; // Optionnel
  lienOffre: string; // Optionnel (URL)
  contactNom: string; // Optionnel
  contactEmail: string; // Optionnel
  notes: string; // Texte libre
  // Dossier de rangement (null = candidature « non classée »).
  dossierId: string | null;
};

// Données du formulaire = une candidature sans son identifiant (créé à l'ajout).
export type CandidatureSansId = Omit<Candidature, "id">;
