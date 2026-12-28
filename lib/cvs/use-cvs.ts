// Liste des CV pour les pages qui ne font que la lire. « null » tant qu'elle n'est
// pas connue (chargement, ou échec) : à ne pas confondre avec « aucun CV ».

"use client";

import { useEffect, useState } from "react";
import { listerCvs } from "./db";
import type { Cv } from "./types";

export function useCvs(): Cv[] | null {
  const [cvs, setCvs] = useState<Cv[] | null>(null);
  useEffect(() => {
    let annule = false;
    listerCvs().then(
      (liste) => {
        if (!annule) setCvs(liste);
      },
      (e) => console.error("Échec du chargement des CV :", e),
    );
    return () => {
      annule = true;
    };
  }, []);
  return cvs;
}
