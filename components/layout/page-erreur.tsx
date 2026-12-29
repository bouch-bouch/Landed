// =========================================================================
// Écran affiché quand une page plante (voir app/error.tsx)
// =========================================================================

"use client";

import { useEffect } from "react";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useT } from "@/lib/i18n/contexte";

export function PageErreur({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  const t = useT();
  useEffect(() => {
    console.error("Erreur d'affichage :", error);
  }, [error]);

  return (
    <div role="alert" className="mx-auto max-w-md px-6 py-20 text-center">
      <h1 className="font-heading text-2xl font-semibold tracking-tight">
        {t("Cette page n'a pas pu s'afficher")}
      </h1>
      <p className="mt-3 text-sm text-muted-foreground">
        {t("Vos données enregistrées ne sont pas touchées. Réessayez ou, si le problème continue, rechargez la page.")}
      </p>
      <Button variant="outline" className="mt-6" onClick={() => retry()}>
        <RefreshCw className="size-4" />
        {t("Réessayer")}
      </Button>
    </div>
  );
}
