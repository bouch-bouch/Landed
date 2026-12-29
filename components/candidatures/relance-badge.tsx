// =========================================================================
// Pastille de « relance » (prochaine action datée)
// -------------------------------------------------------------------------
// Met en évidence la date de la prochaine action d'une candidature :
//   - en retard (date passée)  → rouge marqué + icône d'alerte,
//   - aujourd'hui              → ambre/orange,
//   - à venir                  → neutre (date discrète),
//   - aucune date              → rien (le composant renvoie null).
//
// Réutilisée dans la vue Tableau (colonne « Relance ») et sur les cartes du
// Kanban, pour un rendu cohérent dans toute l'app.
// =========================================================================

import { AlertTriangle, CalendarClock } from "lucide-react";
import { etatRelanceCandidature } from "@/lib/candidatures/filtres";
import type { Candidature } from "@/lib/candidatures/types";
import { cn } from "@/lib/utils";
import { dateCourte } from "@/lib/i18n/dates";
import { useT } from "@/lib/i18n/contexte";

export function RelanceBadge({
  candidature,
  aujourdhui,
  avecDate = false,
}: {
  candidature: Candidature;
  aujourdhui: string;
  // Écrit la date d'une relance en retard, visible sinon au survol seulement.
  avecDate?: boolean;
}) {
  const t = useT();
  // On passe par l'état « au niveau candidature » : il renvoie « aucune » pour
  // les candidatures terminées (Accepté / Refusé / Abandonné).
  const etat = etatRelanceCandidature(candidature, aujourdhui);

  // Pas de relance à suivre : on n'affiche rien (l'appelant gère le « — »).
  if (etat === "aucune") return null;

  const date = dateCourte(candidature.dateProchaineAction, t.langue);

  // En retard : accent rouge marqué.
  if (etat === "retard") {
    return (
      <span
        title={t("Relance en retard (prévue le {date})", { date })}
        className="inline-flex items-center gap-1 rounded-full bg-danger/10 px-2 py-0.5 text-xs font-medium text-danger"
      >
        <AlertTriangle className="size-3" />
        {t("En retard")}{avecDate && ` · ${date}`}
      </span>
    );
  }

  // Aujourd'hui : accent orange/ambre.
  if (etat === "aujourdhui") {
    return (
      <span
        title={t("Relance à faire aujourd'hui")}
        className="inline-flex items-center gap-1 rounded-full bg-warning/15 px-2 py-0.5 text-xs font-medium text-foreground"
      >
        <span className="size-1.5 rounded-full bg-warning" />
        {t("Aujourd'hui")}
      </span>
    );
  }

  // À venir : neutre, juste la date, discret.
  return (
    <span
      title={t("Relance prévue le {date}", { date })}
      className={cn(
        "inline-flex items-center gap-1 text-xs text-muted-foreground",
      )}
    >
      <CalendarClock className="size-3" />
      {date}
    </span>
  );
}
