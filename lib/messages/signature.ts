// =========================================================================
// Nom utilisé pour signer les messages, retenu sur cet appareil
// -------------------------------------------------------------------------
// Gardé dans le navigateur (localStorage), effacé à la déconnexion.
// =========================================================================

const CLE = "landed:signature";

export function lireSignature(): string {
  try {
    return localStorage.getItem(CLE) ?? "";
  } catch {
    return ""; // Stockage bloqué par le navigateur
  }
}

export function retenirSignature(signature: string) {
  try {
    localStorage.setItem(CLE, signature);
  } catch {
    // Rien de grave : le nom sera à ressaisir la prochaine fois.
  }
}

export function oublierSignature() {
  try {
    localStorage.removeItem(CLE);
  } catch {
    // Stockage bloqué : rien n'y avait été écrit.
  }
}
