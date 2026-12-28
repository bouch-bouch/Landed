// =========================================================================
// Section « Entretiens » d'une candidature (dans son formulaire)
// -------------------------------------------------------------------------
// Indépendante du reste du formulaire : un entretien est enregistré dès qu'on
// valide sa fenêtre, sans attendre « Enregistrer ».
// =========================================================================

"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { EntretienDialog } from "@/components/agenda/entretien-dialog";
import { HeureEntretien } from "@/components/agenda/heure-entretien";
import { Button } from "@/components/ui/button";
import type { Candidature, Statut } from "@/lib/candidatures/types";
import { dansFuseau, jourLisible } from "@/lib/entretiens/dates";
import { useEntretiens } from "@/lib/entretiens/store";
import { finEntretien, type Entretien } from "@/lib/entretiens/types";
import { cn } from "@/lib/utils";

export function EntretiensCandidature({
  candidature,
  statutAffiche,
  onStatutChange,
}: {
  candidature: Candidature;
  statutAffiche: Statut; // Dans le formulaire, peut-être pas encore enregistré
  onStatutChange: (statut: Statut) => void;
}) {
  const { entretiens, pretes, chargementEchoue, maintenant, recharger } =
    useEntretiens();
  const [ouvert, setOuvert] = useState(false);
  const [enCours, setEnCours] = useState<Entretien | null>(null);

  const liste = entretiens.filter((e) => e.candidatureId === candidature.id);

  function ouvrir(entretien: Entretien | null) {
    setEnCours(entretien);
    setOuvert(true);
  }

  return (
    <section className="min-w-0">
      <div className="flex min-h-7 items-center justify-between gap-2">
        <h3 className="text-sm font-medium">Entretiens</h3>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => ouvrir(null)}
          disabled={!pretes}
        >
          <Plus className="size-4" />
          Ajouter un entretien
        </Button>
      </div>

      {chargementEchoue ? (
        <p className="mt-1 text-sm text-danger">
          Les entretiens n&apos;ont pas pu être chargés.{" "}
          <button
            type="button"
            onClick={() => void recharger()}
            className="font-medium underline"
          >
            Réessayer
          </button>
        </p>
      ) : !pretes ? (
        <p className="mt-1 text-sm text-muted-foreground">
          Chargement des entretiens…
        </p>
      ) : liste.length === 0 ? (
        <p className="mt-1 text-sm text-muted-foreground">
          Aucun entretien prévu.
        </p>
      ) : (
        <ul className="mt-2 divide-y divide-border rounded-lg border border-border">
          {liste.map((entretien) => {
            const passe = finEntretien(entretien) < maintenant;
            return (
              <li key={entretien.id}>
                <button
                  type="button"
                  onClick={() => ouvrir(entretien)}
                  className={cn(
                    "block w-full rounded-lg px-3 py-2.5 text-left text-sm hover:bg-muted/60",
                    passe && "text-muted-foreground",
                  )}
                >
                  <span className="block font-medium">
                    <span className="inline-block first-letter:uppercase">
                      {jourLisible(
                        dansFuseau(entretien.debut, entretien.fuseau).date,
                        dansFuseau(maintenant, entretien.fuseau).date,
                      )}
                    </span>
                    {" à "}
                    <HeureEntretien entretien={entretien} />
                  </span>
                  <span className="mt-0.5 block text-xs wrap-anywhere text-muted-foreground">
                    {[
                      entretien.format,
                      entretien.interlocuteurs,
                      passe && "passé",
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <EntretienDialog
        open={ouvert}
        onOpenChange={setOuvert}
        entretien={enCours}
        candidature={candidature}
        statutAffiche={statutAffiche}
        onStatutChange={onStatutChange}
      />
    </section>
  );
}
