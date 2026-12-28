// =========================================================================
// « Magasin » de dossiers (état partagé de l'application)
// -------------------------------------------------------------------------
// Met les dossiers à disposition de toutes les pages, via un « contexte »
// React. Même principe que pour les candidatures : on charge la liste au
// premier affichage, et on garde le contexte synchronisé lors des
// connexions / déconnexions.
// =========================================================================

"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import type { Dossier } from "./types";
import {
  insererDossier,
  listerDossiers,
  renommerDossier,
  supprimerDossier,
} from "./db";
import { creerClientNavigateur } from "@/lib/supabase/client";

// Ce que le magasin expose aux composants.
// Les fonctions « ajouter » et « renommer » renvoient le dossier enregistré
// (utile pour, par exemple, sélectionner automatiquement un dossier créé
// à la volée depuis le formulaire de candidature).
type ContexteDossiers = {
  dossiers: Dossier[];
  // « pretes » passe à true une fois les données chargées depuis Supabase.
  pretes: boolean;
  ajouter: (nom: string) => Promise<Dossier>;
  renommer: (id: string, nom: string) => Promise<Dossier>;
  supprimer: (id: string) => Promise<void>;
  // Relance le chargement (bouton « Réessayer » après un échec).
  recharger: () => Promise<void>;
};

const Contexte = createContext<ContexteDossiers | null>(null);

export function DossiersProvider({ children }: { children: ReactNode }) {
  const [dossiers, setDossiers] = useState<Dossier[]>([]);
  const [pretes, setPretes] = useState(false);

  // Recharge la liste complète depuis Supabase.
  async function recharger() {
    try {
      setDossiers(await listerDossiers());
    } catch (e) {
      console.error("Échec du chargement des dossiers :", e);
    } finally {
      setPretes(true);
    }
  }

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
        setDossiers([]);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  // Ajoute un dossier. Renvoie le dossier créé (avec son id).
  async function ajouter(nom: string): Promise<Dossier> {
    const nouveau = await insererDossier(nom);
    setDossiers((liste) => [...liste, nouveau]);
    return nouveau;
  }

  // Renomme un dossier existant.
  async function renommer(id: string, nom: string): Promise<Dossier> {
    const maj = await renommerDossier(id, nom);
    setDossiers((liste) => liste.map((d) => (d.id === id ? maj : d)));
    return maj;
  }

  // Supprime un dossier. Les candidatures repassent « sans dossier »
  // côté base (ON DELETE SET NULL).
  async function supprimer(id: string): Promise<void> {
    await supprimerDossier(id);
    setDossiers((liste) => liste.filter((d) => d.id !== id));
  }

  return (
    <Contexte.Provider
      value={{ dossiers, pretes, ajouter, renommer, supprimer, recharger }}
    >
      {children}
    </Contexte.Provider>
  );
}

// Hook pratique pour accéder au magasin depuis n'importe quel composant.
export function useDossiers() {
  const contexte = useContext(Contexte);
  if (!contexte) {
    throw new Error(
      "useDossiers doit être utilisé à l'intérieur de <DossiersProvider>.",
    );
  }
  return contexte;
}
