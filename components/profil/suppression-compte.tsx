// =========================================================================
// Section « Compte » de la page Profil : suppression définitive du compte
// -------------------------------------------------------------------------
// Volontairement discrète et en bas de page. La fenêtre liste ce qui sera
// supprimé et demande de saisir l'email du compte avant d'activer le bouton.
// =========================================================================

"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { ReponseSuppression } from "@/lib/compte/types";
import { oublierReponses } from "@/lib/gmail/nouvelles-reponses";
import { oublierSignature } from "@/lib/messages/signature";
import { useT } from "@/lib/i18n/contexte";
import { aTraduire } from "@/lib/i18n/traduire";

const MESSAGES = {
  email_different: aTraduire("Cet email n'est pas celui de votre compte."),
  erreur:
    aTraduire("La suppression a échoué et rien n'a été effacé. Réessayez dans un instant."),
  incomplete:
    aTraduire("La suppression s'est interrompue : une partie de vos données est peut-être déjà effacée. Réessayez pour la terminer."),
  inconnu:
    aTraduire("La suppression n'a pas pu être confirmée. Rechargez la page : si votre compte est toujours là, recommencez."),
};

export function SuppressionCompte({
  email,
  gmail,
}: {
  email: string;
  gmail: boolean; // Faux si l'installation ne propose pas Gmail
}) {
  const t = useT();
  const [ouvert, setOuvert] = useState(false);
  const [saisie, setSaisie] = useState("");
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  const confirme = saisie.trim().toLowerCase() === email.toLowerCase();

  function changerOuverture(valeur: boolean) {
    // Pas de fermeture pendant la suppression : on attend le résultat.
    if (enCours) return;
    setOuvert(valeur);
    setSaisie("");
    setErreur(null);
  }

  async function supprimer(evenement: React.FormEvent) {
    evenement.preventDefault();
    if (!confirme || enCours) return;
    setErreur(null);
    setEnCours(true);
    try {
      const reponse = await fetch("/api/compte/supprimer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: saisie }),
      });
      const resultat: ReponseSuppression = await reponse.json();
      if (resultat.etat !== "ok") {
        setErreur(t(MESSAGES[resultat.etat] ?? MESSAGES.inconnu));
        setEnCours(false);
        return;
      }
      oublierReponses();
      oublierSignature();
      // Vrai changement de page : rien du compte ne reste en mémoire.
      window.location.replace(
        resultat.gmailARevoquer
          ? "/login?compte=supprime-gmail"
          : "/login?compte=supprime",
      );
    } catch {
      setErreur(t(MESSAGES.inconnu));
      setEnCours(false);
    }
  }

  return (
    <section className="mt-12 border-t border-border pt-8">
      <h2 className="font-heading text-xl font-semibold tracking-tight text-foreground">
        {t("Compte")}
      </h2>
      <p className="mt-1 mb-4 text-sm wrap-anywhere text-muted-foreground">
        {t("Vous êtes connecté avec {email}.", { email })}
      </p>

      <AlertDialog open={ouvert} onOpenChange={changerOuverture}>
        <AlertDialogTrigger asChild>
          <Button
            variant="outline"
            size="sm"
            className="text-danger hover:text-danger"
          >
            {t("Supprimer mon compte")}
          </Button>
        </AlertDialogTrigger>
        <AlertDialogContent
          className="data-[size=default]:sm:max-w-md"
          // Curseur directement dans le champ (par défaut : sur « Annuler »).
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            document.getElementById("confirmation-email")?.focus();
          }}
        >
          <form onSubmit={supprimer} className="grid min-w-0 gap-4">
            <AlertDialogHeader>
              <AlertDialogTitle>{t("Supprimer votre compte ?")}</AlertDialogTitle>
              <AlertDialogDescription>
                {t("Tout sera effacé définitivement, sans retour possible :")}
              </AlertDialogDescription>
              <ul className="list-disc space-y-1 pl-5 text-left text-sm text-foreground marker:text-primary">
                <li>{t("vos candidatures, leurs contacts, leurs notes et leurs entretiens ;")}</li>
                <li>{t("vos dossiers ;")}</li>
                <li>{gmail ? t("vos fichiers CV ;") : t("vos fichiers CV.")}</li>
                {gmail && (
                  <li>
                    {t("l'accès à Gmail, s'il est connecté. Vos emails ne sont pas touchés.")}
                  </li>
                )}
              </ul>
            </AlertDialogHeader>

            <div className="flex min-w-0 flex-col gap-1.5">
              <Label
                htmlFor="confirmation-email"
                className="block leading-normal font-normal"
              >
                {t("Pour confirmer, saisissez")}{" "}
                <strong className="font-medium wrap-anywhere">{email}</strong>
              </Label>
              <Input
                id="confirmation-email"
                inputMode="email"
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                value={saisie}
                onChange={(e) => setSaisie(e.target.value)}
                disabled={enCours}
              />
            </div>

            {erreur && (
              <p
                role="alert"
                className="rounded-lg bg-danger/10 px-4 py-3 text-sm text-danger"
              >
                {erreur}
              </p>
            )}

            <AlertDialogFooter>
              <AlertDialogCancel type="button" disabled={enCours}>
                {t("Annuler")}
              </AlertDialogCancel>
              <Button
                type="submit"
                disabled={!confirme || enCours}
                className="bg-danger text-white hover:bg-danger/90"
              >
                {enCours && <Loader2 className="size-4 animate-spin" />}
                {enCours ? t("Suppression…") : t("Supprimer définitivement")}
              </Button>
            </AlertDialogFooter>
          </form>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
