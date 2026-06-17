// =========================================================================
// « Magasin » de candidatures (état partagé de l'application)
// -------------------------------------------------------------------------
// Ce fichier met les candidatures à disposition de TOUTES les pages, via un
// « contexte » React. Il s'occupe aussi de :
//   - charger les données depuis le localStorage au démarrage,
//   - les ré-enregistrer automatiquement à chaque modification,
//   - fournir les fonctions ajouter / modifier / supprimer.
//
// Les pages n'ont qu'à appeler le hook « useCandidatures() » pour y accéder.
// =========================================================================

"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import type { Candidature, CandidatureSansId } from "./types";
import { chargerCandidatures, sauvegarderCandidatures } from "./storage";

// Ce que le magasin expose aux composants.
type ContexteCandidatures = {
  candidatures: Candidature[];
  // « pretes » passe à true une fois les données chargées depuis le navigateur.
  // Utile pour ne pas afficher « 0 candidature » pendant le chargement.
  pretes: boolean;
  ajouter: (donnees: CandidatureSansId) => void;
  modifier: (id: string, donnees: CandidatureSansId) => void;
  supprimer: (id: string) => void;
};

const Contexte = createContext<ContexteCandidatures | null>(null);

export function CandidaturesProvider({ children }: { children: ReactNode }) {
  const [candidatures, setCandidatures] = useState<Candidature[]>([]);
  const [pretes, setPretes] = useState(false);

  // Au premier affichage, on charge les candidatures depuis le localStorage.
  useEffect(() => {
    setCandidatures(chargerCandidatures());
    setPretes(true);
  }, []);

  // Dès que la liste change (et une fois le chargement initial fait), on
  // ré-enregistre automatiquement dans le navigateur.
  useEffect(() => {
    if (pretes) {
      sauvegarderCandidatures(candidatures);
    }
  }, [candidatures, pretes]);

  // Ajoute une nouvelle candidature (en haut de la liste).
  function ajouter(donnees: CandidatureSansId) {
    const nouvelle: Candidature = { id: crypto.randomUUID(), ...donnees };
    setCandidatures((liste) => [nouvelle, ...liste]);
  }

  // Modifie une candidature existante (repérée par son identifiant).
  function modifier(id: string, donnees: CandidatureSansId) {
    setCandidatures((liste) =>
      liste.map((c) => (c.id === id ? { id, ...donnees } : c)),
    );
  }

  // Supprime une candidature.
  function supprimer(id: string) {
    setCandidatures((liste) => liste.filter((c) => c.id !== id));
  }

  return (
    <Contexte.Provider
      value={{ candidatures, pretes, ajouter, modifier, supprimer }}
    >
      {children}
    </Contexte.Provider>
  );
}

// Hook pratique pour accéder au magasin depuis n'importe quel composant.
export function useCandidatures() {
  const contexte = useContext(Contexte);
  if (!contexte) {
    throw new Error(
      "useCandidatures doit être utilisé à l'intérieur de <CandidaturesProvider>.",
    );
  }
  return contexte;
}
