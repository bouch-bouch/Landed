// =========================================================================
// Formulaire de candidature prêt à l'emploi (pages Candidatures et Agenda)
// -------------------------------------------------------------------------
// Renvoie de quoi l'ouvrir, et l'élément « formulaire » à placer dans la page.
// =========================================================================

"use client";

import { useRef, useState } from "react";
import { CandidatureFormDialog } from "@/components/candidatures/candidature-form-dialog";
import { champsModifies } from "@/lib/candidatures/db";
import { useCandidatures } from "@/lib/candidatures/store";
import type { Candidature, CandidatureSansId } from "@/lib/candidatures/types";

export function useFormulaireCandidature() {
  const { ajouter, modifier } = useCandidatures();
  const [ouvert, setOuvert] = useState(false);
  // Candidature en cours d'édition (null = ajout).
  const [candidatureEnCours, setCandidatureEnCours] =
    useState<Candidature | null>(null);
  // Champs envoyés lors d'un enregistrement en échec (voir « enregistrer »).
  const champsDejaEnvoyes = useRef(new Set<string>());

  // Identifiant de la candidature à ajouter : le même à chaque essai, donc pas de
  // doublon si une réponse se perd.
  const nouvelId = useRef("");

  function ouvrirAjout() {
    nouvelId.current = crypto.randomUUID();
    setCandidatureEnCours(null);
    setOuvert(true);
  }

  function ouvrirModification(candidature: Candidature) {
    champsDejaEnvoyes.current = new Set();
    setCandidatureEnCours(candidature);
    setOuvert(true);
  }

  // Le formulaire attend le résultat avant de se fermer. On n'enregistre que les
  // champs modifiés, plus ceux d'un éventuel essai précédent en échec.
  async function enregistrer(donnees: CandidatureSansId): Promise<void> {
    if (!candidatureEnCours) return ajouter(nouvelId.current, donnees);
    const champs = champsModifies(
      candidatureEnCours,
      donnees,
      champsDejaEnvoyes.current,
    );
    try {
      await modifier(candidatureEnCours.id, champs);
    } catch (e) {
      Object.keys(champs).forEach((c) => champsDejaEnvoyes.current.add(c));
      throw e;
    }
  }

  return {
    ouvrirAjout,
    ouvrirModification,
    formulaire: (
      <CandidatureFormDialog
        open={ouvert}
        onOpenChange={setOuvert}
        candidatureInitiale={candidatureEnCours}
        onEnregistrer={enregistrer}
        // Sans cela, revenir à l'ancien statut passerait pour « aucun changement ».
        onStatutEnregistre={(statut) =>
          setCandidatureEnCours((c) => c && { ...c, statut })
        }
      />
    ),
  };
}
