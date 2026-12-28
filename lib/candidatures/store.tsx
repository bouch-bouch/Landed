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
  insererCandidatures,
  listerCandidatures,
  majCandidature,
  supprimerCandidature,
  supprimerCandidatures,
} from "./db";
import { creerClientNavigateur } from "@/lib/supabase/client";

// Ce que le magasin expose aux composants.
type ContexteCandidatures = {
  candidatures: Candidature[];
  // « pretes » passe à true une fois les données RÉELLEMENT chargées.
  pretes: boolean;
  // true si le chargement a échoué et qu'on n'a donc aucune liste à montrer
  // (à ne pas confondre avec « aucune candidature »).
  chargementEchoue: boolean;
  // Ces actions échouent (promesse rejetée) si la base n'a rien enregistré.
  // « id » : tiré par l'appelant, le même à chaque essai (évite les doublons).
  ajouter: (id: string, donnees: CandidatureSansId) => Promise<void>;
  // Import d'un tableau : tout est enregistré, ou rien.
  ajouterPlusieurs: (candidatures: Candidature[]) => Promise<void>;
  // « modifier » ne reçoit que les champs à changer.
  modifier: (id: string, donnees: Partial<CandidatureSansId>) => Promise<void>;
  supprimer: (id: string) => Promise<void>;
  // Suppression en lot (case à cocher → bouton « Supprimer la sélection »).
  supprimerPlusieurs: (ids: string[]) => Promise<void>;
  // Force un rechargement complet depuis la base. Utile par exemple quand un
  // dossier est supprimé : les candidatures qui y étaient repassent côté base
  // à « non classées » (ON DELETE SET NULL) — il faut resynchroniser le cache.
  recharger: () => Promise<void>;
};

const Contexte = createContext<ContexteCandidatures | null>(null);

export function CandidaturesProvider({ children }: { children: ReactNode }) {
  const [candidatures, setCandidatures] = useState<Candidature[]>([]);
  const [pretes, setPretes] = useState(false);
  const [erreurChargement, setErreurChargement] = useState(false);

  // Recharge la liste complète depuis Supabase.
  async function recharger() {
    setErreurChargement(false);
    try {
      setCandidatures(await listerCandidatures());
      setPretes(true);
    } catch (e) {
      console.error("Échec du chargement des candidatures :", e);
      setErreurChargement(true);
    }
  }

  // Au premier affichage : chargement initial.
  // On surveille aussi la connexion/déconnexion pour recharger ou vider la liste.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- chargement initial depuis la base, une seule fois
    recharger();

    const supabase = creerClientNavigateur();
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((evenement) => {
      if (evenement === "SIGNED_IN") {
        recharger();
      } else if (evenement === "SIGNED_OUT") {
        setCandidatures([]);
        setPretes(false);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  // Les quatre actions ci-dessous préviennent l'appelant en cas d'échec (elles
  // relancent l'erreur) : c'est l'écran concerné qui affiche le message.
  // Avant cela, on resynchronise la liste avec la base.
  function signalerEchec(action: string, e: unknown): never {
    console.error(`Échec (${action}) :`, e);
    recharger();
    throw e;
  }

  // Ajoute une candidature (placée en haut de la liste une fois enregistrée).
  async function ajouter(id: string, donnees: CandidatureSansId) {
    try {
      const nouvelle = await insererCandidature(id, donnees);
      // Elle peut déjà être dans la liste, rechargée après un essai en échec.
      setCandidatures((liste) => [
        nouvelle,
        ...liste.filter((c) => c.id !== id),
      ]);
    } catch (e) {
      signalerEchec("ajout", e);
    }
  }

  // Ajoute les candidatures d'un tableau importé, dans l'ordre du fichier.
  async function ajouterPlusieurs(nouvelles: Candidature[]) {
    try {
      await insererCandidatures(nouvelles);
      const ids = new Set(nouvelles.map((c) => c.id));
      setCandidatures((liste) => [
        ...nouvelles,
        ...liste.filter((c) => !ids.has(c.id)),
      ]);
    } catch (e) {
      signalerEchec("import", e);
    }
  }

  // Modifie une candidature existante (uniquement les champs fournis).
  async function modifier(id: string, donnees: Partial<CandidatureSansId>) {
    if (Object.keys(donnees).length === 0) return;
    try {
      const maj = await majCandidature(id, donnees);
      setCandidatures((liste) => liste.map((c) => (c.id === id ? maj : c)));
    } catch (e) {
      signalerEchec("modification", e);
    }
  }

  // Supprime une candidature.
  async function supprimer(id: string) {
    try {
      await supprimerCandidature(id);
      setCandidatures((liste) => liste.filter((c) => c.id !== id));
    } catch (e) {
      signalerEchec("suppression", e);
    }
  }

  // Supprime plusieurs candidatures (par ids).
  async function supprimerPlusieurs(ids: string[]) {
    if (ids.length === 0) return;
    const idsSet = new Set(ids);
    try {
      await supprimerCandidatures(ids);
      setCandidatures((liste) => liste.filter((c) => !idsSet.has(c.id)));
    } catch (e) {
      signalerEchec("suppression multiple", e);
    }
  }

  return (
    <Contexte.Provider
      value={{
        candidatures,
        pretes,
        // Si une liste est déjà affichée, on la garde : l'échec d'un simple
        // rafraîchissement ne doit pas la faire disparaître.
        chargementEchoue: erreurChargement && !pretes,
        ajouter,
        ajouterPlusieurs,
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
