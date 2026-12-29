// =========================================================================
// Bouton de langue : deux drapeaux, français à gauche, anglais à droite
// -------------------------------------------------------------------------
// Un clic n'importe où passe à l'autre langue ; le drapeau en couleurs est celui de la
// langue affichée. Drapeaux dessinés ici : Windows n'affiche pas les emojis drapeaux.
// =========================================================================

"use client";

import { useId } from "react";
import { useLangue } from "@/lib/i18n/contexte";
import { cn } from "@/lib/utils";

export function BoutonLangue({ className }: { className?: string }) {
  const { langue, changer } = useLangue();
  const enAnglais = langue === "en";
  // Écrit dans la langue proposée, pour être compris par celui qui la cherche.
  const libelle = enAnglais ? "Passer en français" : "Switch to English";

  return (
    <button
      type="button"
      role="switch"
      aria-checked={enAnglais}
      aria-label={libelle}
      title={libelle}
      lang={enAnglais ? "fr" : "en"}
      onClick={() => changer(enAnglais ? "fr" : "en")}
      className={cn(
        "flex shrink-0 cursor-pointer items-center gap-0.5 rounded-full border border-border bg-card p-0.5 outline-none hover:border-foreground/25 focus-visible:ring-3 focus-visible:ring-ring/50",
        className,
      )}
    >
      <Cote actif={!enAnglais}>
        <DrapeauFrancais />
      </Cote>
      <Cote actif={enAnglais}>
        <DrapeauBritannique />
      </Cote>
    </button>
  );
}

function Cote({
  actif,
  children,
}: {
  actif: boolean;
  children: React.ReactNode;
}) {
  return (
    <span
      className={cn(
        "flex items-center rounded-full px-1.5 py-1 transition-all pointer-coarse:px-2 pointer-coarse:py-2",
        actif ? "bg-primary/15" : "opacity-50",
      )}
    >
      {children}
    </span>
  );
}

const CADRE = "h-3 w-[18px] rounded-[2px] ring-1 ring-black/10";

function DrapeauFrancais() {
  return (
    <svg viewBox="0 0 3 2" className={CADRE} aria-hidden="true">
      <path fill="#fff" d="M0 0h3v2H0z" />
      <path fill="#000091" d="M0 0h1v2H0z" />
      <path fill="#E1000F" d="M2 0h1v2H2z" />
    </svg>
  );
}

function DrapeauBritannique() {
  // Le bouton peut être deux fois dans la page : un identifiant par dessin.
  const id = useId();
  return (
    <svg
      viewBox="0 0 60 40"
      preserveAspectRatio="none"
      className={CADRE}
      aria-hidden="true"
    >
      <clipPath id={id}>
        <path d="M30 20h30v20zv20H0zH0V0zV0h30z" />
      </clipPath>
      <path fill="#012169" d="M0 0h60v40H0z" />
      <path stroke="#fff" strokeWidth="8" d="m0 0 60 40m0-40L0 40" />
      <path
        clipPath={`url(#${id})`}
        stroke="#C8102E"
        strokeWidth="5"
        d="m0 0 60 40m0-40L0 40"
      />
      <path stroke="#fff" strokeWidth="13" d="M30 0v40M0 20h60" />
      <path stroke="#C8102E" strokeWidth="8" d="M30 0v40M0 20h60" />
    </svg>
  );
}
