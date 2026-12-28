// =========================================================================
// Types partagés entre /api/ia/lien et la section « Votre IA » du Profil
// =========================================================================

export type LigneJournal = {
  id: number;
  action: "ajout" | "modification" | "entretien";
  titre: string;
  detail: string;
  date: string; // Moment exact, au format ISO
};

export type StatutIa =
  // Tables absentes de cette installation : l'interface n'en parle pas.
  | { etat: "non_installe" }
  | { etat: "sans_lien"; journal: LigneJournal[] }
  | {
      etat: "actif";
      peutModifier: boolean;
      derniereUtilisation: string | null;
      journal: LigneJournal[];
    };

// Réponse à la création : la seule fois où le jeton est transmis.
export type ReponseCreation = { jeton: string };
