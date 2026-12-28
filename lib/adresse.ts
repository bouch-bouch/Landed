// Adresse publique du site (variable facultative APP_URL), ou null si elle manque
// ou est mal saisie. Utilisée par le serveur et par next.config.ts.
export function adresseDuSite(): string | null {
  const adresse = process.env.APP_URL?.trim() ?? "";
  return /^https?:\/\//.test(adresse) && URL.canParse(adresse)
    ? new URL(adresse).origin
    : null;
}

// Première adresse de Landed, toujours active : des liens d'agenda y pointent.
export const ANCIENNE_ADRESSE = "https://landed-puce.vercel.app";
