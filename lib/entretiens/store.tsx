// =========================================================================
// « Magasin » des entretiens (état partagé de l'application)
// -------------------------------------------------------------------------
// Même principe que pour les candidatures : la liste est chargée au premier
// affichage. « ajouter », « modifier » et « supprimer » relancent l'erreur en cas
// d'échec : l'appelant doit l'attraper et afficher un message.
// =========================================================================

"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { dateDuJourISO } from "@/lib/candidatures/filtres";
import { creerClientNavigateur } from "@/lib/supabase/client";
import {
  insererEntretien,
  listerEntretiens,
  majEntretien,
  supprimerEntretien,
} from "./db";
import type { Entretien, EntretienSansId } from "./types";

type ContexteEntretiens = {
  entretiens: Entretien[]; // Du plus ancien au plus récent
  pretes: boolean;
  chargementEchoue: boolean;
  // Heure actuelle (mise à jour chaque minute), pour distinguer les entretiens
  // passés de ceux à venir.
  maintenant: number;
  // « id » : tiré par l'appelant, le même à chaque essai (évite les doublons).
  ajouter: (id: string, entretien: EntretienSansId) => Promise<void>;
  // Ne reçoit que les champs à changer.
  modifier: (id: string, entretien: Partial<EntretienSansId>) => Promise<void>;
  supprimer: (id: string) => Promise<void>;
  recharger: () => Promise<void>;
};

const Contexte = createContext<ContexteEntretiens | null>(null);

const parDate = (a: Entretien, b: Entretien) =>
  Date.parse(a.debut) - Date.parse(b.debut);

export function EntretiensProvider({ children }: { children: ReactNode }) {
  const [entretiens, setEntretiens] = useState<Entretien[]>([]);
  const [pretes, setPretes] = useState(false);
  const [erreurChargement, setErreurChargement] = useState(false);
  const [maintenant, setMaintenant] = useState(() => Date.now());

  async function recharger() {
    setErreurChargement(false);
    try {
      setEntretiens((await listerEntretiens()).sort(parDate));
      setPretes(true);
    } catch (e) {
      console.error("Échec du chargement des entretiens :", e);
      setErreurChargement(true);
    }
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- chargement initial depuis la base, une seule fois
    recharger();
    const minuterie = setInterval(() => setMaintenant(Date.now()), 60_000);
    const {
      data: { subscription },
    } = creerClientNavigateur().auth.onAuthStateChange((evenement) => {
      if (evenement === "SIGNED_IN") recharger();
      else if (evenement === "SIGNED_OUT") setEntretiens([]);
    });
    return () => {
      clearInterval(minuterie);
      subscription.unsubscribe();
    };
  }, []);

  async function ajouter(id: string, entretien: EntretienSansId) {
    const nouveau = await insererEntretien(id, entretien);
    setEntretiens((liste) => [...liste, nouveau].sort(parDate));
  }

  async function modifier(id: string, entretien: Partial<EntretienSansId>) {
    if (Object.keys(entretien).length === 0) return;
    const maj = await majEntretien(id, entretien);
    setEntretiens((liste) =>
      liste.map((e) => (e.id === id ? maj : e)).sort(parDate),
    );
  }

  async function supprimer(id: string) {
    await supprimerEntretien(id);
    setEntretiens((liste) => liste.filter((e) => e.id !== id));
  }

  return (
    <Contexte.Provider
      value={{
        entretiens,
        pretes,
        // Un rechargement raté ne masque pas une liste déjà affichée.
        chargementEchoue: erreurChargement && !pretes,
        maintenant,
        ajouter,
        modifier,
        supprimer,
        recharger,
      }}
    >
      {children}
    </Contexte.Provider>
  );
}

export function useEntretiens() {
  const contexte = useContext(Contexte);
  if (!contexte)
    throw new Error(
      "useEntretiens doit être utilisé à l'intérieur de <EntretiensProvider>.",
    );
  return contexte;
}

// Date du jour (« AAAA-MM-JJ »), recalculée quand « maintenant » avance : une page
// laissée ouverte la nuit affiche les bonnes relances le lendemain.
export function useAujourdhui(): string {
  const { maintenant } = useEntretiens();
  return useMemo(() => (maintenant ? dateDuJourISO() : ""), [maintenant]);
}
