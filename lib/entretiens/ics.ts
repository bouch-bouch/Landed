// =========================================================================
// Fichier d'agenda (.ics) lu par Google Agenda, Apple Calendrier et Outlook
// -------------------------------------------------------------------------
// Les notes de préparation n'y figurent PAS : ce fichier est recopié chez le
// fournisseur de l'agenda.
// =========================================================================

import type { Langue } from "@/lib/i18n/langues";
import { traducteur } from "@/lib/i18n/traduire";
import { finEntretien, type Entretien } from "./types";

type EntretienAgenda = Omit<Entretien, "notes" | "candidatureId"> & {
  entreprise: string;
  poste: string;
};

// Caractères réservés du format.
function echapper(texte: string): string {
  return texte
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r\n|\r|\n/g, "\\n")
    // Autres caractères de contrôle : interdits.
    .replace(/[\u0000-\u001f\u007f]/g, "");
}

// Une ligne ne doit pas dépasser 75 octets : la suite va à la ligne, précédée
// d'une espace. On coupe entre deux caractères, jamais au milieu d'un accent.
function plier(ligne: string): string {
  const morceaux: string[] = [];
  let morceau = "";
  let octets = 0;
  for (const caractere of ligne) {
    const taille = Buffer.byteLength(caractere);
    if (octets + taille > 74) {
      morceaux.push(morceau);
      morceau = "";
      octets = 0;
    }
    morceau += caractere;
    octets += taille;
  }
  return [...morceaux, morceau].join("\r\n ");
}

// « 20270107T090000Z »
const horodatage = (moment: number) =>
  new Date(moment).toISOString().replace(/[-:]|\.\d{3}/g, "");

export function genererIcs(
  entretiens: EntretienAgenda[],
  maintenant: number,
  langue: Langue,
): string {
  const t = traducteur(langue);
  const lignes = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    `PRODID:-//Landed//Agenda//${langue.toUpperCase()}`,
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${t("Landed — Entretiens")}`,
    // Fréquence de mise à jour souhaitée (chaque agenda reste libre).
    "REFRESH-INTERVAL;VALUE=DURATION:PT1H",
    "X-PUBLISHED-TTL:PT1H",
  ];
  for (const e of entretiens) {
    const description = [
      e.poste,
      t("Format : {format}", { format: t(e.format) }),
      e.interlocuteurs && t("Avec : {noms}", { noms: e.interlocuteurs }),
    ].filter(Boolean);
    lignes.push(
      "BEGIN:VEVENT",
      `UID:${e.id}@landed`,
      `DTSTAMP:${horodatage(maintenant)}`,
      `DTSTART:${horodatage(Date.parse(e.debut))}`,
      `DTEND:${horodatage(finEntretien(e))}`,
      `SUMMARY:${echapper(t("Entretien — {entreprise}", { entreprise: e.entreprise }))}`,
      `DESCRIPTION:${echapper(description.join("\n"))}`,
      ...(e.lieu ? [`LOCATION:${echapper(e.lieu)}`] : []),
      "END:VEVENT",
    );
  }
  lignes.push("END:VCALENDAR");
  return lignes.map(plier).join("\r\n") + "\r\n";
}
