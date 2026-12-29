// =========================================================================
// Vue Agenda : entretiens et relances à venir, jour par jour
// -------------------------------------------------------------------------
// Lecture dans les deux magasins (entretiens et candidatures) ; rien n'est
// recopié. Toucher un entretien l'ouvre ; toucher une relance ouvre sa
// candidature. Les candidatures terminées sont ignorées pour ce qui est à venir.
// =========================================================================

"use client";

import { useMemo, useState } from "react";
import { Bell, CalendarClock, ExternalLink, Phone, Plus } from "lucide-react";
import { EntretienDialog } from "@/components/agenda/entretien-dialog";
import { HeureEntretien } from "@/components/agenda/heure-entretien";
import { LienAgenda } from "@/components/agenda/lien-agenda";
import { useFormulaireCandidature } from "@/components/candidatures/use-formulaire-candidature";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import {
  etatRelanceCandidature,
} from "@/lib/candidatures/filtres";
import { useCandidatures } from "@/lib/candidatures/store";
import {
  STATUTS_TERMINES,
  type Candidature,
} from "@/lib/candidatures/types";
import { ajouterJours, dansFuseau, jourLisible } from "@/lib/entretiens/dates";
import { useAujourdhui, useEntretiens } from "@/lib/entretiens/store";
import {
  finEntretien,
  lienPourRejoindre,
  type Entretien,
} from "@/lib/entretiens/types";
import { cn } from "@/lib/utils";
import { dateCourte } from "@/lib/i18n/dates";
import { useT } from "@/lib/i18n/contexte";

type Rendezvous = { entretien: Entretien; candidature: Candidature };
type Jour = { date: string; rendezvous: Rendezvous[]; relances: Candidature[] };

const NB_PASSES = 10;

