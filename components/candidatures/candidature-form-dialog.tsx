// =========================================================================
// Formulaire d'ajout / de modification d'une candidature (fenêtre de dialogue)
// -------------------------------------------------------------------------
// Le même formulaire sert pour deux cas :
//   - AJOUT     : aucune candidature de départ → champs vides/valeurs par défaut.
//   - MODIFICATION : une candidature existante → champs pré-remplis.
//
// Les champs « Entreprise » et « Poste » sont obligatoires.
// =========================================================================

"use client";

import { useEffect, useState } from "react";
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
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  NIVEAUX_INTERET,
  SOURCES,
  STATUTS,
  TYPES_CONTRAT,
  type Candidature,
  type CandidatureSansId,
} from "@/lib/candidatures/types";

// Renvoie la date du jour au format "AAAA-MM-JJ" (compatible avec <input type="date">).
function dateDuJour(): string {
  return new Date().toISOString().slice(0, 10);
}

// Valeurs de départ pour une NOUVELLE candidature.
function valeursParDefaut(): CandidatureSansId {
  return {
    entreprise: "",
    poste: "",
    typeContrat: "Stage",
    localisation: "",
    statut: "À postuler",
    dateCandidature: dateDuJour(),
    source: "LinkedIn",
    prochaineAction: "",
    dateProchaineAction: "",
    niveauInteret: "Moyen",
    remuneration: "",
    lienOffre: "",
    contactNom: "",
    contactEmail: "",
    notes: "",
  };
}

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  // Candidature à modifier, ou null pour un ajout.
  candidatureInitiale: Candidature | null;
  // Appelée quand l'utilisateur valide le formulaire.
  onEnregistrer: (donnees: CandidatureSansId) => void;
};

