// =========================================================================
// Filtres, tri et logique de « relance » des candidatures
// -------------------------------------------------------------------------
// Ce fichier centralise toute la logique « calcul » de la page Candidatures :
//   - savoir si une candidature a une relance en retard / aujourd'hui / à venir,
//   - normaliser du texte pour une recherche insensible à la casse ET aux accents,
//   - trier une liste de candidatures selon différents critères.
//
// On garde ça à part (et sans JSX) pour que les composants restent simples et
// pour que cette logique soit facile à relire et à réutiliser.
// =========================================================================

import {
  STATUTS,
  STATUTS_TERMINES,
  type Candidature,
  type Statut,
} from "./types";

// Statuts « terminés » (Accepté / Refusé / Abandonné) : pour ces candidatures,
// il n'y a plus de relance à suivre — on les considère donc sans relance.
const SET_TERMINES = new Set<Statut>(STATUTS_TERMINES);

// --- Date du jour (heure locale) au format "AAAA-MM-JJ" -------------------
// On reste sur l'heure LOCALE (et non UTC) pour que « aujourd'hui » corresponde
// bien à la journée de l'utilisateur, où qu'il soit.
export function dateDuJourISO(): string {
  const maintenant = new Date();
  const annee = maintenant.getFullYear();
  const mois = String(maintenant.getMonth() + 1).padStart(2, "0");
  const jour = String(maintenant.getDate()).padStart(2, "0");
  return `${annee}-${mois}-${jour}`;
}

// --- État de la relance (prochaine action) --------------------------------
// Basé uniquement sur la DATE de la prochaine action (champ
// « dateProchaineAction »). Les dates au format "AAAA-MM-JJ" se comparent
// directement comme des chaînes (l'ordre alphabétique = l'ordre chronologique).
export type EtatRelance = "retard" | "aujourdhui" | "avenir" | "aucune";

export function etatRelance(date: string, aujourdhui: string): EtatRelance {
  if (!date) return "aucune"; // pas de date de relance renseignée
  if (date < aujourdhui) return "retard"; // date passée
  if (date === aujourdhui) return "aujourdhui"; // c'est aujourd'hui
  return "avenir"; // date future
}

// État de relance d'une candidature, EN TENANT COMPTE de son statut : une
// candidature terminée (Accepté / Refusé / Abandonné) n'a plus de relance à
// suivre, on la considère donc « sans relance » (quelle que soit sa date).
// C'est cette fonction qu'utilisent les vues (Tableau et Kanban).
export function etatRelanceCandidature(
  candidature: Candidature,
  aujourdhui: string,
): EtatRelance {
  if (SET_TERMINES.has(candidature.statut)) return "aucune";
  return etatRelance(candidature.dateProchaineAction, aujourdhui);
}

// Une relance est « à faire » si sa date est aujourd'hui ou déjà passée — et
// que la candidature n'est pas terminée.
export function relanceAFaire(
  candidature: Candidature,
  aujourdhui: string,
): boolean {
  const etat = etatRelanceCandidature(candidature, aujourdhui);
  return etat === "retard" || etat === "aujourdhui";
}

// --- Normalisation de texte (pour la recherche) ---------------------------
// Met en minuscules et retire les accents : « Crédit » et « credit » se
// retrouvent ainsi égaux. (NFD décompose les lettres accentuées en
// « lettre + accent », puis on supprime les accents.)
export function normaliserTexte(texte: string): string {
  return texte
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");
}

// Vrai si la candidature correspond à la recherche (sur l'entreprise OU le poste).
export function correspondRecherche(
  candidature: Candidature,
  recherche: string,
): boolean {
  const terme = normaliserTexte(recherche.trim());
  if (!terme) return true; // recherche vide → tout passe
  const cible = normaliserTexte(
    `${candidature.entreprise} ${candidature.poste}`,
  );
  return cible.includes(terme);
}

// --- Tri ------------------------------------------------------------------
export type ChampTri =
  | "dateCandidature"
  | "entreprise"
  | "dateProchaineAction"
  | "statut";
export type SensTri = "asc" | "desc";

// Position de chaque statut dans la progression (sert au tri « par statut »).
const INDEX_STATUT = new Map<Statut, number>(
  STATUTS.map((statut, index) => [statut, index]),
);

// Renvoie une NOUVELLE liste triée (ne modifie pas l'originale).
// Règle commune aux deux colonnes de date : les candidatures SANS date sont
// toujours rejetées en fin de liste, quel que soit le sens du tri.
export function trierCandidatures(
  liste: Candidature[],
  champ: ChampTri,
  sens: SensTri,
): Candidature[] {
  const copie = [...liste];

  copie.sort((a, b) => {
    // Colonnes de date : on pousse les dates vides à la fin (avant d'appliquer
    // le sens), puis on compare les dates non vides comme des chaînes.
    if (champ === "dateCandidature" || champ === "dateProchaineAction") {
      const va = a[champ];
      const vb = b[champ];
      if (!va && !vb) return 0;
      if (!va) return 1; // a (vide) après b
      if (!vb) return -1; // b (vide) après a
      const cmp = va < vb ? -1 : va > vb ? 1 : 0;
      return sens === "asc" ? cmp : -cmp;
    }

    // Entreprise : ordre alphabétique (insensible aux accents).
    if (champ === "entreprise") {
      const cmp = normaliserTexte(a.entreprise).localeCompare(
        normaliserTexte(b.entreprise),
      );
      return sens === "asc" ? cmp : -cmp;
    }

    // Statut : selon la progression définie dans STATUTS.
    const cmp =
      (INDEX_STATUT.get(a.statut) ?? 0) - (INDEX_STATUT.get(b.statut) ?? 0);
    return sens === "asc" ? cmp : -cmp;
  });

  return copie;
}
