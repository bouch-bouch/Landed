// =========================================================================
// Dates et fuseaux horaires des entretiens
// -------------------------------------------------------------------------
// Un entretien est enregistré comme un moment exact, avec le fuseau dans lequel
// l'heure a été donnée. Ces fonctions passent de l'un à l'autre. Elles servent
// au navigateur ET au serveur (qui, lui, est à l'heure UTC).
// =========================================================================

import { ecrireDate } from "@/lib/i18n/dates";
import type { Langue } from "@/lib/i18n/langues";

// Fuseau de l'appareil (ex. « Europe/Paris »).
export function fuseauLocal(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || "Europe/Paris";
}

// Date « AAAA-MM-JJ » et heure « HH:MM » d'un moment, vues depuis un fuseau.
export function dansFuseau(
  moment: string | number | Date,
  fuseau: string,
): { date: string; heure: string } {
  const morceaux = Object.fromEntries(
    formateur(fuseau)
      .formatToParts(new Date(moment))
      .map(({ type, value }) => [type, value]),
  );
  return {
    date: `${morceaux.year}-${morceaux.month}-${morceaux.day}`,
    heure: `${morceaux.hour}:${morceaux.minute}`,
  };
}

// Créer un formateur est lent : on garde celui de chaque fuseau déjà rencontré.
const formateurs = new Map<string, Intl.DateTimeFormat>();

function formateur(fuseau: string): Intl.DateTimeFormat {
  const connu = formateurs.get(fuseau);
  if (connu) return connu;
  try {
    const nouveau = new Intl.DateTimeFormat("en-GB", {
      timeZone: fuseau,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    });
    formateurs.set(fuseau, nouveau);
    return nouveau;
  } catch {
    // Un fuseau inconnu ferait planter l'affichage : on retombe sur UTC.
    return formateur("UTC");
  }
}

// L'inverse : « 7 janvier, 10:00, heure de Paris » → moment exact (ISO).
// On part de l'heure lue comme si elle était UTC, puis on corrige l'écart
// constaté dans le fuseau. Deux passages, pour les jours de changement d'heure.
export function momentExact(
  date: string,
  heure: string,
  fuseau: string,
): string {
  const vise = Date.parse(`${date}T${heure}:00Z`);
  let moment = vise;
  for (let i = 0; i < 2; i++) {
    const vu = dansFuseau(moment, fuseau);
    moment += vise - Date.parse(`${vu.date}T${vu.heure}:00Z`);
  }
  return new Date(moment).toISOString();
}

// Ajoute des jours à une date « AAAA-MM-JJ ».
export function ajouterJours(date: string, jours: number): string {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + jours);
  return d.toISOString().slice(0, 10);
}

// « jeudi 7 janvier » (avec l'année si ce n'est pas la même qu'aujourd'hui).
export function jourLisible(
  date: string,
  aujourdhui: string,
  langue: Langue,
): string {
  return ecrireDate(date, langue, {
    weekday: "long",
    day: "numeric",
    month: "long",
    ...(date.slice(0, 4) !== aujourdhui.slice(0, 4) && { year: "numeric" }),
  });
}

// « Buenos Aires » pour « America/Argentina/Buenos_Aires ».
export function villeFuseau(fuseau: string): string {
  return (fuseau.split("/").pop() ?? fuseau).replaceAll("_", " ");
}

// Les deux fuseaux donnent-ils la même heure à ce moment-là ?
export function memeHeure(moment: string, a: string, b: string): boolean {
  const vuA = dansFuseau(moment, a);
  const vuB = dansFuseau(moment, b);
  return vuA.date === vuB.date && vuA.heure === vuB.heure;
}