export function AgendaView({ userId }: { userId: string }) {
  const t = useT();
  const donnees = useCandidatures();
  const agenda = useEntretiens();
  const { candidatures } = donnees;
  const { entretiens, maintenant } = agenda;
  const { ouvrirModification, formulaire } = useFormulaireCandidature();

  const [dialogOuvert, setDialogOuvert] = useState(false);
  const [enCours, setEnCours] = useState<Rendezvous | null>(null);
  const [tousLesPasses, setTousLesPasses] = useState(false);

  const aujourdhui = useAujourdhui();

  const { enRetard, jours, passes } = useMemo(() => {
    const parId = new Map(candidatures.map((c) => [c.id, c]));
    const parJour = new Map<string, Jour>();
    const jour = (date: string) => {
      const existant = parJour.get(date);
      if (existant) return existant;
      const nouveau: Jour = { date, rendezvous: [], relances: [] };
      parJour.set(date, nouveau);
      return nouveau;
    };

    const passes: Rendezvous[] = [];
    for (const entretien of entretiens) {
      const candidature = parId.get(entretien.candidatureId);
      if (!candidature) continue; // Candidature supprimée entre-temps
      if (finEntretien(entretien) < maintenant)
        passes.unshift({ entretien, candidature }); // Les plus récents d'abord
      else if (
        !(STATUTS_TERMINES as readonly string[]).includes(candidature.statut)
      )
        jour(dansFuseau(entretien.debut, entretien.fuseau).date).rendezvous.push(
          { entretien, candidature },
        );
    }

    const enRetard: Candidature[] = [];
    for (const candidature of candidatures) {
      const etat = etatRelanceCandidature(candidature, aujourdhui);
      if (etat === "retard") enRetard.push(candidature);
      else if (etat !== "aucune")
        jour(candidature.dateProchaineAction).relances.push(candidature);
    }
    enRetard.sort((a, b) =>
      a.dateProchaineAction.localeCompare(b.dateProchaineAction),
    );
    return {
      enRetard,
      jours: [...parJour.values()].sort((a, b) => a.date.localeCompare(b.date)),
      passes,
    };
  }, [candidatures, entretiens, maintenant, aujourdhui]);

  const pret = donnees.pretes && agenda.pretes;
  const echec = donnees.chargementEchoue || agenda.chargementEchoue;
  const rienAVenir = enRetard.length === 0 && jours.length === 0;

  function ouvrirEntretien(rendezvous: Rendezvous | null) {
    setEnCours(rendezvous);
    setDialogOuvert(true);
  }

  function titreJour(date: string): string {
    const lisible = jourLisible(date, aujourdhui, t.langue);
    if (date === aujourdhui) return t("Aujourd'hui, {lisible}", { lisible });
    if (date === ajouterJours(aujourdhui, 1)) return t("Demain, {lisible}", { lisible });
    return lisible.charAt(0).toUpperCase() + lisible.slice(1);
  }

  return (
    <div>
      <PageHeader
        title={t("Agenda")}
        description={t("Vos entretiens et vos relances à venir.")}
        action={
          <Button
            onClick={() => ouvrirEntretien(null)}
            disabled={!pret || candidatures.length === 0}
          >
            <Plus className="size-4" />
            {t("Ajouter un entretien")}
          </Button>
        }
      />

      {echec ? (
        <div
          role="alert"
          className="rounded-lg border border-border bg-card px-6 py-12 text-center text-sm"
        >
          <p className="text-danger">
            {t("Votre agenda n'a pas pu être chargé. Vérifiez votre connexion.")}
          </p>
          <Button
            variant="outline"
            className="mt-4"
            onClick={() => {
              if (donnees.chargementEchoue) void donnees.recharger();
              if (agenda.chargementEchoue) void agenda.recharger();
            }}
          >
            {t("Réessayer")}
          </Button>
        </div>
      ) : !pret ? (
        <p className="py-12 text-center text-sm text-muted-foreground">
          {t("Chargement de votre agenda…")}
        </p>
      ) : (
        <>
          {rienAVenir && (
            <p className="rounded-lg border border-border bg-card px-6 py-12 text-center text-sm text-muted-foreground">
              {candidatures.length === 0
                ? t("Rien à venir. Ajoutez d'abord une candidature, puis ses entretiens.")
                : t("Rien à venir. Ajoutez un entretien, ou une date de prochaine action dans une candidature.")}
            </p>
          )}

          <div className="flex flex-col gap-8">
            {enRetard.length > 0 && (
              <Bloc titre={t("En retard")} alerte>
                {enRetard.map((c) => (
                  <LigneRelance
                    key={c.id}
                    candidature={c}
                    enRetard
                    onOuvrir={() => ouvrirModification(c)}
                  />
                ))}
              </Bloc>
            )}
            {jours.map((jour) => (
              <Bloc key={jour.date} titre={titreJour(jour.date)}>
                {jour.rendezvous.map((r) => (
                  <LigneEntretien
                    key={r.entretien.id}
                    {...r}
                    onOuvrir={() => ouvrirEntretien(r)}
                  />
                ))}
                {jour.relances.map((c) => (
                  <LigneRelance
                    key={c.id}
                    candidature={c}
                    onOuvrir={() => ouvrirModification(c)}
                  />
                ))}
              </Bloc>
            ))}
            {passes.length > 0 && (
              <Bloc titre={t("Entretiens passés")}>
                {(tousLesPasses ? passes : passes.slice(0, NB_PASSES)).map(
                  (r) => (
                    <LigneEntretien
                      key={r.entretien.id}
                      {...r}
                      jour={jourLisible(
                        dansFuseau(r.entretien.debut, r.entretien.fuseau).date,
                        aujourdhui,
                        t.langue,
                      )}
                      onOuvrir={() => ouvrirEntretien(r)}
                    />
                  ),
                )}
              </Bloc>
            )}
          </div>
          {!tousLesPasses && passes.length > NB_PASSES && (
            <Button
              variant="ghost"
              size="sm"
              className="mt-2"
              onClick={() => setTousLesPasses(true)}
            >
              {t("Afficher les {n} entretiens passés", { n: passes.length })}
            </Button>
          )}

          <LienAgenda userId={userId} />
        </>
      )}

      <EntretienDialog
        open={dialogOuvert}
        onOpenChange={setDialogOuvert}
        entretien={enCours?.entretien ?? null}
        candidature={enCours?.candidature ?? null}
      />
      {formulaire}
    </div>
  );
}

