// =========================================================================
// Fenêtre « Ajout rapide depuis un lien »
// -------------------------------------------------------------------------
// L'utilisateur colle le lien d'une offre d'emploi, clique sur « Analyser » :
// on appelle la route serveur /api/extraire-offre qui tente de lire le nom de
// l'entreprise et l'intitulé du poste depuis la page.
//
// Quel que soit le résultat (lecture réussie, partielle ou impossible — ex.
// LinkedIn derrière une connexion), on prévient le parent via « onPreremplir »
// pour qu'il ouvre le formulaire habituel PRÉ-REMPLI. L'utilisateur peut tout
// corriger avant d'enregistrer.
// =========================================================================

"use client";

import { useState } from "react";
import { Link2, Loader2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { CandidatureSansId } from "@/lib/candidatures/types";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  // Appelée après analyse : transmet les valeurs trouvées (à pré-remplir) et un
  // éventuel message d'avertissement (null si tout a bien été lu).
  onPreremplir: (
    valeurs: Partial<CandidatureSansId>,
    avertissement: string | null,
  ) => void;
};

// Forme de la réponse de la route /api/extraire-offre.
type ReponseExtraction = {
  entreprise: string;
  poste: string;
  source_url: string;
  lue: boolean;
};

export function AjoutRapideDialog({ open, onOpenChange, onPreremplir }: Props) {
  const [url, setUrl] = useState("");
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  // Réinitialise l'état à chaque ouverture/fermeture.
  function changerOuverture(ouvert: boolean) {
    if (!ouvert) {
      setUrl("");
      setErreur(null);
      setEnCours(false);
    }
    onOpenChange(ouvert);
  }

  async function analyser() {
    const lien = url.trim();
    if (!lien) {
      setErreur("Colle d'abord le lien de l'offre.");
      return;
    }

    setEnCours(true);
    setErreur(null);

    try {
      const reponse = await fetch("/api/extraire-offre", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: lien }),
      });

      // Erreur « propre » renvoyée par la route (ex. lien invalide) : on
      // l'affiche et on laisse l'utilisateur corriger, sans ouvrir le formulaire.
      if (!reponse.ok) {
        const data = await reponse.json().catch(() => null);
        setErreur(
          data?.erreur ?? "Lien invalide. Vérifie l'adresse et réessaie.",
        );
        setEnCours(false);
        return;
      }

      const data = (await reponse.json()) as ReponseExtraction;

      // On pré-remplit ce qu'on a trouvé. On garde toujours l'URL source dans le
      // champ « Lien vers l'offre » (lienOffre), et on force le statut « À
      // postuler ».
      const valeurs: Partial<CandidatureSansId> = {
        entreprise: data.entreprise || "",
        poste: data.poste || "",
        lienOffre: data.source_url,
        statut: "À postuler",
      };

      // Message si la lecture a échoué ou si une info essentielle manque.
      const incomplet = !data.lue || !data.entreprise || !data.poste;
      const avertissement = incomplet
        ? "Je n'ai pas pu tout lire automatiquement, complète à la main."
        : null;

      onPreremplir(valeurs, avertissement);
      changerOuverture(false);
    } catch (e) {
      // Souci réseau côté navigateur : on prévient sans planter.
      console.error("[ajout-rapide] Échec de l'analyse :", e);
      setErreur("Impossible d'analyser ce lien. Réessaie dans un instant.");
      setEnCours(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={changerOuverture}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-lg">Ajout rapide depuis un lien</DialogTitle>
          <DialogDescription>
            Colle le lien d&apos;une offre : Landed essaie d&apos;en déduire
            l&apos;entreprise et le poste, puis ouvre le formulaire pré-rempli.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="lien-offre-rapide">Colle le lien de l&apos;offre</Label>
          <Input
            id="lien-offre-rapide"
            type="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://…"
            autoFocus
            disabled={enCours}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                analyser();
              }
            }}
          />
          {erreur && <p className="text-xs text-danger">{erreur}</p>}
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => changerOuverture(false)}
            disabled={enCours}
          >
            Annuler
          </Button>
          <Button type="button" onClick={analyser} disabled={enCours}>
            {enCours ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                Analyse…
              </>
            ) : (
              <>
                <Link2 className="size-4" />
                Analyser
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
