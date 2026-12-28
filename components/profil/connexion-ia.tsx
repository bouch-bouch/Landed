// =========================================================================
// Section « Votre IA » de la page Profil
// -------------------------------------------------------------------------
// L'étudiant crée un lien personnel et le colle dans son IA, qui peut alors lire
// (et, s'il le veut, compléter) ses candidatures. Le lien n'est montré qu'une
// fois : Landed n'en garde qu'une empreinte.
//
// La section reste masquée si la base n'a pas reçu supabase/migration_ia.sql.
// =========================================================================

"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Bot, Check, Copy, RefreshCw } from "lucide-react";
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
import { Card } from "@/components/ui/card";
import { TEXTE_A_COPIER } from "@/lib/ia/texte-a-copier";
import type { LigneJournal, ReponseCreation, StatutIa } from "@/lib/ia/types";

const ADRESSE = "/api/ia/lien";

const EXEMPLES = [
  "Cherche dans mes mails les candidatures que j'ai envoyées et ajoute-les dans Landed.",
  "Reprends mon Excel de candidatures dans Landed.",
  "Quelles relances dois-je faire cette semaine ? Prépare-moi les messages.",
];

async function appeler<T>(method: string, corps?: object): Promise<T> {
  const reponse = await fetch(ADRESSE, {
    method,
    cache: "no-store",
    ...(corps && { body: JSON.stringify(corps) }),
  });
  if (!reponse.ok) throw new Error(`Lien IA : ${reponse.status}`);
  return reponse.json();
}

