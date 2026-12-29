// =========================================================================
// Langues de Landed : français (langue d'écriture du code) et anglais
// =========================================================================

export const LANGUES = ["fr", "en"] as const;
export type Langue = (typeof LANGUES)[number];

// Cookie du choix fait avec le bouton aux deux drapeaux.
export const COOKIE_LANGUE = "landed-langue";

export function estLangue(valeur: unknown): valeur is Langue {
  return (LANGUES as readonly unknown[]).includes(valeur);
}

// Première visite, avant tout choix : l'anglais seulement si le navigateur annonce ses
// langues et que le français n'en fait pas partie.
export function langueDuNavigateur(acceptLanguage: string | null): Langue {
  const langues = (acceptLanguage ?? "")
    .split(",")
    .map((l) => l.trim().toLowerCase())
    .filter((l) => /^[a-z]/.test(l));
  return langues.length === 0 || langues.some((l) => /^fr\b/.test(l))
    ? "fr"
    : "en";
}

// Langue enregistrée avec le compte (« user_metadata » de Supabase), pour ce qui part
// sans navigateur : les rappels par email et le lien d'agenda.
export function langueDuCompte(
  utilisateur: { user_metadata?: Record<string, unknown> } | null,
): Langue {
  const langue = utilisateur?.user_metadata?.langue;
  return estLangue(langue) ? langue : "fr";
}

// Format des dates. Anglais britannique : le jour avant le mois, comme en France.
export const localeDe = (langue: Langue) =>
  langue === "en" ? "en-GB" : "fr-FR";
