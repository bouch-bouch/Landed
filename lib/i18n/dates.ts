// =========================================================================
// Dates « AAAA-MM-JJ » écrites dans la langue affichée
// -------------------------------------------------------------------------
// En anglais, le mois est écrit en lettres : « 07/01 » serait lu 1er juillet par un
// Américain.
// =========================================================================

import { localeDe, type Langue } from "./langues";

export function ecrireDate(
  date: string,
  langue: Langue,
  options: Intl.DateTimeFormatOptions,
): string {
  const lisible = new Date(`${date}T12:00:00Z`).toLocaleDateString(
    localeDe(langue),
    { timeZone: "UTC", ...options },
  );
  return langue === "fr" ? lisible.replace(/(^| )1 (?=\D)/, "$11er ") : lisible;
}

// « 07/01 » ou « 7 Jan »
export function dateCourte(date: string, langue: Langue): string {
  const [annee, mois, jour] = date.split("-");
  if (!annee || !mois || !jour) return date;
  return langue === "fr"
    ? `${jour}/${mois}`
    : ecrireDate(date, langue, { day: "numeric", month: "short" });
}

// « 07/01/2027 » ou « 7 Jan 2027 »
export function dateComplete(date: string, langue: Langue): string {
  const [annee, mois, jour] = date.split("-");
  if (!annee || !mois || !jour) return date;
  return langue === "fr"
    ? `${jour}/${mois}/${annee}`
    : ecrireDate(date, langue, {
        day: "numeric",
        month: "short",
        year: "numeric",
      });
}