export function CandidatureFormDialog({
  open,
  onOpenChange,
  candidatureInitiale,
  onEnregistrer,
}: Props) {
  // On est en mode « modification » si une candidature de départ est fournie.
  const modeModification = candidatureInitiale !== null;

  // État du formulaire (toutes les valeurs des champs).
  const [valeurs, setValeurs] = useState<CandidatureSansId>(valeursParDefaut());
  // Messages d'erreur pour les champs obligatoires.
  const [erreurs, setErreurs] = useState<{ entreprise?: string; poste?: string }>(
    {},
  );

  // À l'ouverture, on remplit le formulaire : soit avec la candidature à
  // modifier, soit avec les valeurs par défaut pour un ajout.
  useEffect(() => {
    if (open) {
      if (candidatureInitiale) {
        // On retire l'identifiant : le formulaire ne manipule que les champs.
        const { id: _id, ...champs } = candidatureInitiale;
        setValeurs(champs);
      } else {
        setValeurs(valeursParDefaut());
      }
      setErreurs({});
    }
  }, [open, candidatureInitiale]);

  // Met à jour un champ donné du formulaire.
  function majChamp<K extends keyof CandidatureSansId>(
    champ: K,
    valeur: CandidatureSansId[K],
  ) {
    setValeurs((v) => ({ ...v, [champ]: valeur }));
  }

  // Validation + enregistrement.
  function soumettre(evenement: React.FormEvent) {
    evenement.preventDefault();

    // Vérifie les champs obligatoires (sans espaces superflus).
    const nouvellesErreurs: typeof erreurs = {};
    if (!valeurs.entreprise.trim())
      nouvellesErreurs.entreprise = "L'entreprise est obligatoire.";
    if (!valeurs.poste.trim())
      nouvellesErreurs.poste = "Le poste est obligatoire.";

    if (Object.keys(nouvellesErreurs).length > 0) {
      setErreurs(nouvellesErreurs);
      return;
    }

    onEnregistrer(valeurs);
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] gap-0 overflow-hidden p-0 sm:max-w-2xl">
        <DialogHeader className="px-6 pt-6 pb-4">
          <DialogTitle className="text-lg">
            {modeModification
              ? "Modifier la candidature"
              : "Ajouter une candidature"}
          </DialogTitle>
          <DialogDescription>
            Les champs marqués d&apos;un astérisque (*) sont obligatoires.
          </DialogDescription>
        </DialogHeader>

        {/* Le formulaire défile si l'écran est petit (beaucoup de champs). */}
        <form onSubmit={soumettre} className="flex min-h-0 flex-col">
          <div className="max-h-[60vh] overflow-y-auto px-6 py-2">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {/* Entreprise (obligatoire) */}
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="entreprise">Entreprise *</Label>
                <Input
                  id="entreprise"
                  value={valeurs.entreprise}
                  onChange={(e) => majChamp("entreprise", e.target.value)}
                  aria-invalid={!!erreurs.entreprise}
                  placeholder="Ex : Doctolib"
                />
                {erreurs.entreprise && (
                  <p className="text-xs text-danger">{erreurs.entreprise}</p>
                )}
              </div>

              {/* Poste (obligatoire) */}
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="poste">Poste / intitulé *</Label>
                <Input
                  id="poste"
                  value={valeurs.poste}
                  onChange={(e) => majChamp("poste", e.target.value)}
                  aria-invalid={!!erreurs.poste}
                  placeholder="Ex : Développeur front-end"
                />
                {erreurs.poste && (
                  <p className="text-xs text-danger">{erreurs.poste}</p>
                )}
              </div>

              {/* Type de contrat */}
              <div className="flex flex-col gap-1.5">
                <Label>Type de contrat</Label>
                <Select
                  value={valeurs.typeContrat}
                  onValueChange={(v) =>
                    majChamp("typeContrat", v as CandidatureSansId["typeContrat"])
                  }
                >
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {TYPES_CONTRAT.map((option) => (
                      <SelectItem key={option} value={option}>
                        {option}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Localisation */}
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="localisation">Localisation</Label>
                <Input
                  id="localisation"
                  value={valeurs.localisation}
                  onChange={(e) => majChamp("localisation", e.target.value)}
                  placeholder="Ex : Paris, Télétravail"
                />
              </div>

              {/* Statut */}
              <div className="flex flex-col gap-1.5">
                <Label>Statut</Label>
                <Select
                  value={valeurs.statut}
                  onValueChange={(v) =>
                    majChamp("statut", v as CandidatureSansId["statut"])
                  }
                >
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {STATUTS.map((option) => (
                      <SelectItem key={option} value={option}>
                        {option}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Date de candidature */}
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="dateCandidature">Date de candidature</Label>
                <Input
                  id="dateCandidature"
                  type="date"
                  value={valeurs.dateCandidature}
                  onChange={(e) => majChamp("dateCandidature", e.target.value)}
                />
              </div>

              {/* Source */}
              <div className="flex flex-col gap-1.5">
                <Label>Source</Label>
                <Select
                  value={valeurs.source}
                  onValueChange={(v) =>
                    majChamp("source", v as CandidatureSansId["source"])
                  }
                >
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {SOURCES.map((option) => (
                      <SelectItem key={option} value={option}>
                        {option}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Niveau d'intérêt */}
              <div className="flex flex-col gap-1.5">
                <Label>Niveau d&apos;intérêt</Label>
                <Select
                  value={valeurs.niveauInteret}
                  onValueChange={(v) =>
                    majChamp(
                      "niveauInteret",
                      v as CandidatureSansId["niveauInteret"],
                    )
                  }
                >
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {NIVEAUX_INTERET.map((option) => (
                      <SelectItem key={option} value={option}>
                        {option}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Prochaine action */}
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="prochaineAction">Prochaine action</Label>
                <Input
                  id="prochaineAction"
                  value={valeurs.prochaineAction}
                  onChange={(e) => majChamp("prochaineAction", e.target.value)}
                  placeholder="Ex : Relancer le recruteur"
                />
              </div>

              {/* Date de la prochaine action */}
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="dateProchaineAction">
                  Date de la prochaine action
                </Label>
                <Input
                  id="dateProchaineAction"
                  type="date"
                  value={valeurs.dateProchaineAction}
                  onChange={(e) =>
                    majChamp("dateProchaineAction", e.target.value)
                  }
                />
              </div>

              {/* Rémunération (optionnel) */}
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="remuneration">Rémunération</Label>
                <Input
                  id="remuneration"
                  value={valeurs.remuneration}
                  onChange={(e) => majChamp("remuneration", e.target.value)}
                  placeholder="Ex : 1300 € / mois"
                />
              </div>

              {/* Lien vers l'offre (optionnel) */}
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="lienOffre">Lien vers l&apos;offre</Label>
                <Input
                  id="lienOffre"
                  type="url"
                  value={valeurs.lienOffre}
                  onChange={(e) => majChamp("lienOffre", e.target.value)}
                  placeholder="https://…"
                />
              </div>

              {/* Contact : nom (optionnel) */}
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="contactNom">Contact — nom</Label>
                <Input
                  id="contactNom"
                  value={valeurs.contactNom}
                  onChange={(e) => majChamp("contactNom", e.target.value)}
                  placeholder="Ex : Camille Martin"
                />
              </div>

              {/* Contact : email (optionnel) */}
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="contactEmail">Contact — email</Label>
                <Input
                  id="contactEmail"
                  type="email"
                  value={valeurs.contactEmail}
                  onChange={(e) => majChamp("contactEmail", e.target.value)}
                  placeholder="prenom.nom@entreprise.com"
                />
              </div>

              {/* Notes (sur toute la largeur) */}
              <div className="flex flex-col gap-1.5 sm:col-span-2">
                <Label htmlFor="notes">Notes</Label>
                <Textarea
                  id="notes"
                  value={valeurs.notes}
                  onChange={(e) => majChamp("notes", e.target.value)}
                  placeholder="Impressions, points à retenir, questions à poser…"
                  rows={4}
                />
              </div>
            </div>
          </div>

          <DialogFooter className="mt-0">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Annuler
            </Button>
            <Button type="submit">
              {modeModification ? "Enregistrer" : "Ajouter"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
