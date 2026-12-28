// =========================================================================
// Lien vers une offre : seules les adresses web sont acceptées
// =========================================================================

// Complète une adresse recopiée sans « https:// » (« www.exemple.com/offre »), qui
// s'ouvrirait sinon comme une page de Landed. Renvoie null si le texte n'est pas
// une adresse web ; un texte vide reste vide.
export function normaliserLien(texte: string): string | null {
  const saisie = texte.trim();
  if (!saisie) return "";
  if (/\s/.test(saisie)) return null;
  const adresse = /^[a-z][a-z0-9+.-]*:(?!\d)/i.test(saisie)
    ? saisie
    : `https://${saisie}`;
  if (!URL.canParse(adresse)) return null;
  const { protocol, hostname } = new URL(adresse);
  return /^https?:$/.test(protocol) && hostname.includes(".") ? adresse : null;
}
