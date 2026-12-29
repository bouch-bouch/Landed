// =========================================================================
// Section « Connexions » de la page Profil (Gmail, en lecture seule)
// -------------------------------------------------------------------------
// « Connecter » est un vrai formulaire POST : le serveur répond par une
// redirection vers la page d'accord de Google.
// =========================================================================

"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Loader2, Mail, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { reverifierReponses } from "@/lib/gmail/nouvelles-reponses";
import type { RetourGmail, StatutGmail } from "@/lib/gmail/types";
import { useT } from "@/lib/i18n/contexte";
import { aTraduire } from "@/lib/i18n/traduire";

type Message = { ton: "succes" | "erreur"; texte: string };

// Message affiché au retour de Google.
const MESSAGES_RETOUR: Record<RetourGmail, Message> = {
  ok: { ton: "succes", texte: aTraduire("Gmail est connecté.") },
  refuse: {
    ton: "erreur",
    texte:
      aTraduire("Gmail n'a pas été connecté : l'accès en lecture n'a pas été accordé."),
  },
  lien_expire: {
    ton: "erreur",
    texte: aTraduire("La demande de connexion n'est plus valable. Recommencez."),
  },
  erreur: {
    ton: "erreur",
    texte: aTraduire("La connexion à Gmail a échoué. Réessayez dans un instant."),
  },
};

async function lireStatut(): Promise<StatutGmail> {
  const reponse = await fetch("/api/gmail/statut", { cache: "no-store" });
  if (!reponse.ok) throw new Error(`Statut Gmail : ${reponse.status}`);
  return reponse.json();
}

export function Connexions({ retour }: { retour: string | null }) {
  const t = useT();
  const [statut, setStatut] = useState<StatutGmail | null>(null);
  const [echec, setEchec] = useState(false);
  const [tentative, setTentative] = useState(0);
  const [deconnexionEnCours, setDeconnexionEnCours] = useState(false);
  const [message, setMessage] = useState<Message | null>(() =>
    retour && Object.hasOwn(MESSAGES_RETOUR, retour)
      ? MESSAGES_RETOUR[retour as RetourGmail]
      : null,
  );

  // Retire « ?gmail=… » de l'adresse : le message ne doit pas réapparaître si
  // l'on recharge la page.
  useEffect(() => {
    if (retour) window.history.replaceState(null, "", "/profil");
    if (retour === "ok") reverifierReponses();
  }, [retour]);

  useEffect(() => {
    let annule = false;
    lireStatut().then(
      (s) => !annule && setStatut(s),
      () => !annule && setEchec(true),
    );
    return () => {
      annule = true;
    };
  }, [tentative]);

  function reessayer() {
    setEchec(false);
    setTentative((n) => n + 1);
  }

  async function deconnecter() {
    setMessage(null);
    setDeconnexionEnCours(true);
    try {
      const reponse = await fetch("/api/gmail/deconnecter", { method: "POST" });
      if (!reponse.ok) throw new Error();
      const { etat } = await reponse.json();
      setStatut({ connecte: false, email: null, expiree: false });
      reverifierReponses();
      setMessage(
        etat === "a_revoquer"
          ? {
              ton: "erreur",
              texte:
                t("Gmail est déconnecté de Landed, mais l'accès n'a pas pu être révoqué chez Google. Retirez Landed depuis myaccount.google.com/permissions."),
            }
          : {
              ton: "succes",
              texte: t("Gmail est déconnecté et l'accès a été révoqué."),
            },
      );
    } catch {
      setMessage({
        ton: "erreur",
        texte:
          t("La déconnexion a échoué : Gmail est toujours connecté. Vérifiez votre connexion et réessayez."),
      });
    } finally {
      setDeconnexionEnCours(false);
    }
  }

  return (
    <section className="mt-12">
      <h2 className="font-heading text-xl font-semibold tracking-tight text-foreground">
        {t("Connexions")}
      </h2>
      <p className="mt-1 mb-4 text-sm text-muted-foreground">
        {t("Retrouvez dans chaque candidature les emails échangés avec vos contacts, et repérez les nouvelles réponses dès l'ouverture de Landed.")}{" "}
        <Link
          href="/confidentialite"
          className="underline underline-offset-4 hover:text-foreground"
        >
          {t("Confidentialité")}
        </Link>
      </p>

      {message && (
        <p
          role={message.ton === "erreur" ? "alert" : "status"}
          className={
            message.ton === "erreur"
              ? "mb-4 rounded-lg bg-danger/10 px-4 py-3 text-sm text-danger"
              : "mb-4 rounded-lg bg-success/10 px-4 py-3 text-sm text-success"
          }
        >
          {t(message.texte)}
        </p>
      )}

      <Card className="p-5">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Mail className="size-5" />
          </div>

          <div className="min-w-0 flex-1">
            <p className="font-medium text-foreground">Gmail</p>
            <p className="mt-0.5 text-xs wrap-anywhere text-muted-foreground">
              {echec
                ? t("L'état de la connexion n'a pas pu être chargé.")
                : !statut
                  ? t("Chargement…")
                  : statut.connecte
                    ? statut.email
                    : t("Lecture seule. Vos emails ne sont jamais enregistrés dans Landed.")}
            </p>
            {statut?.expiree && (
              <p className="mt-1 text-xs text-danger">
                {t("L'accès a expiré : reconnectez Gmail.")}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 max-sm:w-full">
            {echec && (
              <Button variant="outline" size="sm" onClick={reessayer}>
                <RefreshCw className="size-4" />
                {t("Réessayer")}
              </Button>
            )}
            {statut && (!statut.connecte || statut.expiree) && (
              <form method="post" action="/api/gmail/connecter">
                <Button type="submit" size="sm">
                  {statut.expiree ? t("Reconnecter Gmail") : t("Connecter Gmail")}
                </Button>
              </form>
            )}
            {statut?.connecte && (
              <Button
                variant="outline"
                size="sm"
                onClick={deconnecter}
                disabled={deconnexionEnCours}
              >
                {deconnexionEnCours && (
                  <Loader2 className="size-4 animate-spin" />
                )}
                {t("Déconnecter")}
              </Button>
            )}
          </div>
        </div>
      </Card>
    </section>
  );
}
