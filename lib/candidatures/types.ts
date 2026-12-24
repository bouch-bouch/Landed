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
// Liste affichée dans le menu « Source » du formulaire (ordre conservé tel quel).
// La colonne « source » en base est un simple texte (aucune contrainte) : les
// anciennes valeurs enregistrées avant cette liste (ex. « Site carrière »,
// « Cooptation ») restent valides et affichables — le formulaire les conserve
// en option si besoin (cf. candidature-form-dialog.tsx).
export const SOURCES = [
  "LinkedIn",
  "Welcome to the Jungle",
  "JobTeaser",
  "Indeed",
  "Glassdoor",
  "Apec",
  "HelloWork",
  "eFinancialCareers",
  "Site carrière de l'entreprise",
  "Career center / école",
  "Cooptation / recommandation",
  "Candidature spontanée",
  "Salon / forum",
  "Autre",
] as const;
export type Source = (typeof SOURCES)[number];

// --- Niveau d'intérêt -----------------------------------------------------
export const NIVEAUX_INTERET = ["Faible", "Moyen", "Élevé"] as const;
export type NiveauInteret = (typeof NIVEAUX_INTERET)[number];

// --- Statuts --------------------------------------------------------------
// La liste ci-dessous suit la progression naturelle d'une candidature.
// C'est la SEULE source de vérité : formulaire, badges du tableau, colonnes
// du Kanban et cartes du Dashboard la lisent. Ne JAMAIS dupliquer ailleurs.
//
// Anciens statuts d'entretien (« Entretien RH/technique/final », « Étude de
// cas ») fusionnés en un seul « Entretien ». Les anciennes valeurs encore
// présentes en base sont remappées à la lecture (cf. lib/candidatures/db.ts).
export const STATUTS = [
  "À postuler",
  "Postulé",
  "Relancé",
  "Entretien",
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
//  - ambre  : processus en cours (relance, entretien…)
//  - vert   : issue positive
//  - rouge  : issue négative
export const TON_PAR_STATUT: Record<Statut, TonStatut> = {
  "À postuler": "neutre",
  Postulé: "info",
  Relancé: "attention",
  Entretien: "attention",
  "Offre reçue": "succes",
  Accepté: "succes",
  Refusé: "danger",
  Abandonné: "neutre",
};

// --- Regroupements de statuts (utilisés par les cartes du Dashboard) -------

// Statuts considérés comme « entretien » (un seul désormais).
export const STATUTS_ENTRETIEN: Statut[] = ["Entretien"];

// Statuts considérés comme « terminés » : la candidature n'est plus active.
export const STATUTS_TERMINES: Statut[] = ["Accepté", "Refusé", "Abandonné"];

// Statuts qui signifient que l'entreprise a répondu (au-delà du simple « Postulé »).
// On exclut « Relancé » (c'est le candidat qui relance) et « Abandonné ».
export const STATUTS_REPONSE_RECUE: Statut[] = [
  "Entretien",
  "Offre reçue",
  "Accepté",
  "Refusé",
];

// --- Contacts supplémentaires ---------------------------------------------
// Le contact principal reste dans « contactNom » / « contactEmail » ; les
// suivants sont rangés dans la liste « autresContacts ».
export type Contact = {
  nom: string;
  email: string;
};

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
  autresContacts: Contact[]; // Contacts supplémentaires (liste vide si aucun)
  notes: string; // Texte libre
  // Dossier de rangement (null = candidature « non classée »).
  dossierId: string | null;
  // CV utilisé pour cette candidature (null = aucun CV associé). Référence un
  // CV de la page Profil ; si ce CV est supprimé, le lien repasse à null.
  cvId: string | null;
};

// Données du formulaire = une candidature sans son identifiant (créé à l'ajout).
export type CandidatureSansId = Omit<Candidature, "id">;
