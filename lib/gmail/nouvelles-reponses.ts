// =========================================================================
// Pastille « Nouvelle réponse » : vérification et résultat (navigateur)
// -------------------------------------------------------------------------
// Le résultat est gardé dans le navigateur (localStorage) pour respecter le
// délai entre deux vérifications même si l'on recharge la page ou ouvre un
// second onglet. On n'y met QUE l'heure de la vérification et des identifiants
// de candidatures : jamais d'adresse ni d'email. Effacé à la déconnexion.
// =========================================================================

"use client";

import { useMemo, useSyncExternalStore } from "react";
import { creerClientNavigateur } from "@/lib/supabase/client";
import type { ReponseNouvelles } from "./types";

const CLE = "landed:nouvelles-reponses";
const DELAI_MS = 5 * 60 * 1000;

type Memoire = {
  userId: string;
  verifieLe: number; // Dernière tentative, réussie ou non
  // Vrai tant que la réponse n'est pas arrivée. S'il l'est encore à l'ouverture
  // d'une page, c'est que la vérification a été coupée par un rechargement.
  enAttente?: boolean;
  ids: string[]; // Candidatures à signaler
  expire: boolean; // Gmail à reconnecter
};

// --- Lecture / écriture ----------------------------------------------------

const abonnes = new Set<() => void>();

function lireBrut(): string | null {
  try {
    return localStorage.getItem(CLE);
  } catch {
    return null; // Stockage bloqué par le navigateur : pas de pastille
  }
}

function interpreter(brut: string | null): Memoire | null {
  try {
    return brut ? JSON.parse(brut) : null;
  } catch {
    return null;
  }
}

function ecrire(memoire: Memoire | null) {
  try {
    if (memoire) localStorage.setItem(CLE, JSON.stringify(memoire));
    else localStorage.removeItem(CLE);
  } catch {
    return;
  }
  abonnes.forEach((prevenir) => prevenir());
}

// « storage » : prévient quand un AUTRE onglet a changé la valeur.
function abonner(prevenir: () => void) {
  abonnes.add(prevenir);
  window.addEventListener("storage", prevenir);
  return () => {
    abonnes.delete(prevenir);
    window.removeEventListener("storage", prevenir);
  };
}

export function useNouvellesReponses(): { ids: string[]; expire: boolean } {
  const brut = useSyncExternalStore(abonner, lireBrut, () => null);
  return useMemo(() => {
    const memoire = interpreter(brut);
    return { ids: memoire?.ids ?? [], expire: memoire?.expire ?? false };
  }, [brut]);
}

// --- Vérification ----------------------------------------------------------

// Candidatures consultées pendant cette visite, avec l'heure : une vérification
// lancée AVANT la consultation ne doit pas faire revenir la pastille.
const consultees = new Map<string, number>();

// Vérification lancée par CETTE page et pas encore terminée.
let enCours = false;

// Au plus une fois toutes les 5 minutes, sauf :
//   - vérification interrompue (page rechargée ou quittée, réseau coupé) : son
//     résultat est perdu, on la relance à la prochaine occasion ;
//   - « forcer » : Gmail vient d'être connecté ou déconnecté.
// Une erreur passagère reste silencieuse : on garde le résultat précédent.
export async function verifierReponses(userId: string, forcer = false) {
  const debut = Date.now();
  const lue = interpreter(lireBrut());
  const memoire = !forcer && lue?.userId === userId ? lue : null;
  if (memoire) {
    const recente = Math.abs(debut - memoire.verifieLe) < DELAI_MS;
    if (enCours || (recente && !memoire.enAttente)) return;
  }

  ecrire({
    userId,
    verifieLe: debut,
    enAttente: true,
    ids: memoire?.ids ?? [],
    expire: memoire?.expire ?? false,
  });
  enCours = true;
  try {
    const reponse = await fetch("/api/gmail/nouvelles", { cache: "no-store" });
    // Une erreur du serveur est une réponse : on garde le résultat précédent.
    const resultat: ReponseNouvelles = reponse.ok
      ? await reponse.json()
      : { etat: "erreur" };

    // Déconnexion, ou vérification plus récente, entre-temps : on ignore.
    const actuelle = interpreter(lireBrut());
    if (actuelle?.userId !== userId || actuelle.verifieLe !== debut) return;
    if (resultat.etat === "erreur") {
      ecrire({ ...actuelle, enAttente: false });
      return;
    }
    ecrire({
      ...actuelle,
      enAttente: false,
      ids:
        resultat.etat === "ok"
          ? resultat.ids.filter((id) => (consultees.get(id) ?? 0) < debut)
          : [],
      expire: resultat.etat === "expire",
    });
  } catch {
    // Réseau coupé ou session terminée : nouvel essai plus tard.
  } finally {
    enCours = false;
  }
}

// Après une connexion ou une déconnexion de Gmail (page Profil).
export function reverifierReponses() {
  const memoire = interpreter(lireBrut());
  if (memoire) void verifierReponses(memoire.userId, true);
}

export function oublierReponses() {
  ecrire(null);
}

// --- Consultation ----------------------------------------------------------

// Les échanges d'une candidature viennent de s'afficher : on enregistre la date
// de consultation, puis on retire la pastille. Seule cette colonne est modifiée,
// et elle ne recule jamais. En cas d'échec, la pastille reste.
export async function marquerConsultee(id: string, vuLe: number) {
  const date = new Date(vuLe).toISOString();
  const { error } = await creerClientNavigateur()
    .from("candidatures")
    .update({ echanges_vus_le: date })
    .eq("id", id)
    .lt("echanges_vus_le", date);
  if (error) {
    console.error("Date de consultation non enregistrée :", error.code);
    return;
  }
  consultees.set(id, Date.now());
  const memoire = interpreter(lireBrut());
  if (memoire?.ids.includes(id))
    ecrire({ ...memoire, ids: memoire.ids.filter((autre) => autre !== id) });
}
