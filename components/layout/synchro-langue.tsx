// =========================================================================
// Garde la langue du compte à jour (n'affiche rien)
// -------------------------------------------------------------------------
// La langue est enregistrée avec le compte pour les rappels par email et le lien
// d'agenda, envoyés sans navigateur. Un choix fait sur cet appareil l'emporte ; sans
// choix ici (nouvel appareil), on reprend la langue du compte.
// =========================================================================

"use client";

import { useEffect, useRef } from "react";
import { useLangue } from "@/lib/i18n/contexte";
import { COOKIE_LANGUE, estLangue } from "@/lib/i18n/langues";
import { creerClientNavigateur } from "@/lib/supabase/client";

export function SynchroLangue({ enregistree }: { enregistree: unknown }) {
  const { langue, changer } = useLangue();
  const connue = useRef(enregistree);

  useEffect(() => {
    if (connue.current === langue) return;
    // Rien d'enregistré vaut « français » : inutile d'écrire quoi que ce soit.
    if (connue.current === undefined && langue === "fr") return;
    const choisieIci = document.cookie.includes(`${COOKIE_LANGUE}=`);
    if (!choisieIci && estLangue(connue.current)) {
      changer(connue.current);
      return;
    }
    const precedente = connue.current;
    connue.current = langue;
    void creerClientNavigateur()
      .auth.updateUser({ data: { langue } })
      .then(({ error }) => {
        if (!error) return;
        // Sans gravité : nouvel essai au prochain changement ou à la prochaine visite.
        connue.current = precedente;
        console.error("Langue du compte non enregistrée :", error.code);
      });
  }, [langue, changer]);

  return null;
}
