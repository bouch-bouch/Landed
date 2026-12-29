// =========================================================================
// Message affiché quand la liste des candidatures n'a pas pu être chargée
// -------------------------------------------------------------------------
// Remplace le contenu des pages Dashboard et Candidatures. On ne dit surtout
// pas « Aucune candidature » : les données existent, elles sont seulement
// injoignables pour l'instant.
// =========================================================================

"use client";

import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useCandidatures } from "@/lib/candidatures/store";
import { useDossiers } from "@/lib/dossiers/store";
import { useT } from "@/lib/i18n/contexte";

export function EchecChargement() {
  const t = useT();
  const { recharger } = useCandidatures();
  const { recharger: rechargerDossiers } = useDossiers();

  // Les dossiers ont probablement échoué en même temps : on relance les deux.
  function reessayer() {
    recharger();
    rechargerDossiers();
  }

  return (
    <Card role="alert" className="items-center gap-4 px-6 py-16 text-center">
      <div>
        <p className="font-medium text-foreground">
          {t("Vos candidatures n'ont pas pu être chargées.")}
        </p>
        <p className="mt-1 text-sm text-muted-foreground">
          {t("Elles ne sont pas perdues. Vérifiez votre connexion, puis réessayez.")}
        </p>
      </div>
      <Button variant="outline" onClick={reessayer}>
        <RefreshCw className="size-4" />
        {t("Réessayer")}
      </Button>
    </Card>
  );
}
