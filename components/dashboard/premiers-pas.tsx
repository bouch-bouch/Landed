// =========================================================================
// Premiers pas (Dashboard) : trois étapes pour prendre Landed en main
// -------------------------------------------------------------------------
// Une étape est cochée d'après les vraies données, jamais à la main. Le guide
// disparaît une fois tout fait, ou si l'on choisit de le masquer.
// =========================================================================

"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { Check, X } from "lucide-react";
import { ImportDialog } from "@/components/import/import-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { Candidature } from "@/lib/candidatures/types";
import { cn } from "@/lib/utils";

const CLE = "landed:premiers-pas-masques";

const abonnes = new Set<() => void>();
function abonner(prevenir: () => void) {
  abonnes.add(prevenir);
  return () => {
    abonnes.delete(prevenir);
  };
}
function estMasque(): boolean {
  try {
    return localStorage.getItem(CLE) === "1";
  } catch {
    return false;
  }
}
function masquer() {
  try {
    localStorage.setItem(CLE, "1");
  } catch {
    // Stockage bloqué : le guide restera affiché.
  }
  abonnes.forEach((prevenir) => prevenir());
}

type Etape = {
  titre: string;
  texte: string;
  faite: boolean;
  actions: React.ReactNode;
};

export function PremiersPas({
  candidatures,
  nbCvs,
  onAjouter,
  onOuvrir,
}: {
  candidatures: Candidature[]; // Toutes, quel que soit le dossier affiché
  nbCvs: number | null; // null = pas encore connu
  onAjouter: () => void;
  onOuvrir: (candidature: Candidature) => void;
}) {
  // Masqué au premier rendu (serveur), pour ne pas clignoter.
  const masque = useSyncExternalStore(abonner, estMasque, () => true);
  const [importOuvert, setImportOuvert] = useState(false);

  const debut = candidatures.length === 0;
  const etapes: Etape[] = [
    {
      titre: "Ajoutez une candidature",
      texte:
        "L'entreprise et le poste suffisent. Vous avez déjà un tableau de suivi ? Importez-le.",
      faite: !debut,
      actions: (
        <>
          <Button size="sm" onClick={onAjouter}>
            Ajouter
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => setImportOuvert(true)}
          >
            Importer un tableau
          </Button>
        </>
      ),
    },
    {
      titre: "Prévoyez une relance",
      texte:
        "Dans une candidature, notez la prochaine action et sa date. Landed vous la signale le jour venu.",
      faite: candidatures.some((c) => c.dateProchaineAction),
      actions: !debut && (
        <Button
          size="sm"
          variant="outline"
          onClick={() => onOuvrir(candidatures[0])}
        >
          Ouvrir ma dernière candidature
        </Button>
      ),
    },
    {
      titre: "Déposez votre CV",
      texte: "Vous saurez toujours quelle version vous avez envoyée, et à qui.",
      faite: (nbCvs ?? 0) > 0,
      actions: (
        <Button asChild size="sm" variant="outline">
          <Link href="/profil">Aller dans Profil</Link>
        </Button>
      ),
    },
  ];
  const nbFaites = etapes.filter((e) => e.faite).length;

  // Sans candidature, le guide tient lieu de page : on ne peut pas le masquer.
  const visible =
    debut || (!masque && nbCvs !== null && nbFaites < etapes.length);

  const enCours = etapes.findIndex((e) => !e.faite);
  return (
    <>
      {visible && (
        <Card>
          <CardHeader className="flex items-start justify-between gap-3">
            <div>
              <CardTitle className="text-lg">
                {debut ? "Bienvenue dans Landed" : "Vos premiers pas"}
              </CardTitle>
              <p className="mt-1 text-sm text-muted-foreground">
                {debut
                  ? "Trois étapes pour ne plus perdre le fil de vos candidatures."
                  : `${nbFaites} étape${nbFaites > 1 ? "s" : ""} sur ${etapes.length}`}
              </p>
            </div>
            {!debut && (
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="Masquer les premiers pas"
                title="Masquer"
                onClick={masquer}
              >
                <X className="size-4 text-muted-foreground" />
              </Button>
            )}
          </CardHeader>
          <CardContent>
            <ol className="divide-y divide-border">
              {etapes.map((etape, i) => (
                <li key={etape.titre} className="flex gap-3 py-4 last:pb-1">
                  <span
                    className={cn(
                      "flex size-6 shrink-0 items-center justify-center rounded-full border text-xs font-medium",
                      etape.faite
                        ? "border-success bg-success text-white"
                        : i === enCours
                          ? "border-primary text-primary"
                          : "border-border text-muted-foreground",
                    )}
                  >
                    {etape.faite ? (
                      <Check className="size-3.5" aria-label="Fait" />
                    ) : (
                      i + 1
                    )}
                  </span>
                  <div className="min-w-0">
                    <p
                      className={cn(
                        "font-medium",
                        etape.faite && "text-muted-foreground",
                      )}
                    >
                      {etape.titre}
                    </p>
                    {!etape.faite && (
                      <>
                        <p className="mt-0.5 text-muted-foreground">
                          {etape.texte}
                        </p>
                        {etape.actions && (
                          <div className="mt-3 flex flex-wrap gap-2">
                            {etape.actions}
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </li>
              ))}
            </ol>
          </CardContent>
        </Card>
      )}
      {/* Hors du guide : l'import peut justement le terminer, et sa fenêtre doit
          rester ouverte pour afficher le résultat. */}
      <ImportDialog open={importOuvert} onOpenChange={setImportOuvert} />
    </>
  );
}
