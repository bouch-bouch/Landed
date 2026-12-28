// =========================================================================
// Modèle d'un entretien
// =========================================================================

export const FORMATS_ENTRETIEN = ["Visio", "Téléphone", "Sur place"] as const;
export type FormatEntretien = (typeof FORMATS_ENTRETIEN)[number];

// Durées proposées, en minutes.
export const DUREES_ENTRETIEN = [15, 30, 45, 60, 90, 120, 180, 240] as const;

export type Entretien = {
  id: string;
  candidatureId: string;
  debut: string; // Moment exact, au format ISO
  // Fuseau dans lequel l'heure a été donnée (ex. « Europe/Paris ») : « 10 h » dit
  // par un recruteur parisien reste 10 h à Paris, où que l'on soit.
  fuseau: string;
  dureeMinutes: number;
  format: FormatEntretien;
  lieu: string; // Lien de la visio, téléphone ou adresse, selon le format
  interlocuteurs: string;
  notes: string;
};

export type EntretienSansId = Omit<Entretien, "id">;

// Mêmes limites que dans la base (supabase/migration_agenda.sql).
export const LONGUEUR_MAX = { lieu: 1000, interlocuteurs: 500, notes: 5000 };

// Lien à ouvrir pour rejoindre l'entretien, ou null (adresse, texte libre…).
export function lienPourRejoindre({
  format,
  lieu,
}: Pick<Entretien, "format" | "lieu">): string | null {
  const texte = lieu.trim();
  if (/^https?:\/\/\S+$/i.test(texte)) return texte;
  if (format === "Téléphone" && /^\+?[\d\s().-]{6,}$/.test(texte))
    // « +33 (0)1 23… » : le (0) ne se compose pas après l'indicatif.
    return `tel:${(texte.startsWith("+") ? texte.replace(/\(0\)/, "") : texte).replace(/[^\d+]/g, "")}`;
  return null;
}

// Fin de l'entretien, en millisecondes.
export function finEntretien({
  debut,
  dureeMinutes,
}: Pick<Entretien, "debut" | "dureeMinutes">): number {
  return new Date(debut).getTime() + dureeMinutes * 60_000;
}
