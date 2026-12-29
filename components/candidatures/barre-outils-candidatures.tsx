// =========================================================================
// Barre d'outils de la vue Tableau : recherche, filtres et tri
// -------------------------------------------------------------------------
// Regroupe, au-dessus du tableau :
//   - une barre de RECHERCHE (entreprise + poste, en direct),
//   - un FILTRE par statut (multi-sélection via un petit menu déroulant),
//   - un raccourci « Relances à faire » (relances aujourd'hui ou en retard),
//   - un TRI (date de candidature, entreprise, date de relance, statut) avec
//     bascule croissant / décroissant.
//
// Ce composant est « piloté » par le parent : il ne tient aucun état lui-même,
// il reçoit les valeurs et remonte les changements via des callbacks.
// =========================================================================

"use client";

import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  BellRing,
  Check,
  ListFilter,
  Search,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import {
  STATUTS,
  TON_PAR_STATUT,
  type Statut,
  type TonStatut,
} from "@/lib/candidatures/types";
import type { ChampTri, SensTri } from "@/lib/candidatures/filtres";
import { aTraduire } from "@/lib/i18n/traduire";
import { useT } from "@/lib/i18n/contexte";

// Couleur du petit point devant chaque statut (mêmes tons que la charte).
const COULEUR_PAR_TON: Record<TonStatut, string> = {
  neutre: "bg-muted-foreground/60",
  info: "bg-info",
  attention: "bg-warning",
  succes: "bg-success",
  danger: "bg-danger",
};

// Libellés lisibles des critères de tri.
const LIBELLE_TRI: Record<ChampTri, string> = {
  dateCandidature: aTraduire("Date de candidature"),
  entreprise: aTraduire("Entreprise (A → Z)"),
  dateProchaineAction: aTraduire("Date de relance"),
  statut: aTraduire("Statut"),
};
const CHAMPS_TRI: ChampTri[] = [
  "dateCandidature",
  "entreprise",
  "dateProchaineAction",
  "statut",
];

type Props = {
  recherche: string;
  onRechercheChange: (valeur: string) => void;

  statutsFiltre: Set<Statut>;
  onToggleStatut: (statut: Statut) => void;
  onEffacerStatuts: () => void;

  relancesAFaireSeulement: boolean;
  onToggleRelances: () => void;
  nbRelancesAFaire: number;

  champTri: ChampTri | null;
  sensTri: SensTri;
  onChangerTri: (champ: ChampTri | null) => void;
  onToggleSens: () => void;
};

export function BarreOutilsCandidatures({
  recherche,
  onRechercheChange,
  statutsFiltre,
  onToggleStatut,
  onEffacerStatuts,
  relancesAFaireSeulement,
  onToggleRelances,
  nbRelancesAFaire,
  champTri,
  sensTri,
  onChangerTri,
  onToggleSens,
}: Props) {
  const t = useT();
  const nbStatuts = statutsFiltre.size;

  return (
    <div className="mb-3 flex flex-wrap items-center gap-2">
      {/* Recherche (prend la place disponible, mais reste raisonnable) */}
      <div className="relative w-full sm:w-72">
        <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={recherche}
          onChange={(e) => onRechercheChange(e.target.value)}
          placeholder={t("Rechercher une entreprise, un poste…")}
          aria-label={t("Rechercher une candidature")}
          className="pl-8"
        />
        {recherche && (
          <button
            type="button"
            onClick={() => onRechercheChange("")}
            aria-label={t("Effacer la recherche")}
            className="absolute top-1/2 right-2 -translate-y-1/2 text-muted-foreground hover:text-foreground pointer-coarse:right-0 pointer-coarse:p-3"
          >
            <X className="size-4" />
          </button>
        )}
      </div>

      {/* Filtre par statut (multi-sélection) */}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size="sm">
            <ListFilter className="size-4" />
            {t("Statut")}
            {nbStatuts > 0 && (
              <span className="ml-0.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold text-primary-foreground">
                {nbStatuts}
              </span>
            )}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-56">
          {STATUTS.map((statut) => {
            const actif = statutsFiltre.has(statut);
            return (
              <DropdownMenuItem
                key={statut}
                // On empêche la fermeture du menu à chaque clic : pratique pour
                // cocher plusieurs statuts d'affilée.
                onSelect={(e) => {
                  e.preventDefault();
                  onToggleStatut(statut);
                }}
                className="justify-between"
              >
                <span className="flex items-center gap-2">
                  <span
                    className={cn(
                      "size-1.5 rounded-full",
                      COULEUR_PAR_TON[TON_PAR_STATUT[statut]],
                    )}
                  />
                  {t(statut)}
                </span>
                {actif && <Check className="size-4 text-primary" />}
              </DropdownMenuItem>
            );
          })}
          {nbStatuts > 0 && (
            <DropdownMenuItem
              onSelect={(e) => {
                e.preventDefault();
                onEffacerStatuts();
              }}
              className="mt-1 justify-center border-t border-border text-xs text-muted-foreground"
            >
              {t("Effacer les filtres")}
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      {/* Raccourci « Relances à faire » */}
      <Button
        variant={relancesAFaireSeulement ? "default" : "outline"}
        size="sm"
        onClick={onToggleRelances}
        aria-pressed={relancesAFaireSeulement}
      >
        <BellRing className="size-4" />
        {t("Relances à faire")}
        {nbRelancesAFaire > 0 && (
          <span
            className={cn(
              "ml-0.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-semibold",
              relancesAFaireSeulement
                ? "bg-primary-foreground/20 text-primary-foreground"
                : "bg-danger/15 text-danger",
            )}
          >
            {nbRelancesAFaire}
          </span>
        )}
      </Button>

      {/* Tri : à droite */}
      <div className="ml-auto flex items-center gap-2">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm">
              <ArrowUpDown className="size-4" />
              {champTri ? t(LIBELLE_TRI[champTri]) : t("Trier")}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuItem
              onSelect={() => onChangerTri(null)}
              className="justify-between"
            >
              {t("Par défaut (plus récentes)")}
              {champTri === null && <Check className="size-4 text-primary" />}
            </DropdownMenuItem>
            {CHAMPS_TRI.map((champ) => (
              <DropdownMenuItem
                key={champ}
                onSelect={() => onChangerTri(champ)}
                className="justify-between"
              >
                {t(LIBELLE_TRI[champ])}
                {champTri === champ && (
                  <Check className="size-4 text-primary" />
                )}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>

        {/* Bascule croissant / décroissant (active seulement si un tri est choisi) */}
        <Button
          variant="outline"
          size="icon-sm"
          onClick={onToggleSens}
          disabled={champTri === null}
          // Téléphone : masqué tant qu'il ne sert à rien, pour gagner une ligne.
          className={cn(champTri === null && "max-sm:hidden")}
          aria-label={
            sensTri === "asc" ? t("Tri croissant") : t("Tri décroissant")
          }
          title={sensTri === "asc" ? t("Tri croissant") : t("Tri décroissant")}
        >
          {sensTri === "asc" ? (
            <ArrowUp className="size-4" />
          ) : (
            <ArrowDown className="size-4" />
          )}
        </Button>
      </div>
    </div>
  );
}
