// =========================================================================
// Pastille du prochain entretien (vues Tableau, Kanban et téléphone)
// =========================================================================

"use client";

import { CalendarClock } from "lucide-react";
import {
  STATUTS_TERMINES,
  type Candidature,
} from "@/lib/candidatures/types";
import { dansFuseau } from "@/lib/entretiens/dates";
import { useEntretiens } from "@/lib/entretiens/store";
import { finEntretien } from "@/lib/entretiens/types";
import { useT } from "@/lib/i18n/contexte";
import { dateCourte } from "@/lib/i18n/dates";

export function ProchainEntretienBadge({
  candidature,
}: {
  candidature: Candidature;
}) {
  const t = useT();
  const { entretiens, maintenant } = useEntretiens();
  // Candidature terminée : plus rien à signaler, comme pour les relances.
  if ((STATUTS_TERMINES as readonly string[]).includes(candidature.statut))
    return null;
  // La liste est triée : le premier non terminé est le prochain.
  const prochain = entretiens.find(
    (e) => e.candidatureId === candidature.id && finEntretien(e) >= maintenant,
  );
  if (!prochain) return null;

  const { date, heure } = dansFuseau(prochain.debut, prochain.fuseau);
  return (
    <span className="mt-1 flex w-fit items-center gap-1 rounded-full bg-warning/15 px-2 py-0.5 text-xs font-medium whitespace-nowrap text-foreground">
      <CalendarClock className="size-3 text-primary" />
      {t("Entretien {date} à {heure}", {
        date: dateCourte(date, t.langue),
        heure,
      })}
    </span>
  );
}
