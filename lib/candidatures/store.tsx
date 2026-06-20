// =========================================================================
// « Magasin » de candidatures (état partagé de l'application)
// -------------------------------------------------------------------------
// Met les candidatures à disposition de TOUTES les pages, via un « contexte »
// React. Les données viennent désormais de Supabase (et non plus du navigateur).
//
// L'interface exposée (candidatures, pretes, ajouter, modifier, supprimer) est
// IDENTIQUE à celle de la Phase 1 : les pages n'ont pas eu besoin de changer.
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
import {
  insererCandidature,
  listerCandidatures,
  majCandidature,
  supprimerCandidature,
  supprimerCandidatures,
} from "./db";
import { creerClientNavigateur } from "@/lib/supabase/client";

// Ce que le magasin expose aux composants.
type ContexteCandidatures = {
  candidatures: Candidature[];
  // « pretes » passe à true une fois les données chargées depuis Supabase.
  pretes: boolean;
  ajouter: (donnees: CandidatureSansId) => void;
  modifier: (id: string, donnees: CandidatureSansId) => void;
  supprimer: (id: string) => void;
  // Suppression en lot (case à cocher → bouton « Supprimer la sélection »).
  supprimerPlusieurs: (ids: string[]) => void;
  // Force un rechargement complet depuis la base. Utile par exemple quand un
  // dossier est supprimé : les candidatures qui y étaient repassent côté base
  // à « non classées » (ON DELETE SET NULL) — il faut resynchroniser le cache.
  recharger: () => Promise<void>;
};

const Contexte = createContext<ContexteCandidatures | null>(null);

export function CandidaturesProvider({ children }: { children: ReactNode }) {
  const [candidatures, setCandidatures] = useState<Candidature[]>([]);
  const [pretes, setPretes] = useState(false);

  // Recharge la liste complète depuis Supabase.
  async function recharger() {
    try {
      setCandidatures(await listerCandidatures());
    } catch (e) {
      console.error("Échec du chargement des candidatures :", e);
    } finally {
      setPretes(true);
    }
  }

  // Au premier affichage : chargement initial.
  // On surveille aussi la connexion/déconnexion pour recharger ou vider la liste.
  useEffect(() => {
    recharger();

    const supabase = creerClientNavigateur();
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((evenement) => {
      if (evenement === "SIGNED_IN") {
        recharger();
      } else if (evenement === "SIGNED_OUT") {
        setCandidatures([]);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  // Ajoute une candidature (placée en haut de la liste une fois enregistrée).
  function ajouter(donnees: CandidatureSansId) {
    insererCandidature(donnees)
      .then((nouvelle) => setCandidatures((liste) => [nouvelle, ...liste]))
      .catch((e) => {
        console.error("Échec de l'ajout :", e);
        recharger(); // On resynchronise avec la base en cas d'erreur.
      });
  }

  // Modifie une candidature existante.
  function modifier(id: string, donnees: CandidatureSansId) {
    majCandidature(id, donnees)
      .then((maj) =>
        setCandidatures((liste) => liste.map((c) => (c.id === id ? maj : c))),
      )
      .catch((e) => {
        console.error("Échec de la modification :", e);
        recharger();
      });
  }

  // Supprime une candidature.
  function supprimer(id: string) {
    supprimerCandidature(id)
      .then(() =>
        setCandidatures((liste) => liste.filter((c) => c.id !== id)),
      )
      .catch((e) => {
        console.error("Échec de la suppression :", e);
        recharger();
      });
  }

  // Supprime plusieurs candidatures (par ids) en un seul appel à la base.
  function supprimerPlusieurs(ids: string[]) {
    if (ids.length === 0) return;
    const idsSet = new Set(ids);
    supprimerCandidatures(ids)
      .then(() =>
        setCandidatures((liste) => liste.filter((c) => !idsSet.has(c.id))),
      )
      .catch((e) => {
        console.error("Échec de la suppression multiple :", e);
        recharger();
      });
  }

  return (
    <Contexte.Provider
      value={{
        candidatures,
        pretes,
        ajouter,
        modifier,
        supprimer,
        supprimerPlusieurs,
        recharger,
      }}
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
