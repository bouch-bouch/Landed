// =========================================================================
// Checkbox — case à cocher réutilisable (s'appuie sur Radix UI)
// -------------------------------------------------------------------------
// Trois états visuels possibles, gérés par Radix via data-state :
//   - non cochée       (data-state="unchecked")     → cadre vide
//   - cochée           (data-state="checked")       → fond orange + icône ✓
//   - indéterminée     (data-state="indeterminate") → fond orange + icône −
//     (utilisée par l'en-tête du tableau quand seulement quelques lignes
//     sont sélectionnées).
// =========================================================================

"use client";

import * as React from "react";
import { Checkbox as CheckboxPrimitive } from "radix-ui";
import { Check, Minus } from "lucide-react";

import { cn } from "@/lib/utils";

function Checkbox({
  className,
  ...props
}: React.ComponentProps<typeof CheckboxPrimitive.Root>) {
  return (
    <CheckboxPrimitive.Root
      data-slot="checkbox"
      className={cn(
        "group peer size-4 shrink-0 rounded-[4px] border border-input bg-background outline-none transition-colors",
        "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1",
        "data-[state=checked]:border-primary data-[state=checked]:bg-primary data-[state=checked]:text-primary-foreground",
        "data-[state=indeterminate]:border-primary data-[state=indeterminate]:bg-primary data-[state=indeterminate]:text-primary-foreground",
        "disabled:cursor-not-allowed disabled:opacity-50",
        className,
      )}
      {...props}
    >
      <CheckboxPrimitive.Indicator className="flex items-center justify-center">
        {/* On affiche ✓ par défaut, − en mode indéterminé.
            La bascule est faite via les data-attributs de Radix. */}
        <Check
          strokeWidth={3}
          className="size-3 group-data-[state=indeterminate]:hidden"
        />
        <Minus
          strokeWidth={3}
          className="hidden size-3 group-data-[state=indeterminate]:block"
        />
      </CheckboxPrimitive.Indicator>
    </CheckboxPrimitive.Root>
  );
}

export { Checkbox };
