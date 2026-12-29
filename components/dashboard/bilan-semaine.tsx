// =========================================================================
// Bilan de la semaine (Dashboard)
// -------------------------------------------------------------------------
// Trois blocs : ce qui a avancé, ce qui est à faire, ce qui dort. Cliquer sur une
// ligne ouvre la candidature. Calculs dans lib/candidatures/bilan.ts.
// =========================================================================

"use client";

import { useMemo } from "react";
import { Bell, CalendarClock, Moon } from "lucide-react";
import { HeureEntretien } from "@/components/agenda/heure-entretien";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { JOURS_SOMMEIL, calculerBilan } from "@/lib/candidatures/bilan";
import type { Candidature } from "@/lib/candidatures/types";
import { ajouterJours } from "@/lib/entretiens/dates";
import { useEntretiens } from "@/lib/entretiens/store";
import { cn } from "@/lib/utils";
import { ecrireDate } from "@/lib/i18n/dates";
import { useT } from "@/lib/i18n/contexte";

const NB_LIGNES = 5;

export function BilanSemaine({
  candidatures,
  aujourdhui,
  onOuvrir,
}: {
  candidatures: Candidature[];
  aujourdhui: string;
  onOuvrir: (candidature: Candidature) => void;
}) {
  const t = useT();
  const { entretiens, maintenant, chargementEchoue } = useEntretiens();
  const bilan = useMemo(
    () => calculerBilan(candidatures, entretiens, aujourdhui, maintenant),
    [candidatures, entretiens, aujourdhui, maintenant],
  );
  const { cetteSemaine, semaineDerniere, aFaire, endormies } = bilan;

  // « 28 déc. »
  const jourCourt = (date: string) =>
    ecrireDate(date, t.langue, { day: "numeric", month: "short" });

  function quand(date: string): string {
    if (date === aujourdhui) return t("Aujourd'hui");
    if (date === ajouterJours(aujourdhui, 1)) return t("Demain");
    return jourCourt(date);
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("Bilan de la semaine")}</CardTitle>
        <p className="text-xs text-muted-foreground">
          {t("Du {debut} au {fin}", {
            debut: jourCourt(bilan.lundi),
            fin: jourCourt(bilan.dimanche),
          })}
        </p>
      </CardHeader>
      <CardContent className="grid grid-cols-1 gap-6 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)_minmax(0,3fr)]">
        <section>
          <h3 className="mb-2 font-sans text-sm font-medium">{t("Ce qui avance")}</h3>
          <dl className="flex flex-col gap-3">
            <Chiffre
              valeur={cetteSemaine.envoyees}
              avant={semaineDerniere.envoyees}
              libelle={
                t.nombre(
                cetteSemaine.envoyees,
                "candidature envoyée",
                "candidatures envoyées",
              )
              }
            />
            <Chiffre
              valeur={chargementEchoue ? null : cetteSemaine.entretiens}
              avant={chargementEchoue ? null : semaineDerniere.entretiens}
              libelle={
                t.nombre(
                cetteSemaine.entretiens,
                "entretien passé",
                "entretiens passés",
              )
              }
            />
          </dl>
        </section>

        <Liste
          titre={t("À faire dans les 7 jours")}
          vide={t("Rien de prévu. Notez une prochaine action sur vos candidatures en cours pour ne rien oublier.")}
          reste={aFaire.length - NB_LIGNES}
        >
          {aFaire.slice(0, NB_LIGNES).map((a) => (
            <Ligne
              key={a.entretien?.id ?? a.candidature.id}
              icone={
                a.entretien ? (
                  <CalendarClock className="size-4 text-primary" />
                ) : (
                  <Bell
                    className={cn(
                      "size-4",
                      a.enRetard ? "text-danger" : "text-muted-foreground",
                    )}
                  />
                )
              }
              titre={a.candidature.entreprise}
              detail={
                a.entretien ? (
                  t.riche("Entretien à {heure}", {
                    heure: <HeureEntretien entretien={a.entretien} />,
                  })
                ) : (
                  a.candidature.prochaineAction || t("Relance")
                )
              }
              droite={
                <span className={cn(a.enRetard && "font-medium text-danger")}>
                  {a.enRetard ? t("Prévu le {date}", { date: jourCourt(a.date) }) : quand(a.date)}
                </span>
              }
              onClick={() => onOuvrir(a.candidature)}
            />
          ))}
        </Liste>

        <Liste
          titre={t("Ce qui dort")}
          vide={t("Aucune candidature en cours n'est restée {n} jours sans suite prévue.", { n: JOURS_SOMMEIL })}
          reste={endormies.length - NB_LIGNES}
        >
          {endormies.slice(0, NB_LIGNES).map(({ candidature, jours }) => (
            <Ligne
              key={candidature.id}
              icone={<Moon className="size-4 text-muted-foreground" />}
              titre={candidature.entreprise}
              detail={`${t(candidature.statut)} · ${candidature.poste}`}
              droite={t("{n} jours", { n: jours })}
              onClick={() => onOuvrir(candidature)}
            />
          ))}
        </Liste>
      </CardContent>
    </Card>
  );
}

function Chiffre({
  valeur,
  avant,
  libelle,
}: {
  valeur: number | null; // null = inconnu
  avant: number | null;
  libelle: string;
}) {
  const t = useT();
  return (
    <div>
      <dd className="text-2xl font-semibold tabular-nums">{valeur ?? "—"}</dd>
      <dt className="text-foreground/80">{libelle}</dt>
      {avant !== null && (
        <dd className="text-xs text-muted-foreground">
          {t("{n} la semaine dernière", { n: avant })}
        </dd>
      )}
    </div>
  );
}

function Liste({
  titre,
  vide,
  reste,
  children,
}: {
  titre: string;
  vide: string;
  reste: number;
  children: React.ReactNode[];
}) {
  const t = useT();
  return (
    <section className="min-w-0">
      <h3 className="mb-1 font-sans text-sm font-medium">{titre}</h3>
      {children.length === 0 ? (
        <p className="mt-2 text-muted-foreground">{vide}</p>
      ) : (
        <ul className="-mx-2">{children}</ul>
      )}
      {reste > 0 && (
        <p className="mt-1 text-xs text-muted-foreground">{t("et {n} de plus", { n: reste })}</p>
      )}
    </section>
  );
}

function Ligne({
  icone,
  titre,
  detail,
  droite,
  onClick,
}: {
  icone: React.ReactNode;
  titre: string;
  detail: React.ReactNode;
  droite: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <li>
      <button
        type="button"
        onClick={onClick}
        className="flex w-full items-start gap-2.5 rounded-md px-2 py-1.5 text-left outline-none hover:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <span className="mt-0.5 shrink-0">{icone}</span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium">{titre}</span>
          <span className="block truncate text-xs text-muted-foreground">
            {detail}
          </span>
        </span>
        <span className="mt-0.5 shrink-0 text-xs text-muted-foreground">
          {droite}
        </span>
      </button>
    </li>
  );
}
