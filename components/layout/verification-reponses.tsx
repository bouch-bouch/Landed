// =========================================================================
// Vérification des nouvelles réponses, en arrière-plan (n'affiche rien)
// -------------------------------------------------------------------------
// À l'ouverture de Landed, puis quand on revient sur l'onglet. La limite d'une
// vérification toutes les 5 minutes est gérée par « verifierReponses ».
// =========================================================================

"use client";

import { useEffect } from "react";
import {
  oublierReponses,
  verifierReponses,
} from "@/lib/gmail/nouvelles-reponses";
import { oublierSignature } from "@/lib/messages/signature";
import { creerClientNavigateur } from "@/lib/supabase/client";

export function VerificationReponses({ userId }: { userId: string }) {
  useEffect(() => {
    const verifier = () => {
      if (document.visibilityState === "visible") void verifierReponses(userId);
    };
    verifier();
    document.addEventListener("visibilitychange", verifier);

    const {
      data: { subscription },
    } = creerClientNavigateur().auth.onAuthStateChange((evenement) => {
      if (evenement !== "SIGNED_OUT") return;
      oublierReponses();
      oublierSignature();
    });
    return () => {
      document.removeEventListener("visibilitychange", verifier);
      subscription.unsubscribe();
    };
  }, [userId]);

  return null;
}
