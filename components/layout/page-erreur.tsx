// =========================================================================
// Écran affiché quand une page plante (voir app/error.tsx)
// =========================================================================

"use client";

import { useEffect } from "react";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";

export function PageErreur({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  useEffect(() => {
    console.error("Erreur d'affichage :", error);
  }, [error]);

  return (
    <div role="alert" className="mx-auto max-w-md px-6 py-20 text-center">
      <h1 className="font-heading text-2xl font-semibold tracking-tight">
        Cette page n&apos;a pas pu s&apos;afficher
      </h1>
      <p className="mt-3 text-sm text-muted-foreground">
        Vos données enregistrées ne sont pas touchées. Réessayez ou, si le
        problème continue, rechargez la page.
      </p>
      <Button variant="outline" className="mt-6" onClick={() => retry()}>
        <RefreshCw className="size-4" />
        Réessayer
      </Button>
    </div>
  );
}
