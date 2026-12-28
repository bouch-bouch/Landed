// =========================================================================
// L'écran est-il aussi étroit que celui d'un téléphone ?
// -------------------------------------------------------------------------
// Même limite que « md: » dans Tailwind (768 px). À réserver aux cas où
// l'affichage change vraiment (tableau → cartes) : pour une simple différence de
// taille ou d'espacement, utiliser les classes « md: ».
// =========================================================================

"use client";

import { useSyncExternalStore } from "react";

const REQUETE = "(max-width: 767.98px)";

function abonner(prevenir: () => void) {
  const requete = window.matchMedia(REQUETE);
  requete.addEventListener("change", prevenir);
  return () => requete.removeEventListener("change", prevenir);
}

export function useTelephone(): boolean {
  return useSyncExternalStore(
    abonner,
    () => window.matchMedia(REQUETE).matches,
    () => false, // Côté serveur, on ne connaît pas l'écran.
  );
}
