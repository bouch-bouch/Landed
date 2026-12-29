// =========================================================================
// Vue Dashboard — vraie vue de pilotage (page « / »)
// -------------------------------------------------------------------------
// De haut en bas, calculés à partir des vraies candidatures :
//   0. Premiers pas, pour un nouvel utilisateur.
//   1. Chiffres clés (total, en cours, entretiens, offres, relances à faire).
//   2. Bilan de la semaine (ce qui avance, à faire, ce qui dort).
//   3. Répartition par statut (une barre par statut).
//   4. Entonnoir du pipeline (Postulé → Entretien → Offre → Accepté) + sorties.
//   5. Ce qui fonctionne (réponses par source et par CV).
//
// Périmètre : tous les dossiers par défaut, ou un dossier précis via l'URL
// (« ?dossier=<uuid> »), choisi avec le sélecteur en haut de page. Rien n'est écrit
// ici : cliquer sur une candidature l'ouvre dans son formulaire.
// =========================================================================

"use client";

import { useMemo } from "react";
import { useSearchParams } from "next/navigation";
import { PageHeader } from "@/components/layout/page-header";
import { Card } from "@/components/ui/card";
import { BilanSemaine } from "@/components/dashboard/bilan-semaine";
import { CeQuiFonctionne } from "@/components/dashboard/ce-qui-fonctionne";
import { PremiersPas } from "@/components/dashboard/premiers-pas";
import { SelecteurDossier } from "@/components/dashboard/selecteur-dossier";
import { ChiffresCles } from "@/components/dashboard/chiffres-cles";
import { RepartitionStatuts } from "@/components/dashboard/repartition-statuts";
import { EntonnoirPipeline } from "@/components/dashboard/entonnoir-pipeline";
import { useFormulaireCandidature } from "@/components/candidatures/use-formulaire-candidature";
import { EchecChargement } from "@/components/candidatures/echec-chargement";
import { useCandidatures } from "@/lib/candidatures/store";
import { useDossiers } from "@/lib/dossiers/store";
import { useCvs } from "@/lib/cvs/use-cvs";
import { useAujourdhui, useEntretiens } from "@/lib/entretiens/store";
import { calculerEfficacite } from "@/lib/candidatures/efficacite";
import { calculerStats } from "@/lib/candidatures/stats";
import { useT } from "@/lib/i18n/contexte";

export function DashboardView() {
  const t = useT();
  const { candidatures, pretes, chargementEchoue } = useCandidatures();
  const { dossiers } = useDossiers();
  const {
    entretiens,
    pretes: entretiensLus,
    chargementEchoue: entretiensEnEchec,
  } = useEntretiens();
  // En cas d'échec, le bilan s'affiche quand même, sans les entretiens.
  const entretiensPrets = entretiensLus || entretiensEnEchec;
  const cvs = useCvs();
  const { ouvrirAjout, ouvrirModification, formulaire } =
    useFormulaireCandidature();

  // Filtre dossier piloté par l'URL (null = tous les dossiers).
  const searchParams = useSearchParams();
  const dossierParam = searchParams?.get("dossier") ?? null;

  // Date du jour (pour les relances).
  const aujourdhui = useAujourdhui();

  // Candidatures du périmètre courant (filtre dossier).
  const candidaturesPerimetre = useMemo(() => {
    if (!dossierParam) return candidatures;
    return candidatures.filter((c) => c.dossierId === dossierParam);
  }, [candidatures, dossierParam]);

  // Toutes les statistiques affichées.
  const stats = useMemo(
    () => calculerStats(candidaturesPerimetre, aujourdhui),
    [candidaturesPerimetre, aujourdhui],
  );

  // Réponses et entretiens obtenus, par source et par CV.
  const efficacite = useMemo(
    () => calculerEfficacite(candidaturesPerimetre, entretiens, cvs ?? []),
    [candidaturesPerimetre, entretiens, cvs],
  );

  // Nom du dossier courant (pour le titre / les messages), si filtré.
  const nomDossier = dossierParam
    ? (dossiers.find((d) => d.id === dossierParam)?.nom ?? null)
    : null;

  const description = dossierParam
    ? nomDossier
      ? t("Statistiques du dossier « {nomDossier} ».", { nomDossier })
      : t("Ce dossier n'existe plus.")
    : t("Vue d'ensemble de toutes vos candidatures.");

  // État vide : aucune candidature dans le périmètre (et données chargées).
  const vide = pretes && candidaturesPerimetre.length === 0;

  return (
    <div>
      <PageHeader
        title={t("Dashboard")}
        description={chargementEchoue ? undefined : description}
        action={<SelecteurDossier dossierParam={dossierParam} />}
      />

      {chargementEchoue ? (
        <EchecChargement />
      ) : (
        <div className="flex flex-col gap-6">
          {pretes && (
            <PremiersPas
              candidatures={candidatures}
              nbCvs={cvs && cvs.length}
              onAjouter={ouvrirAjout}
              onOuvrir={ouvrirModification}
            />
          )}
          {vide ? (
            candidatures.length > 0 && (
              <Card className="items-center py-16 text-center">
                <p className="text-sm text-muted-foreground">
                  {t("Aucune candidature dans ce dossier.")}
                </p>
              </Card>
            )
          ) : (
            <>
              {/* 1. Chiffres clés */}
              <ChiffresCles stats={stats} pretes={pretes} />

              {pretes && entretiensPrets && (
                <BilanSemaine
                  candidatures={candidaturesPerimetre}
                  aujourdhui={aujourdhui}
                  onOuvrir={ouvrirModification}
                />
              )}

              {/* 3 & 4 : répartition + entonnoir, côte à côte sur grand écran */}
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <RepartitionStatuts
                  parStatut={stats.parStatut}
                  pretes={pretes}
                />
                <EntonnoirPipeline stats={stats} pretes={pretes} />
              </div>

              <CeQuiFonctionne efficacite={efficacite} />
            </>
          )}
        </div>
      )}

      {formulaire}
    </div>
  );
}
