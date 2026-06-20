// =========================================================================
// Modèle de données d'un « dossier »
// -------------------------------------------------------------------------
// Un dossier permet de regrouper des candidatures par thématique ou par
// période (ex. « PE », « M&A », « Stage été 2025 »).
//
// Une candidature peut appartenir à zéro ou un dossier (cf. champ
// « dossierId » dans lib/candidatures/types.ts).
// =========================================================================

export type Dossier = {
  id: string; // Identifiant unique (généré automatiquement par la base)
  nom: string; // Nom affiché (ex. « Stage été 2025 »)
};

// Données du formulaire = un dossier sans son identifiant (créé à l'ajout).
export type DossierSansId = Omit<Dossier, "id">;
