// =========================================================================
// Langue affichée, partagée entre tous les composants
// =========================================================================

"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { COOKIE_LANGUE, type Langue } from "./langues";
import { traducteur, type Traduire } from "./traduire";

type ContexteLangue = { langue: Langue; changer: (langue: Langue) => void };

const Contexte = createContext<ContexteLangue | null>(null);

const UN_AN_S = 365 * 24 * 3600;

export function LangueProvider({
  initiale,
  children,
}: {
  initiale: Langue; // Déterminée par le serveur (voir serveur.ts)
  children: ReactNode;
}) {
  const router = useRouter();
  const [langue, setLangue] = useState(initiale);

  function changer(nouvelle: Langue) {
    document.cookie = `${COOKIE_LANGUE}=${nouvelle}; path=/; max-age=${UN_AN_S}; samesite=lax${window.location.protocol === "https:" ? "; secure" : ""}`;
    document.documentElement.lang = nouvelle;
    // Change aussitôt ce qui est à l'écran, sans perdre une saisie en cours…
    setLangue(nouvelle);
    // … puis redemande au serveur les textes qu'il a préparés (titres d'onglets, etc.).
    router.refresh();
  }

  return (
    <Contexte.Provider value={{ langue, changer }}>
      {children}
    </Contexte.Provider>
  );
}

export function useLangue(): ContexteLangue {
  const contexte = useContext(Contexte);
  if (!contexte)
    throw new Error(
      "useLangue doit être utilisé à l'intérieur de <LangueProvider>.",
    );
  return contexte;
}

export function useT(): Traduire {
  return traducteur(useLangue().langue);
}
