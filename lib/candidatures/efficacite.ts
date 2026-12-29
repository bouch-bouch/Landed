// =========================================================================
// « Ce qui fonctionne » : résultats obtenus par source et par CV (calcul pur)
// =========================================================================

import type { Entretien } from "@/lib/entretiens/types";
import type { Cv } from "@/lib/cvs/types";
import { aTraduire } from "@/lib/i18n/traduire";
import {
  STATUTS_REPONSE_RECUE,
  type Candidature,
  type Statut,
} from "./types";

// En dessous, un pourcentage serait trompeur (« 100 % » pour 1 candidature).
export const NB_MIN_POURCENTAGE = 5;

export type LigneEfficacite = {
  libelle: string;
  envoyees: number;
  reponses: number; // L'entreprise a répondu, même par un refus
  entretiens: number; // Au moins un entretien obtenu
};

export type Efficacite = {
  envoyees: number;
  parSource: LigneEfficacite[];
  parCv: LigneEfficacite[]; // Vide si aucun CV n'est associé
};

const STATUTS_APRES_ENTRETIEN: Statut[] = ["Entretien", "Offre reçue", "Accepté"];
// Pas encore envoyée, ou abandonnée sans que l'on sache si elle l'a été.
const STATUTS_NON_COMPTES: Statut[] = ["À postuler", "Abandonné"];

export function calculerEfficacite(
  candidatures: Candidature[],
  entretiens: Entretien[],
  cvs: Cv[],
): Efficacite {
  // Un entretien noté compte même si la candidature a ensuite été refusée.
  const avecEntretien = new Set(entretiens.map((e) => e.candidatureId));
  const nomsCv = new Map(cvs.map((cv) => [cv.id, cv.label || cv.fileName]));
  const parSource = new Map<string, LigneEfficacite>();
  const parCv = new Map<string, LigneEfficacite>();
  const ajouter = (
    lignes: Map<string, LigneEfficacite>,
    cle: string,
    libelle: string,
    c: Candidature,
  ) => {
    const ligne = lignes.get(cle) ?? {
      libelle,
      envoyees: 0,
      reponses: 0,
      entretiens: 0,
    };
    const entretien =
      avecEntretien.has(c.id) || STATUTS_APRES_ENTRETIEN.includes(c.statut);
    ligne.envoyees += 1;
    if (entretien) ligne.entretiens += 1;
    if (entretien || STATUTS_REPONSE_RECUE.includes(c.statut))
      ligne.reponses += 1;
    lignes.set(cle, ligne);
  };

  let envoyees = 0;
  for (const c of candidatures) {
    if (STATUTS_NON_COMPTES.includes(c.statut)) continue;
    envoyees += 1;
    ajouter(parSource, c.source, c.source || aTraduire("Non précisée"), c);
    const nomCv = c.cvId && nomsCv.get(c.cvId);
    if (c.cvId && nomCv) ajouter(parCv, c.cvId, nomCv, c);
  }
  const trier = (lignes: Map<string, LigneEfficacite>) =>
    [...lignes.values()].sort(
      (a, b) =>
        b.envoyees - a.envoyees || a.libelle.localeCompare(b.libelle, "fr"),
    );
  return { envoyees, parSource: trier(parSource), parCv: trier(parCv) };
}