export function ConnexionIa() {
  const [statut, setStatut] = useState<StatutIa | null>(null);
  const [echec, setEchec] = useState(false);
  const [tentative, setTentative] = useState(0);
  const [peutModifier, setPeutModifier] = useState(true);
  const [lien, setLien] = useState<string | null>(null);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  useEffect(() => {
    let annule = false;
    appeler<StatutIa>("GET").then(
      (s) => {
        if (annule) return;
        setStatut(s);
        if (s.etat === "actif") setPeutModifier(s.peutModifier);
      },
      () => !annule && setEchec(true),
    );
    return () => {
      annule = true;
    };
  }, [tentative]);

  async function executer(action: () => Promise<void>, message: string) {
    setErreur(null);
    setEnCours(true);
    try {
      await action();
    } catch {
      setErreur(message);
    } finally {
      setEnCours(false);
    }
  }

  const creer = () =>
    executer(async () => {
      const { jeton } = await appeler<ReponseCreation>("POST", {
        peutModifier,
      });
      setLien(`${window.location.origin}/api/mcp/${jeton}`);
      setStatut((s) => ({
        etat: "actif",
        peutModifier,
        derniereUtilisation: null,
        journal: s && "journal" in s ? s.journal : [],
      }));
    }, "Le lien n'a pas été créé. Vérifiez votre connexion et réessayez.");

  const changer = (valeur: boolean) =>
    executer(async () => {
      if (statut?.etat === "actif") {
        await appeler("PATCH", { peutModifier: valeur });
        setStatut({ ...statut, peutModifier: valeur });
      }
      setPeutModifier(valeur);
    }, "Le réglage n'a pas pu être enregistré. Rechargez la page pour vérifier.");

  const desactiver = () =>
    executer(async () => {
      await appeler("DELETE");
      setLien(null);
      setStatut((s) => ({
        etat: "sans_lien",
        journal: s && "journal" in s ? s.journal : [],
      }));
    }, "La désactivation n'a pas pu être confirmée. Rechargez la page pour vérifier.");

  function reessayer() {
    setEchec(false);
    setTentative((n) => n + 1);
  }

  if (statut?.etat === "non_installe") return null;
  const actif = statut?.etat === "actif";

  return (
    <section className="mt-12">
      <h2 className="font-heading text-xl font-semibold tracking-tight text-foreground">
        Votre IA
      </h2>
      <p className="mt-1 mb-4 max-w-2xl text-sm text-muted-foreground">
        Vous utilisez Claude ou ChatGPT ? Laissez votre IA remplir Landed à votre
        place, à partir de vos emails ou de votre Excel. Elle connaît déjà le
        mode d&apos;emploi.{" "}
        <Link
          href="/confidentialite"
          className="underline underline-offset-4 hover:text-foreground"
        >
          Confidentialité
        </Link>
      </p>

      <Card className="gap-0 p-5">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Bot className="size-5" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="font-medium text-foreground">Lien pour votre IA</p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {echec
                ? "L'état du lien n'a pas pu être chargé."
                : !statut
                  ? "Chargement…"
                  : statut.etat !== "actif"
                    ? "Aucune IA n'a accès à vos candidatures."
                    : statut.derniereUtilisation
                      ? `Actif. Dernière utilisation : ${moment(statut.derniereUtilisation)}.`
                      : "Actif, pas encore utilisé."}
            </p>
          </div>
          {echec && (
            <Button variant="outline" size="sm" onClick={reessayer}>
              <RefreshCw className="size-4" />
              Réessayer
            </Button>
          )}
        </div>

        {statut && (
          <>
            <fieldset className="mt-5 grid gap-2 sm:grid-cols-2" disabled={enCours}>
              <legend className="mb-2 text-sm font-medium text-foreground">
                Ce que votre IA peut faire
              </legend>
              <Choix
                titre="Lire et compléter"
                detail="Elle ajoute et met à jour vos candidatures et vos entretiens. Elle ne peut rien supprimer."
                choisi={peutModifier}
                onChoisir={() => changer(true)}
              />
              <Choix
                titre="Lire seulement"
                detail="Elle consulte vos candidatures pour vous conseiller, sans rien changer."
                choisi={!peutModifier}
                onChoisir={() => changer(false)}
              />
            </fieldset>
            <p className="mt-3 text-xs text-muted-foreground">
              Dans les deux cas, elle voit vos candidatures en entier : contacts,
              rémunération, notes et entretiens. Jamais vos CV ni votre connexion
              Gmail.
            </p>

            {lien && (
              <div className="mt-5 rounded-lg border border-primary/40 bg-primary/5 p-4">
                <p className="text-sm font-medium text-foreground">
                  Copiez ce lien maintenant : il ne sera plus affiché.
                </p>
                <p className="mt-2 font-mono text-xs break-all text-foreground">
                  {lien}
                </p>
                <BoutonCopier texte={lien} libelle="Copier le lien" />
                <p className="mt-3 text-xs text-muted-foreground">
                  Gardez-le pour vous : toute personne qui l&apos;a dispose du même
                  accès que votre IA.
                </p>
              </div>
            )}

            <div className="mt-5 flex flex-wrap items-center gap-2">
              {!actif && (
                <Button onClick={creer} disabled={enCours}>
                  Créer mon lien
                </Button>
              )}
              {actif && (
                <>
                  <Confirmation
                    bouton="Créer un nouveau lien"
                    titre="Remplacer votre lien ?"
                    texte="Le lien actuel cessera aussitôt de fonctionner. Vous devrez coller le nouveau dans votre IA."
                    action="Remplacer"
                    onConfirmer={creer}
                    enCours={enCours}
                  />
                  <Confirmation
                    bouton="Désactiver"
                    titre="Couper l'accès de votre IA ?"
                    texte="Elle ne pourra plus rien lire ni ajouter dans Landed. Vos candidatures ne changent pas."
                    action="Désactiver"
                    onConfirmer={desactiver}
                    enCours={enCours}
                    danger
                  />
                </>
              )}
            </div>

            {erreur && (
              <p
                role="alert"
                className="mt-4 rounded-lg bg-danger/10 px-4 py-3 text-sm text-danger"
              >
                {erreur}
              </p>
            )}

            <div className="mt-6 divide-y divide-border border-y border-border">
              <Volet titre="Brancher Claude" ouvert={Boolean(lien)}>
                <ol className="list-decimal space-y-1.5 pl-5">
                  <li>
                    Sur ordinateur, ouvrez{" "}
                    <LienExterne href="https://claude.ai/customize/connectors">
                      les connecteurs de Claude
                    </LienExterne>{" "}
                    et cliquez sur « Add custom connector » (ajouter un connecteur
                    personnalisé).
                  </li>
                  <li>
                    Nommez-le « Landed » et collez votre lien. Si Claude demande
                    comment se connecter, choisissez « No sign-in » (sans
                    connexion).
                  </li>
                  <li>
                    Pour qu&apos;il lise vos emails, activez aussi le connecteur de
                    votre messagerie dans Claude.
                  </li>
                </ol>
                <p className="mt-3">
                  Fonctionne aussi avec un compte Claude gratuit, limité à un seul
                  connecteur de ce type. Avec un compte fourni par une école ou une
                  entreprise, seul son administrateur peut l&apos;ajouter.
                </p>
              </Volet>

              <Volet titre="ChatGPT, ou une autre IA">
                <p>
                  La plupart des comptes ChatGPT ne peuvent pas encore écrire
                  directement dans Landed. Votre IA peut quand même faire le
                  travail : elle prépare un tableau, et vous l&apos;importez.
                </p>
                <ol className="mt-3 list-decimal space-y-1.5 pl-5">
                  <li>
                    Copiez ce texte et collez-le dans ChatGPT, avec votre Excel si
                    vous en avez un.
                    <BoutonCopier
                      texte={TEXTE_A_COPIER}
                      libelle="Copier le texte pour mon IA"
                    />
                  </li>
                  <li>Vérifiez le tableau, puis téléchargez le fichier.</li>
                  <li>
                    Dans <Link href="/candidatures" className="text-primary underline underline-offset-4">Candidatures</Link>,
                    ouvrez le menu « … » et choisissez « Importer un tableau ».
                  </li>
                </ol>
              </Volet>

              <Volet titre="Quoi lui demander ?">
                <ul className="space-y-2">
                  {EXEMPLES.map((exemple) => (
                    <li key={exemple}>« {exemple} »</li>
                  ))}
                </ul>
              </Volet>

              {"journal" in statut && statut.journal.length > 0 && (
                <Volet titre="Ce que votre IA a fait">
                  <ul className="space-y-3">
                    {statut.journal.map((ligne) => (
                      <LigneHistorique key={ligne.id} ligne={ligne} />
                    ))}
                  </ul>
                  <p className="mt-3 text-xs">
                    Les 20 dernières actions, conservées 90 jours.
                  </p>
                </Volet>
              )}
            </div>
          </>
        )}
      </Card>
    </section>
  );
}

