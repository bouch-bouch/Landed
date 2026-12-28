// =========================================================================
// Bilan de la semaine : ce qui a avancé, ce qui est à faire, ce qui dort
// -------------------------------------------------------------------------
// Calcul pur, à partir des candidatures et des entretiens. La semaine va du lundi au
// dimanche. On ne connaît pas la date d'un changement de statut (elle n'est pas
// enregistrée) : le bilan ne parle donc que d'envois, d'entretiens et de relances.
// =========================================================================

import { ajouterJours, dansFuseau } from "@/lib/entretiens/dates";
import { finEntretien, type Entretien } from "@/lib/entretiens/types";
import { relanceAFaire } from "./filtres";
import { STATUTS_TERMINES, type Candidature } from "./types";

// Sans mouvement depuis deux semaines, une candidature « dort ».
export const JOURS_SOMMEIL = 14;
const JOURS_A_VENIR = 7;

type Semaine = { envoyees: number; entretiens: number };

export type AFaire = {
  candidature: Candidature;
  date: string; // « AAAA-MM-JJ »
  enRetard: boolean;
  // Présent pour un entretien, absent pour une relance.
  entretien?: Entretien;
};

export type Endormie = { candidature: Candidature; jours: number };

export type Bilan = {
  lundi: string;
  dimanche: string;
  cetteSemaine: Semaine;
  semaineDerniere: Semaine;
  aFaire: AFaire[]; // Retards, puis les 7 prochains jours, par date
  endormies: Endormie[]; // Les plus anciennes d'abord
};

export function lundiDe(date: string): string {
  const jour = new Date(`${date}T12:00:00Z`).getUTCDay(); // 0 = dimanche
  return ajouterJours(date, -((jour + 6) % 7));
}

function joursEntre(debut: string, fin: string): number {
  return Math.round(
    (Date.parse(`${fin}T12:00:00Z`) - Date.parse(`${debut}T12:00:00Z`)) /
      86_400_000,
  );
}

export function calculerBilan(
  candidatures: Candidature[],
  entretiens: Entretien[],
  aujourdhui: string,
  maintenant: number,
): Bilan {
  const lundi = lundiDe(aujourdhui);
  const lundiDernier = ajouterJours(lundi, -7);
  const dimanche = ajouterJours(lundi, 6);
  const limite = ajouterJours(aujourdhui, JOURS_A_VENIR);
  const cetteSemaine: Semaine = { envoyees: 0, entretiens: 0 };
  const semaineDerniere: Semaine = { envoyees: 0, entretiens: 0 };
  const compter = (date: string, quoi: keyof Semaine) => {
    if (date >= lundi && date <= dimanche) cetteSemaine[quoi] += 1;
    else if (date >= lundiDernier && date < lundi) semaineDerniere[quoi] += 1;
  };

  const parCandidature = new Map<string, Entretien[]>();
  for (const e of entretiens) {
    const liste = parCandidature.get(e.candidatureId);
    if (liste) liste.push(e);
    else parCandidature.set(e.candidatureId, [e]);
  }

  const aFaire: AFaire[] = [];
  const endormies: Endormie[] = [];
  for (const candidature of candidatures) {
    const { statut, dateCandidature, dateProchaineAction } = candidature;
    // Une date de candidature est préremplie dès l'ajout : tant que le statut est
    // « À postuler », rien n'a encore été envoyé.
    if (statut !== "À postuler") compter(dateCandidature, "envoyees");

    const terminee = STATUTS_TERMINES.includes(statut);
    let dernierMouvement = dateCandidature;
    let entretienAVenir = false;
    for (const entretien of parCandidature.get(candidature.id) ?? []) {
      const { date } = dansFuseau(entretien.debut, entretien.fuseau);
      if (finEntretien(entretien) < maintenant) {
        compter(date, "entretiens");
        if (date > dernierMouvement) dernierMouvement = date;
      } else if (!terminee) {
        entretienAVenir = true;
        if (date <= limite)
          aFaire.push({ candidature, date, enRetard: false, entretien });
      }
    }
    if (terminee) continue;

    if (dateProchaineAction) {
      if (dateProchaineAction <= limite)
        aFaire.push({
          candidature,
          date: dateProchaineAction,
          enRetard:
            relanceAFaire(candidature, aujourdhui) &&
            dateProchaineAction < aujourdhui,
        });
      continue; // Une suite est prévue : elle ne dort pas.
    }
    if (entretienAVenir || !dernierMouvement) continue;
    const jours = joursEntre(dernierMouvement, aujourdhui);
    if (jours >= JOURS_SOMMEIL) endormies.push({ candidature, jours });
  }

  aFaire.sort(
    (a, b) =>
      a.date.localeCompare(b.date) ||
      // Le même jour, les entretiens d'abord, dans l'ordre des heures.
      (a.entretien ? Date.parse(a.entretien.debut) : Infinity) -
        (b.entretien ? Date.parse(b.entretien.debut) : Infinity) ||
      0,
  );
  endormies.sort((a, b) => b.jours - a.jours);
  return { lundi, dimanche, cetteSemaine, semaineDerniere, aFaire, endormies };
}
