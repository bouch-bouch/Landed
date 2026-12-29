// =========================================================================
// Pastille de statut
// -------------------------------------------------------------------------
// Affiche le statut d'une candidature sous forme de petite étiquette avec un
// point coloré, selon les couleurs de la charte (vert, bleu, ambre, rouge,
// gris).
// =========================================================================

import { TON_PAR_STATUT, type Statut, type TonStatut } from "@/lib/candidatures/types";
import { useT } from "@/lib/i18n/contexte";
import { cn } from "@/lib/utils";

// Pour chaque « ton », les classes CSS du fond de l'étiquette et du point.
// (On écrit les classes en toutes lettres pour que Tailwind les détecte.)
const CLASSES_PAR_TON: Record<TonStatut, { fond: string; point: string }> = {
  neutre: { fond: "bg-muted", point: "bg-muted-foreground/60" },
  info: { fond: "bg-info/10", point: "bg-info" },
  attention: { fond: "bg-warning/10", point: "bg-warning" },
  succes: { fond: "bg-success/10", point: "bg-success" },
  danger: { fond: "bg-danger/10", point: "bg-danger" },
};

export function StatutBadge({ statut }: { statut: Statut }) {
  const t = useT();
  const classes = CLASSES_PAR_TON[TON_PAR_STATUT[statut]];

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium text-foreground/80",
        classes.fond,
      )}
    >
      <span className={cn("size-1.5 rounded-full", classes.point)} />
      {t(statut)}
    </span>
  );
}
