// =========================================================================
// Section « Échanges » d'une candidature : derniers emails avec ses contacts
// -------------------------------------------------------------------------
// Chargée à l'ouverture de la candidature, indépendamment du formulaire : une
// lenteur ou une panne de Gmail n'empêche ni de modifier ni d'enregistrer.
//
// Les liens vers Profil s'ouvrent dans un nouvel onglet pour ne pas perdre la
// saisie en cours.
// =========================================================================

"use client";

import { useEffect, useState } from "react";
import { ExternalLink, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { marquerConsultee } from "@/lib/gmail/nouvelles-reponses";
import { cn } from "@/lib/utils";
import type { Echange, ReponseEchanges } from "@/lib/gmail/types";

function dateLisible(date: number): string {
  return new Date(date).toLocaleString("fr-FR", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function LienProfil({ children }: { children: React.ReactNode }) {
  return (
    <a
      href="/profil"
      target="_blank"
      rel="noopener"
      className="text-primary hover:underline"
    >
      {children}
    </a>
  );
}

export function EchangesGmail({ candidatureId }: { candidatureId: string }) {
  // null = chargement en cours.
  const [reponse, setReponse] = useState<ReponseEchanges | null>(null);
  const [tentative, setTentative] = useState(0);

  useEffect(() => {
    const controle = new AbortController();
    fetch(
      `/api/gmail/echanges?candidature=${encodeURIComponent(candidatureId)}`,
      { cache: "no-store", signal: controle.signal },
    )
      .then((r) => {
        if (!r.ok) throw new Error();
        return r.json() as Promise<ReponseEchanges>;
      })
      .then(setReponse)
      .catch(() => {
        // Fenêtre refermée entre-temps : rien à afficher.
        if (!controle.signal.aborted) setReponse({ etat: "erreur" });
      });
    return () => controle.abort();
  }, [candidatureId, tentative]);

  // Une fois les échanges affichés (et seulement dans ce cas), la candidature
  // est notée comme consultée : sa pastille « Nouvelle réponse » disparaît.
  useEffect(() => {
    if (reponse?.etat === "ok") void marquerConsultee(candidatureId, reponse.vuLe);
  }, [candidatureId, reponse]);

  function recharger() {
    setReponse(null);
    setTentative((n) => n + 1);
  }

  if (reponse?.etat === "non_configure") return null;

  return (
    <section className="min-w-0">
      <div className="flex min-h-7 items-center justify-between gap-2">
        <h3 className="text-sm font-medium">Échanges</h3>
        {reponse && reponse.etat !== "erreur" && (
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            title="Actualiser les échanges"
            aria-label="Actualiser les échanges"
            onClick={recharger}
          >
            <RefreshCw className="size-3.5 text-muted-foreground" />
          </Button>
        )}
      </div>

      <div className="mt-1 text-sm text-muted-foreground" aria-live="polite">
        {!reponse && "Chargement des échanges…"}
        {reponse?.etat === "non_connecte" && (
          <>
            Gmail n&apos;est pas connecté.{" "}
            <LienProfil>Connecter Gmail dans Profil</LienProfil>
          </>
        )}
        {reponse?.etat === "expire" && (
          <>
            L&apos;accès à Gmail a expiré.{" "}
            <LienProfil>Reconnecter Gmail</LienProfil>
          </>
        )}
        {reponse?.etat === "aucun_email" &&
          "Aucun email de contact valide. Ajoutez-en un et enregistrez pour voir vos échanges."}
        {reponse?.etat === "erreur" && (
          <span className="text-danger">
            Les échanges n&apos;ont pas pu être chargés.{" "}
            <button
              type="button"
              onClick={recharger}
              className="font-medium underline"
            >
              Réessayer
            </button>
          </span>
        )}
        {reponse?.etat === "ok" &&
          reponse.echanges.length === 0 &&
          "Aucun échange avec les contacts de cette candidature."}
      </div>

      {reponse?.etat === "ok" && reponse.echanges.length > 0 && (
        <ul className="mt-2 divide-y divide-border rounded-lg border border-border">
          {reponse.echanges.map((echange) => (
            <LigneEchange key={echange.id} echange={echange} />
          ))}
        </ul>
      )}
    </section>
  );
}

function LigneEchange({ echange }: { echange: Echange }) {
  const recu = echange.sens === "recu";
  return (
    <li className="flex items-start gap-2 px-3 py-2.5">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
          <span
            className={cn(
              "rounded-full px-2 py-0.5 font-medium",
              recu
                ? "bg-info/10 text-info"
                : "bg-secondary text-secondary-foreground",
            )}
          >
            {recu ? "Reçu" : "Envoyé"}
          </span>
          <span>{dateLisible(echange.date)}</span>
          <span className="max-w-full truncate" title={echange.expediteur}>
            {echange.expediteur || "Expéditeur inconnu"}
          </span>
        </div>
        <p className="mt-1 text-sm font-medium wrap-anywhere text-foreground">
          {echange.objet || "(sans objet)"}
        </p>
        {echange.extrait && (
          <p className="mt-0.5 line-clamp-2 text-xs wrap-anywhere text-muted-foreground">
            {echange.extrait}
          </p>
        )}
      </div>
      <Button asChild variant="ghost" size="icon-sm">
        <a
          href={echange.lien}
          target="_blank"
          rel="noopener noreferrer"
          title="Ouvrir dans Gmail"
          aria-label={`Ouvrir dans Gmail : ${echange.objet || "sans objet"}`}
        >
          <ExternalLink className="size-4 text-muted-foreground" />
        </a>
      </Button>
    </li>
  );
}