// --- Petits éléments --------------------------------------------------------

function moment(iso: string): string {
  return new Date(iso).toLocaleString("fr-FR", {
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
  });
}

const ACTIONS: Record<LigneJournal["action"], string> = {
  ajout: "Candidature ajoutée",
  modification: "Candidature modifiée",
  entretien: "Entretien",
};

function LigneHistorique({ ligne }: { ligne: LigneJournal }) {
  return (
    <li>
      <p className="font-medium wrap-anywhere text-foreground">{ligne.titre}</p>
      <p className="text-xs">
        {ACTIONS[ligne.action]}, {moment(ligne.date)}
      </p>
      {ligne.detail && (
        <p className="mt-0.5 text-xs wrap-anywhere whitespace-pre-line">
          {ligne.detail}
        </p>
      )}
    </li>
  );
}

function Choix({
  titre,
  detail,
  choisi,
  onChoisir,
}: {
  titre: string;
  detail: string;
  choisi: boolean;
  onChoisir: () => void;
}) {
  return (
    <label className="flex cursor-pointer gap-3 rounded-lg border border-border p-3 has-checked:border-primary has-checked:bg-primary/5 has-focus-visible:ring-3 has-focus-visible:ring-ring/50">
      <input
        type="radio"
        name="droits-ia"
        checked={choisi}
        onChange={onChoisir}
        className="mt-0.5 size-4 shrink-0 accent-primary"
      />
      <span>
        <span className="block text-sm font-medium text-foreground">
          {titre}
        </span>
        <span className="mt-0.5 block text-xs text-muted-foreground">
          {detail}
        </span>
      </span>
    </label>
  );
}

function Volet({
  titre,
  ouvert,
  children,
}: {
  titre: string;
  ouvert?: boolean;
  children: React.ReactNode;
}) {
  return (
    <details className="group py-3" open={ouvert}>
      <summary className="cursor-pointer text-sm font-medium text-foreground">
        {titre}
      </summary>
      <div className="mt-3 text-sm text-muted-foreground">{children}</div>
    </details>
  );
}

function BoutonCopier({ texte, libelle }: { texte: string; libelle: string }) {
  const [etat, setEtat] = useState<"pret" | "copie" | "echec">("pret");
  async function copier() {
    try {
      await navigator.clipboard.writeText(texte);
      setEtat("copie");
    } catch {
      setEtat("echec");
    }
  }
  return (
    <span className="mt-3 flex flex-wrap items-center gap-2">
      <Button type="button" variant="outline" size="sm" onClick={copier}>
        {etat === "copie" ? (
          <Check className="size-4 text-success" />
        ) : (
          <Copy className="size-4" />
        )}
        {etat === "copie" ? "Copié" : libelle}
      </Button>
      {etat === "echec" && (
        <span role="alert" className="text-xs text-danger">
          La copie a échoué. Réessayez.
        </span>
      )}
    </span>
  );
}

function Confirmation({
  bouton,
  titre,
  texte,
  action,
  onConfirmer,
  enCours,
  danger = false,
}: {
  bouton: string;
  titre: string;
  texte: string;
  action: string;
  onConfirmer: () => void;
  enCours: boolean;
  danger?: boolean;
}) {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button
          variant={danger ? "ghost" : "outline"}
          disabled={enCours}
          className={danger ? "text-danger hover:text-danger" : undefined}
        >
          {bouton}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{titre}</AlertDialogTitle>
          <AlertDialogDescription>{texte}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Annuler</AlertDialogCancel>
          <AlertDialogAction
            onClick={onConfirmer}
            className={
              danger ? "bg-danger text-white hover:bg-danger/90" : undefined
            }
          >
            {action}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function LienExterne({
  href,
  children,
}: {
  href: string;
  children: React.ReactNode;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="text-primary underline underline-offset-4"
    >
      {children}
    </a>
  );
}