function Bloc({
  titre,
  alerte = false,
  children,
}: {
  titre: string;
  alerte?: boolean;
  children: React.ReactNode;
}) {
  return (
    <section>
      <h2
        className={cn(
          "mb-2 font-heading text-lg font-semibold",
          alerte ? "text-danger" : "text-foreground",
        )}
      >
        {titre}
      </h2>
      <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-card">
        {children}
      </ul>
    </section>
  );
}

function LigneEntretien({
  entretien,
  candidature,
  jour,
  onOuvrir,
}: Rendezvous & {
  jour?: string; // Pour un entretien passé, hors d'un bloc daté
  onOuvrir: () => void;
}) {
  const t = useT();
  const lien = jour ? null : lienPourRejoindre(entretien);
  const appel = lien?.startsWith("tel:");
  return (
    <li className="flex items-center gap-2 pr-3">
      <button
        type="button"
        onClick={onOuvrir}
        className="flex min-w-0 flex-1 items-start gap-3 px-4 py-3 text-left text-sm outline-none hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset"
      >
        <CalendarClock
          className={cn(
            "mt-0.5 size-4 shrink-0",
            jour ? "text-muted-foreground" : "text-primary",
          )}
        />
        <span className="min-w-0">
          <span className="block font-medium">
            {jour && (
              <span className="inline-block first-letter:uppercase">{jour}</span>
            )}
            {jour && t(" à ")}
            <HeureEntretien entretien={entretien} />
          </span>
          <span className="mt-0.5 block wrap-anywhere">
            {t("Entretien — {entreprise}", { entreprise: candidature.entreprise })}
          </span>
          <span className="mt-0.5 block text-xs wrap-anywhere text-muted-foreground">
            {[
              candidature.poste,
              t(entretien.format),
              entretien.interlocuteurs,
              // Une adresse est utile d'un coup d'œil ; un lien a son bouton.
              !lien && !jour && entretien.lieu,
            ]
              .filter(Boolean)
              .join(" · ")}
          </span>
        </span>
      </button>
      {lien && (
        <Button asChild variant="outline" size="sm">
          <a
            href={lien}
            {...(!appel && { target: "_blank", rel: "noopener noreferrer" })}
          >
            {appel ? (
              <Phone className="size-4" />
            ) : (
              <ExternalLink className="size-4" />
            )}
            {appel ? t("Appeler") : t("Rejoindre")}
          </a>
        </Button>
      )}
    </li>
  );
}

function LigneRelance({
  candidature,
  enRetard = false,
  onOuvrir,
}: {
  candidature: Candidature;
  enRetard?: boolean;
  onOuvrir: () => void;
}) {
  const t = useT();
  
  return (
    <li>
      <button
        type="button"
        onClick={onOuvrir}
        className="flex w-full items-start gap-3 px-4 py-3 text-left text-sm outline-none hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset"
      >
        <Bell
          className={cn(
            "mt-0.5 size-4 shrink-0",
            enRetard ? "text-danger" : "text-muted-foreground",
          )}
        />
        <span className="min-w-0">
          <span className="block font-medium wrap-anywhere">
            {candidature.prochaineAction || t("Relancer")} —{" "}
            {candidature.entreprise}
          </span>
          <span className="mt-0.5 block text-xs wrap-anywhere text-muted-foreground">
            {enRetard &&
              `${t("Prévu le {date}", { date: dateCourte(candidature.dateProchaineAction, t.langue) })} · `}
            {candidature.poste}
          </span>
        </span>
      </button>
    </li>
  );
}
