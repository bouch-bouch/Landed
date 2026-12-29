// =========================================================================
// Section « Dans votre agenda » : lien vers Google Agenda, Apple ou Outlook
// -------------------------------------------------------------------------
// L'adresse est secrète : quiconque la possède voit les entretiens (sans les
// notes). On peut la désactiver, puis en créer une nouvelle.
// =========================================================================

"use client";

import { useEffect, useState } from "react";
import { Check, Copy } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  creerJetonAgenda,
  lireJetonAgenda,
  supprimerJetonAgenda,
} from "@/lib/entretiens/db";
import { useT } from "@/lib/i18n/contexte";
import { aTraduire } from "@/lib/i18n/traduire";

export function LienAgenda({ userId }: { userId: string }) {
  const t = useT();
  // undefined = chargement en cours, null = lien non créé.
  const [jeton, setJeton] = useState<string | null | undefined>(undefined);
  const [enCours, setEnCours] = useState(false);
  const [copie, setCopie] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  useEffect(() => {
    let annule = false;
    lireJetonAgenda()
      .then((j) => !annule && setJeton(j))
      .catch(() => {
        if (!annule)
          setErreur(aTraduire("Le lien n'a pas pu être chargé. Rechargez la page."));
      });
    return () => {
      annule = true;
    };
  }, []);

  async function executer(action: () => Promise<string | null>, echec: string) {
    setErreur(null);
    setEnCours(true);
    setCopie(false);
    try {
      setJeton(await action());
    } catch {
      setErreur(echec);
    } finally {
      setEnCours(false);
    }
  }

  const creer = () =>
    executer(
      // Déjà créé dans un autre onglet : on reprend celui-là.
      async () => (await lireJetonAgenda()) ?? creerJetonAgenda(userId),
      aTraduire("Le lien n'a pas été créé. Vérifiez votre connexion et réessayez."),
    );

  const desactiver = () =>
    executer(async () => {
      await supprimerJetonAgenda(userId);
      return null;
    }, aTraduire("La désactivation n'a pas pu être confirmée. Rechargez la page pour vérifier."));

  // Calculée au moment du clic ou de l'affichage, donc dans le navigateur.
  const adresse = jeton
    ? `${window.location.origin}/api/agenda/${jeton}.ics`
    : "";
  const adresseAbonnement = adresse.replace(/^https?:/, "webcal:");

  async function copier() {
    try {
      await navigator.clipboard.writeText(adresse);
      setCopie(true);
    } catch {
      setErreur(aTraduire("La copie a échoué. Réessayez."));
    }
  }

  return (
    <section className="mt-12 border-t border-border pt-8">
      <h2 className="font-heading text-xl font-semibold tracking-tight text-foreground">
        {t("Dans votre agenda")}
      </h2>
      <p className="mt-1 mb-4 max-w-2xl text-sm text-muted-foreground">
        {t("Affichez vos entretiens dans Google Agenda, Apple Calendrier ou Outlook. Ils s'y mettent à jour seuls, parfois avec plusieurs heures de retard : en cas de changement de dernière minute, fiez-vous à Landed.")}
      </p>

      {jeton === null && (
        <Button variant="outline" onClick={creer} disabled={enCours}>
          {enCours ? t("Création…") : t("Créer mon lien d'agenda")}
        </Button>
      )}

      {jeton && (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <Button asChild variant="outline">
              <a
                href={`https://calendar.google.com/calendar/render?cid=${encodeURIComponent(adresseAbonnement)}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                {t("Google Agenda")}
              </a>
            </Button>
            <Button asChild variant="outline">
              <a href={adresseAbonnement}>{t("Apple ou Outlook")}</a>
            </Button>
            <Button variant="ghost" onClick={copier}>
              {copie ? (
                <Check className="size-4 text-success" />
              ) : (
                <Copy className="size-4" />
              )}
              {copie ? t("Lien copié") : t("Copier le lien")}
            </Button>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button
                  variant="ghost"
                  disabled={enCours}
                  className="text-danger hover:text-danger"
                >
                  {t("Désactiver")}
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>{t("Désactiver ce lien ?")}</AlertDialogTitle>
                  <AlertDialogDescription>
                    {t("Vos entretiens ne se mettront plus à jour dans les agendas où vous l'avez ajouté. Vous pourrez créer un nouveau lien.")}
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>{t("Annuler")}</AlertDialogCancel>
                  <AlertDialogAction
                    onClick={desactiver}
                    className="bg-danger text-white hover:bg-danger/90"
                  >
                    {t("Désactiver")}
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
          <p className="mt-3 text-xs text-muted-foreground">
            {t("Gardez ce lien pour vous : toute personne qui l'a peut voir vos entretiens, sans vos notes.")}
          </p>
        </>
      )}

      {erreur && (
        <p
          role="alert"
          className="mt-3 rounded-lg bg-danger/10 px-4 py-3 text-sm text-danger"
        >
          {t(erreur)}
        </p>
      )}
    </section>
  );
}
