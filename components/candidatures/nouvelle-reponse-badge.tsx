// =========================================================================
// Pastille « Nouvelle réponse » (vues Tableau et Kanban)
// -------------------------------------------------------------------------
// Visible si un contact a écrit depuis la dernière consultation des échanges.
// =========================================================================

"use client";

import { Mail } from "lucide-react";
import { useNouvellesReponses } from "@/lib/gmail/nouvelles-reponses";
import { useT } from "@/lib/i18n/contexte";

export function NouvelleReponseBadge({
  candidatureId,
}: {
  candidatureId: string;
}) {
  const t = useT();
  const { ids } = useNouvellesReponses();
  if (!ids.includes(candidatureId)) return null;

  return (
    <span
      title={t("Un contact vous a écrit depuis votre dernière consultation")}
      className="mt-1 flex w-fit items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium whitespace-nowrap text-foreground"
    >
      <Mail className="size-3 text-primary" />
      {t("Nouvelle réponse")}
    </span>
  );
}
